/**
 * 🖍 MARKNOTES (J, 13 Dec 2026 23:28: "the selction box you use for new should be what my selection outline looks like when
 * i slect things with a very minor glint so i can still see the texture very accurately when customizing"): the one look of
 * a selection: the round's "New" skin (sandrounds/stand.ts), see-through cyan and stronger at the rim, lighter over the
 * face of the thing, with a thin glint that crosses it now and then. The thing's own material is never changed.
 */
import * as THREE from "three";

export const SELECT_COLOUR = 0x46e0ff;
export const SKIN_NAME = "__sandselect";
/** The most blocks a skin draws one by one; more than that and it is the thing's box. */
export const SKIN_CELLS = 4000;

export function selectSkin(colour: number = SELECT_COLOUR): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { t: { value: 0 }, k: { value: 1 }, c: { value: new THREE.Color(colour) } },
    vertexShader: `varying vec3 vN; varying vec3 vP;
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
void main() {
  #include <beginnormal_vertex>
  #include <morphinstance_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  #ifdef USE_INSTANCING
    transformed = (instanceMatrix * vec4(transformed, 1.)).xyz;
  #endif
  vec4 p = modelViewMatrix * vec4(transformed, 1.);
  vec3 n = normalMatrix * objectNormal;
  float nLen = length(n);
  vN = nLen > 1e-5 ? n / nLen : vec3(0., 0., 1.);
  vP = p.xyz;
  gl_Position = projectionMatrix * p;
}`,
    /* the face stays near clear (.13), the rim reads as the outline; the glint is a thin band, at most .14 */
    fragmentShader: `uniform float t; uniform float k; uniform vec3 c; varying vec3 vN; varying vec3 vP;
void main() {
  float nLen = length(vN), pLen = length(vP);
  vec3 nn = nLen > 1e-5 ? vN / nLen : vec3(0., 0., 1.);
  vec3 vp = pLen > 1e-5 ? (-vP) / pLen : vec3(0., 0., 1.);
  float rim = 1. - abs(dot(nn, vp));
  float at = fract((vP.x + vP.y) / max(.6, -vP.z * .55) - t * .22);
  float glint = smoothstep(.94, .97, at) * (1. - smoothstep(.97, 1., at));
  gl_FragColor = vec4(mix(c, vec3(1.), glint * .6), (.13 + .5 * rim * rim + .14 * glint) * k);
}`,
  });
  m.name = "select_skin";
  return m;
}

/** A skin over each of an object's meshes, riding on it (its bones and morphs too). The pointer never meets it. */
export function wearSkin(o: THREE.Object3D, mat: THREE.ShaderMaterial): THREE.Mesh[] {
  const on: THREE.Mesh[] = [];
  o.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh && m.geometry && m.geometry.getAttribute("normal") && !(m as unknown as THREE.InstancedMesh).isInstancedMesh && x.name !== SKIN_NAME && !x.name.startsWith("__")) on.push(m); });
  return on.map((m) => {
    const sk = m as THREE.SkinnedMesh;
    const s = sk.isSkinnedMesh ? new THREE.SkinnedMesh(m.geometry, mat) : new THREE.Mesh(m.geometry, mat);
    if (sk.isSkinnedMesh) (s as unknown as THREE.SkinnedMesh).bind(sk.skeleton, sk.bindMatrix);
    if (m.morphTargetInfluences) s.morphTargetInfluences = m.morphTargetInfluences;
    s.name = SKIN_NAME; s.raycast = () => {}; s.renderOrder = 997; s.frustumCulled = m.frustumCulled;
    s.onBeforeRender = () => { mat.uniforms.t!.value = performance.now() / 1000; };
    m.add(s);
    return s;
  });
}

/** What was picked, skinned for as long as its mark lives: the object itself, its blocks, or (neither known) its box. `off` ends it. */
export function pickSkin(p: { box: THREE.Box3; obj?: THREE.Object3D | null; cells?: readonly (readonly number[])[] }): THREE.Group {
  const g = new THREE.Group(), mat = selectSkin();
  g.name = "__mark3d-pick";
  const tick = () => { mat.uniforms.t!.value = performance.now() / 1000; };
  let worn: THREE.Mesh[] = [];
  if (p.obj) worn = wearSkin(p.obj, mat);
  else if (p.cells?.length && p.cells.length <= SKIN_CELLS) {
    const b = new THREE.InstancedMesh(new THREE.BoxGeometry(1.01, 1.01, 1.01), mat, p.cells.length), m = new THREE.Matrix4();
    p.cells.forEach((c, i) => b.setMatrixAt(i, m.makeTranslation(c[0]! + 0.5, c[1]! + 0.5, c[2]! + 0.5)));
    b.frustumCulled = false; b.raycast = () => {}; b.onBeforeRender = tick;
    g.add(b);
  } else {
    const s = p.box.getSize(new THREE.Vector3()), b = new THREE.Mesh(new THREE.BoxGeometry(Math.max(s.x, 1e-3) * 1.01, Math.max(s.y, 1e-3) * 1.01, Math.max(s.z, 1e-3) * 1.01), mat);
    p.box.getCenter(b.position); b.raycast = () => {}; b.onBeforeRender = tick;
    g.add(b);
  }
  g.userData.skin = mat;
  g.userData.off = () => { for (const s of worn) s.removeFromParent(); worn = []; mat.dispose(); };
  return g;
}
