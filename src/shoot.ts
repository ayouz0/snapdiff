import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { type Config, shotId } from "./config.js";

// everything that makes two screenshots of the same page differ for no reason:
// animations, transitions, the blinking caret, smooth scrolling
const FREEZE_CSS = `
*, *::before, *::after {
    animation: none !important;
    transition: none !important;
    caret-color: transparent !important;
    scroll-behavior: auto !important;
}`;

async function settle(page: Page, mask: string[] = []) {
    await page.addStyleTag({ content: FREEZE_CSS });
    // web fonts swap in late and shift every line of text by a pixel or two
    await page.evaluate(() => document.fonts.ready);
    // dates, ads, avatars... anything the config says is allowed to change gets blacked out
    for (const sel of mask)
        await page.locator(sel).evaluateAll((els) => els.forEach((e) => ((e as HTMLElement).style.visibility = "hidden")));
}

export async function shootAll(cfg: Config, outDir: string): Promise<string[]> {
    mkdirSync(outDir, { recursive: true });
    const browser = await chromium.launch(
        process.env.SNAPDIFF_CHROMIUM ? { executablePath: process.env.SNAPDIFF_CHROMIUM } : {});
    const done: string[] = [];
    try {
        for (const vp of cfg.viewports) {
            const ctx = await browser.newContext({
                viewport: { width: vp.width, height: vp.height },
                deviceScaleFactor: 1,
                reducedMotion: "reduce",
                locale: "en-US",
                timezoneId: "UTC",
            });
            const page = await ctx.newPage();
            for (const p of cfg.pages) {
                const url = cfg.baseUrl.replace(/\/$/, "") + "/" + p.path.replace(/^\//, "");
                await page.goto(url, { waitUntil: "networkidle" });
                await settle(page, p.mask);
                const id = shotId(p.name, vp.name);
                await page.screenshot({ path: join(outDir, id + ".png"), fullPage: true });
                done.push(id);
                console.log(`  shot ${id}`);
            }
            await ctx.close();
        }
    } finally {
        await browser.close();
    }
    return done;
}
