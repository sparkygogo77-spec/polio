/**
 * 🎭 DOOMBEAM (J, 15-16 Dec 2026: "they look kind of like paper on a game … maybe too 2d but the art is good i like the
 * design but it looks like its a painted image"; "the most physically devastating beam … splits the ground and keeps
 * floating blocks falling down … a ravine down into whatever caves at least 1 block wide, with one block of that on each
 * side"): what makes the light real and the ground give way. J's crackle (crackle.ts) still rides on top as its skin.
 *
 * - Glow: the light as a volume. Each pixel adds up how much light its sight line passes through (a soft column round
 *   the beam's line, worked out exactly, so it is round and deep from any side and fades where you stand inside it).
 * - Lamps: real lights on the world: the palm, the beam's middle, the hit, and the glowing cut.
 * - Molten: the stone the beam cuts glows white, then the feel's colour, then cools to nothing (lava cracks in it).
 * - Pieces: chips and whole blocks that fall, spin, bounce and break; Smoke rolls up; Embers streak and fall.
 * - Rift: the cutter. Into the ground: a ravine (width blocks either side of the line) down to a cave or its depth, the
 *   split running ahead of the beam, loose blocks falling in after it and its lips crumbling. A wall or a tree bursts (BeamCut).
 * One unit is one block.
 */
import * as THREE from "three";
import type { World } from "@/features/world/world";
import type { Feel, Dials } from "./feels";

export type V3 = [number, number, number];
/** The part of Play's blocks the rift uses. */
export type RendBlocks = {
  index(root: THREE.Object3D | null, near: THREE.Vector3): void;
  breakAt(w: World, at: V3, kind?: string, quiet?: boolean): void;
  solid(w: World, x: number, y: number, z: number): boolean;
  colourAt(w: World, x: number, y: number, z: number): THREE.Color;
};

const NOISE = /* glsl */ `
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return vn(p)*.5+vn(p*2.07+3.1)*.3+vn(p*4.3+7.7)*.2; }
float erf1(float x){ float s=sign(x),a=abs(x); float t=1./(1.+.3275911*a); return s*(1.-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*exp(-a*a)); }
`;
const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, toneMapped: false, fog: false } as const;

/**
 * Light as a volume round a line (a beam) or a point (a flare). The mesh is only the box it can be seen in; each pixel
 * adds up a gaussian of light along its sight line from your eye to where it leaves the box, so standing inside it works.
 */
