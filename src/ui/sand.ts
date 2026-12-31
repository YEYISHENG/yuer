// 三次贝塞尔，纵向控制点为 0、1、1、1。
export function fallProgress(time: number) {
  return 1 - (1 - Math.min(1, Math.max(0, time))) ** 3;
}
