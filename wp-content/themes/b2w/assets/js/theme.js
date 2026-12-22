/* B2W theme: header and menus. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };

  var header = $("#site-header");
  if (header) {
    var onScroll = function () { header.classList.toggle("is-scrolled", window.scrollY > 4); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    var toggle = $(".menu-toggle", header), menu = $("#mobile-menu");
    var setMenu = function (open, focusBack) {
      toggle.setAttribute("aria-expanded", String(open));
      menu.hidden = !open;
      if (open) { var first = $("a", menu); if (first) first.focus(); }
      else if (focusBack) toggle.focus();
    };
    if (toggle && menu) {
      toggle.addEventListener("click", function () { setMenu(toggle.getAttribute("aria-expanded") !== "true"); });
      document.addEventListener("click", function (e) { if (!menu.hidden && !header.contains(e.target)) setMenu(false); });
      window.matchMedia("(min-width: 1100px)").addEventListener("change", function (m) { if (m.matches) setMenu(false); });
    }

    var sub = $(".has-sub", header), subBtn = sub && $(".sub-toggle", sub);
    var setSub = function (open) { sub.classList.toggle("open", open); subBtn.setAttribute("aria-expanded", String(open)); };
    if (sub && subBtn) {
      subBtn.addEventListener("click", function () { setSub(!sub.classList.contains("open")); });
      sub.addEventListener("focusout", function (e) { if (!sub.contains(e.relatedTarget)) setSub(false); });
      sub.addEventListener("mouseleave", function () { sub.classList.remove("suppress"); });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (menu && !menu.hidden) setMenu(false, true);
      if (sub && (sub.classList.contains("open") || sub.matches(":hover"))) {
        var had = sub.classList.contains("open");
        setSub(false); sub.classList.add("suppress");
        if (had) subBtn.focus();
      }
    });
  }
})();

/* Motion: play small one-off animations as their section scrolls into view.
   Without this script, or with reduced motion on, everything is simply visible. */
(function () {
  "use strict";
  if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var items = document.querySelectorAll(".steps, .review-grid, .checks, .why-list, .map-pin");
  if (!items.length) return;
  var seen = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add("play");
      seen.unobserve(e.target);
    });
  }, { threshold: 0.25 });
  items.forEach(function (el) { seen.observe(el); });
})();

/* Scroll reveals. Only content below the first screen is ever hidden, and only by this script,
   so the page is complete without it. Items arriving together follow one another by a beat. */
(function () {
  "use strict";
  if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var kinds = {
    up: ".section-head, .t-grid > li, .offer, .pr-grid > li, .pr-list > li, .review-grid > li, .post-grid > li, .price-group, .contact-cards > li, .travel > li, .wp-block-details, .type, .article-cta, .block > h2, .wp-block-table.compare, .pay-copy, .prose > h2, .closing-inner > *",
    left: ".loc-grid > div:first-child, .about-grid > .prose, .footer-brand",
    right: ".why-item, .why-row, .loc-info > *, .expect li, .gift-card-box",
    grow: ".gift-inner, .step"
  };
  var fold = window.innerHeight * 0.92, all = [];
  Object.keys(kinds).forEach(function (kind) {
    document.querySelectorAll(kinds[kind]).forEach(function (el) {
      if (el.getBoundingClientRect().top < fold) return;
      all.push([el, kind]);
    });
  });
  var io = new IntersectionObserver(function (entries) {
    entries.filter(function (e) { return e.isIntersecting; }).forEach(function (e, i) {
      var el = e.target;
      io.unobserve(el);
      el.style.setProperty("--wait", Math.min(i, 6) * 90 + "ms");
      el.classList.add("is-in");
      el.addEventListener("animationend", function done(ev) {
        if (ev.target !== el) return;
        el.removeEventListener("animationend", done);
        el.classList.remove("reveal", "is-in", "from-up", "from-left", "from-right", "from-grow");
        el.style.removeProperty("--wait");
      });
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
  all.forEach(function (x) { x[0].classList.add("reveal", "from-" + x[1]); io.observe(x[0]); });
  /* Keyboard users: never leave focus on something still hidden. */
  document.addEventListener("focusin", function (e) {
    var el = e.target.closest(".reveal:not(.is-in)");
    if (el) { io.unobserve(el); el.classList.remove("reveal"); }
  });
})();

/* Page changes: the photo (or icon) of the card you click grows into the photo of the page it opens. */
(function () {
  "use strict";
  document.addEventListener("click", function (e) {
    var link = e.target.closest("a"), card = link && link.closest(".t-card, .post-card, .pr-card");
    var from = card && card.querySelector(".frame, .t-icon");
    if (!from || link.classList.contains("btn")) return;
    document.querySelectorAll(".page-hero-media .frame, .article-img").forEach(function (el) { el.style.viewTransitionName = "none"; });
    document.querySelectorAll("[data-vt]").forEach(function (el) { el.style.viewTransitionName = ""; el.removeAttribute("data-vt"); });
    from.setAttribute("data-vt", ""); from.style.viewTransitionName = "page-photo";
  });
  /* Coming back with the browser's Back button: undo the hand-off. */
  window.addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    document.querySelectorAll("[data-vt], .page-hero-media .frame, .article-img").forEach(function (el) { el.style.viewTransitionName = ""; el.removeAttribute("data-vt"); });
  });
})();
