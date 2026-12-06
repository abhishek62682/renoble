/* index-v3 only: a dot that follows the mouse with a fading line behind it.
   Over buttons it opens into a ring. Text links get no underline.
   The normal pointer stays visible. */
(function () {
  "use strict";

  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var DOT = 6;         // dot radius, px
  var RING = 17;       // ring radius over buttons
  var LINE = 3;        // trail width next to the dot
  var GREEN = "16,208,127"; // the site's --green (#10d07f), as r,g,b
  var TRAIL_MS = 260;  // how long the trail lasts
  var FOLLOW = 55;     // smaller = the dot sticks closer to the mouse (ms)

  var BUTTONS = 'button, input[type="submit"], .v2-nav__btn, .v2-btn, .about-pill, .prc__btn, .floating-cta, .v2-nav__brand, .ftr2__social a, .service-block, .faq-question, .sc-links a, .sc-more, .v2-ann__link';

  var canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:2147483000";
  document.body.appendChild(canvas);
  var ctx = canvas.getContext("2d");

  var mouse = { x: 0, y: 0 };
  var dot = { x: 0, y: 0 };
  var trail = [];
  var hover = null;    // button under the mouse
  var kind = "";       // "" or "button"
  var ring = 0;        // 0 = dot, 1 = ring
  var inside = false;
  var frame = null;
  var last = 0;

  function size() {
    var ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    wake();
  }

  function look(target) {
    hover = target && target.closest ? target.closest(BUTTONS) : null;
    kind = hover ? "button" : "";
  }

  function mix(a, b, t) { return a + (b - a) * t; }

  function draw(now) {
    var dt = last ? Math.min(now - last, 50) : 16.7;
    last = now;
    var ease = 1 - Math.exp(-dt / FOLLOW);
    var morph = 1 - Math.exp(-dt / 70);

    dot.x += (mouse.x - dot.x) * ease;
    dot.y += (mouse.y - dot.y) * ease;
    ring += ((kind === "button" ? 1 : 0) - ring) * morph;
    var moved = trail.length ? Math.abs(trail[trail.length - 1].x - dot.x) + Math.abs(trail[trail.length - 1].y - dot.y) : 1;
    if (moved > 0.5) trail.push({ x: dot.x, y: dot.y, t: now });
    while (trail.length && now - trail[0].t > TRAIL_MS) trail.shift();

    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    if (inside) {
      ctx.lineCap = "round";
      for (var i = 1; i < trail.length; i++) {
        var life = 1 - (now - trail[i].t) / TRAIL_MS;
        if (life <= 0) continue;
        ctx.strokeStyle = "rgba(" + GREEN + "," + (life * 0.9).toFixed(3) + ")";
        ctx.lineWidth = Math.max(0.5, LINE * life);
        ctx.beginPath();
        ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
        ctx.lineTo(trail[i].x, trail[i].y);
        ctx.stroke();
      }

      /* the dot, opening into a ring over buttons */
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, mix(DOT, RING, ring), 0, Math.PI * 2);
      ctx.fillStyle = "rgba(" + GREEN + "," + mix(1, 0.18, ring).toFixed(3) + ")";
      ctx.fill();
      if (ring > 0.02) {
        ctx.strokeStyle = "rgba(" + GREEN + "," + (ring * 0.85).toFixed(3) + ")";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    /* sleep once everything has settled */
    var busy = trail.length > 1 ||
      Math.abs(mouse.x - dot.x) + Math.abs(mouse.y - dot.y) > 0.1 ||
      Math.abs((kind === "button" ? 1 : 0) - ring) > 0.01;
    if (busy) {
      frame = requestAnimationFrame(draw);
    } else {
      frame = null;
      last = 0;
    }
  }

  function wake() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  window.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch") return;
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    if (!inside) {
      inside = true;
      dot.x = mouse.x;
      dot.y = mouse.y;
      trail.length = 0;
    }
    look(e.target);
    wake();
  }, { passive: true });
  document.documentElement.addEventListener("mouseleave", function () {
    inside = false;
    trail.length = 0;
    wake();
  });
  window.addEventListener("scroll", function () {
    if (!inside) return;
    look(document.elementFromPoint(mouse.x, mouse.y));
    wake();
  }, { passive: true });
  window.addEventListener("resize", size);
  size();
})();
