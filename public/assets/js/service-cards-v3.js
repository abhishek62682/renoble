/* Service cards (v3). Mouse and keyboard show the details through CSS (:hover / :focus-visible).
   On touch screens the first tap opens the details and the second tap follows the card's link. */
(function () {
  var cards = Array.prototype.slice.call(document.querySelectorAll("#services .service-block"));
  var noHover = window.matchMedia("(hover: none)");
  function closeAll(except) {
    cards.forEach(function (c) { if (c !== except) c.classList.remove("is-open"); });
  }
  // capture phase, so this runs before the smooth-scroll link handling
  window.addEventListener("click", function (e) {
    var card = e.target.closest && e.target.closest("#services .service-block");
    closeAll(card);
    if (!card || !noHover.matches || e.detail === 0 || card.classList.contains("is-open")) return;
    e.preventDefault();
    e.stopPropagation();
    card.classList.add("is-open");
  }, true);
})();
