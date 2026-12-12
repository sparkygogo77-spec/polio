/** 📈 TOKENRISE2, kept by 📈 USAGELIVE: a chat's memory and CPU in plain words, pure. */

/** One kind of job a chat started, as the Helper's live read gives it (GET /lanes/load). */
export interface LoadPart { kind: string; n: number; mb: number }

/** "0.4 % of this PC", "12 % of this PC". */
export function cpuWords(cpu: number | null | undefined): string {
  if (cpu == null) return "not measured yet";
  return `${cpu < 10 ? (Math.round(cpu * 10) / 10).toString() : Math.round(cpu)} % of this PC`;
}

/** "640 MB", "1.4 GB". */
export function memWords(mb: number | null): string {
  if (mb === null) return "not running on this PC";
  return mb >= 1024 ? `${(mb / 1024).toFixed(mb >= 10240 ? 0 : 1)} GB` : `${Math.round(mb)} MB`;
}
