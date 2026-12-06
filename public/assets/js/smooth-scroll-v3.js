/* v3 scrolling: Lenis smooths the mouse wheel / trackpad, GSAP ScrollToPlugin drives clicks on in-page links. */
(function () {
  if (!window.gsap || !window.ScrollToPlugin) return;
  gsap.registerPlugin(ScrollToPlugin);

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var lenis = null;

  if (window.Lenis && !reduce) {
    lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true });
    window.lenis = lenis;
    if (window.ScrollTrigger) lenis.on("scroll", window.ScrollTrigger.update);
    gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);
  }

  var HEAD_GAP = 120; // where a section heading lands, below the navbar
  var TOP_GAP = 96;

  function destination(hash) {
    if (hash === "#" || hash === "" || hash === "#top") return 0;
    var section = document.getElementById(hash.slice(1));
    if (!section) return null;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    // "Design in Motion" is a scroll-driven scene: land a little way in, where its two headline words are on screen
    var scene = section.querySelector(".sc-scroll");
    if (scene) {
      var top = scene.getBoundingClientRect().top + window.scrollY;
      return Math.min(max, top + Math.max(scene.offsetHeight - window.innerHeight, 0) * (2.5 / 14));
    }
    // aim at the section's heading, so every menu item lands at the same height whatever the section padding is
    var head = section.querySelector(".heading-wrapper, .about-statement, .why__title");
    var el = head || section;
    var y = el.getBoundingClientRect().top + window.scrollY - (head ? HEAD_GAP : TOP_GAP);
    return Math.max(0, Math.min(max, y));
  }

  function go(hash, push) {
    var y = destination(hash);
    if (y === null) return false;
    var distance = Math.abs(y - window.scrollY);
    // drop any wheel momentum so it does not fight the tween
    if (lenis) { lenis.stop(); lenis.start(); }
    gsap.to(window, {
      duration: reduce ? 0 : Math.min(1.6, Math.max(0.8, distance / 1800)),
      scrollTo: { y: y, autoKill: true },
      ease: "power3.inOut",
      overwrite: true,
    });
    if (push && window.history && history.pushState) {
      history.pushState(null, "", hash === "#" ? location.pathname + location.search : hash);
    }
    return true;
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || a.hasAttribute("data-lang")) return;
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    if (go(a.getAttribute("href"), true)) e.preventDefault();
  });

  // Deep link (e.g. /#pricing): glide to the section once the page is ready
  window.addEventListener("load", function () {
    if (location.hash && location.hash.length > 1) {
      setTimeout(function () { go(location.hash, false); }, 600);
    }
  });
})();
