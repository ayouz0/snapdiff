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

export function renderReport(rows: Row[]): string {
    const order = { changed: 0, new: 1, missing: 2, same: 3 };
    rows = [...rows].sort((a, b) => order[a.status] - order[b.status] || b.ratio - a.ratio);
    const n = (s: Row["status"]) => rows.filter((r) => r.status === s).length;
    return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>snapdiff report</title>
<style>
body{margin:0;font:15px/1.5 system-ui,sans-serif;background:#f6f6f4;color:#1d1d1b}
main{max-width:1400px;margin:0 auto;padding:32px 24px}
h1{margin:0 0 4px;font-size:26px}
.sum{color:#666;margin:0 0 28px}
article{background:#fff;border:1px solid #e3e3df;border-radius:10px;padding:16px 18px;margin-bottom:18px}
article.same{padding:10px 18px}
header{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
h2{font-size:16px;margin:0;font-family:ui-monospace,monospace}
.tag{font-size:12px;font-weight:600;padding:2px 8px;border-radius:99px}
.changed{background:#fde2dd;color:#a3271a}.new{background:#dde9fd;color:#1a4aa3}
.same{background:#e2f3e5;color:#1d6b2c}.missing{background:#eee;color:#555}
.meta{color:#666;font-size:13px}
.actions{margin-left:auto;display:flex;gap:10px;align-items:center}
.actions code{font-size:12px;color:#888}
button{font:inherit;font-size:13px;padding:5px 12px;border-radius:6px;border:1px solid #1d6b2c;background:#1d6b2c;color:#fff;cursor:pointer}
button:disabled{opacity:.5;cursor:default}
body:not(.live) button{display:none}
body.live .actions code{display:none}
.views{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:14px}
figure{margin:0}figcaption{font-size:12px;color:#888;margin-bottom:4px}
figure img{width:100%;display:block;border:1px solid #eee}
.over{position:relative}.over svg{position:absolute;inset:0;width:100%;height:100%}
rect{fill:none;stroke:#e5381e;stroke-width:4}
</style></head><body><main>
<h1>snapdiff</h1>
<p class="sum">${n("changed")} changed · ${n("new")} new · ${n("missing")} missing · ${n("same")} unchanged</p>
${rows.map(card).join("\n")}
</main>
<script>
// only does something when the report is served by "snapdiff review"
fetch("/api/ping").then(r => r.ok && document.body.classList.add("live")).catch(() => {});
document.addEventListener("click", async (e) => {
    const id = e.target.dataset && e.target.dataset.approve;
    if (!id) return;
    e.target.disabled = true;
    const r = await fetch("/api/approve/" + encodeURIComponent(id), { method: "POST" });
    e.target.textContent = r.ok ? "approved" : "failed";
});
</script></body></html>`;
}
