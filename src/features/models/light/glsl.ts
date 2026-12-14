/**
 * 💎 LIGHTLAB: the light workshop's drawing programs (WebGL2, GLSL 3). Every ray goes through the block world itself
 * (a 3D picture of which block fills which metre), after a short look at what is already on the screen, so bodies,
 * guns and leaves that are not blocks count too. One ray or two a dot a frame, gathered over many frames and smoothed
 * along surfaces (SVGF's shape: gather, then widening passes that stop at edges).
 */
export const VERT = /* glsl */ `out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Where dots are in the world, and the random numbers. `G` holds: normal (packed), distance ahead, roughness. */
const BASE = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D; precision highp usampler3D; precision highp sampler2DArray;
in vec2 vUv; out vec4 o;
uniform sampler2D G; uniform sampler2D prevG; uniform sampler2D prevCol;
uniform mat4 cam; uniform vec2 tanHalf; uniform mat4 prevView; uniform vec2 prevTan; uniform float frame; uniform vec2 gRes;
const float PI = 3.14159265;
vec3 unoct(vec2 e) { vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y)); float t = max(-n.z, 0.0); n.xy -= t * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0); return normalize(n); }
vec3 rayOf(vec2 uv) { vec2 c = (uv * 2.0 - 1.0) * tanHalf; return mat3(cam) * vec3(c, -1.0); }
vec3 posOf(vec2 uv, float z) { return cam[3].xyz + rayOf(uv) * z; }
bool toPrev(vec3 p, out vec2 uv, out float z) { vec3 v = (prevView * vec4(p, 1.0)).xyz; z = -v.z; uv = v.xy / max(z, 1e-4) / prevTan * 0.5 + 0.5; return z > 0.02 && uv.x > 0.0 && uv.y > 0.0 && uv.x < 1.0 && uv.y < 1.0; }
uvec3 seed;
void seedIt(float salt) { seed = uvec3(uvec2(gl_FragCoord.xy), uint(frame) * 7u + uint(salt)); }
vec3 rnd3() { seed = seed * 1664525u + 1013904223u; seed.x += seed.y * seed.z; seed.y += seed.z * seed.x; seed.z += seed.x * seed.y; seed ^= seed >> 16u; seed.x += seed.y * seed.z; seed.y += seed.z * seed.x; seed.z += seed.x * seed.y; return vec3(seed) / 4294967295.0; }
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
void basis(vec3 n, out vec3 t, out vec3 b) { float s = n.z >= 0.0 ? 1.0 : -1.0, a = -1.0 / (s + n.z), c = n.x * n.y * a; t = vec3(1.0 + s * n.x * n.x * a, s * c, -s * n.x); b = vec3(c, s + n.y * n.y * a, -n.y); }
/* the face's own direction, from the four dots round it (the packed one carries the picture's bumps too) */
vec3 faceOf(vec2 uv, float z, vec3 p, vec3 n) {
  vec2 d = 1.0 / gRes;
  float l = texture(G, uv - vec2(d.x, 0.0)).z, r = texture(G, uv + vec2(d.x, 0.0)).z, u = texture(G, uv + vec2(0.0, d.y)).z, w = texture(G, uv - vec2(0.0, d.y)).z;
  vec3 dx = abs(l - z) < abs(r - z) ? p - posOf(uv - vec2(d.x, 0.0), l) : posOf(uv + vec2(d.x, 0.0), r) - p;
  vec3 dy = abs(w - z) < abs(u - z) ? p - posOf(uv - vec2(0.0, d.y), w) : posOf(uv + vec2(0.0, d.y), u) - p;
  vec3 f = cross(dx, dy); float k = length(f); if (k < 1e-12) return n; f /= k; if (dot(f, n) < 0.0) f = -f; return dot(f, n) > 0.35 ? f : n;
}
`;

