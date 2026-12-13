import { test } from "node:test";
import assert from "node:assert/strict";
import { PNG } from "pngjs";
import { compare } from "./compare.js";

function img(w: number, h: number, fill = [255, 255, 255]) {
    const p = new PNG({ width: w, height: h });
    for (let i = 0; i < p.data.length; i += 4) p.data.set([...fill, 255], i);
    return p;
}

function paint(p: PNG, x: number, y: number, w: number, h: number, c: number[]) {
    for (let j = y; j < y + h; j++)
        for (let i = x; i < x + w; i++) p.data.set([...c, 255], (j * p.width + i) * 4);
}

test("same image, nothing changed", () => {
    const r = compare(img(100, 100), img(100, 100), 0.1);
    assert.equal(r.changed, 0);
    assert.deepEqual(r.boxes, []);
});

test("two separate changes give two boxes", () => {
    const a = img(200, 200), b = img(200, 200);
    paint(b, 10, 10, 20, 20, [0, 0, 0]);
    paint(b, 150, 150, 30, 10, [0, 0, 255]);
    const r = compare(a, b, 0.1);
    assert.equal(r.boxes.length, 2);
    // the boxes have to cover what we painted
    const big = r.boxes.find((x) => x.x <= 10 && x.y <= 10)!;
    assert.ok(big.x + big.w >= 30 && big.y + big.h >= 30);
});

test("a taller page counts as a size change and the extra part is a diff", () => {
    const r = compare(img(100, 100), img(100, 140), 0.1);
    assert.equal(r.sizeChanged, true);
    assert.ok(r.changed >= 100 * 40);
});

test("tiny colour noise under the threshold is ignored", () => {
    const r = compare(img(50, 50, [200, 200, 200]), img(50, 50, [201, 200, 199]), 0.1);
    assert.equal(r.changed, 0);
});
