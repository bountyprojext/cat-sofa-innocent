# The Cat Who Definitely Didn't Touch the Sofa

[![make.fun · u-zbgdsb-one-image-the-cat-who-definitely-didn-t-0fe2977a](https://make.fun/badge/u-zbgdsb-one-image-the-cat-who-definitely-didn-t-0fe2977a.svg)](https://make.fun/bounty/u-zbgdsb-one-image-the-cat-who-definitely-didn-t-0fe2977a)
[![rank](https://make.fun/badge/u-zbgdsb-one-image-the-cat-who-definitely-didn-t-0fe2977a/bountyprojext/cat-sofa-innocent/rank.svg)](https://make.fun/bounty/u-zbgdsb-one-image-the-cat-who-definitely-didn-t-0fe2977a/leaderboard)
[![reward](https://make.fun/badge/u-zbgdsb-one-image-the-cat-who-definitely-didn-t-0fe2977a/bountyprojext/cat-sofa-innocent/reward.svg)](https://make.fun/bounty/u-zbgdsb-one-image-the-cat-who-definitely-didn-t-0fe2977a)

Entry for the make.fun bounty [One Image: The Cat Who Definitely Didn't Touch the Sofa](https://make.fun/bounty/u-zbgdsb-one-image-the-cat-who-definitely-didn-t-0fe2977a).

One image, no text, no panels: an orange cat sits beside the sofa wearing
the most innocent face it owns — while the sofa tells the truth. A
cat-shaped dent is pressed into the back cushion, claw slashes have opened
the seat cushion and the armrest, stuffing is escaping, a cushion lies
toppled on the rug, shed fur covers everything, and a trail of paw prints
leads straight to the suspect, who still has a wad of stuffing stuck on
top of its head.

## How it works

`main.ts` draws the whole scene from code — vector shapes rasterized onto
an RGBA buffer, encoded as PNG with a small hand-written encoder (only
`node:zlib` for the IDAT stream). No dependencies, no image assets, fully
deterministic: every run produces the identical 1280×960 PNG.

## Run

```sh
node main.ts            # writes /output/entry.png
OUTPUT_PATH=./entry.png node main.ts
```

MIT licensed.
