# snapdiff

Unit tests tell you the code works. They don't tell you the button turned the wrong shade
of brown, or that a price vanished from the pricing page, or that the footer lost a link.

snapdiff screenshots your pages at every viewport, compares them with the screenshots
you approved last time, and shows you exactly what moved.

![review](docs/review.png)

## Use it

```sh
npm install && npm run build
npx playwright install chromium
```

Put a `snapdiff.config.json` next to your project:

```json
{
  "baseUrl": "http://localhost:3000",
  "pages": [
    { "name": "home", "path": "/" },
    { "name": "pricing", "path": "/pricing", "mask": [".live-clock"] }
  ]
}
```

```sh
snapdiff run              # shoot + diff, exit 1 if anything changed
snapdiff review           # http://localhost:4173, approve changes one by one
snapdiff approve --all    # or accept everything from the terminal
```

The first run has no baseline so every shot comes out `new`. Approve them, commit
`.snapdiff/baseline/`, and from then on every run is compared to that.
Make the baseline on the same OS that checks it (your CI image), fonts don't render
the same everywhere.

```
snapdiff: 2 pages x 2 viewports
  shot home@desktop
  shot pricing@desktop
  shot home@mobile
  shot pricing@mobile

  changed  home@desktop  (0.66%, 2 regions)
  changed  pricing@desktop  (3.20%, 4 regions)
  changed  home@mobile  (2.24%, 3 regions)
  changed  pricing@mobile  (7.31%, 5 regions)

report: demo/.snapdiff/report/index.html
```

## Try it on the demo

`demo/good` is a small coffee shop site, `demo/broken` is the same site after a "harmless"
refactor with 4 bugs planted in it:

1. the brand colour of every button moved from `#7a4b2a` to `#8a5b3a`
2. the pricing cards got `32px` vertical padding instead of `24px`, so everything below moves
3. the Daily plan lost its price
4. the Terms link is gone from the home page footer

```sh
npm run demo                                                  # first run: all "new"
node dist/cli.js approve --config demo/snapdiff.config.json --all  # good site becomes the baseline
SNAPDIFF_BASE_URL=./broken node dist/cli.js run --config demo/snapdiff.config.json  # all 4 caught
```

CI does exactly that on every push (`.github/workflows/visual.yml`) and fails if one of
the bugs slips through.

## Why the diffs don't flicker

The hard part of screenshot testing isn't taking screenshots, it's getting the *same*
screenshot twice. Before every shot snapdiff:

- kills animations, transitions and the blinking caret with injected CSS
- waits for `document.fonts.ready`, late web fonts shift every line by a pixel
- pins the locale, the timezone and `deviceScaleFactor`, and asks for reduced motion
- hides anything listed in `mask` (dates, ads, avatars)

and when comparing:

- pixels that only differ by anti-aliasing are ignored (`includeAA: false` in pixelmatch)
- the pass rule is an absolute pixel count (`maxDiffPixels`, default 20), not a percentage.
  I started with a percentage and it let the missing Terms link through: on a tall page
  a few hundred pixels is nothing in %, but it's a whole link
- a page that got taller is padded in magenta so the new part always shows as a change

## How the red boxes are found

pixelmatch gives a diff image where changed pixels are painted red. Showing that as-is
is useless on a big page, you get a sprinkle of red dots. So the diff is cut in 16px
cells, every cell with a red pixel is "hot", and a flood fill over the 8 neighbours of
each hot cell merges them into rectangles (`src/compare.ts`). A shifted card becomes one
box, not 4000 dots.

## Layout

```
src/cli.ts       run / approve / review
src/shoot.ts     playwright, stabilising the page before each shot
src/compare.ts   pixelmatch + grouping changes into boxes
src/report.ts    the html report
demo/            good site, broken site, config
```
