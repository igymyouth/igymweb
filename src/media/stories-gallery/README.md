# Newsletter & Stories photo carousel ("From the field")

Every photo in this folder appears in the carousel in the Newsletter & Stories
section of the About page, in file-name order.
Name them so they sort the way you want: `01.jpg`, `02.jpg` … `15.jpg`.

- Formats: `.jpg`, `.jpeg`, `.png` or `.webp`. Any size; landscape works best
  (the carousel is 3:2). Keep the subject near the centre.
- The site resizes and converts them automatically. The frame is 3:2: photos of
  that shape fill it; any other shape (portrait, square, 4:3) is shown whole on a
  blurred backdrop, so no one is cropped out.
- Avoid spaces and brackets in file names (WhatsApp names break the build check).
- This carousel is separate from the photo slideshow on the home page under
  "Milestones That Matter", which uses src/media/img1–img8.

For each photo, add a line to `captions.json` (keyed by file name):

```json
"09.jpg": {
  "alt": "What the photo shows, for screen readers",
  "caption": "Short caption shown on the photo",
  "place": "Kandy, Sri Lanka",
  "year": 2025
}
```

`alt` matters most; `caption`, `place` and `year` are optional. A photo with no
entry still shows, with a generic description.
