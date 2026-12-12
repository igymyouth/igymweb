// Extracted from src/components/Nav.astro for CSP (no inline scripts).
(() => {
const navHeader = document.querySelector(".site-nav");
const navToggle = navHeader?.querySelector(".nav-toggle");
const items = document.querySelectorAll(".site-nav .has-sub");
const setMenuOpen = (open) => {
  if (!navHeader || !navToggle) return;
  navHeader.classList.toggle("is-menu-open", open);
  navToggle.setAttribute("aria-expanded", String(open));
};
const onScroll = () => navHeader?.classList.toggle("is-scrolled", window.scrollY > 8);
onScroll();
window.addEventListener("scroll", onScroll, { passive: true });
navToggle?.addEventListener("click", () => {
  const open = !navHeader?.classList.contains("is-menu-open");
  setMenuOpen(open);
});
const setOpen = (item, open) => {
  item.classList.toggle("is-open", open);
  item.querySelector(".sub-toggle")?.setAttribute("aria-expanded", String(open));
};
const closeAll = () => items.forEach((item) => setOpen(item, false));
items.forEach((item) => {
  const toggle = item.querySelector(".sub-toggle");
  toggle?.addEventListener("click", () => {
    const open = !item.classList.contains("is-open");
    closeAll();
    item.classList.remove("is-dismissed");
    setOpen(item, open);
  });
  item.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    setOpen(item, false);
    item.classList.add("is-dismissed");
    toggle?.focus();
  });
  item.addEventListener("mouseleave", () => item.classList.remove("is-dismissed"));
  item.addEventListener("focusout", (e) => {
    if (!item.contains(e.relatedTarget)) {
      item.classList.remove("is-dismissed");
      setOpen(item, false);
    }
  });
});
navHeader?.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && navHeader.classList.contains("is-menu-open")) {
    setMenuOpen(false);
    navToggle?.focus();
  }
});
document.addEventListener("click", (e) => {
  const target = e.target;
  if (!target.closest(".has-sub")) closeAll();
  if (!target.closest(".site-nav")) setMenuOpen(false);
});

})();
