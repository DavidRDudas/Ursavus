/* Ursavus: the one place to change when Saltglass moves forward.
   steamPageIsPublic  false: the site says "Coming to Steam in January 2027", no link
                      true:  a "Wishlist on Steam" button
   isReleased         true:  the button says "Get it on Steam" and the
                             "Coming January 2027" mark goes away */
window.URS_SETTINGS = {
  saltglass: {
    steamPageIsPublic: false,
    isReleased: false,
    steamUrl: "https://store.steampowered.com/app/6046430/Saltglass/"
  }
};

(function () {
  "use strict";
  var s = window.URS_SETTINGS.saltglass;
  if (!s.steamPageIsPublic && !s.isReleased) return;
  document.querySelectorAll("[data-saltglass-steam]").forEach(function (el) {
    var a = document.createElement("a");
    a.className = "btn steam-link magnetic";
    a.href = s.steamUrl;
    a.textContent = s.isReleased ? "Get it on Steam" : "Wishlist on Steam";
    el.replaceWith(a);
  });
  if (s.isReleased) document.querySelectorAll("[data-saltglass-badge]").forEach(function (el) { el.remove(); });
  if (s.isReleased) document.querySelectorAll("[data-saltglass-when]").forEach(function (el) { el.textContent = "On Steam"; });
})();
