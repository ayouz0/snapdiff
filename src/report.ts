import type { Box } from "./compare.js";

export type Row = {
    id: string;
    status: "same" | "changed" | "new" | "missing";
    ratio: number;
    sizeChanged: boolean;
    boxes: Box[];
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const pct = (r: number) => (r * 100).toFixed(r < 0.001 ? 3 : 2) + "%";

function card(r: Row) {
    const id = esc(r.id);
    const img = (dir: string) => `../${dir}/${encodeURIComponent(r.id)}.png`;
    const head = `<header><h2>${id}</h2><span class="tag ${r.status}">${r.status}</span>
        ${r.status === "changed" ? `<span class="meta">${pct(r.ratio)} of pixels · ${r.boxes.length} region${r.boxes.length === 1 ? "" : "s"}${r.sizeChanged ? " · page size changed" : ""}</span>` : ""}
        ${r.status !== "same" && r.status !== "missing" ? `<span class="actions"><button data-approve="${id}">approve</button><code>snapdiff approve ${id}</code></span>` : ""}
        </header>`;
    if (r.status === "new")
        return `<article>${head}<p class="meta">no baseline yet, this is the first screenshot.</p><img src="${img("current")}" loading="lazy"></article>`;
    if (r.status === "missing")
        return `<article>${head}<p class="meta">there is a baseline but the page wasn't shot this run.</p></article>`;
    if (r.status === "same")
        return `<article class="same">${head}</article>`;
    // the outlines are drawn on top of the current shot, in the shot's own pixel space
    const boxes = r.boxes.slice(0, 30).map((b) =>
        `<rect x="${b.x - 4}" y="${b.y - 4}" width="${b.w + 8}" height="${b.h + 8}"/>`).join("");
    return `<article>${head}
    <div class="views">
      <figure><figcaption>baseline</figcaption><img src="${img("baseline")}" loading="lazy"></figure>
      <figure><figcaption>current</figcaption><div class="over"><img src="${img("current")}" loading="lazy" onload="this.nextElementSibling.setAttribute('viewBox','0 0 '+this.naturalWidth+' '+this.naturalHeight)"><svg preserveAspectRatio="xMinYMin meet">${boxes}</svg></div></figure>
      <figure><figcaption>diff</figcaption><img src="${img("diff")}" loading="lazy"></figure>
    </div></article>`;
}

