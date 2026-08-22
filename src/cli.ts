#!/usr/bin/env node
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { PNG } from "pngjs";
import { compare } from "./compare.js";
import { loadConfig, type Config } from "./config.js";
import { renderReport, type Row } from "./report.js";
import { shootAll } from "./shoot.js";

const usage = `snapdiff - visual regression testing

  snapdiff run      [--config file]        shoot every page, diff against the baseline, write the report
  snapdiff approve  [--config file] <id..> make these current shots the new baseline (--all for every one)
  snapdiff review   [--config file]        serve the report with approve buttons on http://localhost:4173

exit code of run: 0 nothing changed, 1 something changed or is new, 2 broken setup`;

const dirs = (cfg: Config) => ({
    baseline: join(cfg.dir, "baseline"),
    current: join(cfg.dir, "current"),
    diff: join(cfg.dir, "diff"),
    report: join(cfg.dir, "report"),
});

const pngs = (dir: string) =>
    existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".png")).map((f) => f.slice(0, -4)) : [];

async function run(cfg: Config): Promise<number> {
    const d = dirs(cfg);
    // old shots from a previous run would show up as "changed" pages that don't exist anymore
    for (const k of [d.current, d.diff]) rmSync(k, { recursive: true, force: true });
    mkdirSync(d.diff, { recursive: true });
    mkdirSync(d.report, { recursive: true });

    console.log(`snapdiff: ${cfg.pages.length} pages x ${cfg.viewports.length} viewports`);
    const shot = await shootAll(cfg, d.current);

    const rows: Row[] = [];
    for (const id of shot) {
        const basePath = join(d.baseline, id + ".png");
        if (!existsSync(basePath)) {
            rows.push({ id, status: "new", ratio: 1, sizeChanged: false, boxes: [] });
            continue;
        }
        const base = PNG.sync.read(readFileSync(basePath));
        const cur = PNG.sync.read(readFileSync(join(d.current, id + ".png")));
        const r = compare(base, cur, cfg.threshold);
        const changed = r.sizeChanged || r.changed > cfg.maxDiffPixels;
        if (changed) writeFileSync(join(d.diff, id + ".png"), PNG.sync.write(r.diff));
        rows.push({ id, status: changed ? "changed" : "same", ratio: r.ratio, sizeChanged: r.sizeChanged, boxes: r.boxes });
    }
    for (const id of pngs(d.baseline))
        if (!shot.includes(id)) rows.push({ id, status: "missing", ratio: 0, sizeChanged: false, boxes: [] });

    writeFileSync(join(d.report, "index.html"), renderReport(rows));
    writeFileSync(join(d.report, "results.json"), JSON.stringify(rows, null, 2));

    const bad = rows.filter((r) => r.status === "changed" || r.status === "new");
    console.log("");
    for (const r of rows)
        console.log(`  ${r.status.padEnd(8)} ${r.id}${r.status === "changed" ? `  (${(r.ratio * 100).toFixed(2)}%, ${r.boxes.length} regions)` : ""}`);
    console.log(`\nreport: ${join(d.report, "index.html")}`);
    return bad.length ? 1 : 0;
}

