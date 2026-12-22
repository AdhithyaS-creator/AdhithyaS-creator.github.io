// Scroll motion for the sections below the hero. Everything is hidden only once this
// script has added "motion" to <html>, so without it (or with reduced motion) the page
// is simply still.
(function () {
  "use strict";
  var root = document.documentElement, reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function all(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }

  /* Redline: draw each score as a bar under its row (also after the live data replaces the rows) */
  var rl = document.getElementById("rlRows");
  function bars() {
    Array.prototype.forEach.call(rl.children, function (li, i) {
      var n = li.querySelectorAll(".num:not(.pos)");
      li.style.setProperty("--i", i);
      li.style.setProperty("--a", (parseFloat(n[0] && n[0].textContent) || 0) / 100);
      li.style.setProperty("--g", (parseFloat(n[1] && n[1].textContent) || 0) / 100);
    });
  }
  if (rl) { bars(); if (window.MutationObserver) new MutationObserver(bars).observe(rl, { childList: true }); }

  if (reduce || !("IntersectionObserver" in window)) return;
  root.classList.add("motion");

  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      io.unobserve(e.target); e.target.classList.add("in");
      if (e.target.classList.contains("visual")) setTimeout(function () { e.target.classList.add("settled"); }, 1100);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
  all(".proj, .proj .visual, .more, .kit > div").forEach(function (el) { io.observe(el); });

  /* panels lean a few degrees towards the cursor */
  if (window.matchMedia("(hover: hover)").matches) all(".proj .visual").forEach(function (el) {
    el.addEventListener("pointermove", function (e) {
      var b = el.getBoundingClientRect();
      el.style.setProperty("--ry", (((e.clientX - b.left) / b.width - .5) * 5).toFixed(2) + "deg");
      el.style.setProperty("--rx", ((.5 - (e.clientY - b.top) / b.height) * 4).toFixed(2) + "deg");
    });
    el.addEventListener("pointerleave", function () { el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); });
  });

  /* Experience: a light runs down the stints as you scroll */
  var stints = document.querySelector(".stints"), queued = false;
  function run() {
    queued = false;
    var b = stints.getBoundingClientRect(), p = (window.innerHeight * .62 - b.top) / b.height;
    stints.style.setProperty("--run", Math.max(0, Math.min(1, p)).toFixed(4));
  }
  function ask() { if (!queued) { queued = true; requestAnimationFrame(run); } }
  window.addEventListener("scroll", ask, { passive: true }); window.addEventListener("resize", ask); run();
})();
