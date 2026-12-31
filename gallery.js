/* Ursavus: a game's row of pictures, and opening them large. Without this
   script the row still scrolls and each picture is a plain link to its file. */
(function () {
  "use strict";
  const links = [].slice.call(document.querySelectorAll("[data-shot]"));
  // A row that holds more than fits gets buttons and says which pictures are in view.
  document.querySelectorAll(".shots").forEach(function (row) {
    const all = row.children; if (all.length < 4) return;
    const bar = document.createElement("div"), at = document.createElement("span"); bar.className = "shots-more"; bar.append(at);
    function step() { return all[1].offsetLeft - all[0].offsetLeft; }
    function fits() { return Math.max(1, Math.round(row.clientWidth / step())); }
    function button(text, label, dir) { const b = document.createElement("button"); b.type = "button"; b.textContent = text; b.setAttribute("aria-label", label); b.addEventListener("click", function () { const calm = matchMedia("(prefers-reduced-motion: reduce)").matches; row.scrollBy({ left: dir * fits() * step(), behavior: calm ? "auto" : "smooth" }); }); bar.append(b); return b; }
    const back = button("Previous", "Previous pictures", -1), on = button("Next", "Next pictures", 1);
    function tell() { if (!step()) return; const n = fits(), first = Math.round(row.scrollLeft / step()); at.textContent = "Pictures " + (first + 1) + " to " + Math.min(all.length, first + n) + " of " + all.length; back.disabled = first === 0; on.disabled = first + n >= all.length; }
    row.after(bar); row.addEventListener("scroll", tell, { passive: true }); new ResizeObserver(tell).observe(row); tell();
  });
  if (!links.length || !window.HTMLDialogElement) return;
  const box = document.createElement("dialog"), img = document.createElement("img"), row = document.createElement("div");
  box.className = "viewer"; row.className = "viewer-row";
  let set = [], at = 0;
  function show(i) { at = (i + set.length) % set.length; const small = set[at].querySelector("img"); img.src = set[at].href; img.alt = small.alt; }
  function make(text, fn) { const b = document.createElement("button"); b.type = "button"; b.className = "btn"; b.textContent = text; b.addEventListener("click", fn); row.append(b); return b; }
  make("Previous", function () { show(at - 1); }); make("Next", function () { show(at + 1); }); make("Close", function () { box.close(); });
  box.setAttribute("aria-label", "Pictures"); box.append(img, row); document.body.append(box);
  links.forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault(); set = [].slice.call(a.parentNode.querySelectorAll("[data-shot]")); show(set.indexOf(a)); box.showModal();
    });
  });
  box.addEventListener("click", function (e) { if (e.target === box) box.close(); });
  box.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") show(at + 1); else if (e.key === "ArrowLeft") show(at - 1); });
  box.addEventListener("close", function () { if (set[at]) set[at].focus({ preventScroll: true }); });
})();
