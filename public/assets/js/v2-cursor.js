/** A small dot that glides after the mouse (index-v2.html). The normal pointer stays visible. */
(function () {
  "use strict";

  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var dot = document.createElement("div");
  dot.className = "v2-cursor";
  dot.setAttribute("aria-hidden", "true");
  document.body.appendChild(dot);

  var x = 0, y = 0, toX = 0, toY = 0, frame = null, seen = false;

  function place() {
    dot.style.transform = "translate3d(" + x + "px," + y + "px,0)";
  }
  function follow() {
    var ease = calm ? 1 : 0.16;
    x += (toX - x) * ease;
    y += (toY - y) * ease;
    place();
    frame = Math.abs(toX - x) + Math.abs(toY - y) > 0.2 ? requestAnimationFrame(follow) : null;
  }

  window.addEventListener("pointermove", function (e) {
    if (e.pointerType !== "mouse") return;
    toX = e.clientX;
    toY = e.clientY;
    if (!seen) {
      seen = true;
      x = toX;
      y = toY;
      place();
    }
    dot.classList.add("is-on");
    // grow a little over anything clickable
    var t = e.target;
    dot.classList.toggle("is-over", !!(t.closest && t.closest("a, button, summary, input, textarea, select, label")));
    if (!frame) frame = requestAnimationFrame(follow);
  }, { passive: true });

  document.documentElement.addEventListener("mouseleave", function () {
    dot.classList.remove("is-on");
    seen = false;
  });
})();
