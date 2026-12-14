/**
 * 🎭 DOOMPERFECT: power that looks drawn by hand: a bright river of energy with clusters of solid black dots boiling along
 * its edges, each dot ringed in light. All of it is worked out per pixel from one field of moving circles, so it never
 * repeats, never shows a seam and stays sharp at any size. Four shapes share the field: a beam, a ball, a bursting ring,
 * and loose dots thrown clear. Colour `a` is the body of the energy, `b` its hot middle.
 */
import * as THREE from "three";

const FIELD = /* glsl */ `
precision highp float;
uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform float uPower;
float fall(float hi,float lo,float x){ return 1.-smoothstep(lo,hi,x); }
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h2(vec2 p){ float n=h1(p); return vec2(n,h1(p+n+7.1)); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return vn(p)*.55+vn(p*2.03+11.)*.28+vn(p*4.1+5.)*.17; }
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
// signed distance to a drifting crowd of circles; fat says how big they grow here (0 none, 1 full)
float dots(vec2 p,float fat,float t,float seed){ vec2 c=floor(p); float d=9.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=c+vec2(x,y); vec2 r=h2(g+seed); float life=.5+.5*sin(t*(1.1+r.x*1.6)+r.y*6.283);
    vec2 q=g+.5+(r-.5)*.62+.1*vec2(sin(t*.9+r.x*9.),cos(t*.8+r.y*9.)); float rad=fat*mix(.2,.64,r.x)*mix(.62,1.,life)-.02; d=smin(d,length(p-q)-rad,.07); } return d; }
// three sizes of dot, each in its own drift
float crackle(vec2 p,float fat,float t){ float big=dots(p,fat,t,0.); float mid=dots(p*2.1+vec2(3.7,9.2),fat*.95,t*1.25,17.)/2.1; float small=dots(p*3.7+vec2(8.1,2.6),fat*.62,t*1.5,41.)/3.7; return min(big,min(mid,small)); }
// paints one pixel: body (0 to 1 how much energy is here), heat (0 to 1 middle), d (distance to the dots, in pixels-of-field), halo
vec4 ink(float body,float heat,float d,float halo,float aa){
  float black=fall(aa,-aa,d)*smoothstep(.02,.2,body+halo*.9); float ring=exp(-max(d,0.)*20.)*(1.-black);
  vec3 e=mix(uA*.55,uA*1.05,smoothstep(0.,.6,heat)); e=mix(e,uB*1.12,smoothstep(.62,.95,heat)); e=mix(e,uB*1.05,ring*.62*smoothstep(.05,.5,body+halo));
  float a=clamp(body,0.,1.); vec3 col=e*a*(1.-black)+(uA*.3+uB*ring*.35)*halo*(1.-a)*(1.-black); return vec4(col,max(a*.92,black))*uPower; }
`;
export interface Look { a: THREE.Color; b: THREE.Color }
const base = (look: Look) => ({ uTime: { value: 0 }, uA: { value: look.a }, uB: { value: look.b }, uPower: { value: 0 } });
/** Light adds, black dots cover: both in one draw. */
const blend = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false } as const;