/** The block world: `vox` one number a block, `brick` 1 where a 4 × 4 × 4 piece has anything, `pal` what each number is. */
const WORLD = /* glsl */ `
uniform usampler3D vox; uniform usampler3D brick; uniform sampler2D pal; uniform vec3 voxMin; uniform vec3 voxDim;
uniform sampler2DArray tiles;
uniform vec3 skyTop; uniform vec3 skyLow; uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 sunRad; uniform float skyGain; uniform float lampsOn;
struct Hit { float t; vec3 n; int id; };
bool trace(vec3 ro, vec3 rd, float tmax, int steps, out Hit h) {
  h.t = tmax; h.n = vec3(0.0); h.id = 0;
  vec3 p0 = ro - voxMin; rd = mix(rd, vec3(1e-5), vec3(lessThan(abs(rd), vec3(1e-5)))); vec3 inv = 1.0 / rd, up = step(vec3(0.0), rd);
  float t = 0.0; vec3 n = vec3(0.0);
  vec3 a = -p0 * inv, b = (voxDim - p0) * inv, lo = min(a, b), hi = max(a, b);
  float ti = max(max(lo.x, lo.y), lo.z), to = min(min(hi.x, hi.y), hi.z);
  if (ti > to || to < 0.0) return false;
  t = max(0.0, ti);
  for (int i = 0; i < steps; i++) {
    vec3 p = p0 + rd * (t + 2e-4); ivec3 c = ivec3(floor(p));
    if (t > tmax || any(lessThan(c, ivec3(0))) || any(greaterThanEqual(c, ivec3(voxDim)))) return false;
    float s = 1.0;
    if (texelFetch(brick, c >> 2, 0).r == 0u) s = 4.0;
    else {
      int id = int(texelFetch(vox, c, 0).r);
      if (id > 0 && i > 0) {
        /* leaves let some rays through */
        if (texelFetch(pal, ivec2(id, 0), 0).a < 0.5 || rnd3().x > 0.45) { h.t = t; h.n = n; h.id = id; return true; }
      }
    }
    vec3 ex = (floor(p / s) * s + s * up - p0) * inv;
    float m = min(ex.x, min(ex.y, ex.z));
    n = -sign(rd) * vec3(m == ex.x, m == ex.y, m == ex.z);
    t = max(t + 1e-4, m);
  }
  return false;
}
int blockOf(vec3 p) { ivec3 c = ivec3(floor(p - voxMin)); if (any(lessThan(c, ivec3(0))) || any(greaterThanEqual(c, ivec3(voxDim)))) return 0; return int(texelFetch(vox, c, 0).r); }
vec3 sky(vec3 d) {
  float u = clamp(d.y, -1.0, 1.0);
  vec3 c = mix(skyLow, skyTop, pow(max(u, 0.0), 0.55));
  c = mix(c, skyLow * vec3(0.42, 0.4, 0.36), smoothstep(0.02, -0.25, u));
  float s = max(dot(d, sunDir), 0.0);
  return (c + sunCol * (pow(s, 8.0) * 0.18 + pow(s, 64.0) * 0.45)) * skyGain;
}
/* a spot on a block's own picture */
vec3 paint(int id, vec3 p, vec3 n, out vec3 glow) {
  vec4 a = texelFetch(pal, ivec2(id, 0), 0), e = texelFetch(pal, ivec2(id, 1), 0), k = texelFetch(pal, ivec2(id, 2), 0);
  vec2 uv = abs(n.x) > 0.5 ? p.zy : abs(n.y) > 0.5 ? p.xz : p.xy; vec3 c = a.rgb; glow = e.rgb;
  if (k.x > -0.5) { vec4 t = texture(tiles, vec3(fract(uv), k.x)); c = t.rgb; glow *= t.a; }
  else { vec2 q = floor(fract(uv) * 16.0); c *= 0.86 + 0.28 * fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
  return c;
}
/* the light coming back from a block that a ray met: what was drawn there a moment ago when it is on the screen (so light
   goes on bouncing), else worked out: the sun if it reaches it, a part of the sky, its own glow */
vec3 lightAt(vec3 p, Hit h, bool direct) {
  vec3 glow, c = paint(h.id, p - h.n * 0.01, h.n, glow);
  bool lamp = lum(glow) > 0.02;
  if (lamp && lampsOn > 0.5 && !direct) return vec3(0.0);
  vec2 uv; float z;
  if (!lamp && toPrev(p + h.n * 0.01, uv, z)) { float g = texture(prevG, uv).z; if (abs(g - z) < 0.02 * z + 0.03) return min(texture(prevCol, uv).rgb, vec3(10.0)); }
  float nl = dot(h.n, sunDir); vec3 l = sky(normalize(h.n + vec3(0.0, 0.35, 0.0))) * 0.42;
  Hit s; if (nl > 0.0 && !trace(p + h.n * 0.01, sunDir, 90.0, 48, s)) l += sunRad * nl;
  return c * l + glow;
}
/* a short look along the ray at what is on the screen: bodies, guns, leaves, the small things that are not blocks */
bool near(vec3 p, vec3 d, float len, int steps, float jit, out vec3 col) {
  col = vec3(0.0); vec3 v = (prevView * vec4(p, 1.0)).xyz;
  for (int i = 1; i <= steps; i++) {
    float k = (float(i) - jit) / float(steps); vec3 q = p + d * len * k * k; vec2 uv; float z;
    if (!toPrev(q, uv, z)) return false;
    float g = texture(prevG, uv).z, over = z - g;
    if (g > 0.0 && over > 0.012 * z + 0.01 && over < 0.25 + 0.04 * z) {
      if (lampsOn > 0.5) { int id = blockOf(q + d * 0.15); if (id > 0 && lum(texelFetch(pal, ivec2(id, 1), 0).rgb) > 0.02) return true; }
      col = min(texture(prevCol, uv).rgb, vec3(10.0)); return true;
    }
  }
  return false;
}
`;

