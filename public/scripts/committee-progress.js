// Extracted from src/pages/i-gym-committee.astro for CSP (no inline scripts).
(() => {
const profiles = [...document.querySelectorAll(".profile")];
let ticking = false;
const update = () => {
  ticking = false;
  const vh = window.innerHeight;
  for (const sec of profiles) {
    const bio = sec.querySelector(".profile-bio");
    const card = sec.querySelector(".profile-card");
    if (!bio || !card) continue;
    const r = bio.getBoundingClientRect();
    const read = Math.min(1, Math.max(0, (vh * 0.6 - r.top) / Math.max(1, r.height)));
    card.style.setProperty("--read", read.toFixed(3));
  }
};
const onScroll = () => {
  if (!ticking) {
    ticking = true;
    requestAnimationFrame(update);
  }
};
update();
window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", onScroll);

})();
