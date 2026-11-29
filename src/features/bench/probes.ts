/**
 * 📊 BENCH (J, 25 Nov 2026): "a task manager like interface … a % of not only my resources being used
 * by what specifically is using my resources … a ring of the possible things it could be".
 *
 * Every measurement is one PROBE: a name, how to read it, its unit and its share (0 = calm, 1 = as bad
 * as it gets). The list below is the whole Bench: the rows, the ring and the "Most likely" line are all
 * drawn from it, so a later benchmark adds a probe here (and, when it needs a new number, a field on
 * `Snapshot`), never a new screen.
 *
 * Pure: no DOM, no React, no imports. `sample.ts` takes the snapshot; `tests/bench.mjs` reads this file as it is.
 */

/** One app on the PC as the Helper's `GET /bench` names it: sums only, never a pid, a path or a command line. */
export type PcApp = { name: string; count: number; cpu: number | null; memBytes: number; gpu: number | null };
/** The PC half, from the Polio Helper. */
export type PcNow = { at: number; cores: number; cpu: number | null; memTotal: number; memFree: number; apps: PcApp[];
  /** 📊 BENCH2: each Claude chat program with everything under it (chats.ts); null from a Helper older than BENCH2. */
  chats?: { chat: string | null; name: string; count: number; cpu: number | null; memBytes: number; gpu: number | null }[] | null };

/** What one look at the Builder and the PC found. A number the browser or the Helper can't give is null. */
export type Snapshot = {
  /** How long the look lasted, in ms. */
  windowMs: number;
  /** Frames drawn a second over the look, and the longest wait between two. */
  fps: number | null; worstGapMs: number | null;
  /** Milliseconds the page could not answer the hand (long tasks past their first 50 ms). */
  blockedMs: number | null;
  /** The Builder tab's own script memory. */
  heapUsed: number | null; heapLimit: number | null;
  /** Elements on the page, and parts on the board. */
  dom: number | null; parts: number | null;
  /** What was fetched in the last ten seconds. */
  netCount: number | null; netBytes: number | null;
  /** The PC, or null with no Helper (or one too old to have /bench). */
  pc: PcNow | null;
};

/** One line of the task-manager list. */
export type Row = { id: string; name: string; cpu: number | null; memBytes: number | null; gpu: number | null; note?: string; group: "builder" | "pc" };
export type Reading = {
  /** The number as J reads it: "24 frames a second". */
  text: string;
  /** 0 (calm) to 1 (this is the trouble). */
  share: number;
  /** The rows this probe adds to the list, if any. */
  rows?: Row[];
};
export type Probe = {
  id: string;
  /** The segment's name on the ring. */
  name: string;
  /** How the "Most likely slowing the Builder: …" line ends. */
  cause: (r: Reading) => string;
  unit: string;
  /** The segment's colour: one per cause, the same everywhere it shows. */
  colour: string;
  group: "builder" | "pc";
  /** How to read it; null when this browser or this PC can't say. */
  read: (s: Snapshot) => Reading | null;
};

/** `v` between `calm` (0) and `bad` (1); works either way round (a low frame rate is bad, a high RAM use is bad). */
export const pressure = (v: number, calm: number, bad: number): number => Math.min(1, Math.max(0, (v - calm) / (bad - calm)));

const GB = 2 ** 30, MB = 2 ** 20;
export const bytes = (n: number): string => (n >= GB ? `${(n / GB).toFixed(1)} GB` : n >= MB ? `${Math.round(n / MB)} MB` : `${Math.round(n / 1024)} KB`);
export const whole = (n: number): string => Math.round(n).toLocaleString("en-US");
const pct = (n: number): string => `${Math.round(n)}%`;
const frames = (n: number): string => (Math.round(n) === 1 ? "1 frame a second" : `${whole(n)} frames a second`);

