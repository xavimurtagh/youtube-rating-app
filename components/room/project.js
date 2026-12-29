/** The size an element must have for `project` to lay it on four corners. */
export const PICTURE = { width: 640, height: 360 };

/** A CSS transform that lays a PICTURE-sized element on four corners. */
export function project([a, b, d, e]) {
  const { width: w, height: h } = PICTURE;
  const dx1 = b[0] - d[0];
  const dy1 = b[1] - d[1];
  const dx2 = e[0] - d[0];
  const dy2 = e[1] - d[1];
  const dx3 = a[0] - b[0] + d[0] - e[0];
  const dy3 = a[1] - b[1] + d[1] - e[1];
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / det;
  const k = (dx1 * dy3 - dx3 * dy1) / det;
  return `matrix3d(${(b[0] - a[0] + g * b[0]) / w},${(b[1] - a[1] + g * b[1]) / w},0,${g / w},${(e[0] - a[0] + k * e[0]) / h},${
    (e[1] - a[1] + k * e[1]) / h
  },0,${k / h},0,0,1,0,${a[0]},${a[1]},0,1)`;
}
