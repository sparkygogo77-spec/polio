import * as THREE from "three";
import { DSR50 } from "../../play/rifleDefaults";

export function throughScope(name: string, aim: number, load: number, scope: boolean) {
  return scope && DSR50.test(name) && aim * (1 - load) >= .85;
}

/** Replace the hand pass at eye relief. The world is already zoomed.
 * Work in viewport pixels so the lens stays round in inset cameras too. */
export class ScopeLens {
  private scene = new THREE.Scene();
  private camera = new THREE.Camera();
  private size = new THREE.Vector2();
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
        float radius = min(size.x, size.y) * .44;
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
    const viewport = renderer.getViewport(new THREE.Vector4());
    this.size.set(viewport.z, viewport.w);
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    try { renderer.render(this.scene, this.camera); }
    finally { renderer.autoClear = auto; }
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
