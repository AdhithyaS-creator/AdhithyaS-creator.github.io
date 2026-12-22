// Light/dark switch. The inline script in <head> sets data-theme before paint;
// this wires up the buttons and follows the system setting until the visitor picks one.
(function () {
  var root = document.documentElement;
  var media = window.matchMedia("(prefers-color-scheme: dark)");
  var buttons = document.querySelectorAll(".theme-btn");
  function stored() { try { return localStorage.getItem("theme"); } catch (e) { return null; } }
  function sync() {
    var dark = root.getAttribute("data-theme") === "dark";
    buttons.forEach(function (b) {
      b.setAttribute("aria-pressed", String(dark));
      b.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
      b.title = dark ? "Light mode" : "Dark mode";
    });
  }
  function apply(theme) { root.setAttribute("data-theme", theme); sync(); }
  buttons.forEach(function (b) {
    b.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      try { localStorage.setItem("theme", next); } catch (e) {}
      apply(next);
    });
  });
  media.addEventListener("change", function (e) { if (!stored()) apply(e.matches ? "dark" : "light"); });
  sync();
})();