/** The exe names that are a browser: the Builder is inside one of them. */
const BROWSER = /^(brave|chrome|msedge|firefox|opera|vivaldi|arc|safari|chromium)$/i;
const PLAIN: Record<string, string> = {
  brave: "Brave (your browser)", chrome: "Chrome (your browser)", msedge: "Edge (your browser)", firefox: "Firefox (your browser)",
  claude: "Claude", blender: "Blender", discord: "Discord", code: "VS Code", msmpeng: "Windows Defender", svchost: "Windows services",
  explorer: "Windows Explorer", dwm: "Windows desktop", "chrome-headless-shell": "Test browsers (chats' checks)", powershell: "PowerShell", msedgewebview2: "Edge WebView (inside apps)",
};
/** An app's plain name: the Helper's own words for node ("node: dev server") pass through. */
export const appName = (name: string): string => PLAIN[name.toLowerCase()] ?? name;
export const isBrowser = (name: string): boolean => BROWSER.test(name);

const others = (pc: PcNow) => pc.apps.filter((a) => !isBrowser(a.name));

export const PROBES: Probe[] = [
  {
    id: "frames", name: "Frames", unit: "frames a second", colour: "#ff4fa3", group: "builder",
    cause: (r) => `the board is drawing slowly (${r.text})`,
    read: (s) => (s.fps === null ? null : {
      text: `${frames(s.fps)}${s.worstGapMs !== null && s.worstGapMs > 100 ? `, longest stall ${whole(s.worstGapMs)} ms` : ""}`,
      share: pressure(s.fps, 55, 15),
    }),
  },
  {
    id: "busy", name: "Busy script", unit: "% of the time", colour: "#ff8a3d", group: "builder",
    cause: (r) => `the Builder's own script is busy (${r.text})`,
    read: (s) => {
      if (s.blockedMs === null || s.windowMs <= 0) return null;
      const p = (s.blockedMs / s.windowMs) * 100;
      return { text: `stuck ${pct(p)} of the time`, share: pressure(p, 2, 40) };
    },
  },
  {
    id: "parts", name: "Board parts", unit: "parts", colour: "#b46bff", group: "builder",
    cause: (r) => `the board is big (${r.text})`,
    read: (s) => (s.parts === null ? null : {
      text: `${whole(s.parts)} parts`, share: pressure(s.parts, 300, 3000),
      rows: [{ id: "board", group: "builder", name: `Board: ${whole(s.parts)} parts`, cpu: null, memBytes: null, gpu: null, note: s.dom === null ? undefined : `${whole(s.dom)} page elements` }],
    }),
  },
  {
    id: "dom", name: "Page size", unit: "elements", colour: "#6b8cff", group: "builder",
    cause: (r) => `the page holds a lot (${r.text})`,
    read: (s) => (s.dom === null ? null : { text: `${whole(s.dom)} elements`, share: pressure(s.dom, 3000, 30000) }),
  },
  {
    id: "heap", name: "Builder memory", unit: "MB", colour: "#33d6c5", group: "builder",
    cause: (r) => `the Builder tab is holding a lot of memory (${r.text})`,
    read: (s) => (s.heapUsed === null ? null : {
      text: bytes(s.heapUsed), share: s.heapLimit ? pressure(s.heapUsed / s.heapLimit, 0.25, 0.8) : pressure(s.heapUsed, 400 * MB, 2 * GB),
      rows: [{ id: "tab", group: "builder", name: "This tab: the Builder", cpu: null, memBytes: s.heapUsed, gpu: null, note: s.fps === null ? undefined : frames(s.fps) }],
    }),
  },
  {
    id: "net", name: "Network", unit: "KB in 10 s", colour: "#3db8ff", group: "builder",
    cause: (r) => `the Builder is still fetching (${r.text})`,
    read: (s) => (s.netBytes === null ? null : { text: `${bytes(s.netBytes)} in ${whole(s.netCount ?? 0)} fetches, last 10 s`, share: pressure(s.netBytes, 300 * 1024, 8 * MB) }),
  },
  {
    id: "ram", name: "RAM", unit: "% used", colour: "#ffd23d", group: "pc",
    cause: (r) => `your PC is nearly out of memory (${r.text})`,
    read: (s) => {
      if (!s.pc || !s.pc.memTotal) return null;
      const used = (1 - s.pc.memFree / s.pc.memTotal) * 100;
      return { text: `${pct(used)} used, ${bytes(s.pc.memFree)} free of ${bytes(s.pc.memTotal)}`, share: pressure(used, 65, 95) };
    },
  },
  {
    id: "cpu", name: "CPU", unit: "% used", colour: "#ff5a4f", group: "pc",
    cause: (r) => `your PC's processor is busy (${r.text})`,
    read: (s) => (s.pc?.cpu == null ? null : { text: `${pct(s.pc.cpu)} used`, share: pressure(s.pc.cpu, 35, 95) }),
  },
  {
    id: "apps", name: "Other apps", unit: "% of RAM", colour: "#5fe36a", group: "pc",
    cause: (r) => `other apps are taking the room (${r.text})`,
    read: (s) => {
      if (!s.pc || !s.pc.memTotal) return null;
      const rest = others(s.pc), mem = rest.reduce((n, a) => n + a.memBytes, 0), cpu = rest.reduce((n, a) => n + (a.cpu ?? 0), 0);
      const top = [...rest].sort((a, b) => b.memBytes - a.memBytes)[0];
      const p = (mem / s.pc.memTotal) * 100;
      return {
        text: top ? `${appName(top.name)} holds ${bytes(top.memBytes)}; all others ${pct(p)} of RAM` : `${pct(p)} of RAM`,
        share: Math.max(pressure(p, 35, 75), pressure(cpu, 30, 90)),
        rows: s.pc.apps.map((a) => ({ id: `app:${a.name}`, group: "pc" as const, name: a.count > 1 ? `${appName(a.name)} ×${a.count}` : appName(a.name), cpu: a.cpu, memBytes: a.memBytes, gpu: a.gpu })),
      };
    },
  },
];

