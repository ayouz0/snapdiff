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

