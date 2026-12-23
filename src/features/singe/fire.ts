import * as T from "three";
import { letGo } from "@/features/hub/floor/contextCare";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

export type Run = { time: number; playing: boolean; speed: number; ash: boolean; wind: number };
export const duration = (r: Run) => r.ash ? 4.8 : 2.6;

// Keep distances in the neutral pose so a flinch can't move the burn across the skin.
const vertexShader = `
varying vec2 tex;
varying vec3 rest, norm;
uniform mat4 bindPose;
void main(){
  rest=(bindPose*vec4(position,1.)).xyz;
  norm=normalMatrix*normal;
  tex=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader = `
varying vec2 tex;
varying vec3 rest, norm;
uniform sampler2D skin;
uniform vec3 hit;
uniform float time;
uniform bool burnt, paired, ash;
void main(){
  vec3 cell=floor(rest*32.);
  float grain=fract(sin(dot(cell,vec3(12.9898,78.233,37.719)))*43758.5453);
  vec3 d=rest-hit;
  float age=time-length(d)*.82-grain*.095;
  if(paired && burnt!=(age>.23)) discard;
  if(ash && age>1.72+grain*.26) discard;
  vec3 c=texture2D(skin,tex).rgb;
  float light=.68+.48*max(0.,dot(normalize(norm),normalize(vec3(-.6,.9,.6))));
  if(!burnt) c*=1.-.94*smoothstep(.01,.21,age);
  if(ash) c*=1.-.91*smoothstep(1.,1.65,age);
  float edge=1.-smoothstep(.01,.19,abs(age-.19));
  if(ash) edge+=.6*smoothstep(1.54,1.82,age);
  gl_FragColor=vec4(c*light+vec3(1.8,.25+.39*grain,.025)*edge,1.);
  #include <colorspace_fragment>
}`;

export async function ignite(canvas: HTMLCanvasElement, model: string, run: Run, signal: AbortSignal,
  report: (part: string, time: number) => void) {
  const { scene: rig, animations } = await new GLTFLoader().loadAsync("/singe/"+model+"_singe.glb");
  const textures = new Set<T.Texture>();
  const originals = new Set<T.Material>();
  const geometry = new Set<T.BufferGeometry>();
  rig.traverse(o => {
    if (!(o instanceof T.Mesh)) return;
    geometry.add(o.geometry);
    originals.add(o.material);
    if (o.material.map) textures.add(o.material.map);
  });
  const release = () => {
    for (const t of textures) { t.dispose(); if(t.image instanceof ImageBitmap) t.image.close(); }
    for (const item of [...originals,...geometry]) item.dispose();
  };
  if(signal.aborted) return release();
  const renderer = new T.WebGLRenderer({ canvas, antialias:true, alpha:true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new T.Scene();
  scene.add(rig);
  const camera = new T.PerspectiveCamera(34,1,.05,40);
  camera.position.set(1.35,1.43,-4);
  const orbit = new OrbitControls(camera,canvas);
  orbit.target.set(0,1,0);
  orbit.enablePan=false;
  orbit.minDistance=1.6;
  orbit.maxDistance=7;
  orbit.maxPolarAngle=1.78;
  orbit.update();
  const grid = new T.GridHelper(9,36,0x95542c,0x43362f);
  grid.material.transparent=true;
  grid.material.opacity=.45;
  scene.add(grid);
  const clip = animations[0]!.clone();
  clip.tracks=clip.tracks.filter(t=>t.name.endsWith(".quaternion"));
  const mixer = new T.AnimationMixer(rig);
  const action = mixer.clipAction(clip).setLoop(T.LoopOnce,1);
  action.clampWhenFinished=true;
  action.play();
  const hit = new T.Vector3(.38,.92,-.12);
  const time={value:0}, ash={value:run.ash};
  const targets:T.Mesh[]=[];
  const poses=new Map<T.Mesh,T.Matrix4>();
  rig.traverse(o=>{
    if (!(o instanceof T.Mesh)) return;
    if(o.name.startsWith("spark")) { o.visible=false; return; }
    o.scale.setScalar(1);
    o.updateWorldMatrix(true,false);
    const pose=o.matrixWorld.clone();
    poses.set(o,pose);
    const burnt=o.name.startsWith("after");
    if(!burnt) targets.push(o);
    const skin=o.material.map;
    skin.magFilter=T.NearestFilter;
    o.material=new T.ShaderMaterial({vertexShader,fragmentShader, uniforms:{
      bindPose:{value:pose}, hit:{value:hit}, time, ash, skin:{value:skin},
      burnt:{value:burnt}, paired:{value:burnt||o.name.startsWith("before")}
    }});
    originals.add(o.material);
  });
  let part="Left arm", downX=0, downY=0;
  canvas.addEventListener("pointerdown",e=>{downX=e.clientX; downY=e.clientY;},{signal});
  canvas.addEventListener("pointerup",e=>{
    if(e.button!==0||Math.hypot(e.clientX-downX,e.clientY-downY)>5) return;
    const b=canvas.getBoundingClientRect(), ray=new T.Raycaster();
    ray.setFromCamera(new T.Vector2((e.clientX-b.left)*2/b.width-1,1-(e.clientY-b.top)*2/b.height),camera);
    const pick=ray.intersectObjects(targets,false)[0];
    if(!pick) return;
    const mesh=pick.object as T.Mesh;
    hit.copy(mesh.worldToLocal(pick.point)).applyMatrix4(poses.get(mesh)!);
    const name=mesh.name.startsWith("before") ? mesh.parent!.name : mesh.name;
    part=name.split("_").reverse().join(" ").replace(/^./,s=>s.toUpperCase());
    run.time=0; run.playing=true;
    report(part,0);
  },{signal});

  // Deterministic surface samples and closed-form flight keep backwards scrubbing stable.
  let seed=96;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const samples=Array.from({length:720},(_,i)=>{
    const mesh=targets[i%targets.length]!;
    mesh.geometry.computeBoundingBox();
    const box=mesh.geometry.boundingBox!;
    const p=new T.Vector3(random(),random(),random());
    p.setComponent(Math.floor(random()*3),random()<.5?0:1);
    p.multiply(box.getSize(new T.Vector3())).add(box.min);
    return {mesh,p,rest:p.clone().applyMatrix4(poses.get(mesh)!),u:random(),v:random(),w:random()};
  });
  const bits=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),samples.length);
  bits.frustumCulled=false;
  scene.add(bits);
  const obj=new T.Object3D(), color=new T.Color();
  let frame=0, last=performance.now(), previous=-1, previousWind=99, previousAsh=false;
  function draw(now:number){
    frame=requestAnimationFrame(draw);
    const dt=Math.min(.1,(now-last)/1000);
    last=now;
    if(run.playing){
      run.time=Math.min(duration(run),run.time+dt*run.speed);
      if(run.time>=duration(run)) run.playing=false;
    }
    const width=canvas.clientWidth, height=canvas.clientHeight;
    if(!width||!height) return;
    if(width!==Math.floor(canvas.width/renderer.getPixelRatio())||height!==Math.floor(canvas.height/renderer.getPixelRatio())){
      renderer.setSize(width,height,false);
      camera.aspect=width/height;
      camera.updateProjectionMatrix();
    }
    if(previous!==run.time||previousWind!==run.wind||previousAsh!==run.ash){
      time.value=previous=run.time;
      previousWind=run.wind;
      ash.value=previousAsh=run.ash;
      action.paused=false;
      mixer.setTime(Math.min(clip.duration-.001,run.time));
      rig.updateMatrixWorld(true);
      let count=0;
      for(const {mesh,p,rest,u,v,w} of samples){
        const age=run.time-rest.distanceTo(hit)*.82;
        const coal=run.ash && age>1.72+u*.26;
        const t=age-(coal?1.72+u*.26:u*.37);
        if(t<0||(!coal&&t>.68)) continue;
        obj.position.copy(p).applyMatrix4(mesh.matrixWorld);
        const speed=coal?.5:1.15+v;
        const flight=coal?Math.min(t,(speed+Math.sqrt(speed*speed+14*obj.position.y))/7):t;
        obj.position.x+=flight*(v-.5+run.wind*.6);
        obj.position.z+=flight*(w-.5);
        obj.position.y=Math.max(.014,obj.position.y+flight*(speed-(coal?3.5:.85)*flight));
        obj.rotation.set(flight*7,u*6,flight*4);
        const size=coal?.021+v*.025:(.019+.047*w)*(1-t/.68);
        obj.scale.set(size,coal?size*.55:size*(1+2*v),size);
        obj.updateMatrix();
        bits.setMatrixAt(count,obj.matrix);
        color.set(coal?(v>.8?0x857873:0x383332):t>.43?0x77270e:t>.18?0xff6514:0xffda72);
        bits.setColorAt(count++,color);
      }
      bits.count=count;
      bits.instanceMatrix.needsUpdate=true;
      if(bits.instanceColor) bits.instanceColor.needsUpdate=true;
      report(part,run.time);
    }
    renderer.render(scene,camera);
  }
  signal.addEventListener("abort",()=>{
    cancelAnimationFrame(frame);
    orbit.dispose(); grid.dispose(); bits.dispose(); bits.geometry.dispose(); bits.material.dispose();
    release(); letGo(renderer);
  },{once:true});
  draw(last);
}
