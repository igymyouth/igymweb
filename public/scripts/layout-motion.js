// Extracted from src/layouts/Layout.astro for CSP (no inline scripts).
(() => {
const root = document.documentElement;
if (root.classList.contains("motion-pending")) {
  const SKIP = "canvas, iframe, .swiper, .map-frame, .chapter-map, [data-no-reveal]";
  const items = [];
  const mark = (el, delay) => {
    el.dataset.reveal = "";
    el.style.setProperty("--reveal-delay", `${delay}ms`);
    items.push(el);
  };
  document.querySelectorAll("main .container > *").forEach((el) => {
    if (el.matches(SKIP) || el.querySelector(SKIP)) return;
    const display = getComputedStyle(el).display;
    const kids = [...el.children].flatMap((k) => getComputedStyle(k).display === "contents" ? [...k.children] : [k]).filter((k) => k instanceof HTMLElement);
    if ((display === "grid" || display === "flex") && kids.length >= 2 && kids.length <= 40) {
      kids.forEach((k, i) => mark(k, Math.min(i % 6, 5) * 80));
    } else {
      mark(el, 0);
    }
  });
  const show = (el) => {
    el.classList.add("is-revealed");
    const delay = parseFloat(el.style.getPropertyValue("--reveal-delay")) || 0;
    setTimeout(() => {
      delete el.dataset.reveal;
      el.classList.remove("is-revealed");
      el.style.removeProperty("--reveal-delay");
    }, 900 + delay);
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        show(e.target);
      }
    },
    { rootMargin: "0px 0px -8% 0px" }
  );
  root.classList.add("motion");
  root.classList.remove("motion-pending");
  requestAnimationFrame(() => requestAnimationFrame(() => items.forEach((el) => io.observe(el))));
}

})();
