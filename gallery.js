/* Ursavus: opens a game's pictures large. Without this script each picture is
   a plain link to its file. */
(function () {
  "use strict";
  const links = [].slice.call(document.querySelectorAll("[data-shot]"));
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
