// Site-wide raster media hosted in GeoHive B2 (public media), uploaded
// 2026-12-11 via PUT /api/media/upload. Paths are GeoHive-relative;
// resolve with resolveGeoHiveUrl(src, runtimeEnv) at render. Do not add
// binaries under src/media — upload to GeoHive Media Library instead and
// extend this manifest (enforced by scripts/lint.mjs).
export interface SiteMediaEntry { src: string; width: number; height: number }

export const SITE_MEDIA = {
  hero1: {"src":"/api/media/public/public/global/2026-12/7430a3852dda-img1.webp","width":1243,"height":827},
  hero2: {"src":"/api/media/public/public/global/2026-12/88352bd7dd34-img2.webp","width":1243,"height":827},
  hero3: {"src":"/api/media/public/public/global/2026-12/2b76e40f90cb-img3.webp","width":1243,"height":827},
  hero4: {"src":"/api/media/public/public/global/2026-12/1bfc959193a0-img4.webp","width":1243,"height":827},
  hero5: {"src":"/api/media/public/public/global/2026-12/e9092405aee2-img5.webp","width":1243,"height":827},
  hero6: {"src":"/api/media/public/public/global/2026-12/f85b36b6aaa1-img6.webp","width":1241,"height":827},
  hero7: {"src":"/api/media/public/public/global/2026-12/4b821d320ac6-img7.webp","width":1103,"height":827},
  hero8: {"src":"/api/media/public/public/global/2026-12/e8ba7a2f51bd-img8.webp","width":1099,"height":827},
  aboutWorkshop: {"src":"/api/media/public/public/global/2026-12/486d8443f1b0-image-99.webp","width":651,"height":433},
  logo: {"src":"/api/media/public/public/global/2026-12/847f9eebdfbb-logo.webp","width":500,"height":500},
  igeoLogoPng: {"src":"/api/media/public/public/global/2026-12/19607b367a2b-igeo-logo.png","width":600,"height":600},
  igeoLogoJpeg: {"src":"/api/media/public/public/global/2026-12/9246cd92297b-igeo-logo.webp","width":600,"height":285},
} as const satisfies Record<string, SiteMediaEntry>;

export type SiteMediaKey = keyof typeof SITE_MEDIA;
