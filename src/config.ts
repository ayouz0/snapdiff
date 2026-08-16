import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

export type Viewport = { name: string; width: number; height: number };

export type Config = {
    baseUrl: string;
    pages: { name: string; path: string; mask?: string[] }[];
    viewports: Viewport[];
    dir: string;            // where baseline/, current/, diff/ and report/ live
    threshold: number;      // per-pixel colour distance, 0..1 (pixelmatch)
    maxDiffPixels: number;  // a shot fails when more pixels than this changed. an absolute count on purpose:
                            // a ratio lets a missing link on a long page slip through
};

const defaults = {
    viewports: [
        { name: "desktop", width: 1280, height: 800 },
        { name: "mobile", width: 390, height: 844 },
    ],
    dir: ".snapdiff",
    threshold: 0.05,
    maxDiffPixels: 20,
};

export function loadConfig(file: string): Config {
    const raw = JSON.parse(readFileSync(file, "utf8"));
    if (!raw.baseUrl || !Array.isArray(raw.pages) || raw.pages.length === 0)
        throw new Error(`${file}: needs "baseUrl" and at least one entry in "pages"`);
    const cfg: Config = { ...defaults, ...raw };
    // handy in CI: same pages, different deploy (preview url of the PR, staging...)
    if (process.env.SNAPDIFF_BASE_URL) cfg.baseUrl = process.env.SNAPDIFF_BASE_URL;
    // paths in the config are relative to the config file, not to where you ran the command
    cfg.dir = resolve(dirname(file), cfg.dir);
    if (cfg.baseUrl.startsWith("./") || cfg.baseUrl.startsWith("../"))
        cfg.baseUrl = "file://" + resolve(dirname(file), cfg.baseUrl);
    return cfg;
}

// one screenshot = one page at one viewport
export function shotId(page: string, vp: string) {
    return `${page}@${vp}`;
}
