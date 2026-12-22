import type { Drill } from "./data.ts";
export const guides = ["thirds", "lanes"] as const;
export type Guide = (typeof guides)[number];
const L = 10,
  R = 290,
  T = 9,
  B = 141;

/** Helper lines for the pitch, tied to the markings that Field draws. */
export function guideLines(
  pitch: Drill["pitch"],
  which: readonly Guide[] = [],
) {
  const len = R - L,
    wide = B - T,
    /* The last third is 35 of the 52.5 metres of a half. */
    thirds =
      pitch === "half" ? [R - (len * 35) / 52.5] : [L + len / 3, R - len / 3],
    /* Lanes follow the edges of the penalty and goal areas. */
    lanes =
      pitch === "full"
        ? [37, 56, 94, 113]
        : pitch === "half"
          ? [24, 50, 100, 126]
          : [1, 2, 3, 4].map((i) => T + (wide * i) / 5);
  return {
    x: which.includes("thirds") ? thirds : [],
    y: which.includes("lanes") ? lanes : [],
    /** The two half-spaces, tinted. */
    tint: which.includes("lanes")
      ? [
          { y: lanes[0], height: lanes[1] - lanes[0] },
          { y: lanes[2], height: lanes[3] - lanes[2] },
        ]
      : [],
    left: L,
    right: R,
    top: T,
    bottom: B,
  };
}