/** Light from all round: the sky, and what bounces off every block (each dot: `rays` directions, more toward straight out). */
export const DIFFUSE = BASE + WORLD + /* glsl */ `
uniform int rays; uniform int reach; uniform float nearOn;
void main() {
  vec4 g = texture(G, vUv); if (g.z <= 0.0) { o = vec4(0.0); return; }
  seedIt(1.0); vec3 n = unoct(g.xy), p = posOf(vUv, g.z), f = faceOf(vUv, g.z, p, n), t, b; basis(n, t, b);
  vec3 s = p + f * (0.012 + 0.0015 * g.z), sum = vec3(0.0); float far = 0.0;
  for (int i = 0; i < rays; i++) {
    vec3 r = rnd3(); float a = r.x * 6.2831853, q = sqrt(r.y); vec3 d = normalize(t * cos(a) * q + b * sin(a) * q + n * sqrt(max(0.0, 1.0 - r.y)));
    float under = dot(d, f); if (under < 0.02) d = normalize(d + f * (0.04 - 2.0 * min(under, 0.0)));
    vec3 c; Hit h;
    if (nearOn > 0.5 && near(s, d, 1.6, 8, r.z, c)) { far += 0.5; }
    else if (trace(s, d, 80.0, reach, h)) { c = lightAt(s + d * h.t, h, false); far += min(h.t, 16.0); }
    else { c = sky(d); far += 16.0; }
    sum += min(c, vec3(8.0));
  }
  sum /= float(rays);
  o = vec4(sum, far / float(rays));
}`;

