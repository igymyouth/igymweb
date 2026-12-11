# Country outline pictures (Youth Leaders cards)

Supplied outline pictures are hosted in **GeoHive B2 public media** (not in
this repo — binaries under `src/media/` are rejected by
`scripts/lint.mjs`) and listed by chapter code in
`src/data/outlines-media.json`. A picture replaces the auto-drawn outline on
that country's card on /youth-leaders; countries without a picture keep the
current outline.

- Transparent background, the outline drawn in any single dark colour
  (the site recolours it to match the card's rust accent)
- Roughly square, the country centred with a little margin; ~600 px is plenty
- To add/replace one: upload it in the GeoHive dashboard → Media Library
  with visibility **Public** (PNG or WebP), then add/update its entry in
  `src/data/outlines-media.json`, and record the picture's projection in
  `projections.json` (in this folder) so the geological-feature pin lands
  in the right place.

| Code | Chapter        | Code | Chapter         |
|------|----------------|------|-----------------|
| `au` | Australia      | `il` | Israel          |
| `at` | Austria        | `it` | Italy           |
| `by` | Belarus        | `lt` | Lithuania       |
| `br` | Brazil         | `my` | Malaysia        |
| `ca` | Canada         | `mn` | Mongolia        |
| `cl` | Chile          | `mk` | North Macedonia |
| `cn` | China          | `ro` | Romania         |
| `cz` | Czech Republic | `sg` | Singapore       |
| `ee` | Estonia        | `kr` | South Korea     |
| `fi` | Finland        | `es` | Spain           |
| `fr` | France         | `lk` | Sri Lanka       |
| `de` | Germany        | `gb` | UK              |
| `hk` | Hong Kong      | `us` | USA             |
| `hu` | Hungary        | `in` | India           |
| `id` | Indonesia      | `ir` | Iran            |

`projections.json` records the map projection each supplied picture was drawn in
(`merc` or `eq`), so the geological-feature pin lands in the right place on it.
