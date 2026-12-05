/**
 * 🐾 GAITRESEARCH (J, 5 Dec: "fix animations based on research, like for the spider"): when a creature walks and when
 * it runs, and how fast its legs cycle, from the biomechanics of animals instead of one number for every body.
 * Import-free so node runs it (tests/gait-research.mjs).
 *
 * - Froude number Fr = v² / (g·L), L the leg length. Alexander & Jayes (1983) found animals of different sizes use
 *   alike gaits at equal Fr, and people and birds change from walking to running near Fr 0.5. It is a rule of thumb,
 *   not a law: it fails in reduced gravity (Fr 1.1 to 1.4 on the Moon) and cursorial and non-cursorial mammals differ.
 * - Stride frequency at equivalent speeds falls with body mass as roughly M^-0.15 to M^-0.21 (Heglund & Taylor 1988,
 *   J Exp Biol 138:301; the two exponents are as two secondary sources quote them, the paper itself not read here).
 *   The old pace used size^-0.25, steeper than either, so big bodies stepped too slowly.
 * Sources: pmc.ncbi.nlm.nih.gov/articles/PMC6224478, pmc.ncbi.nlm.nih.gov/articles/PMC1571302,
 * cob.silverchair.com/jeb/article-split/138/1/301/5532/Speed-Stride-Frequency-and-Energy-Cost-Per-Stride.
 */
/** Blocks are metres here, so a block per second squared is 9.81 for a creature drawn at real size. */
export const G = 9.81;
/** Walk to run, in Froude number (people, birds). */
export const RUN_FROUDE = 0.5;
/** Cadence against size: between Heglund & Taylor's two quoted exponents. */
export const CADENCE_EXPONENT = -0.18;

export const froude = (speed: number, leg: number, g = G): number => (speed * speed) / (g * Math.max(0.01, leg));

/** Walk or run for a body whose leg is `leg` long going `speed`. */
export const runs = (speed: number, leg: number, at = RUN_FROUDE): boolean => froude(Math.abs(speed), leg) > at;

/** The fastest a body walks before it must run: Fr = at, solved for speed. */
export const walkTop = (leg: number, at = RUN_FROUDE, g = G): number => Math.sqrt(at * g * Math.max(0.01, leg));
