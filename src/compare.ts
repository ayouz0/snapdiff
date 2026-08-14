import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

export type Box = { x: number; y: number; w: number; h: number };

export type Result = {
    changed: number;        // pixels that differ
    ratio: number;          // changed / total
    sizeChanged: boolean;   // page got taller/shorter/wider
    boxes: Box[];           // where the changes are, merged into rectangles
    diff: PNG;
};

// grow an image to w x h, the new area is filled magenta so it always shows up as a change
function pad(img: PNG, w: number, h: number): PNG {
    if (img.width === w && img.height === h) return img;
    const out = new PNG({ width: w, height: h });
    for (let i = 0; i < out.data.length; i += 4) out.data.set([255, 0, 255, 255], i);
    PNG.bitblt(img, out, 0, 0, img.width, img.height, 0, 0);
    return out;
}

export function compare(base: PNG, cur: PNG, threshold: number): Result {
    const w = Math.max(base.width, cur.width);
    const h = Math.max(base.height, cur.height);
    const a = pad(base, w, h);
    const b = pad(cur, w, h);
    const diff = new PNG({ width: w, height: h });
    // includeAA false: pixels that only differ by anti-aliasing are not counted,
    // otherwise every font rendering hiccup is a "regression"
    const changed = pixelmatch(a.data, b.data, diff.data, w, h, {
        threshold,
        includeAA: false,
        alpha: 0.2,
        diffColor: [230, 40, 40],
    });
    return {
        changed,
        ratio: changed / (w * h),
        sizeChanged: base.width !== cur.width || base.height !== cur.height,
        boxes: changed ? findBoxes(diff, w, h) : [],
        diff,
    };
}

// pixelmatch paints changed pixels in diffColor. we bucket them into a grid of CELL px squares,
// then flood fill neighbouring cells so a moved button becomes one box instead of 400 dots.
const CELL = 16;

