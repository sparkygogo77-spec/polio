import * as THREE from "three";
import { DSR50 } from "../../play/rifleDefaults";

/** The other rifles whose scope is a hollow tube: aimed with no lens, the tube's inside filled nine tenths of the screen (FABLEGUNS).
 *  Some of their models have no scope at all: only one that was found on the model (`optic`) opens the lens. */
const TUBE = /awm|barrett|ballista/i;

export function throughScope(name: string, aim: number, load: number, scope: boolean, optic = false) {
  if (!scope || !Number.isFinite(aim) || !Number.isFinite(load)) return false;
  const a = Math.min(1, Math.max(0, aim)), l = Math.min(1, Math.max(0, load));
  return a * (1 - l) >= .85 && (DSR50.test(name) || (optic && TUBE.test(name)));
}

/** Replace the hand pass at eye relief. The world is already zoomed.
 * Work in viewport pixels so the lens stays round in inset cameras too. */
export class ScopeLens {
  private scene = new THREE.Scene();
  private camera = new THREE.Camera();
  private size = new THREE.Vector2();
  private viewport = new THREE.Vector4();
  private mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { size: { value: this.size } },
    transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `
      varying vec2 p;
      uniform vec2 size;
      void main() {
        p = position.xy * size * .5;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      uniform vec2 size;
      void main() {
        float radius = max(1., min(size.x, size.y) * .44);
        float r = length(p) / radius;
        float edge = smoothstep(.80, 1., r);
        float line = min(abs(p.x), abs(p.y));
        float width = max(.65, radius * .002) * (r > .64 ? 3. : 1.);
        float crosshair = (1. - smoothstep(width - .5, width + .5, line)) * step(r, 1.);
        float rim = 1. - smoothstep(.003, .009, abs(r - 1.02));
        gl_FragColor = vec4(vec3(.018 + .14 * rim), max(edge, crosshair));
      }`,
  }));
  constructor() {
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }
  render(renderer: THREE.WebGLRenderer) {
    const viewport = renderer.getViewport(this.viewport);
    if (!(viewport.z > 0 && viewport.w > 0)) return; // a collapsed panel has nothing to draw on
    this.size.set(viewport.z, viewport.w);
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    try { renderer.render(this.scene, this.camera); }
    finally { renderer.autoClear = auto; }
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
