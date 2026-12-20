export function workspaceMouse(button: number, gun: boolean, distance: number) {
  if (button === 2) return "pan";
  if (button !== 0) return "ignore";
  return gun && distance <= 4 ? "tune" : "orbit";
}
