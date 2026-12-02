/**
 * 🌳 BIOMES: drive a headless vanilla Minecraft server (the real game, J's 26.3 jar from the Loom cache) to look at a
 * seed and pre-generate an area. Its own folder (never J's saves); offline, on a spare port, nobody joins.
 *
 *   node world/biomes/server.mjs probe <dir> <seed>               → /locate of every biome group + structures (JSON)
 *   node world/biomes/server.mjs pregen <dir> <seed> <x0> <z0> <size>  → forceloads that square chunk batch by batch
 *
 * `<dir>` holds server.jar and eula.txt (J accepts the EULA himself). Java: env JAVA (default J's JDK 25).
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const JAVA = process.env.JAVA ?? "C:/Users/Josh/Documents/LanternLive/_jdk/jdk-25.0.4.1+1/bin/java.exe";

export const BIOMES = ["jungle", "desert", "savanna", "taiga", "snowy_plains", "swamp", "plains", "forest", "birch_forest", "windswept_hills", "stony_peaks", "jagged_peaks", "beach", "ocean", "deep_ocean", "warm_ocean", "lukewarm_ocean", "dripstone_caves", "lush_caves", "mangrove_swamp", "bamboo_jungle", "meadow", "cherry_grove", "badlands", "mushroom_fields"];
export const STRUCTS = ["village_desert", "village_plains", "village_savanna", "village_taiga", "village_snowy", "shipwreck", "jungle_pyramid", "desert_pyramid", "swamp_hut", "ocean_ruin_warm"];

function start(dir, seed, level) {
  fs.writeFileSync(path.join(dir, "server.properties"), [
    `level-seed=${seed}`, `level-name=${level}`, "online-mode=false", "server-port=25597", "enable-query=false", "enable-rcon=false",
    "view-distance=4", "simulation-distance=4", "spawn-protection=0", "max-players=1", "motd=polio-biomes", "sync-chunk-writes=false", "level-type=minecraft\\:normal", "generate-structures=true",
  ].join("\n"));
  const p = spawn(JAVA, ["-Xmx3G", "-jar", "server.jar", "--nogui"], { cwd: dir, stdio: ["pipe", "pipe", "pipe"] });
  let buf = "";
  const waiters = [];
  const feed = (d) => {
    const s = d.toString();
    buf += s;
    process.stderr.write(s.split("\n").filter((l) => /ERROR|Done|Preparing|locate|nearest|Could not|Exception/i.test(l)).map((l) => l + "\n").join(""));
    for (const w of [...waiters]) { const m = buf.match(w.re); if (m) { waiters.splice(waiters.indexOf(w), 1); buf = buf.slice(m.index + m[0].length); w.res(m); } }
  };
  p.stdout.on("data", feed); p.stderr.on("data", feed);
  const wait = (re, ms = 600000) => new Promise((res, rej) => { const w = { re, res }; waiters.push(w); setTimeout(() => { const i = waiters.indexOf(w); if (i >= 0) { waiters.splice(i, 1); rej(new Error(`timeout ${re}`)); } }, ms); const m = buf.match(re); if (m) { waiters.splice(waiters.indexOf(w), 1); buf = buf.slice(m.index + m[0].length); res(m); } });
  const cmd = (c) => { buf = ""; p.stdin.write(c + "\n"); };
  const stop = async () => { cmd("save-all flush"); await wait(/Saved the game|ThreadedAnvilChunkStorage|All dimensions are saved/i, 300000).catch(() => {}); cmd("stop"); await new Promise((r) => p.on("exit", r)); };
  return { p, wait, cmd, stop };
}

async function probe(dir, seed) {
  const s = start(dir, seed, `probe_${seed}`);
  await s.wait(/Done \(/);
  const out = { seed: String(seed), biomes: {}, structures: {} };
  for (const b of BIOMES) {
    s.cmd(`locate biome minecraft:${b}`);
    const m = await s.wait(/(nearest minecraft:\S+ is at \[(-?\d+), [^,]+, (-?\d+)\] \((\d+) blocks away\)|Could not find[^\n]*)/, 120000).catch(() => null);
    out.biomes[b] = m && m[2] ? [+m[2], +m[3], +m[4]] : null;
  }
  for (const t of STRUCTS) {
    s.cmd(`locate structure minecraft:${t}`);
    const m = await s.wait(/(nearest minecraft:\S+ is at \[(-?\d+), [^,]+, (-?\d+)\] \((\d+) blocks away\)|Could not find[^\n]*)/, 120000).catch(() => null);
    out.structures[t] = m && m[2] ? [+m[2], +m[3], +m[4]] : null;
  }
  await s.stop();
  return out;
}

async function pregen(dir, seed, x0, z0, size) {
  const s = start(dir, seed, `seed_${seed}`);
  await s.wait(/Done \(/);
  const c0x = Math.floor(x0 / 16), c0z = Math.floor(z0 / 16), n = Math.ceil(size / 16);
  const B = 16;
  let done = 0;
  for (let bz = 0; bz < n; bz += B) for (let bx = 0; bx < n; bx += B) {
    const ax = (c0x + bx) * 16, az = (c0z + bz) * 16, ex = (c0x + Math.min(n, bx + B)) * 16 - 1, ez = (c0z + Math.min(n, bz + B)) * 16 - 1;
    s.cmd(`forceload add ${ax} ${az} ${ex} ${ez}`);
    await s.wait(/(Marked|Chunk|chunks)[^\n]*/i, 60000).catch(() => {});
    /* wait until every corner of the batch is loaded (fully generated) */
    for (const [qx, qz] of [[ax, az], [ex, az], [ax, ez], [ex, ez], [(ax + ex) >> 1, (az + ez) >> 1]]) {
      for (let tries = 0; tries < 240; tries++) {
        s.cmd(`execute if loaded ${qx} 0 ${qz} run say LOADED_${qx}_${qz}`);
        const ok = await s.wait(new RegExp(`LOADED_${qx}_${qz}|Test failed|failed`), 5000).then((m) => /LOADED/.test(m[0])).catch(() => false);
        if (ok) break;
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
    s.cmd(`forceload remove ${ax} ${az} ${ex} ${ez}`);
    done += 1;
    console.error(`batch ${done}/${Math.ceil(n / B) ** 2} done`);
  }
  await s.stop();
}

const [mode, dir, seed, ...rest] = process.argv.slice(2);
if (mode === "probe") console.log(JSON.stringify(await probe(dir, seed)));
else if (mode === "pregen") await pregen(dir, seed, +rest[0], +rest[1], +rest[2]);
