(function () {
  "use strict";

  function applyInr() {
    var nodes = document.querySelectorAll("[data-pricing]");
    Array.prototype.forEach.call(nodes, function (node) {
      var amount = node.getAttribute("data-inr-amount");
      if (!amount) return;
      var symbolEl = node.querySelector("[data-currency-symbol]");
      var amountEl = node.querySelector("[data-currency-amount]");
      if (symbolEl) symbolEl.textContent = "₹";
      if (amountEl) amountEl.textContent = amount;
    });
  }

  // India has one time zone, reported under either of these names.
  function isIndiaTimeZone() {
    try {
      var zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      return zone === "Asia/Kolkata" || zone === "Asia/Calcutta";
    } catch (e) {
      return false;
    }
  }

  // The country by IP address, if the server offers it at /api/geo; otherwise null.
  function countryFromServer() {
    var h = window.location.hostname;
    if (h === "localhost" || h === "127.0.0.1" || h === "") return Promise.resolve(null);
    return fetch("/api/geo", { cache: "no-store" })
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .then(function (data) {
        return (data && data.country) || null;
      })
      .catch(function () {
        return null;
      });
  }

  // Visitors in India see rupees, everyone else the default dollar prices.
  function init() {
    if (!document.querySelector("[data-pricing]")) return;

    // add ?currency=inr or ?currency=usd to the address to check either price list
    var forced = /[?&]currency=(inr|usd)\b/i.exec(window.location.search);
    if (forced) {
      if (forced[1].toLowerCase() === "inr") applyInr();
      return;
    }

    countryFromServer().then(function (country) {
      if (country ? country === "IN" : isIndiaTimeZone()) applyInr();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
