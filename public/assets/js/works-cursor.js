/** The "View project" badge glides after the mouse while it is over a project. */
(function () {
  "use strict";

  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  Array.prototype.forEach.call(document.querySelectorAll(".work-card"), function (card) {
    var media = card.querySelector(".work-media");
    var badge = card.querySelector(".work-cursor");
    if (!media || !badge) return;

    var x = 0, y = 0, toX = 0, toY = 0, frame = null;

    function place() {
      badge.style.transform = "translate3d(" + x + "px," + y + "px,0)";
    }
    function follow() {
      var ease = calm ? 1 : 0.18;
      x += (toX - x) * ease;
      y += (toY - y) * ease;
      place();
      frame = Math.abs(toX - x) + Math.abs(toY - y) > 0.3 ? requestAnimationFrame(follow) : null;
    }
    function aim(e) {
      var box = media.getBoundingClientRect();
      toX = e.clientX - box.left;
      toY = e.clientY - box.top;
    }

    media.addEventListener("pointerenter", function (e) {
      aim(e);
      x = toX;
      y = toY;
      place();
      card.classList.add("is-pointing");
    });
    media.addEventListener("pointermove", function (e) {
      aim(e);
      if (!frame) frame = requestAnimationFrame(follow);
    });
    media.addEventListener("pointerleave", function () {
      card.classList.remove("is-pointing");
    });
    // keyboard users see the badge in the middle of the picture
    card.addEventListener("focus", function () {
      x = toX = media.clientWidth / 2;
      y = toY = media.clientHeight / 2;
      place();
    });
  });
})();
