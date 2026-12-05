// Interactive topographic map for the homepage hero: coloured rock bands with contour
// lines that swell under the pointer, plus a legend that highlights band groups.
// Everything is drawn on one canvas; nothing is loaded from the network.

type RGB = [number, number, number];

// Six bands from low to high: yellows, oranges, browns (pairs match the legend groups)
const COL: RGB[] = [
  [250, 236, 192], // pale yellow
  [244, 210, 128], // golden yellow
  [249, 205, 160], // apricot
  [238, 166, 108], // orange
  [219, 190, 154], // tan
  [190, 150, 110], // brown
];
const NAMES = ["Alluvium", "Sandstone", "Limestone", "Shale", "Granite", "Basalt"];
const GRP = [0, 0, 1, 1, 2, 2];
const PAPER: RGB = [248, 241, 227];

// Sum of sine waves = a smooth, repeatable "terrain"
const KX = [3.1, 5.7, 8.3, 12.1, 17.9, 2.3];
const KY = [2.2, -4.1, 6.7, -9.9, 13.3, -1.7];
const PH = [0.4, 1.9, 3.1, 0.7, 2.6, 4.4];
const AMP = [1, 0.7, 0.45, 0.28, 0.16, 0.9];
const SUM_AMP = 4.49;

// Strike-and-dip symbols: x, y (fractions of the hero), angle, dip label
const SYM = [
  [0.2, 0.3, 40, 25],
  [0.5, 0.22, -30, 32],
  [0.78, 0.4, 70, 18],
  [0.62, 0.72, 15, 41],
  [0.3, 0.7, -60, 28],
  [0.9, 0.8, 25, 35],
];