/** The lamps and the lava, each with a real shadow. */
export const LAMPS = BASE + WORLD + /* glsl */ `
uniform sampler2D lamps; uniform int lampN;
/* the lamps and the lava: of eight picked at random, one is kept by how much it would give here (resampling), and one
   ray asks whether it is seen */
vec3 fromLamps(vec3 p, vec3 n) {
  float sum = 0.0, keep = 0.0; int y = -1;
  for (int i = 0; i < 8; i++) {
    vec3 r = rnd3(); int k = min(lampN - 1, int(r.x * float(lampN)));
    vec4 a = texelFetch(lamps, ivec2(k, 0), 0), b = texelFetch(lamps, ivec2(k, 1), 0); vec3 d = a.xyz - p; float q = max(dot(d, d), 0.3);
    float w = lum(b.rgb) * a.w * a.w * clamp(dot(n, d) / sqrt(q) + a.w / sqrt(q), 0.0, 1.0) / q;
    sum += w; if (w > 0.0 && r.y * sum < w) { y = k; keep = w; }
  }
  if (y < 0) return vec3(0.0);
  vec4 a = texelFetch(lamps, ivec2(y, 0), 0), b = texelFetch(lamps, ivec2(y, 1), 0); vec3 r = rnd3(), side = sign(p - a.xyz), f, at; float h = a.w;
  if (r.z < 0.3333) { f = vec3(side.x, 0.0, 0.0); at = vec3(side.x * h, (r.xy * 2.0 - 1.0) * h); } else if (r.z < 0.6667) { f = vec3(0.0, side.y, 0.0); at = vec3((r.x * 2.0 - 1.0) * h, side.y * h, (r.y * 2.0 - 1.0) * h); } else { f = vec3(0.0, 0.0, side.z); at = vec3((r.xy * 2.0 - 1.0) * h, side.z * h); }
  vec3 to = a.xyz + at + f * 0.012 - p; float d2 = dot(to, to), d = sqrt(d2); to /= d;
  float c = max(dot(n, to), 0.0) * max(dot(f, -to), 0.0); if (c <= 0.0) return vec3(0.0);
  Hit s; if (trace(p, to, d - 0.02, 64, s)) return vec3(0.0);
  return b.rgb * c * 3.0 * 4.0 * h * h / max(d2, 0.05) * (sum * float(lampN) / (8.0 * max(keep, 1e-9)) / float(lampN)) * float(lampN) / PI;
}
void main() {
  vec4 g = texture(G, vUv); if (g.z <= 0.0 || lampN < 1) { o = vec4(0.0, 0.0, 0.0, 1.0); return; }
  seedIt(3.0); vec3 n = unoct(g.xy), p = posOf(vUv, g.z), f = faceOf(vUv, g.z, p, n), s = p + f * (0.012 + 0.0015 * g.z);
  o = vec4(min((fromLamps(s, n) + fromLamps(s, n)) * 0.5, vec3(24.0)), 1.0);
}`;

/** Reflections: the direction a surface this rough sends the eye (GGX, visible normals), one ray. */
export const SPECULAR = BASE + WORLD + /* glsl */ `
uniform int reach;
void main() {
  vec4 g = texture(G, vUv); if (g.z <= 0.0 || g.w > 0.72) { o = vec4(0.0, 0.0, 0.0, -1.0); return; }
  seedIt(5.0); vec3 n = unoct(g.xy), p = posOf(vUv, g.z), f = faceOf(vUv, g.z, p, n), v = normalize(cam[3].xyz - p), t, b; basis(n, t, b);
  float a = max(g.w * g.w, 0.0004); vec3 r = rnd3(); vec3 ve = vec3(dot(v, t), dot(v, b), max(dot(v, n), 0.02));
  vec3 vh = normalize(vec3(a * ve.xy, ve.z)); float q = dot(vh.xy, vh.xy); vec3 t1 = q > 1e-7 ? vec3(-vh.y, vh.x, 0.0) / sqrt(q) : vec3(1.0, 0.0, 0.0), t2 = cross(vh, t1);
  float rr = sqrt(r.x * 0.92), ph = 6.2831853 * r.y, x = rr * cos(ph), y = rr * sin(ph), k = 0.5 * (1.0 + vh.z); y = (1.0 - k) * sqrt(max(0.0, 1.0 - x * x)) + k * y;
  vec3 nh = x * t1 + y * t2 + sqrt(max(0.0, 1.0 - x * x - y * y)) * vh; vec3 hh = normalize(vec3(a * nh.xy, max(nh.z, 1e-4)));
  vec3 m = t * hh.x + b * hh.y + n * hh.z, d = reflect(-v, m); float under = dot(d, f); if (under < 0.01) d = normalize(d + f * (0.02 - 2.0 * min(under, 0.0)));
  vec3 s = p + f * (0.012 + 0.0015 * g.z), c; Hit h; float far = 40.0;
  if (near(s, d, 3.0, 14, r.z, c)) far = 1.0;
  else if (trace(s, d, 110.0, reach, h)) { c = lightAt(s + d * h.t, h, true); far = h.t; }
  else { c = sky(d); float sun = smoothstep(0.9985, 0.9992, dot(d, sunDir)); c += sunRad * sun * 3.0; }
  o = vec4(min(c, vec3(12.0)), far);
}`;

