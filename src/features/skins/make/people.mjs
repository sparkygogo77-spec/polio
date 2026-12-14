#!/usr/bin/env node
/** 🎭 SKINFIT: writes `public/skins/steve.png` and `villager.png` from `people.ts` (run again after changing it). */
import sharp from "sharp";
import { PEOPLE, paintPerson } from "../people.ts";
for (const p of PEOPLE) await sharp(Buffer.from(paintPerson(p.id)), { raw: { width: 64, height: 64, channels: 4 } }).png({ compressionLevel: 9 }).toFile(new URL(`../../../../public/skins/${p.id}.png`, import.meta.url).pathname.replace(/^\/([A-Z]:)/i, "$1").replace(/%20/g, " "));