export function initTopoMap(hero: HTMLElement) {
  const cv = hero.querySelector<HTMLCanvasElement>("canvas.topo-canvas");
  const read = hero.querySelector<HTMLElement>(".topo-read");
  if (!cv) return;
  const cx = cv.getContext("2d")!;
  const lo = document.createElement("canvas");
  const lc = lo.getContext("2d")!;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const G = 7; // grid cell in CSS px

  let W = 0, H = 0, gw = 0, gh = 0, dpr = 1;
  let base = new Float32Array(0), f = new Float32Array(0);
  let img: ImageData | null = null;
  let grp = -1, sticky = -1, fade = 0, str = 0, inside = false;
  let tx = 0, ty = 0, ex = 0, ey = 0, dirty = true, visible = true, raf = 0;

  function resize() {
    const r = hero.getBoundingClientRect();
    W = r.width; H = r.height;
    dpr = Math.min(2, devicePixelRatio || 1);
    cv!.width = W * dpr; cv!.height = H * dpr;
    gw = Math.ceil(W / G) + 1; gh = Math.ceil(H / G) + 1;
    lo.width = gw; lo.height = gh;
    img = lc.createImageData(gw, gh);
    base = new Float32Array(gw * gh); f = new Float32Array(gw * gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const u = (i * G) / 800, v = (j * G) / 800;
      let s = 0;
      for (let k = 0; k < 6; k++) s += AMP[k] * Math.sin(KX[k] * u + KY[k] * v + PH[k]);
      const n = 0.5 + (s / SUM_AMP) * 0.95;
      base[j * gw + i] = n < 0.02 ? 0.02 : n > 0.98 ? 0.98 : n;
    }
    dirty = true;
  }

  function render() {
    if (!img) return;
    const bx = ex / G, by = ey / G, sg = 110 / G, rd = sg * 3;
    f.set(base);
    // a soft "hill" rises under the pointer
    if (str > 0.01) {
      for (let j = Math.max(0, Math.floor(by - rd)); j < Math.min(gh, by + rd); j++)
        for (let i = Math.max(0, Math.floor(bx - rd)); i < Math.min(gw, bx + rd); i++) {
          const dx = i - bx, dy = j - by;
          f[j * gw + i] += 0.3 * str * Math.exp(-(dx * dx + dy * dy) / (2 * sg * sg));
        }
    }
    const d = img.data;
    for (let j = 0, p = 0; j < gh; j++) for (let i = 0; i < gw; i++, p += 4) {
      let v = f[j * gw + i];
      v = v < 0 ? 0 : v > 0.999 ? 0.999 : v;
      const b = (v * 6) | 0, c = COL[b], m = grp >= 0 && GRP[b] !== grp ? fade : 0;
      d[p] = c[0] + (PAPER[0] - c[0]) * m;
      d[p + 1] = c[1] + (PAPER[1] - c[1]) * m;
      d[p + 2] = c[2] + (PAPER[2] - c[2]) * m;
      d[p + 3] = 255;
    }
    lc.putImageData(img, 0, 0);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.imageSmoothingEnabled = true;
    cx.drawImage(lo, 0, 0, gw * G, gh * G);

    // contour lines (marching squares); every 4th is an index contour
    for (let pass = 0; pass < 2; pass++) {
      cx.beginPath();
      for (let L = 1; L < 24; L++) {
        if ((L % 4 === 0) !== (pass === 1)) continue;
        const lv = L / 24;
        for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) {
          const a = f[j * gw + i], b2 = f[j * gw + i + 1], c2 = f[(j + 1) * gw + i + 1], d2 = f[(j + 1) * gw + i];
          const cs = (a > lv ? 1 : 0) | (b2 > lv ? 2 : 0) | (c2 > lv ? 4 : 0) | (d2 > lv ? 8 : 0);
          if (cs === 0 || cs === 15) continue;
          const T = [(i + (lv - a) / (b2 - a)) * G, j * G];
          const R = [(i + 1) * G, (j + (lv - b2) / (c2 - b2)) * G];
          const B = [(i + (lv - d2) / (c2 - d2)) * G, (j + 1) * G];
          const Lf = [i * G, (j + (lv - a) / (d2 - a)) * G];
          let s: number[][] = [];
          switch (cs) {
            case 1: case 14: s = [Lf, T]; break;
            case 2: case 13: s = [T, R]; break;
            case 3: case 12: s = [Lf, R]; break;
            case 4: case 11: s = [R, B]; break;
            case 5: s = [Lf, T, R, B]; break;
            case 6: case 9: s = [T, B]; break;
            case 7: case 8: s = [Lf, B]; break;
            case 10: s = [T, R, Lf, B]; break;
          }
          for (let q = 0; q < s.length; q += 2) { cx.moveTo(s[q][0], s[q][1]); cx.lineTo(s[q + 1][0], s[q + 1][1]); }
        }
      }
      cx.strokeStyle = pass ? "rgba(90, 61, 34, 0.8)" : "rgba(138, 106, 69, 0.5)";
      cx.lineWidth = pass ? 1.4 : 0.7;
      cx.stroke();
    }

    // strike-and-dip symbols
    cx.strokeStyle = "#2B1D12"; cx.fillStyle = "#2B1D12"; cx.lineWidth = 1.6;
    cx.font = "12px Figtree, sans-serif";
    for (const [sx, sy, ang, dip] of SYM) {
      const x = sx * W, y = sy * H, a = (ang * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a);
      cx.beginPath();
      cx.moveTo(x - c * 13, y - n * 13); cx.lineTo(x + c * 13, y + n * 13);
      cx.moveTo(x, y); cx.lineTo(x - n * 8, y + c * 8);
      cx.stroke();
      cx.fillText(String(dip), x - n * 20 - 5, y + c * 20 + 4);
    }

    if (inside && read) {
      const gi = Math.min(gw - 1, Math.max(0, Math.round(ex / G)));
      const gj = Math.min(gh - 1, Math.max(0, Math.round(ey / G)));
      const vv = Math.min(0.999, Math.max(0, f[gj * gw + gi]));
      read.textContent = `Elevation ${Math.round(200 + vv * 2800).toLocaleString("en-US")} m · ${NAMES[(vv * 6) | 0]}`;
    }
  }

  function tick() {
    raf = 0;
    const ts = inside ? 1 : 0, tf = grp >= 0 ? 0.72 : 0, k = reduce ? 1 : 0.16;
    const nx = ex + (tx - ex) * k, ny = ey + (ty - ey) * k, ns = str + (ts - str) * k, nf = fade + (tf - fade) * k;
    const moving = Math.abs(nx - ex) > 0.1 || Math.abs(ny - ey) > 0.1 || Math.abs(ns - str) > 0.003 || Math.abs(nf - fade) > 0.003;
    ex = nx; ey = ny; str = ns; fade = nf;
    if (moving) dirty = true;
    if (dirty) { dirty = false; render(); }
    // keep animating only while something is still settling
    if (moving) schedule();
  }
  const schedule = () => { if (!raf && visible) raf = requestAnimationFrame(tick); };
  const poke = () => { dirty = true; schedule(); };

  hero.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const r = hero.getBoundingClientRect();
    tx = e.clientX - r.left; ty = e.clientY - r.top;
    if (!inside) { inside = true; ex = tx; ey = ty; }
    poke();
  });
  hero.addEventListener("pointerleave", () => {
    inside = false;
    if (read) read.textContent = "Move over the map";
    poke();
  });

  const btns = Array.from(hero.querySelectorAll<HTMLButtonElement>(".topo-legend button"));
  btns.forEach((b) => {
    const g = Number(b.dataset.g);
    const show = () => { grp = g; poke(); };
    const restore = () => { grp = sticky; poke(); };
    b.addEventListener("mouseenter", show);
    b.addEventListener("mouseleave", restore);
    b.addEventListener("focus", show);
    b.addEventListener("blur", restore);
    b.addEventListener("click", () => {
      sticky = sticky === g ? -1 : g;
      grp = sticky;
      btns.forEach((x) => x.setAttribute("aria-pressed", String(Number(x.dataset.g) === sticky)));
      poke();
    });
  });

  new ResizeObserver(() => { resize(); poke(); }).observe(hero);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) poke(); }).observe(hero);
  resize();
  poke();
}

/** Counts a number up when it scrolls into view (elements with data-count). */
export function initCounters(root: ParentNode = document) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      const el = e.target as HTMLElement;
      const n = Number(el.dataset.count), suffix = el.dataset.suffix ?? "";
      if (reduce || !n || n > 1900) continue; // years stay as they are
      const t0 = performance.now();
      const step = (t: number) => {
        const k = Math.min(1, (t - t0) / 1200);
        el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))) + (k === 1 ? suffix : "");
        if (k < 1) requestAnimationFrame(step);
      };
      el.textContent = "0";
      requestAnimationFrame(step);
    }
  }, { threshold: 0.6 });
  root.querySelectorAll("[data-count]").forEach((el) => io.observe(el));
}