/** Does the sun reach this dot: one ray to somewhere on its face, so a shadow is sharp at the foot and soft far off. */
export const SUNRAY = BASE + WORLD + /* glsl */ `
uniform int reach; uniform float sunSize;
void main() {
  vec4 g = texture(G, vUv); if (g.z <= 0.0) { o = vec4(1.0); return; }
  seedIt(9.0); vec3 n = unoct(g.xy), p = posOf(vUv, g.z), f = faceOf(vUv, g.z, p, n), t, b; if (dot(f, sunDir) <= 0.0) { o = vec4(0.0, 0.0, 0.0, 1.0); return; }
  basis(sunDir, t, b); vec3 r = rnd3(); float a = r.x * 6.2831853, q = sqrt(r.y) * sunSize; vec3 d = normalize(sunDir + (t * cos(a) + b * sin(a)) * q);
  Hit h; float s = trace(p + f * (0.012 + 0.0015 * g.z), d, 110.0, reach, h) ? 0.0 : 1.0; o = vec4(s, s, s, 1.0);
}`;

/** This frame's few rays joined to the frames before, where the same spot was on the screen then. */
export const GATHER = BASE + /* glsl */ `
uniform sampler2D cur; uniform sampler2D hist; uniform vec2 res; uniform float longest; uniform float mirror;
void main() {
  vec4 c = texture(cur, vUv), g = texture(G, vUv); if (g.z <= 0.0) { o = vec4(c.rgb, 0.0); return; }
  if (mirror > 0.5 && c.a < 0.0) { o = vec4(0.0, 0.0, 0.0, 0.0); return; }
  vec3 n = unoct(g.xy), p = posOf(vUv, g.z); vec2 uv; float z; vec4 sum = vec4(0.0); float w = 0.0;
  /* in a mirror the picture moves as if it were behind the surface by how far its ray went */
  vec3 q = p; if (mirror > 0.5 && g.w < 0.25) q = p + normalize(p - cam[3].xyz) * c.a * (1.0 - g.w * 4.0);
  vec2 uvP; float zP; bool ok = toPrev(p, uvP, zP); uv = uvP; if (mirror > 0.5 && g.w < 0.25) { float zz; toPrev(q, uv, zz); }
  if (ok) {
    vec2 at = uv * res - 0.5, f = fract(at); ivec2 b = ivec2(floor(at));
    for (int i = 0; i < 4; i++) {
      ivec2 d = ivec2(i & 1, i >> 1), k = b + d; if (any(lessThan(k, ivec2(0))) || any(greaterThanEqual(k, ivec2(res)))) continue;
      vec2 m = mix(1.0 - f, f, vec2(d)); vec4 pg = texture(prevG, (vec2(k) + 0.5) / res);
      float e = m.x * m.y * step(abs(pg.z - zP), 0.03 * zP + 0.04) * step(0.8, dot(unoct(pg.xy), n)); sum += texelFetch(hist, k, 0) * e; w += e;
    }
  }
  if (w < 0.02) { o = vec4(c.rgb, 1.0); return; }
  sum /= w; float most = mirror > 0.5 ? mix(6.0, longest, clamp(g.w * 3.0, 0.0, 1.0)) : longest, k = min(sum.a, most) + 1.0;
  o = vec4(mix(sum.rgb, c.rgb, 1.0 / k), k);
}`;

