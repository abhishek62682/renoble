/* index-v3 only: testimonials as a carousel (two cards at a time, one on phones) with previous / next buttons and page dots. */
(function () {
  "use strict";

  var track = document.querySelector("#testimonials .testimonials-grid");
  if (!track) return;

  var nav = document.createElement("div");
  nav.className = "tst-nav";

  function gap() { return parseFloat(getComputedStyle(track).columnGap) || 0; }
  function page() { return track.clientWidth + gap(); }
  function behaviour() { return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"; }

  function button(dir, label, icon) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "tst-nav__btn";
    b.setAttribute("aria-label", label);
    b.innerHTML = '<i class="' + icon + '" aria-hidden="true"></i>';
    b.addEventListener("click", function () {
      track.scrollBy({ left: dir * page(), behavior: behaviour() });
    });
    nav.appendChild(b);
    return b;
  }

  var prev = button(-1, "Previous testimonials", "ri-arrow-left-line");
  var dots = document.createElement("div");
  dots.className = "tst-dots";
  nav.appendChild(dots);
  var next = button(1, "Next testimonials", "ri-arrow-right-line");
  track.insertAdjacentElement("afterend", nav);

  /* one dot per page: two pages on desktop, one per card on phones */
  function build() {
    var count = Math.max(1, Math.ceil((track.scrollWidth + gap()) / page() - 0.05));
    if (dots.children.length === count) return;
    dots.innerHTML = "";
    for (var i = 0; i < count; i++) {
      var d = document.createElement("button");
      d.type = "button";
      d.className = "tst-dot";
      d.setAttribute("aria-label", "Go to testimonials page " + (i + 1));
      d.addEventListener("click", (function (n) {
        return function () { track.scrollTo({ left: n * page(), behavior: behaviour() }); };
      })(i));
      dots.appendChild(d);
    }
  }

  /* grey out the arrow that has nowhere left to go and mark the current page */
  function sync() {
    var atEnd = track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;
    prev.disabled = track.scrollLeft <= 2;
    next.disabled = atEnd;
    var current = atEnd ? dots.children.length - 1 : Math.round(track.scrollLeft / page());
    Array.prototype.forEach.call(dots.children, function (d, i) {
      if (i === current) d.setAttribute("aria-current", "true");
      else d.removeAttribute("aria-current");
    });
  }
  function refresh() { build(); sync(); }
  track.addEventListener("scroll", sync, { passive: true });
  window.addEventListener("resize", refresh);
  window.addEventListener("load", refresh);
  refresh();
})();