/** A beam from `from` to `to`, worked out against the sight line, so it is round from every side. */
export class Beam {
  mesh: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>;
  /** `world`: for a real world, where you can stand inside the light and things stand in front of it: its depth is its middle line's. */
  constructor(look: Look, world = false) {
    const geo = new THREE.CylinderGeometry(1, 1, 1, 20, 1, false);
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...blend, ...(world ? { side: THREE.BackSide, defines: { WORLD: 1 } } : {}), uniforms: { ...base(look), uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uWide: { value: 1 }, uTwist: { value: 0 }, uHead: { value: 1 } },
      vertexShader: `varying vec3 vP; varying vec2 vZ; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vZ=vec2(projectionMatrix[2][2],projectionMatrix[3][2]); gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: FIELD + /* glsl */ `varying vec3 vP; varying vec2 vZ; uniform vec3 uFrom,uTo; uniform float uWide,uTwist,uHead;
        void main(){ vec3 ax=uTo-uFrom; float L=length(ax); ax/=L; vec3 rd=normalize(vP-cameraPosition),ro=cameraPosition-uFrom; vec3 n=cross(rd,ax); float nl=max(length(n),.02); n/=nl;
          float side=dot(ro,n); float rb=dot(rd,ax); float s=(dot(ro,ax)-rb*dot(ro,rd))/max(1.-rb*rb,.0004); float over=max(max(-s,s-L),0.); float r=length(vec2(side,over))/uWide; if(r>1.)discard;
          float sg=side/uWide; float u=clamp(s,0.,L)/uWide; float t=uTime; float go=t*5.2;
          float open=smoothstep(0.,2.2,u)*.62+.38; float taper=open*(1.+.16*fall(1.6,0.,(L-s)/uWide));
          float w1=(fbm(vec2(u*.55-go*.8,3.))-.5)*.3, w2=(fbm(vec2(u*1.5-go*1.3,9.+sign(sg)*4.))-.5)*.24; float edge=(.5+w2)*taper; float y=sg+w1*.5*open; float q=abs(y)/edge;
          float body=fall(1.12,.86,q); float heat=1.-smoothstep(.0,.6,q+(fbm(vec2(u*1.1-go*1.9,y*3.+20.))-.5)*.55);
          float strand=fall(.16,.0,abs(y-sin(u*1.3-go*1.7+uTwist)*.2*open))*.6+fall(.12,.0,abs(y-sin(u*1.05-go*1.5+2.6+uTwist)*.24*open))*.45; heat=clamp(heat*.9+strand*.3,0.,1.);
          float fat=smoothstep(.22,.85,q)*(1.-smoothstep(1.3,1.9,q)); vec2 p=vec2(u*1.15-go*.75,y*2.5/max(taper,.4)+7.); float d=crackle(p,fat,t*2.2);
          float halo=exp(-max(q-.85,0.)*2.3)*(1.-smoothstep(.55,1.,r)); float cap=1.-smoothstep(0.,.9,over/uWide); vec4 c=ink(body*cap,heat*cap,d,halo*cap,fwidth(p.y)*.9+.012); gl_FragColor=c*uHead;
          #include <colorspace_fragment>
          #ifdef WORLD
          float z=min(-.06,(viewMatrix*vec4(uFrom+ax*clamp(s,0.,L),1.)).z+uWide*.5); gl_FragDepth=clamp(.5+.5*(vZ.x*z+vZ.y)/-z,0.,1.);
          #endif
        }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false;
  }
  private mid = new THREE.Vector3(); private dir = new THREE.Vector3(); private static UP = new THREE.Vector3(0, 1, 0);
  /** power 0 to 1 opens and closes it; wide is its half width with the halo */
  set(from: THREE.Vector3, to: THREE.Vector3, wide: number, power: number, time: number, twist = 0) {
    const u = this.mesh.material.uniforms; this.mesh.visible = power > 0.004; if (!this.mesh.visible) return;
    (u.uFrom!.value as THREE.Vector3).copy(from); (u.uTo!.value as THREE.Vector3).copy(to); u.uWide!.value = wide; u.uPower!.value = Math.min(1, power); u.uTime!.value = time; u.uTwist!.value = twist;
    this.dir.copy(to).sub(from); const l = this.dir.length() || 1; this.mesh.position.copy(this.mid.copy(from).add(to).multiplyScalar(0.5)); this.mesh.quaternion.setFromUnitVectors(Beam.UP, this.dir.divideScalar(l)); this.mesh.scale.set(wide * 1.08, l + wide * 2, wide * 1.08);
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** A ball of it (`ring` 0), or the same ball bursting into a ring as `ring` goes to 1. Always faces you. */
export class Ball {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  constructor(look: Look, flat = false) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...blend, side: THREE.DoubleSide, uniforms: { ...base(look), uRing: { value: 0 }, uPull: { value: 0 }, uSeed: { value: 0 }, /* the ground under it, and how far above it the light is whole */ uFloor: { value: new THREE.Vector2(0, 9) } },
      vertexShader: flat ? `varying vec2 vU; varying float vY; void main(){ vU=position.xy; vY=99.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }` : `varying vec2 vU; varying float vY; void main(){ vU=position.xy; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); float s=length(modelMatrix[0].xyz); vY=modelMatrix[3].y+s*(viewMatrix[1][0]*position.x+viewMatrix[1][1]*position.y); c.xy+=position.xy*s; c.z+=s*.35; gl_Position=projectionMatrix*c; }`,
      fragmentShader: FIELD + /* glsl */ `varying vec2 vU; varying float vY; uniform float uRing,uPull,uSeed; uniform vec2 uFloor;
        void main(){ float r=length(vU); if(r>1.)discard; float t=uTime; vec2 dir=vU/max(r,.001); float flow=mix(-1.,1.,step(uPull,.5));
          float wob=(fbm(dir*1.7+vec2(uSeed,t*.8))-.5)*.2+(fbm(dir*4.1+vec2(t*1.3,uSeed))-.5)*.1; float R=mix(.5,.74,uRing)+wob; float hole=uRing*.95*R; float q=r/R;
          float body=fall(1.06,.9,q)*smoothstep(hole*.55,hole*1.02+.001,r+.0005+(1.-uRing)); float mid=mix(0.,(hole+R)*.5,uRing); float span=mix(R,(R-hole)*.5+.02,uRing); float off=abs(r-mid)/span;
          // the dots live on a ball: bend the flat page round it, and let them stream out (or in, while it gathers)
          float bend=mix(asin(clamp(r/1.02,0.,1.))*1.5,r*2.1,smoothstep(0.,.3,uRing)); vec2 p=dir*bend*(1.9-.5*uRing)*(1.+flow*-.05*sin(t*2.6)); float swirl=t*.35*(1.-uRing); p=mat2(cos(swirl),-sin(swirl),sin(swirl),cos(swirl))*p;
          float heat=1.-smoothstep(0.,.62,off+(fbm(p*1.2+vec2(t*.7,-t*.5))-.5)*.6); float fat=smoothstep(.2,.9,mix(q,off,smoothstep(0.,.3,uRing)))*(1.-smoothstep(1.25,1.8,q)); float d=crackle(p*1.35+uSeed,fat,t*2.4);
          float halo=exp(-max(q-.85,0.)*2.6)*(1.-smoothstep(.6,1.,r))*smoothstep(hole*.2,hole+.001,r+.0005+(1.-uRing)); gl_FragColor=ink(body,heat,d,halo,fwidth(p.x)*1.2+.012)*smoothstep(uFloor.x,uFloor.x+uFloor.y,vY);
          #include <colorspace_fragment>
        }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false; if (flat) this.mesh.rotation.x = -Math.PI / 2;
  }
  floor(y: number, fade: number) { (this.mesh.material.uniforms.uFloor!.value as THREE.Vector2).set(y, fade); return this; }
  set(at: THREE.Vector3, size: number, power: number, time: number, ring = 0, pull = 0, seed = 0) { const u = this.mesh.material.uniforms; this.mesh.visible = power > 0.004 && size > 0.02; if (!this.mesh.visible) return; this.mesh.position.copy(at); this.mesh.scale.setScalar(size); u.uPower!.value = Math.min(1, power); u.uTime!.value = time; u.uRing!.value = ring; u.uPull!.value = pull; u.uSeed!.value = seed; }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** Loose black dots ringed in light, thrown off the power; they slow, shrink and go. */
export class Sparks {
  mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; private n: number; private next = 0; private p: Float32Array; private v: Float32Array; private life: Float32Array; private full: Float32Array; private size: Float32Array; private m = new THREE.Matrix4();
  constructor(look: Look, n = 260) {
    this.n = n; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.full = new Float32Array(n).fill(1); this.size = new Float32Array(n);
    const u = base(look); u.uPower.value = 1;
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...blend, uniforms: u, vertexShader: `varying vec2 vU; varying float vS; void main(){ vU=position.xy; vS=length(instanceMatrix[0].xyz); vec4 c=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.); c.xy+=position.xy*vS; gl_Position=projectionMatrix*c; }`,
      fragmentShader: FIELD + /* glsl */ `varying vec2 vU; varying float vS; void main(){ float r=length(vU); if(r>1.||vS<.002)discard; float aa=fwidth(r)*1.2; float black=fall(.46+aa,.46-aa,r); float ring=smoothstep(.4,.5,r)*exp(-max(r-.5,0.)*9.)*(1.-smoothstep(.75,1.,r)); vec3 c=mix(uA,uB,exp(-max(r-.48,0.)*16.))*ring*1.25*(1.-black); gl_FragColor=vec4(c,max(black,ring*.25));
          #include <colorspace_fragment>
        }` }), n);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.m.makeScale(0, 0, 0); for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, this.m);
  }
  throw(at: THREE.Vector3, dir: THREE.Vector3, speed: number, spread: number, size: number, life = 0.7) { const i = this.next; this.next = (i + 1) % this.n; const r = () => (Math.random() + Math.random() - 1) * spread; this.p.set([at.x, at.y, at.z], i * 3); this.v.set([(dir.x + r()) * speed, (dir.y + r()) * speed, (dir.z + r()) * speed], i * 3); this.life[i] = this.full[i] = life * (0.6 + Math.random() * 0.7); this.size[i] = size * (0.4 + Math.random() ** 2 * 1.1); }
  step(dt: number, time: number) {
    const slow = Math.exp(-3.1 * dt); this.mesh.material.uniforms.uTime!.value = time;
    for (let i = 0; i < this.n; i++) { if (this.life[i]! <= 0) continue; this.life[i]! -= dt; const k = Math.max(0, this.life[i]! / this.full[i]!), s = this.size[i]! * Math.min(1, (1 - k) * 7) * k ** 0.7; for (let d = 0; d < 3; d++) { this.p[i * 3 + d]! += this.v[i * 3 + d]! * dt; this.v[i * 3 + d]! *= slow; } this.m.makeScale(s, s, s).setPosition(this.p[i * 3]!, this.p[i * 3 + 1]!, this.p[i * 3 + 2]!); this.mesh.setMatrixAt(i, this.m); }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}
