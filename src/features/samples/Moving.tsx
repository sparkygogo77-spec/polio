"use client";
import * as React from "react";
import { Key, PIC, RATIO, Row, SANS, Slide, fill, picBox } from "./ui";

export function Gif() {
  const [go, setGo] = React.useState(true);
  return (<>
    <div style={picBox}><img src={go ? "/samples/crawl.gif" : "/samples/night.webp"} alt="The spider walking from its cave to the middle tower at night" style={fill} /></div>
    <Row><Key onClick={() => setGo((g) => !g)}>{go ? "Stop" : "Play"}</Key></Row>
  </>);
}

export const Video = () => <video src="/samples/descent.webm" controls loop muted playsInline preload="metadata" aria-label="From the village down to the cave as night falls" style={{ width: "100%", borderRadius: 8, display: "block", background: "#05070f" }} />;

const VERT = "attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}";
const FRAG = `precision mediump float;varying vec2 v;uniform sampler2D t;uniform vec2 m;uniform float s,r,a;
void main(){vec3 c=texture2D(t,vec2(v.x,1.-v.y)).rgb;vec2 d=(v-m)*vec2(a,1.);
float f=1.+.07*sin(s*9.)+.05*sin(s*23.);float l=exp(-dot(d,d)/(r*r*f));
vec3 dark=c*vec3(.07,.10,.22);gl_FragColor=vec4(dark+c*vec3(1.45,1.02,.6)*l,1.);}`;
/** The torch: a small shader over the picture. Draws only while the pointer is on it, or when something changed. */
export function Effect() {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const [size, setSize] = React.useState(22);
  const sizeRef = React.useRef(size);
  const draw = React.useRef<() => void>(() => {});
  const [bad, setBad] = React.useState(false);
  React.useEffect(() => {
    const c = ref.current!, g = c.getContext("webgl", { preserveDrawingBuffer: true });
    if (!g) { setBad(true); return; }
    const pr = g.createProgram()!;
    for (const [k, src] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]] as const) { const s = g.createShader(k)!; g.shaderSource(s, src); g.compileShader(s); g.attachShader(pr, s); }
    g.linkProgram(pr);
    if (!g.getProgramParameter(pr, g.LINK_STATUS)) { setBad(true); return; }
    g.useProgram(pr);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    const p = g.getAttribLocation(pr, "p"); g.enableVertexAttribArray(p); g.vertexAttribPointer(p, 2, g.FLOAT, false, 0, 0);
    const u = (n: string) => g.getUniformLocation(pr, n), at = { x: 0.49, y: 0.34 };
    let raf = 0, over = false, ready = false;
    const paint = () => { if (!ready) return; g.uniform2f(u("m"), at.x, at.y); g.uniform1f(u("s"), performance.now() / 1000); g.uniform1f(u("r"), sizeRef.current / 100); g.uniform1f(u("a"), RATIO); g.drawArrays(g.TRIANGLES, 0, 3); };
    const loop = () => { paint(); raf = over ? requestAnimationFrame(loop) : 0; };
    draw.current = paint;
    const img = new Image();
    img.onload = () => {
      g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, img);
      for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); ready = true; paint();
    };
    img.src = PIC;
    const move = (e: PointerEvent) => { const b = c.getBoundingClientRect(); at.x = (e.clientX - b.left) / b.width; at.y = 1 - (e.clientY - b.top) / b.height; over = true; if (!raf) raf = requestAnimationFrame(loop); };
    const leave = () => { over = false; };
    c.addEventListener("pointermove", move); c.addEventListener("pointerleave", leave);
    return () => { cancelAnimationFrame(raf); img.onload = null; draw.current = () => {}; c.removeEventListener("pointermove", move); c.removeEventListener("pointerleave", leave); };
  }, []);
  React.useEffect(() => { sizeRef.current = size; draw.current(); }, [size]);
  if (bad) return <p style={{ font: `600 13px ${SANS}` }}>This browser will not draw the light here.</p>;
  return (<>
    <div style={picBox}><canvas ref={ref} width={900} height={Math.round(900 / RATIO)} aria-label="The picture in the dark, lit by a torch at the pointer" style={{ ...fill, cursor: "none" }} /></div>
    <Slide label="Torch" value={size} min={8} max={60} set={setSize} />
  </>);
}
