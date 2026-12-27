/** Which way the wind pushes things on the map: x is east, z is south, and `fromDeg` is where the wind comes FROM. */
export function windToward(fromDeg: number): { dx: number; dz: number } {
  const toward = ((fromDeg + 180) * Math.PI) / 180;
  return { dx: Math.sin(toward), dz: -Math.cos(toward) };
}
