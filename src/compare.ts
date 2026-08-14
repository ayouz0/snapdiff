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

export function findBoxes(diff: PNG, w: number, h: number): Box[] {
    const cols = Math.ceil(w / CELL);
    const rows = Math.ceil(h / CELL);
    const hot = new Uint8Array(cols * rows);
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            if (diff.data[i] === 230 && diff.data[i + 1] === 40 && diff.data[i + 2] === 40)
                hot[Math.floor(y / CELL) * cols + Math.floor(x / CELL)] = 1;
        }
    const boxes: Box[] = [];
    const seen = new Uint8Array(cols * rows);
    for (let start = 0; start < hot.length; start++) {
        if (!hot[start] || seen[start]) continue;
        let x0 = cols, y0 = rows, x1 = 0, y1 = 0;
        const stack = [start];
        seen[start] = 1;
        while (stack.length) {
            const c = stack.pop()!;
            const cx = c % cols, cy = (c - cx) / cols;
            x0 = Math.min(x0, cx); y0 = Math.min(y0, cy);
            x1 = Math.max(x1, cx); y1 = Math.max(y1, cy);
            // 8 neighbours, so diagonal bits of the same change stay together
            for (let dy = -1; dy <= 1; dy++)
                for (let dx = -1; dx <= 1; dx++) {
                    const nx = cx + dx, ny = cy + dy;
                    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
                    const n = ny * cols + nx;
                    if (hot[n] && !seen[n]) { seen[n] = 1; stack.push(n); }
                }
        }
        boxes.push({
            x: x0 * CELL, y: y0 * CELL,
            w: Math.min((x1 + 1) * CELL, w) - x0 * CELL,
            h: Math.min((y1 + 1) * CELL, h) - y0 * CELL,
        });
    }
    return boxes.sort((p, q) => q.w * q.h - p.w * p.h);
}
