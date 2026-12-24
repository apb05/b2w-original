/* Booking window: Book links open a window inside the site to choose a treatment and a person.
   "Choose a time" then opens that exact choice on Jane in a new tab, because Jane does not allow its pages to be embedded.
   Without this script, or if the price list can't be read, every link simply goes to Jane. */
window.b2wBooking = function (options) {
  "use strict";
  if (typeof HTMLDialogElement === "undefined" || !HTMLDialogElement.prototype.showModal) return;
  var JANE = /^https:\/\/back2well-being\.janeapp\.co\.uk/;
  var base = "https://back2well-being.janeapp.co.uk";
  var data = null, pending = null, dialog, body, opener, history = [];
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
  var first = function (name) { return name.replace(/^Dr\.?\s+/i, "").split(" ")[0]; };
  var load = function () {
    if (!pending) pending = Promise.resolve().then(options.load).then(function (d) {
      if (!d || !d.services.length || !d.people.length) throw new Error("No price list");
      return (data = d);
    }).catch(function (e) { pending = null; throw e; });
    return pending;
  };
  var service = function (id) { return data.services.filter(function (s) { return s.id === String(id); })[0]; };
  var person = function (id) { return data.people.filter(function (p) { return p.id === String(id); })[0]; };
  var byName = function (n) { return data.people.filter(function (p) { return first(p.name) === n; })[0]; };
  /* "Add £5 for massage with Melinda or Anna." becomes 5 for those two people. */
  var extra = function (s, who) {
    var m = /Add £(\d+)/.exec(s.surcharge || "");
    return m && who && new RegExp("\\b" + first(who.name) + "\\b").test(s.surcharge) ? +m[1] : 0;
  };
  var priceFor = function (s, t, who) {
    var m = /^£(\d+)$/.exec(t.price);
    return m ? "£" + (+m[1] + extra(s, who)) : t.price === "Free" ? "Free" : t.price.charAt(0).toUpperCase() + t.price.slice(1);
  };
  var arrow = '<svg class="bk-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  var row = function (s, t, who) {
    var only = !who && t.who.length === 1 ? byName(t.who[0]) : who;
    return '<li><button type="button" class="bk-row" data-go="treatment" data-s="' + s.id + '" data-t="' + esc(t.key) + '"' + (who ? ' data-p="' + who.id + '"' : "") + '><span><strong>' + esc(t.name) + "</strong><small>" + esc(t.min) + (t.note ? " · " + esc(t.note) : "") + '</small></span><span class="bk-price">' + esc(priceFor(s, t, only)) + "</span></button></li>";
  };
  var views = {
    home: function () {
      return { title: "What would you like to book?", html:
        '<ul class="bk-services">' + data.services.map(function (s) {
          return '<li><button type="button" class="bk-row" data-go="service" data-s="' + s.id + '"><strong>' + esc(s.name) + "</strong>" + arrow + "</button></li>";
        }).join("") + '</ul><h3>Or choose a person</h3><ul class="bk-people">' + data.people.map(function (p) {
          return '<li><button type="button" class="bk-pill" data-go="person" data-p="' + p.id + '">' + esc(p.name) + "</button></li>";
        }).join("") + "</ul>" };
    },
    service: function (v) {
      var s = service(v.s);
      return { title: s.name, html: (s.surcharge ? '<p class="bk-note">' + esc(s.surcharge) + "</p>" : "") + '<ul class="bk-list">' + s.treatments.map(function (t) { return row(s, t); }).join("") + "</ul>" };
    },
    person: function (v) {
      var p = person(v.p), n = first(p.name);
      return { title: "Book with " + n, sub: p.role, html: data.services.map(function (s) {
        var list = s.treatments.filter(function (t) { return t.who.indexOf(n) > -1; });
        return list.length ? "<h3>" + esc(s.name) + '</h3><ul class="bk-list">' + list.map(function (t) { return row(s, t, p); }).join("") + "</ul>" : "";
      }).join("") };
    },
    treatment: function (v) {
      var s = service(v.s), t = s.treatments.filter(function (x) { return x.key === v.t; })[0];
      var people = t.who.map(byName).filter(Boolean), one = people.length === 1;
      var chosen = one ? people[0] : person(v.p), add = extra(s, chosen);
      var url = chosen ? base + "/#/staff_member/" + chosen.id + "/treatment/" + t.id : base + "/#/discipline/" + s.id + "/treatment/" + t.id;
      var pick = one ? '<p class="bk-with">With <strong>' + esc(chosen.name) + "</strong>, " + esc(chosen.role) + "</p>"
        : '<fieldset class="bk-who"><legend>Who would you like to see?</legend>' + [null].concat(people).map(function (p) {
          var id = p ? p.id : "", plus = p ? extra(s, p) : 0;
          return '<label><input type="radio" name="bk-who" value="' + id + '"' + ((chosen ? chosen.id : "") === id ? " checked" : "") + "><span>" + (p ? esc(first(p.name)) : "Anyone") + (plus ? " <small>+£" + plus + "</small>" : "") + "</span></label>";
        }).join("") + "</fieldset>";
      return { title: t.name, sub: s.name, html:
        '<dl class="bk-facts"><div><dt>Length</dt><dd>' + esc(t.min) + "</dd></div><div><dt>Price</dt><dd>" + esc(priceFor(s, t, chosen)) + "</dd></div></dl>" +
        (add ? '<p class="bk-small">Includes the £' + add + " added for appointments with " + esc(first(chosen.name)) + ".</p>" : "") +
        (t.note ? '<p class="bk-note">' + esc(t.note) + "</p>" : "") + pick +
        (t.price === "Free" ? '<p class="bk-small">Examination and advice only, with no treatment. A £20 fee applies if you do not attend.</p>' : "") +
        '<a class="bk-cta" ' + (t.call ? 'href="' + esc(options.tel) + '">Call to book' : 'href="' + url + '" target="_blank" rel="noopener" data-bk-out>Choose a time' + arrow) + "</a>" +
        '<p class="bk-small" role="status">' + (t.call ? "This treatment is booked by phone." : "Live times open on our secure booking page in a new tab. This page stays open.") + "</p>" };
    }
  };

  var render = function (focus) {
    var v = history[history.length - 1], out = views[v.go](v);
    body.innerHTML = '<div class="bk-head">' + (history.length > 1 ? '<button type="button" class="bk-back" data-back>Back</button>' : "") +
      (out.sub ? '<p class="bk-sub">' + esc(out.sub) + "</p>" : "") + '<h2 id="bk-title" tabindex="-1">' + esc(out.title) + "</h2></div>" + out.html;
    body.scrollTop = 0;
    if (focus !== false) body.querySelector("#bk-title").focus();
  };
  var build = function () {
    dialog = document.createElement("dialog");
    dialog.className = "bk"; dialog.setAttribute("aria-labelledby", "bk-title");
    dialog.innerHTML = '<button type="button" class="bk-close" aria-label="Close booking window"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button><div class="bk-body"></div>';
    document.body.appendChild(dialog);
    body = dialog.querySelector(".bk-body");
    dialog.addEventListener("click", function (e) {
      if (e.target === dialog || e.target.closest(".bk-close")) return dialog.close();
      if (e.target.closest("[data-back]")) { history.pop(); return render(); }
      var b = e.target.closest("[data-go]");
      if (b) { history.push({ go: b.dataset.go, s: b.dataset.s, t: b.dataset.t, p: b.dataset.p }); return render(); }
      if (e.target.closest("[data-bk-out]")) body.querySelector('[role="status"]').textContent = "Your booking page has opened in a new tab. You can close this window.";
    });
    dialog.addEventListener("change", function (e) {
      if (e.target.name !== "bk-who") return;
      var value = e.target.value;
      history[history.length - 1].p = value;
      render(false);
      body.querySelector('input[name="bk-who"][value="' + value + '"]').focus();
    });
    dialog.addEventListener("close", function () { document.documentElement.classList.remove("bk-open"); if (opener) opener.focus(); });
  };

  /* Which view a Jane link asks for. Null means it isn't a booking link (sign-in, gift cards, calendar). */
  var target = function (href) {
    var h = href.replace(JANE, "").replace(/^\//, ""), m;
    if (!h) return { go: "home" };
    if ((m = /^#\/discipline\/(\d+)\/treatment\/(\d+)$/.exec(h))) return { go: "treatment", s: m[1], id: m[2] };
    if ((m = /^#\/discipline\/(\d+)$/.exec(h))) return { go: "service", s: m[1] };
    if ((m = /^#\/staff_member\/(\d+)$/.exec(h))) return { go: "person", p: m[1] };
    return null;
  };
  var known = function (v) {
    if (v.s && !service(v.s) || v.p && !person(v.p)) return false;
    if (v.go !== "treatment") return true;
    var t = service(v.s).treatments.filter(function (x) { return x.id === v.id; })[0];
    if (t) v.t = t.key;
    return !!t;
  };
  var links = document.querySelectorAll('a[href^="' + base + '"]');
  var hint = document.createElement("span");
  hint.id = "bk-hint"; hint.hidden = true; hint.textContent = "Opens in a new tab"; document.body.appendChild(hint);
  links.forEach(function (a) {
    if (target(a.getAttribute("href"))) a.setAttribute("aria-haspopup", "dialog");
    else { a.target = "_blank"; a.rel = "noopener"; a.setAttribute("aria-describedby", "bk-hint"); }
  });
  var bookLink = function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    return a && JANE.test(a.getAttribute("href")) && !a.closest(".bk") && target(a.getAttribute("href")) ? a : null;
  };
  /* Read the price list as soon as someone shows interest, so the window opens at once. */
  ["pointerover", "focusin", "touchstart"].forEach(function (type) {
    document.addEventListener(type, function (e) { if (!data && bookLink(e)) load().catch(function () {}); }, { passive: true });
  });
  document.addEventListener("click", function (e) {
    var a = bookLink(e);
    if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    var href = a.href, v = target(a.getAttribute("href"));
    a.setAttribute("aria-busy", "true");
    load().then(function () {
      if (!known(v)) throw new Error("Not on the price list");
      if (!dialog) build();
      history = [v];
      opener = a;
      render(false);
      document.documentElement.classList.add("bk-open");
      if (!dialog.open) dialog.showModal();
      body.querySelector("#bk-title").focus();
    }).catch(function () { location.href = href; }).then(function () { a.removeAttribute("aria-busy"); });
  });
};

/* This site's data: read from its own Prices and About pages, so editing those pages updates the window too. */
(function () {
  "use strict";
  var cfg = window.B2W_BOOKING;
  if (!cfg) return;
  var page = function (url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }).then(function (h) { return new DOMParser().parseFromString(h, "text/html"); });
  };
  var text = function (el) { return el ? el.textContent.replace(/\s+/g, " ").trim() : ""; };
  window.b2wBooking({
    tel: cfg.tel,
    load: function () {
      return Promise.all([page(cfg.prices), page(cfg.team)]).then(function (docs) {
        var services = [].map.call(docs[0].querySelectorAll(".price-group"), function (g) {
          var id = "";
          var treatments = [].map.call(g.querySelectorAll("tbody tr"), function (tr, i) {
            var td = tr.children, a = tr.querySelector("a"), href = a ? a.getAttribute("href") : "";
            var m = /discipline\/(\d+)\/treatment\/(\d+)/.exec(href), info = text(tr.querySelector(".with")), at = info.lastIndexOf("With ");
            if (m) id = m[1];
            return { key: String(i), id: m ? m[2] : "", name: text(td[0].firstChild), min: text(td[1]), price: text(td[2]), call: !m, note: info.slice(0, Math.max(at, 0)).trim().replace(/\.$/, ""), who: at < 0 ? [] : info.slice(at + 5).split(/, | or /) };
          });
          return { id: id, name: text(g.querySelector(".pg-title")), surcharge: text(g.querySelector(".surcharge")), treatments: treatments };
        }).filter(function (s) { return s.id; });
        var people = [].map.call(docs[1].querySelectorAll(".pr-card"), function (c) {
          var m = /staff_member\/(\d+)/.exec((c.querySelector('a[href*="staff_member"]') || { href: "" }).href);
          return { id: m ? m[1] : "", name: text(c.querySelector(".pr-name")), role: text(c.querySelector(".pr-role")) };
        }).filter(function (p) { return p.id; });
        return { services: services, people: people };
      });
    }
  });
})();
