# Geological feature photos (Youth Leaders cards)

Photos are hosted in **GeoHive B2 public media** (not in this repo — binaries
under `src/media/` are rejected by `scripts/lint.mjs`). They are listed by
chapter code in `src/data/feature-media.json`:

```json
"lk": { "src": "/api/media/public/public/global/2026-12/<nonce>-lk.webp", "width": 720, "height": 540 }
```

Shown as a round callout on the card and beside the feature note in the
chapter dialog (one derivative, cropped by CSS at both sizes).
The feature for each country is listed in `src/data/geo-features.ts`.

To add/replace a photo: resize to at most 720 px wide, convert to WebP
(quality ~75), upload in the GeoHive dashboard → Media Library with
visibility **Public**, then update its `feature-media.json` entry.

The original photos come from Wikimedia Commons under free licences. Each
one's author, licence and source page are in
`src/data/feature-photo-credits.json`, and the dialog credits them. If you
replace a photo, update its entry there too (or remove the entry if the
photo is your own).
