/** How far back a camera must stand to keep a box in view. No three or DOM, so tests can run it alone. */

type Vec3 = readonly [number, number, number];

const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec3): Vec3 => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

export interface BoxFit {
  /** Half the box's width, height and depth. */
  half: Vec3;
  /** From the middle of the box towards the camera. */
  dir: Vec3;
  /** The camera's vertical field of view in degrees, its width over height, and its zoom. */
  fovDeg: number;
  aspect: number;
  zoom: number;
  /** 1.1 leaves a tenth spare round the box. */
  margin?: number;
}

/** The shortest distance at which all eight corners are inside both the width and the height of the view. */
export function fitBoxDistance({ half, dir, fovDeg, aspect, zoom, margin = 1.1 }: BoxFit): number {
  const back = unit(dir);
  const side = unit(Math.abs(back[1]) > 0.999 ? [1, 0, 0] : cross([0, 1, 0], back));
  const up = cross(back, side);
  const tall = Math.tan((fovDeg * Math.PI) / 360) / zoom / margin;
  const wide = tall * aspect;
  let distance = 0;
  for (const x of [-half[0], half[0]]) {
    for (const y of [-half[1], half[1]]) {
      for (const z of [-half[2], half[2]]) {
        const corner: Vec3 = [x, y, z];
        const spread = Math.max(Math.abs(dot(corner, side)) / wide, Math.abs(dot(corner, up)) / tall);
        distance = Math.max(distance, spread + dot(corner, back));
      }
    }
  }
  return distance;
}

/** Pixels of the 3D view hidden under a drawer on each side. */
export interface DrawerCover {
  left: number;
  right: number;
}

/** With less than this left over, the drawer has the page and the body stays where it was. */
const LEAST_FREE_PX = 120;

/** How wide the part of the view is that no drawer lies over; all of it when hardly any would be left. */
export function freeWidth(width: number, { left, right }: DrawerCover): number {
  const free = width - left - right;
  return free >= LEAST_FREE_PX ? free : width;
}

/** The sideways `setViewOffset`, in pixels, that puts the middle of the picture in the middle of the free part. */
export function drawerShift(width: number, cover: DrawerCover): number {
  return freeWidth(width, cover) === width ? 0 : (cover.right - cover.left) / 2;
}