/** One smoothing pass: a 3 × 3 at wider and wider steps, stopping at edges, bumps and jumps in light. */
export const SMOOTH = BASE + /* glsl */ `
uniform sampler2D cur; uniform vec2 res; uniform float wide; uniform float mirror; uniform float calm;
void main() {
  vec4 c = texture(cur, vUv), g = texture(G, vUv); if (g.z <= 0.0 || c.a <= 0.0) { o = c; return; }
  if (mirror > 0.5 && g.w < 0.06) { o = c; return; }
  vec3 n = unoct(g.xy), p = posOf(vUv, g.z); float l = lum(c.rgb), young = 1.0 / sqrt(c.a), tight = (calm + 1.6 * young) * (l + 0.06), w = 1.0; vec3 sum = c.rgb;
  float s = wide * (mirror > 0.5 ? clamp(g.w * 2.5, 0.2, 1.0) : 1.0); vec2 one = 1.0 / res;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    if (x == 0 && y == 0) continue;
    vec2 uv = vUv + vec2(x, y) * one * s; if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) continue;
    vec4 q = texture(cur, uv), h = texture(G, uv); if (h.z <= 0.0 || q.a <= 0.0) continue;
    float e = (x == 0 || y == 0) ? 0.6 : 0.36;
    e *= pow(max(dot(unoct(h.xy), n), 0.0), 48.0) * exp(-abs(dot(posOf(uv, h.z) - p, n)) / (0.01 + 0.004 * g.z)) * exp(-abs(lum(q.rgb) - l) / tight);
    if (mirror > 0.5) e *= exp(-abs(h.w - g.w) * 12.0);
    sum += q.rgb * e; w += e;
  }
  o = vec4(sum / w, c.a);
}`;

/** The sun's light caught in the air: along the eye's line, is each spot lit? Half size. */
export const SHAFTS = BASE + WORLD + /* glsl */ `
uniform float thick;
void main() {
  seedIt(13.0); float z = texture(G, vUv).z, far = z > 0.0 ? min(z, 56.0) : 56.0; vec3 d = rayOf(vUv); float l = length(d), jit = rnd3().x, sum = 0.0;
  for (int i = 0; i < 10; i++) { float k = (float(i) + jit) / 10.0; Hit h; if (!trace(cam[3].xyz + d * far * k, sunDir, 70.0, 36, h)) sum += 1.0; }
  float c = dot(normalize(d), sunDir), ph = 0.05 + 0.8 * pow(max(c, 0.0), 5.0) + 1.8 * pow(max(c, 0.0), 40.0);
  o = vec4(sunRad * sum / 10.0 * far * l * thick * ph, 1.0);
}`;
/** …laid over the picture, smoothed (only the side of the split that has it). */
export const SHAFTS_ON = BASE + /* glsl */ `
uniform sampler2D cur; uniform vec2 res; uniform float from; uniform float to;
void main() {
  if (gl_FragCoord.x < from || gl_FragCoord.x > to) discard;
  float z = texture(G, vUv).z; vec3 s = vec3(0.0); float w = 0.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 uv = vUv + vec2(x, y) / res; float h = texture(G, uv).z; float e = exp(-abs(h - z) / (0.3 + 0.1 * z)) + 1e-3; s += texture(cur, uv).rgb * e; w += e; }
  o = vec4(s / w, 0.0);
}`;

export const COPY = /* glsl */ `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D cur; void main() { o = vec4(min(max(texture(cur, vUv).rgb, vec3(0.0)), vec3(30.0)), 1.0); }`;

/** What is round a spot, for metal in the hand and on the bench: the block world seen from there, all directions. */
export const PROBE_VERT = /* glsl */ `out vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
export const PROBE = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D; precision highp usampler3D; precision highp sampler2DArray;
in vec3 vDir; out vec4 o; uniform vec3 eye; uniform float frame;
uvec3 seed; vec3 rnd3() { seed = seed * 1664525u + 1013904223u; seed.x += seed.y * seed.z; seed.y += seed.z * seed.x; seed.z += seed.x * seed.y; seed ^= seed >> 16u; return vec3(seed) / 4294967295.0; }
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
const float PI = 3.14159265;
uniform sampler2D prevG; uniform sampler2D prevCol;
bool toPrev(vec3 p, out vec2 uv, out float z) { return false; }
#define prevView mat4(1.0)
` + WORLD + /* glsl */ `
void main() {
  seed = uvec3(uvec2(gl_FragCoord.xy), 3u); vec3 d = normalize(vDir); Hit h;
  if (trace(eye, d, 80.0, 96, h)) o = vec4(min(lightAt(eye + d * h.t, h, true), vec3(12.0)), 1.0);
  else o = vec4(sky(d) + sunRad * 2.0 * smoothstep(0.985, 0.995, dot(d, sunDir)), 1.0);
}`;
