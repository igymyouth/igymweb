// Extracted from src/components/Traverse.astro for CSP (no inline scripts).
(() => {
const surf = (x) => 62 + 9 * Math.sin(x / 110) + 6 * Math.sin(x / 37);
const LINE_Y = 140;
const SEC_H = 250;
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
document.querySelectorAll("[data-traverse]").forEach((root) => {
  const data = JSON.parse(
    root.querySelector("[data-traverse-data]")?.textContent || "[]"
  );
  if (!data.length) return;
  const walker = root.querySelector(".tv-walker");
  const pin = root.querySelector(".tv-pin");
  const hole = root.querySelector(".tv-hole");
  const stns = [...root.querySelectorAll(".tv-stn")];
  const steps = [...root.querySelectorAll(".tv-step")];
  const panels = [...root.querySelectorAll(".tv-panel")];
  const keys = [...root.querySelectorAll(".tv-key")];
  const secUnits = [...root.querySelectorAll(".tv-sec .tv-unit")];
  const prev = root.querySelector("[data-prev]");
  const next = root.querySelector("[data-next]");
  let cur = 0;
  let px = data[0].x;
  let raf = 0;
  const place = (x) => {
    px = x;
    const y = surf(x);
    walker.setAttribute("transform", `translate(${x},${LINE_Y})`);
    pin.setAttribute("cx", String(x));
    pin.setAttribute("cy", String(y));
    hole.setAttribute("x1", String(x));
    hole.setAttribute("y1", String(y));
    hole.setAttribute("x2", String(x));
    hole.setAttribute("y2", String(SEC_H));
  };
  const walk = (to) => {
    cancelAnimationFrame(raf);
    if (reduce) return place(to);
    const from = px;
    const t0 = performance.now();
    const dur = Math.min(1100, Math.max(300, Math.abs(to - from) * 2.2));
    const step = (now) => {
      let k = Math.min(1, (now - t0) / dur);
      k = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      place(from + (to - from) * k);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  const show = (i) => {
    if (i < 0 || i >= data.length) return;
    cur = i;
    const unit = data[i].unit;
    stns.forEach((g, j) => g.classList.toggle("on", j === i));
    steps.forEach((b, j) => {
      b.classList.toggle("on", j === i);
      if (j === i) b.setAttribute("aria-current", "step");
      else b.removeAttribute("aria-current");
    });
    panels.forEach((p, j) => {
      p.hidden = j !== i;
      p.classList.toggle("entering", j === i && !reduce);
    });
    keys.forEach((k, j) => k.classList.toggle("on", j === unit));
    secUnits.forEach((g, j) => g.classList.toggle("dim", j !== unit));
    prev.disabled = i === 0;
    next.disabled = i === data.length - 1;
    next.innerHTML = i === data.length - 1 ? "End of traverse (A\u2032)" : "Walk to next station &rarr;";
    steps[i]?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: reduce ? "auto" : "smooth" });
    walk(data[i].x);
  };
  stns.forEach((g, i) => {
    g.addEventListener("click", () => show(i));
    g.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        show(i);
      }
    });
  });
  steps.forEach((b, i) => b.addEventListener("click", () => show(i)));
  keys.forEach(
    (k, u) => k.addEventListener("click", () => {
      const i = data.findIndex((d) => d.unit === u);
      if (i >= 0) show(i);
    })
  );
  prev.addEventListener("click", () => show(cur - 1));
  next.addEventListener("click", () => show(cur + 1));
  root.addEventListener("keydown", (e) => {
    const t = e.target;
    if (t.tagName === "BUTTON" || t.tagName === "A") return;
    if (e.key === "ArrowRight") show(cur + 1);
    if (e.key === "ArrowLeft") show(cur - 1);
  });
});

})();
