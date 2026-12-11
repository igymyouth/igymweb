# Newsletter & Stories photo carousel ("From the field")

Photos are hosted in **GeoHive B2 public media** (not in this repo — binaries
under `src/media/` are rejected by `scripts/lint.mjs`). They are listed, in
display order, in `src/data/stories-gallery.json` with their captions:

```json
{
  "file": "24.jpg",
  "src": "/api/media/public/public/global/2026-12/<nonce>-24.webp",
  "width": 1400,
  "height": 933,
  "alt": "What the photo shows, for screen readers",
  "caption": "Short caption shown on the photo",
  "place": "Kandy, Sri Lanka",
  "year": 2025
}
```

To add a photo:

1. Resize to at most 1400 px wide and convert to WebP (quality ~72).
2. Upload it in the GeoHive dashboard → Media Library, visibility **Public**
   (Core Admin; the returned `publicUrl` is the `src` value above).
3. Append its entry to `src/data/stories-gallery.json` in the order it should
   appear. `alt` matters most; `caption`, `place` and `year` are optional.

The carousel frame is 3:2: photos of that shape fill it; any other shape
(portrait, square, 4:3) is shown whole on a blurred backdrop.

This carousel is separate from the photo slideshow on the home page under
"Milestones That Matter" (`src/data/site-media.ts`).