export type Segment = { id: string; name: string; colour: string; text: string; share: number; /** Its part of the ring, 0–100; all of them add to 100. */ pct: number; lit: boolean };
export type Ring = { segments: Segment[]; top: Segment | null; line: string; rows: Row[]; /** Probes this browser or PC couldn't read. */ missing: string[] };

/** A share under this is "calm": nothing is lit and the line says so. */
export const CALM = 0.15;
/** Every segment keeps at least this much of the ring, so a calm cause is still a cause J can see. */
const FLOOR = 0.04;

/** The whole Bench from one snapshot: the ring's segments, the lit one, the line under it and the list's rows. */
export function ring(s: Snapshot, probes: Probe[] = PROBES): Ring {
  const read = probes.map((p) => ({ p, r: p.read(s) }));
  const got = read.filter((x): x is { p: Probe; r: Reading } => x.r !== null);
  const weight = got.map((x) => Math.max(FLOOR, x.r.share));
  const sum = weight.reduce((a, b) => a + b, 0) || 1;
  let best = -1;
  got.forEach((x, i) => { if (x.r.share >= CALM && (best < 0 || x.r.share > got[best]!.r.share)) best = i; });
  const segments = got.map((x, i) => ({ id: x.p.id, name: x.p.name, colour: x.p.colour, text: x.r.text, share: x.r.share, pct: (weight[i]! / sum) * 100, lit: i === best }));
  const top = best >= 0 ? segments[best]! : null;
  const line = !got.length ? "Nothing could be read yet."
    : top ? `Most likely slowing the Builder: ${got[best]!.p.cause(got[best]!.r)}.`
      : "Nothing stands out: the Builder has room.";
  const rows = got.flatMap((x) => x.r.rows ?? []);
  const builder = rows.filter((r) => r.group === "builder"), pc = rows.filter((r) => r.group === "pc").sort((a, b) => (b.memBytes ?? 0) - (a.memBytes ?? 0));
  return { segments, top, line, rows: [...builder, ...pc], missing: read.filter((x) => x.r === null).map((x) => x.p.name) };
}
