// Extracted from src/pages/youth-leaders.astro for CSP (no inline scripts).
(() => {
const dialogs = document.querySelectorAll(".chapter-dialog");
const openChapter = (id) => {
  const dialog = document.getElementById(id);
  if (!dialog || dialog.open) return;
  dialog.showModal();
  history.replaceState(null, "", `#${id.replace(/^chapter-/, "")}`);
};
document.querySelectorAll(".chapter-tile").forEach((tile) => {
  tile.addEventListener("click", () => openChapter(tile.dataset.open));
});
dialogs.forEach((dialog) => {
  dialog.querySelector(".dialog-close")?.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    history.replaceState(null, "", location.pathname + location.search);
  });
});
if (location.hash) {
  try {
    openChapter(`chapter-${decodeURIComponent(location.hash.slice(1))}`);
  } catch {
  }
}

})();
