// Match both the review label and the file name used by the hotbar.
export const AN94 = /an[ _-]?94/i;
export const DSR50 = /dsr[ _-]?50/i;

export function rifleDefaults(name: string) {
  if (AN94.test(name)) return { rounds: 30, rate: 600 };
  if (DSR50.test(name)) return { rounds: 5, rate: 60 };
  return undefined;
}
