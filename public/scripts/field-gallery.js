// Extracted from src/components/FieldGallery.astro for CSP (no inline scripts).
(() => {
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
document.querySelectorAll("[data-field-gallery]").forEach((root) => {
  const slides = [...root.querySelectorAll("[data-fg-slide]")];
  const thumbs = [...root.querySelectorAll("[data-fg-thumb]")];
  const strip = root.querySelector("[data-fg-thumbs]");
  const stage = root.querySelector("[data-fg-stage]");
  const bar = root.querySelector("[data-fg-bar]");
  const toggle = root.querySelector("[data-fg-toggle]");
  const now = root.closest("[data-fg-scope]")?.querySelector("[data-fg-now]");
  const n = slides.length;
  if (n < 2) return;
  const dur = parseFloat(getComputedStyle(root).getPropertyValue("--fg-dur")) * 1e3 || 6500;
  let index = 0;
  let playing = !reduced;
  let held = false;
  let timer = 0;
  let remaining = dur;
  let startedAt = 0;
  let inView = false;
  let hovering = false;
  let focused = false;
  const pad = (k) => String(k).padStart(2, "0");
  const restartBar = () => {
    bar.classList.remove("is-running");
    void bar.offsetWidth;
    if (playing) bar.classList.add("is-running");
  };
  const schedule = () => {
    clearTimeout(timer);
    if (!playing || held) return;
    startedAt = performance.now();
    timer = window.setTimeout(() => go(index + 1), remaining);
  };
  const updateHold = () => {
    const shouldHold = hovering || focused || !inView || document.hidden;
    if (shouldHold === held) return;
    if (shouldHold && playing) remaining -= performance.now() - startedAt;
    held = shouldHold;
    root.classList.toggle("is-held", held);
    schedule();
  };
  function go(k) {
    index = (k + n) % n;
    slides.forEach((s, i) => {
      const on = i === index;
      s.classList.toggle("is-active", on);
      s.setAttribute("aria-hidden", on ? "false" : "true");
    });
    thumbs.forEach((t2, i) => {
      const on = i === index;
      t2.classList.toggle("is-active", on);
      if (on) t2.setAttribute("aria-current", "true");
      else t2.removeAttribute("aria-current");
    });
    if (now) now.textContent = pad(index + 1);
    const t = thumbs[index];
    if (strip && t) {
      strip.scrollTo({ left: t.offsetLeft - (strip.clientWidth - t.clientWidth) / 2, behavior: reduced ? "auto" : "smooth" });
    }
    remaining = dur;
    restartBar();
    schedule();
  }
  const setPlaying = (on) => {
    playing = on;
    root.classList.toggle("is-paused", !on);
    toggle?.setAttribute("aria-label", on ? "Pause slideshow" : "Play slideshow");
    stage.setAttribute("aria-live", on ? "off" : "polite");
    remaining = dur;
    restartBar();
    schedule();
  };
  root.querySelector("[data-fg-prev]")?.addEventListener("click", () => go(index - 1));
  root.querySelector("[data-fg-next]")?.addEventListener("click", () => go(index + 1));
  toggle?.addEventListener("click", () => setPlaying(!playing));
  thumbs.forEach((t, i) => t.addEventListener("click", () => go(i)));
  root.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") {
      go(index - 1);
      e.preventDefault();
    }
    if (e.key === "ArrowRight") {
      go(index + 1);
      e.preventDefault();
    }
  });
  let x0 = null;
  stage.addEventListener("pointerdown", (e) => {
    x0 = e.clientX;
  });
  stage.addEventListener("pointerup", (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
  });
  root.addEventListener("mouseenter", () => {
    hovering = true;
    updateHold();
  });
  root.addEventListener("mouseleave", () => {
    hovering = false;
    updateHold();
  });
  root.addEventListener("focusin", () => {
    focused = true;
    updateHold();
  });
  root.addEventListener("focusout", (e) => {
    if (!root.contains(e.relatedTarget)) {
      focused = false;
      updateHold();
    }
  });
  document.addEventListener("visibilitychange", updateHold);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    updateHold();
  }, { threshold: 0.35 }).observe(stage);
  held = true;
  root.classList.add("is-held");
  setPlaying(playing);
});

})();
