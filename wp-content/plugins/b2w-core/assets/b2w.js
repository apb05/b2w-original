/* B2W Core front end: cookie banner, opening hours, map, live reviews, booking tracking, prototype tools. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var cfg = window.B2W || {};

  /* Booking, call, email, directions and gift card clicks as GA4 events (only sent after consent) */
  document.addEventListener("click", function (e) {
    var a = e.target.closest("a");
    if (!a || !window.gtag) return;
    var href = a.getAttribute("href") || "", proto = a.getAttribute("data-proto") || "";
    var type = href.indexOf("tel:") === 0 ? "click_to_call"
      : href.indexOf("mailto:") === 0 ? "click_email"
      : /janeapp/i.test(href) || /JaneApp/.test(proto) ? "booking_click"
      : /gift/i.test(href) || /gift card/.test(proto) ? "gift_card_click"
      : /google\.com\/maps/.test(href) ? "directions_click" : null;
    if (type) window.gtag("event", type, { link_text: a.textContent.trim().slice(0, 80), page_path: location.pathname });
  });

  /* Toast notices (prototype booking links, saved settings) */
  var toast = $("#toast"), timer;
  function notify(msg) {
    if (!toast) return;
    toast.textContent = msg; toast.classList.add("show");
    clearTimeout(timer); timer = setTimeout(function () { toast.classList.remove("show"); }, 4200);
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-proto]");
    if (a) { e.preventDefault(); notify(a.getAttribute("data-proto")); }
  });

  /* Prototype: outline every placeholder */
  var protoBtn = $("[data-proto-toggle]");
  if (protoBtn) {
    $$("td").forEach(function (td) { if (/TBC/.test(td.textContent)) td.setAttribute("data-ph", ""); });
    protoBtn.addEventListener("click", function () {
      var on = protoBtn.getAttribute("aria-pressed") !== "true";
      protoBtn.setAttribute("aria-pressed", String(on));
      protoBtn.textContent = on ? "Hide placeholders" : "Show placeholders";
      document.body.classList.toggle("show-ph", on);
      if (on) notify($$("[data-ph], .is-placeholder").length + " placeholders on this page are outlined.");
    });
  }

  /* Opening hours: highlight today and show open/closed in the clinic's time zone */
  try {
    var hours = cfg.hours || [];
    var parts = new Intl.DateTimeFormat("en-GB", { timeZone: cfg.tz || "Europe/London", weekday: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
    var get = function (t) { return parts.filter(function (p) { return p.type === t; })[0].value; };
    var day = get("weekday"), mins = +get("hour") * 60 + +get("minute");
    var toM = function (t) { var x = t.split(":"); return +x[0] * 60 + +x[1]; };
    var fmt = function (t) { var x = t.split(":").map(Number), h = x[0] % 12 || 12; return h + (x[1] ? ":" + String(x[1]).padStart(2, "0") : "") + (x[0] >= 12 ? "pm" : "am"); };
    var idx = Math.max(0, hours.map(function (h) { return h.day; }).indexOf(day)), today = hours[idx], text = "", open = false;
    if (today && !today.closed && mins >= toM(today.open) && mins < toM(today.close)) { open = true; text = "Open now until " + fmt(today.close); }
    else if (today && !today.closed && mins < toM(today.open)) text = "Closed now, opens today at " + fmt(today.open);
    else for (var i = 1; i <= 7; i++) { var h = hours[(idx + i) % hours.length]; if (h && !h.closed) { text = "Closed now, opens " + (i === 1 ? "tomorrow" : h.day) + " at " + fmt(h.open); break; } }
    if (text) $$("[data-open-status]").forEach(function (el) { el.hidden = false; el.classList.toggle("is-open", open); $(".status-text", el).textContent = text; });
    $$('.hours tr[data-day="' + day + '"]').forEach(function (tr) { tr.classList.add("is-today"); $(".today-tag", tr).hidden = false; });
  } catch (err) {}

  /* Map: Google Maps loads only when the visitor asks (faster, and no Google cookies before then) */
  $$("[data-map]").forEach(function (m) {
    var btn = $(".map-load", m);
    if (!btn) return;
    btn.addEventListener("click", function () {
      var f = document.createElement("iframe");
      f.src = m.getAttribute("data-map"); f.title = "Map showing the clinic's location"; f.loading = "lazy";
      f.referrerPolicy = "no-referrer-when-downgrade"; f.allowFullscreen = true;
      m.innerHTML = ""; m.appendChild(f); f.focus();
    });
  });

  /* Live Google reviews, loaded after the page */
  var reviews = $("[data-reviews-live]");
  if (reviews && cfg.reviews && "fetch" in window) {
    fetch(cfg.reviews).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) return;
      var esc = function (s) { var x = document.createElement("div"); x.textContent = s || ""; return x.innerHTML; };
      var star = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill="currentColor"/></svg>';
      $(".reviews-summary", reviews).outerHTML = '<div class="reviews-summary"><span class="g-mark" aria-hidden="true">G</span><div><p class="r-score">' + (d.rating ? d.rating.toFixed(1) + " out of 5" : "Google reviews") + '</p><p class="r-count">Based on ' + d.count + " Google reviews</p></div></div>";
      $(".review-grid", reviews).innerHTML = d.reviews.map(function (r) {
        return '<li><figure class="review"><div class="stars" role="img" aria-label="' + r.rating + ' out of 5 stars">' + new Array(r.rating + 1).join(star) + "</div><blockquote><p>" + esc(r.text) + "</p></blockquote><figcaption>" + esc(r.author) + (r.when ? " · " + esc(r.when) : "") + " · Google</figcaption></figure></li>";
      }).join("");
    }).catch(function () {});
  }

  /* Cookie banner (shown by the head script before this file runs, so it paints with the page) */
  var banner = $("#cookie-banner");
  if (banner && window.b2wConsent) {
    var prefs = $("#cookie-prefs", banner), manage = $('[data-consent="manage"]', banner), box = $("#pref-analytics", banner), opener = null;
    var show = function () {
      opener = document.activeElement;
      root.classList.add("cookie-show");
      var c = window.b2wConsent.get(); box.checked = !!(c && c.analytics);
      prefs.hidden = false; manage.setAttribute("aria-expanded", "true"); box.focus();
    };
    var hide = function () {
      root.classList.remove("cookie-show", "needs-consent");
      prefs.hidden = true; manage.setAttribute("aria-expanded", "false");
      if (opener && opener !== document.body && document.contains(opener)) opener.focus();
    };
    banner.addEventListener("click", function (e) {
      var b = e.target.closest("[data-consent]"); if (!b) return;
      var v = b.getAttribute("data-consent");
      if (v === "accept") { window.b2wConsent.set(true); hide(); }
      else if (v === "reject") { window.b2wConsent.set(false); hide(); }
      else { var o = prefs.hidden; prefs.hidden = !o; manage.setAttribute("aria-expanded", String(o)); if (o) box.focus(); }
    });
    prefs.addEventListener("submit", function (e) { e.preventDefault(); window.b2wConsent.set(box.checked); hide(); notify("Your cookie choices have been saved."); });
    document.addEventListener("click", function (e) {
      var t = e.target.closest('[data-cookie-settings], a[href="#cookie-settings"]');
      if (t) { e.preventDefault(); show(); }
    });
  }
})();
