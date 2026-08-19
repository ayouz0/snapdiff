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

