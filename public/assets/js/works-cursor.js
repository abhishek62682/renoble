/** The "View project" badge glides after the mouse while it is over a project. */
(function () {
  "use strict";

  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  Array.prototype.forEach.call(document.querySelectorAll(".work-card"), function (card) {
    var media = card.querySelector(".work-media");
    var badge = card.querySelector(".work-cursor");
    if (!media || !badge) return;

    var x = 0, y = 0, toX = 0, toY = 0, frame = null, last = 0;

    function place() {
      badge.style.translate = x + "px " + y + "px";
    }
    function follow(now) {
      // the same glide on 60Hz and 120Hz screens
      var dt = last ? Math.min(now - last, 50) : 16.7;
      last = now;
      var ease = calm ? 1 : 1 - Math.exp(-dt / 70);
      x += (toX - x) * ease;
      y += (toY - y) * ease;
      place();
      if (Math.abs(toX - x) + Math.abs(toY - y) > 0.1) {
        frame = requestAnimationFrame(follow);
      } else {
        frame = null;
        last = 0;
      }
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