export class Glow {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private line: boolean;
  constructor(line: boolean) {
    this.line = line;
    const geo = line ? new THREE.CylinderGeometry(1, 1, 1, 14, 1, false) : new THREE.SphereGeometry(1, 14, 10);
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      ...ADD, side: THREE.BackSide, defines: line ? { LINE: 1 } : {},
      uniforms: { uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uCore: { value: 0.15 }, uGlow: { value: 0.6 }, uCoreI: { value: 2 }, uGlowI: { value: 1 },
        uBody: { value: new THREE.Color() }, uHot: { value: new THREE.Color() }, uTime: { value: 0 }, uFlow: { value: 8 }, uPulse: { value: 0.5 }, uPower: { value: 0 } },
      vertexShader: `varying vec3 vP; varying vec2 vZ; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vZ=vec2(projectionMatrix[2][2],projectionMatrix[3][2]); gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: NOISE + /* glsl */ `
        varying vec2 vZ; varying vec3 vP; uniform vec3 uFrom,uTo,uBody,uHot; uniform float uCore,uGlow,uCoreI,uGlowI,uTime,uFlow,uPulse,uPower;
        // light a sight line [t0,t1] gathers from a gaussian of width s round a point it passes at h, nearest at tc (k: how fast it closes)
        float gather(float h,float tc,float k,float t0,float t1,float s){ if(t1<=t0) return 0.; return exp(-h*h/(s*s))*s*.8862/k*(erf1(k*(t1-tc)/s)-erf1(k*(t0-tc)/s)); }
        void main(){
          if(uPower<.004) discard;
          vec3 ro=cameraPosition; vec3 rd=vP-ro; float tF=length(rd); rd/=tF; float t0=.75,t1=tF,h,tc,k,along; // the first stretch from your eye gathers nothing: no fog of light over the view
          #ifdef LINE
            vec3 ax=uTo-uFrom; float L=max(length(ax),1e-3); ax/=L; vec3 w0=ro-uFrom; float b=dot(rd,ax),d=dot(rd,w0),e=dot(ax,w0); float den=max(1.-b*b,1e-5);
            tc=(b*e-d)/den; float sc=(e-b*d)/den; h=length(ro+rd*tc-(uFrom+ax*sc)); k=sqrt(den);
            // only the stretch of the sight line beside the beam (its two ends are the flares' work)
            if(abs(b)>1e-4){ float ta=tc+(0.-sc)/b, tb=tc+(L-sc)/b; t0=max(t0,min(ta,tb)); t1=min(t1,max(ta,tb)); } else if(sc<0.||sc>L) discard;
            along=clamp(sc+b*(.5*(t0+t1)-tc),0.,L);
          #else
            vec3 c=uFrom-ro; tc=dot(c,rd); h=sqrt(max(dot(c,c)-tc*tc,0.)); k=1.; along=0.;
          #endif
          float go=uTime*uFlow;
          #ifdef LINE
            float taper=.3+.7*smoothstep(0.,3.,along); // thin where it leaves the hand, its full width three blocks out
          #else
            float taper=1.;
          #endif
          // the energy runs: lumps travel down the beam, pulses ride it, it breathes (fast 2-tap value noise)
          float lump=.72+.56*(vn(vec2(along*.55-go*.35,uTime*.6))*.68+vn(vec2(along*1.2-go*.6,uTime*1.1+3.1))*.32); float pulse=1.+uPulse*.45*pow(.5+.5*sin(along*1.7-go*1.1),6.);
          float breathe=1.+.06*sin(uTime*31.)+.05*sin(uTime*13.7);
          float core=gather(h,tc,k,t0,t1,uCore*breathe*taper)*uCoreI*pulse, glow=gather(h,tc,k,t0,t1,uGlow*breathe*taper*(.9+.2*lump))*uGlowI*lump*pulse;
          #ifndef LINE
            core/=max(uCore,1e-3)*1.6; glow/=max(uGlow,1e-3)*1.6;
          #endif
          vec3 col=uBody*glow*1.4+mix(uBody,uHot,.8)*core*1.2+vec3(.9,1.,.92)*core*core*.6;
          col=1.-exp(-col); // bright rolls off to white instead of clipping flat
          gl_FragColor=vec4(col*uPower,0.);
          #include <colorspace_fragment>
          // its depth is its middle line's (as J's crackle beam does): the light hides behind what stands in front of the beam,
          // never behind the walls round it (it was drawn on the box's far side, and a ravine's walls hid all of it)
          #ifdef LINE
            vec3 mid=uFrom+ax*clamp(sc,0.,L);
          #else
            vec3 mid=uFrom;
          #endif
          float z=min(-.06,(viewMatrix*vec4(mid,1.)).z+uCore*2.); gl_FragDepth=clamp(.5+.5*(vZ.x*z+vZ.y)/-z,0.,1.);
        }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false;
  }
  private dir = new THREE.Vector3(); private static UP = new THREE.Vector3(0, 1, 0);
  colours(body: THREE.Color, hot: THREE.Color) { const u = this.mesh.material.uniforms; (u.uBody!.value as THREE.Color).copy(body); (u.uHot!.value as THREE.Color).copy(hot); return this; }
  /** A beam from `from` to `to` (a flare: at `from`, `to` unused). core and glow: half widths; power 0..1. */
  set(from: THREE.Vector3, to: THREE.Vector3 | null, core: number, glow: number, coreI: number, glowI: number, power: number, time: number, flow: number, pulse: number) {
    const u = this.mesh.material.uniforms; this.mesh.visible = power > 0.004 && glow > 0.004; if (!this.mesh.visible) return;
    (u.uFrom!.value as THREE.Vector3).copy(from); if (to) (u.uTo!.value as THREE.Vector3).copy(to);
    u.uCore!.value = Math.max(0.01, core); u.uGlow!.value = glow; u.uCoreI!.value = coreI; u.uGlowI!.value = glowI; u.uPower!.value = Math.min(1, power); u.uTime!.value = time; u.uFlow!.value = flow; u.uPulse!.value = pulse;
    const r = Math.max(core, glow) * 3.2;
    if (this.line && to) {
      this.dir.copy(to).sub(from); const l = this.dir.length() || 1e-3;
      this.mesh.position.copy(from).add(to).multiplyScalar(0.5); this.mesh.quaternion.setFromUnitVectors(Glow.UP, this.dir.divideScalar(l)); this.mesh.scale.set(r, l + r * 2, r);
    } else { this.mesh.position.copy(from); this.mesh.scale.setScalar(r); }
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** Real lights on the world. Made once (a light added later would make every material in the scene build again). */
export class Lamps {
  readonly group = new THREE.Group();
  readonly palm = new THREE.PointLight(0x22ff66, 0, 9, 1.6);
  readonly mid = new THREE.PointLight(0x22ff66, 0, 16, 1.5);
  readonly hit = new THREE.PointLight(0x22ff66, 0, 20, 1.4);
  readonly cut = new THREE.PointLight(0xff6a1a, 0, 14, 1.6);
  constructor() { this.group.name = "doom_lamps"; for (const l of this.all()) { l.castShadow = false; this.group.add(l); } }
  all() { return [this.palm, this.mid, this.hit, this.cut]; }
  off() { for (const l of this.all()) l.intensity = 0; }
  dispose() { for (const l of this.all()) l.dispose(); this.group.removeFromParent(); }
}

/** The stone the beam cut: each cell glows, then cools. Lava cracks run through it. */
export class Molten {
  mesh: THREE.InstancedMesh<THREE.BoxGeometry, THREE.ShaderMaterial>;
  private n: number; private next = 0; private at: Float32Array; private slot = new Map<string, number>(); private keys: (string | null)[]; private m = new THREE.Matrix4(); private dirtyMat = false; private dirtyHeat = false; private high = 0;
  constructor(n = 900) {
    this.n = n; this.keys = new Array(n).fill(null); this.at = new Float32Array(n * 2);
    const geo = new THREE.BoxGeometry(1.03, 1.03, 1.03);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
      ...ADD, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { uTime: { value: 0 }, uMolten: { value: new THREE.Color("#ffb347") }, uWarm: { value: new THREE.Color("#ff3d12") }, uHot: { value: new THREE.Color("#fff6d0") } },
      vertexShader: `attribute vec2 aHeat; varying vec2 vH; varying vec3 vW; varying float vUp; void main(){ vH=aHeat; vUp=normal.y; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: NOISE + /* glsl */ `varying vec2 vH; varying vec3 vW; varying float vUp; uniform float uTime; uniform vec3 uMolten,uWarm,uHot;
        void main(){ float age=uTime-vH.x; if(age<0.) discard; float k=clamp(1.-age/max(vH.y,.1),0.,1.); if(k<=0.) discard;
          vec2 q=vW.xz*1.9+vW.y*vec2(.7,-1.3); float n=vn(q+vec2(uTime*.15,0.))*.65+vn(q*2.15+3.1)*.35; float cr=1.-smoothstep(.04,.14,abs(n-.5));
          float hot=k*k*k; float vein=cr*smoothstep(0.,.35,k); float face=hot*(.14+.26*n);
          vec3 c=mix(uWarm*.55,uMolten,smoothstep(.2,.75,k)); c=mix(c,uHot,smoothstep(.85,1.,k)*(.4+.6*cr));
          float flick=.88+.12*sin(uTime*9.+vW.x*3.1+vW.z*2.3);
          float top=vUp>.5?.22:1.;
          gl_FragColor=vec4(c*(face+vein*(.4+1.1*k))*flick*top,0.);
          #include <colorspace_fragment>
        }` }), n);
    geo.setAttribute("aHeat", new THREE.InstancedBufferAttribute(this.at, 2));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.name = "doom_molten"; this.mesh.count = 0; this.mesh.visible = false;
    this.m.makeScale(0, 0, 0); for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, this.m);
  }
  colours(molten: string, warm: string, hot: string) { const u = this.mesh.material.uniforms; (u.uMolten!.value as THREE.Color).set(molten); (u.uWarm!.value as THREE.Color).set(warm); (u.uHot!.value as THREE.Color).set(hot); }
  heat(x: number, y: number, z: number, time: number, cool: number) {
    const k = `${x},${y},${z}`; let i = this.slot.get(k);
    if (i === undefined) { i = this.next; this.next = (i + 1) % this.n; const old = this.keys[i]; if (old) this.slot.delete(old); this.keys[i] = k; this.slot.set(k, i); this.m.makeTranslation(x + 0.5, y + 0.5, z + 0.5); this.mesh.setMatrixAt(i, this.m); this.dirtyMat = true; if (i + 1 > this.high) this.high = i + 1; }
    this.at[i * 2] = time; this.at[i * 2 + 1] = cool; this.dirtyHeat = true;
  }
  drop(x: number, y: number, z: number) { const k = `${x},${y},${z}`, i = this.slot.get(k); if (i === undefined) return; this.slot.delete(k); this.keys[i] = null; this.at[i * 2 + 1] = 0; this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.m); this.dirtyMat = true; this.dirtyHeat = true; }
  sync(time: number) {
    if (this.high > 0) {
      let maxActive = 0;
      for (let i = 0; i < this.high; i++) {
        const k = this.keys[i];
        if (!k) continue;
        if (time - this.at[i * 2]! > this.at[i * 2 + 1]!) {
          this.slot.delete(k); this.keys[i] = null; this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.m); this.dirtyMat = true;
        } else maxActive = i + 1;
      }
      this.high = maxActive;
      this.mesh.count = maxActive;
    }
    this.mesh.visible = this.high > 0;
    if (this.dirtyMat) { this.mesh.instanceMatrix.needsUpdate = true; this.dirtyMat = false; }
    if (this.dirtyHeat) { (this.mesh.geometry.getAttribute("aHeat") as THREE.InstancedBufferAttribute).needsUpdate = true; this.dirtyHeat = false; }
  }
  get count() { return this.slot.size; }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}

type Piece = { p: THREE.Vector3; v: THREE.Vector3; axis: THREE.Vector3; ang: number; spin: number; size: number; life: number; full: number; whole: boolean; rest: number; c: THREE.Color };
/** Chips of stone and whole falling blocks: lit, shadowed, they spin, bounce and settle; a whole block breaks where it lands. */
export class Pieces {
  /** ☄️ C131DOOMBEAM: whole blocks in the air that the beam passes through burst too. */
  hitBy(from: THREE.Vector3, dir: THREE.Vector3, far: number, r: number, land: (p: Piece) => void) {
    const o = new THREE.Vector3();
    for (let i = this.list.length - 1; i >= 0; i--) { const p = this.list[i]!; if (!p.whole) continue; const s = o.copy(p.p).sub(from).dot(dir); if (s < 0 || s > far || o.addScaledVector(dir, -s).length() > r + 0.5) continue; this.list.splice(i, 1); this.landed++; land(p); }
  }
  mesh: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  list: Piece[] = []; private n: number; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private s = new THREE.Vector3();
  landed = 0;
  constructor(n = 420) {
    this.n = n;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 }), n);
    /* No shadow casting on hundreds of tiny spinning debris chips — cuts shadow-pass stalls massively. */
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.name = "doom_pieces"; this.mesh.count = 0; this.mesh.visible = false;
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
  }
  throw(at: THREE.Vector3, v: THREE.Vector3, size: number, c: THREE.Color, life = 3, whole = false) {
    if (this.list.length >= this.n) { const i = this.list.findIndex((x) => !x.whole); if (i < 0) return; this.list.splice(i, 1); }
    this.list.push({ p: at.clone(), v: v.clone(), axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), ang: Math.random() * 6, spin: whole ? (Math.random() - 0.5) * 1.6 : (Math.random() - 0.5) * 18, size, life: life * (0.7 + Math.random() * 0.6), full: life, whole, rest: 0, c: c.clone() });
  }
  /** `solid(x,y,z)` for cells; `land(piece)` when a whole block hits the ground. */
  step(dt: number, solid: (x: number, y: number, z: number) => boolean, land: (p: Piece) => void) {
    const g = 26;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i]!; p.life -= dt;
      if (p.life <= 0) { this.list.splice(i, 1); continue; }
      if (p.rest < 0.6) {
        p.v.y -= g * dt; p.v.multiplyScalar(Math.exp(-0.25 * dt)); p.ang += p.spin * dt;
        const nx = p.p.x + p.v.x * dt, ny = p.p.y + p.v.y * dt, nz = p.p.z + p.v.z * dt, hs = p.size * 0.5;
        if (solid(Math.floor(nx), Math.floor(ny - hs), Math.floor(nz)) && p.v.y < 0) {
          if (p.whole) { this.list.splice(i, 1); this.landed++; land(p); continue; }
          p.p.set(nx, Math.floor(ny - hs) + 1 + hs, nz); p.v.y = -p.v.y * 0.32; p.v.x *= 0.55; p.v.z *= 0.55; p.spin *= 0.5;
          if (Math.abs(p.v.y) < 1.2) { p.v.set(0, 0, 0); p.rest += dt * 4; }
        } else if (solid(Math.floor(nx), Math.floor(p.p.y), Math.floor(nz))) { p.v.x *= -0.3; p.v.z *= -0.3; p.p.y = ny; }
        else p.p.set(nx, ny, nz);
      }
    }
    const n = Math.min(this.list.length, this.n);
    if (!n) { if (this.mesh.count !== 0) { this.mesh.count = 0; this.mesh.visible = false; } return; }
    for (let i = 0; i < n; i++) {
      const p = this.list[i]!, fade = p.whole ? 1 : Math.min(1, p.life / 0.6), s = p.size * fade;
      this.q.setFromAxisAngle(p.axis, p.ang); this.m.compose(p.p, this.q, this.s.set(s, s, s)); this.mesh.setMatrixAt(i, this.m); this.mesh.setColorAt(i, p.c);
    }
    this.mesh.count = n; this.mesh.visible = true; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  get falling() { return this.list.reduce((n, p) => n + (p.whole ? 1 : 0), 0); }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}

/** Soft billboards of smoke and dust: they roll up, spread and thin out. */
export class Smoke {
  mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private n: number; private next = 0; private p: Float32Array; private v: Float32Array; private life: Float32Array; private full: Float32Array; private size: Float32Array; private grow: Float32Array; private a: Float32Array; private m = new THREE.Matrix4(); live = 0;
  constructor(n = 140) {
    this.n = n; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.full = new Float32Array(n).fill(1); this.size = new Float32Array(n); this.grow = new Float32Array(n); this.a = new Float32Array(n * 2);
    const geo = new THREE.PlaneGeometry(2, 2);
    geo.setAttribute("aA", new THREE.InstancedBufferAttribute(this.a, 2));
    this.mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: { ...THREE.UniformsLib.fog, uTime: { value: 0 } },
      vertexShader: `attribute vec2 aA; varying vec2 vU; varying vec2 vA; varying vec3 vC;
${THREE.ShaderChunk.fog_pars_vertex}
        void main(){ vU=position.xy; vA=aA; vC=instanceColor; float s=length(instanceMatrix[0].xyz); vec4 mvPosition=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.); float r=aA.y*6.283; mvPosition.xy+=mat2(cos(r),-sin(r),sin(r),cos(r))*position.xy*s; gl_Position=projectionMatrix*mvPosition;
${THREE.ShaderChunk.fog_vertex}
}`,
      fragmentShader: NOISE + `varying vec2 vU; varying vec2 vA; varying vec3 vC; uniform float uTime;
${THREE.ShaderChunk.fog_pars_fragment}
        void main(){ float r=length(vU); if(r>1.) discard; float n=fbm(vU*1.7+vA.y*31.+uTime*.12); float a=smoothstep(1.,.15,r+(n-.5)*.7)*vA.x; if(a<.004) discard; gl_FragColor=vec4(vC*(.75+.5*n),a);
${THREE.ShaderChunk.fog_fragment}
}` }), n);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.name = "doom_smoke";
    this.m.makeScale(0, 0, 0); for (let i = 0; i < n; i++) { this.mesh.setMatrixAt(i, this.m); this.mesh.setColorAt(i, new THREE.Color(0, 0, 0)); }
  }
  puff(at: THREE.Vector3, v: THREE.Vector3, size: number, c: THREE.Color, life = 2.4) {
    const i = this.next; this.next = (i + 1) % this.n; this.p.set([at.x, at.y, at.z], i * 3); this.v.set([v.x, v.y, v.z], i * 3);
    this.life[i] = this.full[i] = life * (0.7 + Math.random() * 0.6); this.size[i] = size; this.grow[i] = size * (1.5 + Math.random()); this.a[i * 2 + 1] = Math.random(); this.mesh.setColorAt(i, c);
  }
  step(dt: number, time: number) {
    this.mesh.material.uniforms.uTime!.value = time; let live = 0, changed = false;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i]! <= 0) { if (this.a[i * 2]! !== 0) { this.a[i * 2] = 0; this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.m); changed = true; } continue; }
      live++; changed = true; this.life[i]! -= dt; const k = Math.max(0, this.life[i]! / this.full[i]!), age = 1 - k;
      for (let d = 0; d < 3; d++) { this.p[i * 3 + d]! += this.v[i * 3 + d]! * dt; this.v[i * 3 + d]! *= Math.exp(-1.4 * dt); }
      this.v[i * 3 + 1]! += 1.6 * dt;
      const s = this.size[i]! + this.grow[i]! * (1 - (1 - age) ** 2); this.a[i * 2] = Math.min(1, age * 8) * k ** 1.3 * 0.62;
      this.m.makeScale(s, s, s).setPosition(this.p[i * 3]!, this.p[i * 3 + 1]!, this.p[i * 3 + 2]!); this.mesh.setMatrixAt(i, this.m);
    }
    this.live = live; this.mesh.visible = live > 0;
    if (changed) { this.mesh.instanceMatrix.needsUpdate = true; (this.mesh.geometry.getAttribute("aA") as THREE.InstancedBufferAttribute).needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}

/** Hot sparks, stretched along the way they fly: white, then the molten colour, then dark; they fall and bounce once. */
export class Embers {
  mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private n: number; private next = 0; private p: Float32Array; private v: Float32Array; private life: Float32Array; private full: Float32Array; private size: Float32Array; private vel: Float32Array; private heat: Float32Array; private m = new THREE.Matrix4(); live = 0;
  constructor(n = 320) {
    this.n = n; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.full = new Float32Array(n).fill(1); this.size = new Float32Array(n); this.vel = new Float32Array(n * 3); this.heat = new Float32Array(n);
    const geo = new THREE.PlaneGeometry(2, 2);
    geo.setAttribute("aVel", new THREE.InstancedBufferAttribute(this.vel, 3)); geo.setAttribute("aHeat", new THREE.InstancedBufferAttribute(this.heat, 1));
    this.mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ ...ADD, uniforms: { uMolten: { value: new THREE.Color("#ffb347") }, uHot: { value: new THREE.Color("#fff6d0") }, uBody: { value: new THREE.Color("#1fd65a") } },
      vertexShader: `attribute vec3 aVel; attribute float aHeat; varying vec2 vU; varying float vH;
        void main(){ vU=position.xy; vH=aHeat; float s=length(instanceMatrix[0].xyz); vec4 c=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.); vec3 v=(modelViewMatrix*vec4(aVel,0.)).xyz; vec2 d=v.xy; float l=length(d); vec2 a=l>1e-3?d/l:vec2(1.,0.); vec2 b=vec2(-a.y,a.x);
          float stretch=1.+min(l*.045,5.); c.xy+=a*position.x*s*stretch+b*position.y*s; gl_Position=projectionMatrix*c; }`,
      fragmentShader: `varying vec2 vU; varying float vH; uniform vec3 uMolten,uHot,uBody; void main(){ float r=length(vU); if(r>1.) discard; float a=exp(-r*r*3.5); vec3 c=mix(mix(uBody*.6,uMolten,smoothstep(.1,.5,vH)),uHot,smoothstep(.6,1.,vH)); gl_FragColor=vec4(c*a*(.4+1.6*vH),0.);
          #include <colorspace_fragment>
        }` }), n);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.mesh.name = "doom_embers";
    this.m.makeScale(0, 0, 0); for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, this.m);
  }
  colours(body: THREE.Color, molten: string, hot: string) { const u = this.mesh.material.uniforms; (u.uBody!.value as THREE.Color).copy(body); (u.uMolten!.value as THREE.Color).set(molten); (u.uHot!.value as THREE.Color).set(hot); }
  throw(at: THREE.Vector3, v: THREE.Vector3, size: number, life = 0.9) { const i = this.next; this.next = (i + 1) % this.n; this.p.set([at.x, at.y, at.z], i * 3); this.v.set([v.x, v.y, v.z], i * 3); this.life[i] = this.full[i] = life * (0.5 + Math.random()); this.size[i] = size * (0.5 + Math.random()); }
  step(dt: number, solid: (x: number, y: number, z: number) => boolean) {
    let live = 0, changed = false;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i]! <= 0) { if (this.heat[i]! !== 0) { this.heat[i] = 0; this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.m); changed = true; } continue; }
      live++; changed = true; this.life[i]! -= dt; const k = Math.max(0, this.life[i]! / this.full[i]!);
      this.v[i * 3 + 1]! -= 14 * dt; for (let d = 0; d < 3; d++) this.v[i * 3 + d]! *= Math.exp(-0.9 * dt);
      const nx = this.p[i * 3]! + this.v[i * 3]! * dt, ny = this.p[i * 3 + 1]! + this.v[i * 3 + 1]! * dt, nz = this.p[i * 3 + 2]! + this.v[i * 3 + 2]! * dt;
      if (this.v[i * 3 + 1]! < 0 && solid(Math.floor(nx), Math.floor(ny), Math.floor(nz))) { this.v[i * 3 + 1] = -this.v[i * 3 + 1]! * 0.35; this.v[i * 3]! *= 0.5; this.v[i * 3 + 2]! *= 0.5; this.life[i] = Math.min(this.life[i]!, 0.35); }
      else { this.p[i * 3] = nx; this.p[i * 3 + 1] = ny; this.p[i * 3 + 2] = nz; }
      this.heat[i] = k; this.vel.set([this.v[i * 3]!, this.v[i * 3 + 1]!, this.v[i * 3 + 2]!], i * 3);
      const s = this.size[i]! * (0.4 + 0.6 * k); this.m.makeScale(s, s, s).setPosition(this.p[i * 3]!, this.p[i * 3 + 1]!, this.p[i * 3 + 2]!); this.mesh.setMatrixAt(i, this.m);
    }
    this.live = live; this.mesh.visible = live > 0;
    if (changed) { this.mesh.instanceMatrix.needsUpdate = true; const g = this.mesh.geometry; (g.getAttribute("aVel") as THREE.InstancedBufferAttribute).needsUpdate = true; (g.getAttribute("aHeat") as THREE.InstancedBufferAttribute).needsUpdate = true; }
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}

/** A flat ring of light that runs out over the ground from a blow. */
export class Rings {
  readonly group = new THREE.Group(); private live: { mesh: THREE.Mesh<THREE.RingGeometry, THREE.ShaderMaterial>; t: number; size: number }[] = [];
  private body = new THREE.Color("#1fd65a"); private hot = new THREE.Color("#f4ffe0");
  colours(body: THREE.Color, hot: THREE.Color) { this.body.copy(body); this.hot.copy(hot); }
  ring(at: THREE.Vector3, size: number) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.55, 1, 48, 1), new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: { uK: { value: 0 }, uBody: { value: this.body.clone() }, uHot: { value: this.hot.clone() } },
      vertexShader: `varying vec2 vU; void main(){ vU=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vU; uniform float uK; uniform vec3 uBody,uHot; void main(){ float r=length(vU); float band=exp(-pow((r-.86)/.1,2.)); float k=1.-uK; gl_FragColor=vec4(mix(uBody,uHot,band*k)*band*k*k*1.6,0.);
          #include <colorspace_fragment>
        }` }));
    mesh.rotation.x = -Math.PI / 2; mesh.position.copy(at); mesh.frustumCulled = false; mesh.renderOrder = 4; this.group.add(mesh); this.live.push({ mesh, t: 0, size });
  }
  step(dt: number) {
    for (const r of [...this.live]) {
      r.t += dt / 0.7; if (r.t >= 1) { r.mesh.removeFromParent(); r.mesh.geometry.dispose(); r.mesh.material.dispose(); this.live.splice(this.live.indexOf(r), 1); continue; }
      const out = 1 - (1 - r.t) ** 3; r.mesh.scale.setScalar(0.3 + r.size * out); r.mesh.material.uniforms.uK!.value = r.t;
    }
  }
  get count() { return this.live.length; }
  dispose() { for (const r of this.live) { r.mesh.geometry.dispose(); r.mesh.material.dispose(); } this.group.removeFromParent(); }
}

/** Blocks cut either side of the beam's line: the ravine's width and, since C131, a wall's and a tree's too. */
export const cutHalf = (f: Feel, d: Dials) => Math.max(0, Math.round(f.width * Math.min(1.6, 0.6 + 0.4 * d.ruin)));

type Touched = { at: V3; dist: number; kind: string; face?: V3 };
/** What a beam needs of Play's blocks. */
export type BeamBlocks = { index: RendBlocks["index"]; breakAt: RendBlocks["breakAt"]; solid(w: World, x: number, y: number, z: number): boolean; target(w: World, eye: THREE.Vector3, dir: THREE.Vector3, reach?: number): Touched | null };
const EARTH = /^(minecraft:)?(grass(_block)?|(coarse_)?dirt|podzol|mud|(red_)?sand|gravel|clay|stone|solid|block)$/;
/** The land itself (the ravine's work), not a wall, a tree or a placed block. */
export const isEarth = (kind: string, y: number, top: number) => y < top && EARTH.test(kind);

/**
 * ☄️ C131DOOMBEAM (J, 16 Dec 2026: "dooms beam doesnt destroy things on contact fast enough like the ravine instant
 * destruction is displayed"): the beam as a blade. `aim` each frame: every line between the last aim and this one, at most
 * a block apart at its far end, so a sweep leaves one cut with nothing skipped. `run` breaks all each line touches, at
 * once and right through, `half` blocks either side. Past the frame's budget the lines wait for the next frame, none lost.
 * No chance in it: the same aims cut the same blocks for every player.
 */
export class BeamCut {
  readonly lines: { from: THREE.Vector3; dir: THREE.Vector3; far: number }[] = [];
  private was: { from: THREE.Vector3; dir: THREE.Vector3 } | null = null;
  private ahead = 0;
  /** The beam is off, or a new shot: the next aim starts a cut of its own. */
  rest() { this.was = null; }
  /** Reads what the world draws along the beam, one spot a call (trees far off are only solid once read). */
  look(b: BeamBlocks, root: THREE.Object3D | null, from: THREE.Vector3, dir: THREE.Vector3, far: number) {
    const n = Math.max(1, Math.ceil(far / 16)); this.ahead = (this.ahead + 1) % n;
    b.index(root, from.clone().addScaledVector(dir, this.ahead * 16));
  }
  aim(from: THREE.Vector3, dir: THREE.Vector3, far: number) {
    const a = this.was, end = from.clone().addScaledVector(dir, far), gap = a ? Math.max(a.from.distanceTo(from), a.from.clone().addScaledVector(a.dir, far).distanceTo(end)) : 0, n = Math.max(1, Math.min(240, Math.ceil(gap)));
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      this.lines.push({ from: a ? a.from.clone().lerp(from, k) : from.clone(), dir: a && i < n ? a.dir.clone().lerp(dir, k).normalize() : dir.clone(), far });
    }
    this.was = { from: from.clone(), dir: dir.clone() };
  }
  /**
   * `cell` breaks one block (true: it broke). `land`: what to do with a touched block: "go" (burst it and carry on through),
   * "once" (burst it, stop) or "leave" (stop: the ravine takes it). `last`: this line is where the beam is now.
   */
  run(b: BeamBlocks, w: World, half: number, budget: number, cell: (at: V3) => boolean, land: (t: Touched, dir: THREE.Vector3, last: boolean) => "go" | "once" | "leave", layers = 8) {
    let broke = 0;
    const r = half + 0.51, R = Math.ceil(r) + 1, off = new THREE.Vector3();
    while (this.lines.length && broke < budget) {
      const l = this.lines[0]!, last = this.lines.length === 1;
      let deep = 0, plants = 0, through = true;
      while (deep < layers) {
        if (broke >= budget) { through = false; break; }
        const t = b.target(w, l.from, l.dir, l.far); if (!t || t.dist > l.far) break;
        if (t.kind === "plant") { if (++plants > 24) break; b.breakAt(w, t.at, "plant"); continue; }
        const how = land(t, l.dir, last); if (how === "leave") break;
        deep++;
        const cx = Math.floor(t.at[0]), cy = Math.floor(t.at[1]), cz = Math.floor(t.at[2]);
        if (cell([cx, cy, cz])) broke++;
        for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) for (let z = -R; z <= R; z++) {
          off.set(x, y, z); /* round the touched block, not the line: always the whole width, wherever in the block the light lands */ const along = off.dot(l.dir);
          if (along < -0.8 || along > 1.01 || off.addScaledVector(l.dir, -along).length() > r) continue;
          if (cell([cx + x, cy + y, cz + z])) broke++;
        }
        if (how === "once" || b.solid(w, cx, cy, cz)) break; // it holds (your own footing, a model): the light stops there
      }
      if (through) this.lines.shift();
    }
    return broke;
  }
}

type Column = { x: number; z: number; y: number; top: number; floor: number; least: number; due: number; through: boolean };
const K = (x: number, y: number, z: number) => `${x},${y},${z}`;
const SIDES: V3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

/**
 * The cutter. `hit` each time the beam is on the ground: the line from the last spot to this one is cut, width blocks
 * either side across it, each column down to a cave (past `least`) or `depth`; the split runs `ahead` blocks on,
 * shallower as it goes. Cut stone glows. Blocks left hanging fall; the lips crumble in after it, for a while. Walls and
 * trees are BeamCut's: `burst` breaks what it hands over.
 */
export class Rift {
  private cols: Column[] = []; private planned = new Set<string>(); private loose: { k: string; at: V3; due: number; force: boolean }[] = []; private looseSet = new Set<string>();
  private last: { x: number; z: number; y: number; t: number } | null = null;
  cut = 0; fell = 0; time = 0; /** the deepest a ravine column has gone below the ground it was cut from */ deep = 0; /** where the newest cut is (the cut light sits there) */ readonly glowAt = new THREE.Vector3(); glowUntil = 0;
  private fx: { pieces: Pieces; smoke: Smoke; embers: Embers; molten: Molten };
  constructor(fx: { pieces: Pieces; smoke: Smoke; embers: Embers; molten: Molten }) { this.fx = fx; }

  /** The ground at `at` (a block), the beam going `dir`; `feet` is your own spot, never cut away under you. */
  hit(at: V3, dir: THREE.Vector3, f: Feel, d: Dials, feet: THREE.Vector3) {
    const t = this.time, ruin = d.ruin; if (ruin <= 0.01 || f.depth <= 0) return;
    const fx = Math.floor(at[0]), fz = Math.floor(at[2]), top = Math.floor(at[1]);
    let flat = new THREE.Vector2(dir.x, dir.z); if (flat.lengthSq() < 1e-4) flat.set(1, 0); flat = flat.normalize();
    const across = new THREE.Vector2(-flat.y, flat.x), w = cutHalf(f, d), depth = Math.max(3, Math.round(f.depth * ruin)), least = Math.min(depth, Math.round(f.least * Math.min(1.4, ruin)));
    /* the line from the last spot (if the beam was dragged), so a fast sweep leaves no gaps */
    const from = this.last && t - this.last.t < 0.35 && Math.hypot(this.last.x - fx, this.last.z - fz) < 24 ? this.last : null;
    const steps = from ? Math.max(1, Math.ceil(Math.hypot(fx - from.x, fz - from.z))) : 0;
    for (let i = 0; i <= steps; i++) {
      const k = steps ? i / steps : 1, cx = from ? from.x + (fx - from.x) * k : fx, cz = from ? from.z + (fz - from.z) * k : fz, cy = from ? Math.round(from.y + (top - from.y) * k) : top;
      for (let o = -w; o <= w; o++) this.plan(Math.round(cx + across.x * o), Math.round(cz + across.y * o), cy, depth, least, t, feet);
    }
    /* the split runs on ahead of the beam, narrowing and shallowing */
    for (let i = 1; i <= Math.round(f.ahead * Math.min(1.5, ruin)); i++) {
      const k = i / (f.ahead + 1), cx = Math.round(fx + flat.x * i), cz = Math.round(fz + flat.y * i), dd = Math.max(2, Math.round(depth * (1 - k * 0.85)));
      this.plan(cx, cz, top + 1, dd, Math.min(dd, least), t + i * 0.045, feet);
      if (w > 0 && i < f.ahead * 0.5) for (const o of [-1, 1]) this.plan(Math.round(cx + across.x * o), Math.round(cz + across.y * o), top + 1, Math.round(dd * 0.6), 1, t + i * 0.06, feet);
    }
    this.last = { x: fx, z: fz, y: top, t };
  }
  /** One block the beam touched, gone now (BeamCut finds them). */
  burst(c: V3, b: RendBlocks, w: World, f: Feel, feet: THREE.Vector3) { return this.breakOne(c, b, w, f, feet, 0.4); }
  /** A round hole of radius r (the sphere and the burst land). */
  crater(at: THREE.Vector3, r: number, feet: THREE.Vector3, b: RendBlocks, w: World, f: Feel) {
    const R = Math.ceil(r), o = [at.x, at.y, at.z].map(Math.floor) as V3;
    const cells: { c: V3; d: number }[] = [];
    for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) for (let z = -R; z <= R; z++) { const c: V3 = [o[0] + x, o[1] + y, o[2] + z], d = Math.hypot(c[0] + 0.5 - at.x, (c[1] + 0.5 - at.y) * 1.3, c[2] + 0.5 - at.z); if (d <= r * (0.85 + Math.random() * 0.25)) cells.push({ c, d }); }
    cells.sort((a, b2) => a.d - b2.d);
    for (const { c, d } of cells) this.breakOne(c, b, w, f, feet, 1.4 - d / r, at);
  }

  private plan(x: number, z: number, y: number, depth: number, least: number, due: number, feet: THREE.Vector3) {
    if (Math.hypot(x + 0.5 - feet.x, z + 0.5 - feet.z) < 1.15) return;
    const k = `${x},${z}`; if (this.planned.has(k)) return; this.planned.add(k);
    this.cols.push({ x, z, y: y + 3, top: y, floor: y - depth, least: y - least, due, through: false });
  }

  /** Breaks one cell, with its chips, smoke and glow. `blast` > 0 throws its chips out from `from` (craters). */
  private breakOne(c: V3, b: RendBlocks, w: World, f: Feel, feet: THREE.Vector3, blast = 0, from?: THREE.Vector3) {
    const [x, y, z] = c;
    if (!b.solid(w, x, y, z)) return false;
    if (Math.hypot(x + 0.5 - feet.x, z + 0.5 - feet.z) < 1.05 && y < feet.y && y >= feet.y - 2) return false; // never the ground under your feet
    const colour = b.colourAt(w, x, y, z);
    b.breakAt(w, c, "block", true); if (b.solid(w, x, y, z)) return false; /* a block model of the scene's: not ours to break */ this.cut++; this.fx.molten.drop(x, y, z);
    const mid = new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5), open = !b.solid(w, x, y + 1, z);
    /* chips: most from the surface, thrown up and out */
    const n = (open ? f.chips : f.chips * 0.25) * (blast > 0 ? 1.4 : 1);
    for (let i = 0; i < Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); i++) {
      const v = from ? mid.clone().sub(from).normalize().multiplyScalar(5 + Math.random() * 9 * Math.max(0.3, blast)).add(new THREE.Vector3(0, 4 + Math.random() * 6, 0)) : new THREE.Vector3((Math.random() - 0.5) * 7, 6 + Math.random() * 9, (Math.random() - 0.5) * 7);
      this.fx.pieces.throw(mid, v, 0.12 + Math.random() ** 2 * 0.32, colour.clone().offsetHSL(0, 0, (Math.random() - 0.5) * 0.08), 2.4 + Math.random() * 2);
    }
    if (open && Math.random() < f.smoke * 0.35) this.fx.smoke.puff(mid.clone().add(new THREE.Vector3(0, 0.5, 0)), new THREE.Vector3((Math.random() - 0.5) * 1.5, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 1.5), 0.55 + Math.random() * 0.5, colour.clone().lerp(new THREE.Color(f.soot), 0.7));
    if (Math.random() < f.embers * 0.12) this.fx.embers.throw(mid, new THREE.Vector3((Math.random() - 0.5) * 9, 5 + Math.random() * 10, (Math.random() - 0.5) * 9), 0.05, 0.8);
    /* what is left round the hole glows, and is looked at again: does it still hold? */
    for (const [dx, dy, dz] of SIDES) {
      const nx = x + dx, ny = y + dy, nz = z + dz;
      if (b.solid(w, nx, ny, nz)) this.fx.molten.heat(nx, ny, nz, this.time + Math.random() * 0.08, f.cool * (0.7 + Math.random() * 0.6));
    }
    for (let dy = 0; dy <= 3; dy++) for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]] as const) this.check([x + dx, y + dy, z + dz], this.time + 0.05 + dy * 0.03);
    this.glowAt.copy(mid); this.glowUntil = this.time + 0.6;
    return true;
  }
  private check(at: V3, due: number, force = false) { const k = K(...at); if (this.looseSet.has(k)) return; this.looseSet.add(k); this.loose.push({ k, at, due, force }); }

  /** One frame: columns go down, loose blocks are looked at and fall. Returns true while it still has work. */
  step(dt: number, b: RendBlocks, w: World, f: Feel, d: Dials, feet: THREE.Vector3, root: THREE.Object3D | null) {
    const t = (this.time += dt);
    let budget = Math.max(12, Math.round(f.rate * Math.max(0.3, d.ruin) * dt));
    if (this.cols.length) b.index(root, new THREE.Vector3(this.cols[0]!.x, this.cols[0]!.y, this.cols[0]!.z));
    for (let i = 0; i < this.cols.length && budget > 0; i++) {
      const c = this.cols[i]!; if (c.due > t) continue;
      /* a column cuts a few cells a frame, so the split opens downward as you watch, fast */
      for (let n = 0; n < 4 && budget > 0 && c.y >= c.floor && !c.through; n++, c.y--) {
        const solid = b.solid(w, c.x, c.y, c.z);
        if (solid) { if (this.breakOne([c.x, c.y, c.z], b, w, f, feet)) this.deep = Math.max(this.deep, c.top - c.y); budget--; }
        else if (c.y < c.least) { c.through = true; /* into a cave: open its roof one more */ if (b.solid(w, c.x, c.y - 1, c.z)) this.fx.molten.heat(c.x, c.y - 1, c.z, t, f.cool); }
      }
      if (c.y < c.floor || c.through) {
        /* the bottom of the cut glows hottest, and the lips may crumble in later */
        if (b.solid(w, c.x, c.y, c.z)) this.fx.molten.heat(c.x, c.y, c.z, t, f.cool * 1.3);
        if (Math.random() < f.crumble * d.ruin) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { if (b.solid(w, c.x + dx, c.top, c.z + dz) && Math.random() < 0.5) { for (let y = c.top + 3; y >= c.top - 3; y--) if (b.solid(w, c.x + dx, y, c.z + dz)) { this.check([c.x + dx, y, c.z + dz], t + 0.4 + Math.random() * 2.6, true); if (Math.random() < 0.5) this.check([c.x + dx, y - 1, c.z + dz], t + 1 + Math.random() * 2.5, true); break; } } }
        this.cols.splice(i--, 1); this.planned.delete(`${c.x},${c.z}`);
      }
    }
    /* loose blocks: nothing under them and at most one beside them holding on: they fall, and what sat on them is next */
    let looked = 0;
    for (let i = 0; i < this.loose.length && looked < 90; i++) {
      const l = this.loose[i]!; if (l.due > t) continue; looked++;
      this.loose.splice(i--, 1); this.looseSet.delete(l.k);
      const [x, y, z] = l.at; if (!b.solid(w, x, y, z)) continue;
      if (Math.hypot(x + 0.5 - feet.x, z + 0.5 - feet.z) < 1.05 && y < feet.y) continue;
      const below = b.solid(w, x, y - 1, z), held = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => b.solid(w, x + dx!, y, z + dz!)).length;
      if (!l.force && (below || held >= 2)) continue;
      /* a lip that crumbles must face the cut: open on one side at least */
      if (l.force && held >= 4) continue;
      const colour = b.colourAt(w, x, y, z);
      b.breakAt(w, l.at, "block", true); this.fx.molten.drop(x, y, z); this.fell++;
      this.fx.pieces.throw(new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5), new THREE.Vector3((Math.random() - 0.5) * 0.6, -0.5, (Math.random() - 0.5) * 0.6), 0.98, colour, 8, true);
      this.check([x, y + 1, z], t + 0.06);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) this.check([x + dx, y, z + dz], t + 0.1 + Math.random() * 0.2);
    }
    return this.cols.length > 0 || this.loose.length > 0;
  }
  /** A whole block landed: it breaks into chips and dust where it hit. */
  landed(p: { p: THREE.Vector3; v: THREE.Vector3; c: THREE.Color }) {
    const at = p.p, speed = Math.min(1, Math.abs(p.v.y) / 18);
    for (let i = 0; i < 7; i++) this.fx.pieces.throw(at, new THREE.Vector3((Math.random() - 0.5) * 6, 2 + Math.random() * 5 * (0.4 + speed), (Math.random() - 0.5) * 6), 0.14 + Math.random() * 0.26, p.c.clone().offsetHSL(0, 0, (Math.random() - 0.5) * 0.1), 2 + Math.random() * 2);
    this.fx.smoke.puff(at.clone().add(new THREE.Vector3(0, 0.2, 0)), new THREE.Vector3(0, 0.8, 0), 0.8, p.c.clone().lerp(new THREE.Color("#6b6257"), 0.5), 1.8);
  }
  get busy() { return this.cols.length + this.loose.length; }
}
