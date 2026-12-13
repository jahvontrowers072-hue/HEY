(function(){
"use strict";

/* ─────────────────────────────────────────────────────────────
   SITE SETTINGS
   API_URL: the address of your deployed backend (no slash at the end),
   e.g. "https://api.your-domain.com". Visitor tracking and the
   quote form send to it. Left blank, the form falls back to opening a
   pre-filled email and nothing is tracked.
   ───────────────────────────────────────────────────────────── */
var API_URL = "";
// Quote requests are emailed via Formspree (dashboard: formspree.io). A backend API_URL takes priority if set.
var FORMSPREE_URL = "https://formspree.io/f/mjykdlkk";
var FORM_ENDPOINT = API_URL ? API_URL + "/api/quote" : FORMSPREE_URL;
var BUSINESS_EMAIL = "clayontrowers6@gmail.com";

var $  = function(s,c){ return (c||document).querySelector(s); };
var $$ = function(s,c){ return Array.prototype.slice.call((c||document).querySelectorAll(s)); };
var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- always open at the top ---------- */
// Phones restore the old scroll spot on reload/reopen, and a shared link like /#quote
// would land at the form. Only honour a #section when it came from a link on this site.
var fromSite = false;
try{ fromSite = !!document.referrer && new URL(document.referrer).origin === location.origin; }catch(e){}
if("scrollRestoration" in history) history.scrollRestoration = "manual";
if(location.hash && !fromSite){
  history.replaceState(null, "", location.pathname + location.search);
}
if(!location.hash){
  window.scrollTo(0, 0);
  var touched = false;
  ["touchstart","wheel","keydown"].forEach(function(ev){
    window.addEventListener(ev, function(){ touched = true; }, { passive: true, once: true });
  });
  window.addEventListener("load", function(){ if(!touched && !location.hash) window.scrollTo(0, 0); });
}

/* ---------- year ---------- */
var yr = $("#yr"); if(yr) yr.textContent = new Date().getFullYear();
$$(".today").forEach(function(el){
  el.textContent = new Date().toLocaleDateString(undefined,{year:"numeric",month:"long",day:"numeric"});
});

/* ---------- hero video + vehicle strip: always moving, with a pause control ---------- */
var heroVid = $(".hero-media video");
var motionBtn = $("#motionToggle");
// Browsers sometimes skip autoplay (tab not visible yet, battery saver, reduce-motion);
// keep nudging it until it runs, unless the visitor has pressed pause.
function playHero(){
  if(!heroVid || !heroVid.paused || document.documentElement.classList.contains("motion-paused")) return;
  heroVid.muted = true;
  var p = heroVid.play(); if(p && p.catch) p.catch(function(){});
}
// The video file is attached after the page has loaded, so it never competes with the
// text, styles and poster image for bandwidth. Phones get a lighter 480p version.
function loadHeroVideo(){
  var small = window.matchMedia("(max-width: 760px)").matches;
  $$("source[data-src]", heroVid).forEach(function(s){
    if(small && s.hasAttribute("data-desktop-only")){ s.remove(); return; }
    s.src = small && s.getAttribute("data-src-mobile") ? s.getAttribute("data-src-mobile") : s.getAttribute("data-src");
  });
  heroVid.load();
  playHero();
}
if(heroVid){
  if(document.readyState === "complete") loadHeroVideo();
  else window.addEventListener("load", loadHeroVideo, { once: true });
  heroVid.addEventListener("canplay", playHero);
  document.addEventListener("visibilitychange", function(){ if(!document.hidden) playHero(); });
  ["pointerdown","keydown","touchstart","scroll"].forEach(function(ev){
    window.addEventListener(ev, playHero, { passive: true, once: true });
  });
}
if(motionBtn){
  motionBtn.addEventListener("click", function(){
    var paused = motionBtn.getAttribute("aria-pressed") !== "true";
    motionBtn.setAttribute("aria-pressed", String(paused));
    motionBtn.setAttribute("aria-label", paused ? "Play background video and moving banner" : "Pause background video and moving banner");
    document.documentElement.classList.toggle("motion-paused", paused);
    if(heroVid){ try{ paused ? heroVid.pause() : heroVid.play(); }catch(e){} }
  });
}

/* ---------- sticky nav + mobile call bar ---------- */
var nav = $("#nav"), mbar = $("#mbar"), heroEl = $(".hero"), quoteEl = $("#quote");
var onScroll = function(){
  var y = window.scrollY;
  nav.classList.toggle("scrolled", y > 24);
  if(mbar){
    var pastHero = y > (heroEl ? heroEl.offsetHeight * 0.6 : 200);
    var q = quoteEl ? quoteEl.getBoundingClientRect() : null;
    var atForm = !!q && q.top < window.innerHeight && q.bottom > 0;
    mbar.classList.toggle("show", pastHero && !atForm);
  }
};
onScroll();
window.addEventListener("scroll", onScroll, {passive:true});

/* ---------- mobile drawer ---------- */
var burger = $("#burger"), drawer = $("#drawer"), drawerLinks = $$("#drawer a"), lastFocus = null;
function setDrawer(open){
  nav.classList.toggle("menu-open", open);
  drawer.classList.toggle("open", open);
  drawer.setAttribute("aria-hidden", String(!open));
  burger.setAttribute("aria-expanded", String(open));
  burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  document.body.classList.toggle("is-locked", open);
  if(open){
    lastFocus = document.activeElement;
    drawerLinks.forEach(function(a,i){ a.style.animationDelay = (0.05 + i*0.045) + "s"; });
    var first = $("#drawer a"); if(first) setTimeout(function(){ first.focus(); }, 60);
  } else if(lastFocus){ lastFocus.focus(); }
}
burger.addEventListener("click", function(){ setDrawer(!drawer.classList.contains("open")); });
$$("#drawer a, #drawer .btn").forEach(function(a){
  a.addEventListener("click", function(){ setDrawer(false); });
});
document.addEventListener("keydown", function(e){
  if(e.key === "Escape" && drawer.classList.contains("open")) setDrawer(false);
  if(e.key === "Tab" && drawer.classList.contains("open")){
    var f = $$("a, button", drawer).filter(function(el){ return el.offsetParent !== null; });
    if(!f.length) return;
    var first = f[0], last = f[f.length-1];
    if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
    else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
  }
});

/* ---------- smooth scroll with sticky-nav offset ---------- */
// On phones and tablets the quote section is stacked (contact info first, form below),
// so "Get a Quote" buttons go straight to the form instead of the info.
function scrollTargetFor(id){
  var t = document.querySelector(id);
  if(id === "#quote" && t){
    var info = $(".quote-info", t), form = $("#quoteForm", t);
    if(info && form && form.getBoundingClientRect().top >= info.getBoundingClientRect().bottom - 1) return form;
  }
  return t;
}
function scrollToTarget(id, behavior){
  var t = scrollTargetFor(id);
  if(!t) return false;
  var off = nav.offsetHeight - 1;
  var y = t.getBoundingClientRect().top + window.pageYOffset - (id === "#top" ? 0 : off);
  window.scrollTo({ top: Math.max(0,y), behavior: behavior });
  return true;
}
$$('a[href^="#"]').forEach(function(a){
  a.addEventListener("click", function(e){
    var id = a.getAttribute("href");
    if(!id || id === "#" || a.hasAttribute("data-modal")) return;
    if(!document.querySelector(id)) return;
    e.preventDefault();
    scrollToTarget(id, reduce ? "auto" : "smooth");
  });
});
// Arriving from another page via /#quote (e.g. a service page's quote button): land on the form too.
// (Runs just after the browser's own jump to #quote, which would otherwise win.)
if(location.hash === "#quote"){
  window.addEventListener("load", function(){
    setTimeout(function(){ scrollToTarget("#quote", "auto"); }, 80);
  });
}

/* ---------- reveal on scroll ---------- */
var rvs = $$(".rv");
if("IntersectionObserver" in window && !reduce){
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(en){
      if(en.isIntersecting){ en.target.classList.add("in"); io.unobserve(en.target); }
    });
  }, { rootMargin:"0px 0px -10% 0px", threshold:0.08 });
  rvs.forEach(function(el){ io.observe(el); });
  // safety net — if the observer never fires (thumbnail capture, odd viewport),
  // make sure nothing is left stranded at opacity 0.
  setTimeout(function(){ rvs.forEach(function(el){ el.classList.add("in"); }); }, 2600);
} else {
  rvs.forEach(function(el){ el.classList.add("in"); });
}

/* ---------- scroll spy ---------- */
var navAnchors = $$(".nav-links a");
var spyIds = navAnchors.map(function(a){ return a.getAttribute("href"); })
                       .filter(function(h){ return h && h.charAt(0) === "#" && h.length > 1 && document.querySelector(h); });
if("IntersectionObserver" in window && spyIds.length){
  var spy = new IntersectionObserver(function(entries){
    entries.forEach(function(en){
      if(!en.isIntersecting) return;
      navAnchors.forEach(function(a){
        a.setAttribute("aria-current", String(a.getAttribute("href") === "#" + en.target.id));
      });
    });
  }, { rootMargin:"-45% 0px -50% 0px" });
  spyIds.forEach(function(h){ spy.observe(document.querySelector(h)); });
}

/* ---------- drag-to-compare slider (shade visualiser, before/after) ---------- */
function compareSlider(stage, handle){
  var split = 50, dragging = false;

  function applySplit(p){
    split = Math.max(0, Math.min(100, p));
    stage.style.setProperty("--split", split + "%");
    stage.setAttribute("aria-valuenow", Math.round(split));
    stage.setAttribute("aria-valuetext", "Comparison split at " + Math.round(split) + " percent");
  }
  function pointTo(clientX){
    var r = stage.getBoundingClientRect();
    applySplit(((clientX - r.left) / r.width) * 100);
  }
  stage.addEventListener("pointerdown", function(e){
    dragging = true;
    stage.setPointerCapture(e.pointerId);
    handle.style.transition = "none";
    pointTo(e.clientX);
  });
  stage.addEventListener("pointermove", function(e){
    if(!dragging) return;
    e.preventDefault();
    pointTo(e.clientX);
  });
  ["pointerup","pointercancel"].forEach(function(ev){
    stage.addEventListener(ev, function(e){
      if(!dragging) return;
      dragging = false;
      try{ stage.releasePointerCapture(e.pointerId); }catch(err){}
      handle.style.transition = "";
    });
  });
  stage.addEventListener("keydown", function(e){
    var step = e.shiftKey ? 10 : 4;
    if(e.key === "ArrowLeft"){ e.preventDefault(); applySplit(split - step); }
    else if(e.key === "ArrowRight"){ e.preventDefault(); applySplit(split + step); }
    else if(e.key === "Home"){ e.preventDefault(); applySplit(0); }
    else if(e.key === "End"){ e.preventDefault(); applySplit(100); }
  });
  applySplit(50);
  return { set: applySplit, get: function(){ return split; } };
}

/* ---------- shade visualiser ---------- */
(function(){
  var stage = $("#stage"); if(!stage) return;
  var filmR = $("#filmR"), tagR = $("#tagR"), btns = $$(".vlt");
  var slider = compareSlider(stage, $("#handle"));
  btns.forEach(function(b){
    b.addEventListener("click", function(){
      btns.forEach(function(o){ o.setAttribute("aria-pressed","false"); });
      b.setAttribute("aria-pressed","true");
      filmR.style.opacity = b.getAttribute("data-op");
      tagR.textContent = b.getAttribute("data-label");
      if(slider.get() > 92) slider.set(55);
    });
  });
})();

/* ---------- before / after ---------- */
(function(){
  var stage = $("#baStage"); if(stage) compareSlider(stage, $("#baHandle"));
  // Walkaround video plays only while on screen (like the hero); tap to pause/play. Respects the motion toggle.
  var fig = $(".ba-vid"), vid = fig && $("video", fig); if(!vid) return;
  var userPaused = false;
  function canPlay(){ return !userPaused && !document.documentElement.classList.contains("motion-paused"); }
  function play(){ var p = vid.play(); if(p && p.catch) p.catch(function(){}); }
  if("IntersectionObserver" in window){
    new IntersectionObserver(function(es){
      es.forEach(function(e){ if(e.isIntersecting && canPlay()) play(); else vid.pause(); });
    }, { threshold: 0.35 }).observe(vid);
  }
  fig.addEventListener("click", function(){
    if(vid.paused){ userPaused = false; play(); } else { userPaused = true; vid.pause(); }
  });
})();

/* ---------- Google tag events: leads for Google Analytics / Google Ads ---------- */
// gtag is defined in the page <head>; if it's blocked (ad blocker), nothing happens.
function track(name, params){
  try{ if(typeof window.gtag === "function") window.gtag("event", name, params || {}); }catch(e){}
}
document.addEventListener("click", function(e){
  var a = e.target.closest && e.target.closest('a[href^="tel:"]');
  if(a) track("click_to_call", { link_url: a.getAttribute("href"), page_path: location.pathname });
});

/* ---------- reviews: count clicks on "See more reviews" ---------- */
document.addEventListener("click", function(e){
  var a = e.target.closest && e.target.closest(".rev-more a");
  if(a) track("see_more_reviews", { page_path: location.pathname });
});

/* ---------- FAQ accordion ---------- */
$$(".faq-q").forEach(function(btn){
  var panel = btn.nextElementSibling;
  var id = "faq-p-" + Math.random().toString(36).slice(2,8);
  panel.id = id;
  btn.setAttribute("aria-controls", id);
  panel.setAttribute("data-open","false");
  btn.addEventListener("click", function(){
    var open = btn.getAttribute("aria-expanded") === "true";
    $$(".faq-q").forEach(function(o){
      if(o !== btn){
        o.setAttribute("aria-expanded","false");
        o.nextElementSibling.setAttribute("data-open","false");
      }
    });
    btn.setAttribute("aria-expanded", String(!open));
    panel.setAttribute("data-open", String(!open));
  });
});

/* ---------- gallery lightbox ---------- */
(function(){
  var gal = $("#gallery"); if(!gal) return;
  var items = $$("button", gal).map(function(b){
    var img = $("img", b), cap = $("figcaption", b);
    return {
      el: b,
      img: img,
      title: cap ? $("b",cap).textContent : "",
      sub:   cap ? $("span",cap).textContent : "",
      alt:   img.getAttribute("alt") || ""
    };
  });
  var lb = $("#lightbox"), lbImg = $("#lbImg"), lbTitle = $("#lbTitle"),
      lbSub = $("#lbSub"), lbCount = $("#lbCount");
  var idx = 0, opener = null;

  function show(i){
    idx = (i + items.length) % items.length;
    var it = items[idx];
    lbImg.src = it.img.getAttribute("data-full") || it.img.currentSrc || it.img.src;
    lbImg.alt = it.alt;
    lbTitle.textContent = it.title;
    lbSub.textContent = it.sub;
    lbCount.textContent = (idx+1) + " / " + items.length;
  }
  function open(i){
    opener = document.activeElement;
    show(i);
    lb.classList.add("open");
    lb.setAttribute("aria-hidden","false");
    document.body.classList.add("is-locked");
    $("#lbClose").focus();
  }
  function close(){
    lb.classList.remove("open");
    lb.setAttribute("aria-hidden","true");
    document.body.classList.remove("is-locked");
    if(opener) opener.focus();
  }
  items.forEach(function(it,i){ it.el.addEventListener("click", function(){ open(i); }); });
  var more = $("#galMore");
  if(more){
    var total = items.length;
    more.textContent = "View all " + total + " installs";
    more.addEventListener("click", function(){
      var open = gal.classList.toggle("collapsed") === false;
      more.setAttribute("aria-expanded", String(open));
      more.textContent = open ? "Show fewer" : "View all " + total + " installs";
      if(open){ $$(".more", gal).forEach(function(el){ el.classList.add("in"); }); }
      else { gal.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block:"start" }); }
    });
  }
  $("#lbClose").addEventListener("click", close);
  $("#lbPrev").addEventListener("click", function(){ show(idx-1); });
  $("#lbNext").addEventListener("click", function(){ show(idx+1); });
  lb.addEventListener("click", function(e){ if(e.target === lb) close(); });
  document.addEventListener("keydown", function(e){
    if(!lb.classList.contains("open")) return;
    if(e.key === "Escape") close();
    else if(e.key === "ArrowLeft") show(idx-1);
    else if(e.key === "ArrowRight") show(idx+1);
    else if(e.key === "Tab"){
      var f = $$("button", lb);
      var first = f[0], last = f[f.length-1];
      if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
      else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
    }
  });
  // swipe on touch
  var sx = null;
  lb.addEventListener("touchstart", function(e){ sx = e.touches[0].clientX; }, {passive:true});
  lb.addEventListener("touchend", function(e){
    if(sx === null) return;
    var dx = e.changedTouches[0].clientX - sx;
    if(Math.abs(dx) > 55) show(idx + (dx < 0 ? 1 : -1));
    sx = null;
  }, {passive:true});
})();

/* ---------- dialogs (quote thank-you) ----------
   A dialog opened with a path (the thank-you uses "/thank-you") puts that address in the
   bar while it's open, so Google Analytics / Ads count it as a page view. Closing it, or
   pressing Back, returns to where the visitor was. */
var showModal = function(){};
(function(){
  var opener = null;
  function openModal(m, path){
    opener = document.activeElement;
    m.classList.add("open");
    m.setAttribute("aria-hidden","false");
    document.body.classList.add("is-locked");
    var c = $(".modal-close", m); if(c) c.focus();
    if(path && location.pathname !== path){
      try{ history.pushState({ cnsModal: m.id }, "", path); }catch(err){}
    }
  }
  function closeModal(m, fromBack){
    if(!m.classList.contains("open")) return;
    m.classList.remove("open");
    m.setAttribute("aria-hidden","true");
    document.body.classList.remove("is-locked");
    if(opener) opener.focus();
    if(!fromBack && history.state && history.state.cnsModal === m.id) history.back();
  }
  showModal = function(id, path){ var m = document.getElementById(id); if(m) openModal(m, path); };
  $$("[data-modal]").forEach(function(a){
    a.addEventListener("click", function(e){
      e.preventDefault();
      var m = document.getElementById("m-" + a.getAttribute("data-modal"));
      if(m) openModal(m);
    });
  });
  $$(".modal").forEach(function(m){
    $$("[data-close]", m).forEach(function(b){ b.addEventListener("click", function(){ closeModal(m); }); });
    m.addEventListener("click", function(e){ if(e.target === m) closeModal(m); });
  });
  document.addEventListener("keydown", function(e){
    if(e.key !== "Escape") return;
    $$(".modal.open").forEach(function(m){ closeModal(m); });
  });
  // Back button while a dialog is open: just close it.
  window.addEventListener("popstate", function(){
    $$(".modal.open").forEach(function(m){
      if(!(history.state && history.state.cnsModal === m.id)) closeModal(m, true);
    });
  });
})();

/* ---------- quote form ---------- */
(function(){
  var form = $("#quoteForm"); if(!form) return;
  var status = $("#formStatus"), successMsg = $("#successMsg"), again = $("#againBtn");

  function fieldOf(input){ return input.closest(".field"); }
  function setErr(input, bad){
    var f = fieldOf(input); if(!f) return;
    f.classList.toggle("invalid", bad);
    input.setAttribute("aria-invalid", String(bad));
  }
  function validEmail(v){ return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }
  function validPhone(v){ return (v.replace(/\D/g,"").length >= 7); }

  function check(input){
    var v = (input.value || "").trim();
    var bad = false;
    if(input.hasAttribute("required") && !v) bad = true;
    if(!bad && input.type === "email" && v && !validEmail(v)) bad = true;
    if(!bad && input.type === "tel" && v && !validPhone(v)) bad = true;
    setErr(input, bad);
    return !bad;
  }

  $$("input, select, textarea", form).forEach(function(input){
    input.addEventListener("blur", function(){ if(input.value.trim() || input.hasAttribute("required")) check(input); });
    input.addEventListener("input", function(){
      if(fieldOf(input) && fieldOf(input).classList.contains("invalid")) check(input);
    });
  });

  /* Bot checks. A real visitor never trips these; a blocked bot is shown the normal
     "thanks" message and nothing is sent, so it has no signal to adapt to. */
  var loadedAt = Date.now(), humanInput = false;
  ["pointerdown","keydown","touchstart"].forEach(function(ev){
    form.addEventListener(ev, function(){ humanInput = true; }, { passive: true });
  });
  var RATE_KEY = "cns_quote_times", RATE_MAX = 3, RATE_WINDOW = 3600000;
  function recentSends(){
    try{
      var t = JSON.parse(localStorage.getItem(RATE_KEY) || "[]");
      return t.filter(function(x){ return Date.now() - x < RATE_WINDOW; });
    }catch(err){ return []; }
  }
  function noteSend(){
    try{ var t = recentSends(); t.push(Date.now()); localStorage.setItem(RATE_KEY, JSON.stringify(t)); }catch(err){}
  }
  function looksLikeBot(data){
    if(data.company) return true;                       // hidden honeypot field was filled in
    if(Date.now() - loadedAt < 3000) return true;       // submitted faster than a person can type
    if(!humanInput) return true;                        // no tap, click or keypress on the form at all
    return false;
  }

  form.addEventListener("submit", function(e){
    e.preventDefault();
    status.textContent = "";
    var fields = $$("input, select, textarea", form);
    var ok = true, firstBad = null;
    fields.forEach(function(input){
      if(!check(input)){ ok = false; if(!firstBad) firstBad = input; }
    });
    if(!ok){
      status.textContent = "Please fix the highlighted fields.";
      if(firstBad) firstBad.focus();
      return;
    }

    var data = {};
    fields.forEach(function(i){ if(i.name) data[i.name] = (i.value||"").trim(); });

    if(looksLikeBot(data)){
      successMsg.textContent = "Thanks, your request is in.";
      form.classList.add("sent");
      return;
    }
    // Spam usually carries links; customers describing a car or a window don't need them.
    if(((data.message || "").match(/https?:\/\/|www\./gi) || []).length > 1){
      status.textContent = "Please remove the links from your message and try again.";
      return;
    }
    if(recentSends().length >= RATE_MAX){
      status.textContent = "We've already received several requests from you. We'll be in touch soon, or call or text us on (954) 213-7808.";
      return;
    }

    var btn = $("button[type=submit]", form);
    btn.disabled = true;
    btn.style.opacity = ".6";

    function done(msg, title){
      successMsg.textContent = msg;
      form.classList.add("sent");
      btn.disabled = false;
      btn.style.opacity = "";
      form.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block:"center" });
      // Thank-you pop-up on top of the form's own "Request received" message.
      var first = (data.name || "").split(" ")[0];
      var t = $("#ty-title"), m = $("#ty-msg");
      if(t) t.textContent = title || ("Thank you" + (first ? ", " + first : "") + "!");
      // The pop-up keeps its own wording; only the email-app fallback needs different instructions.
      if(m && title) m.textContent = msg;
      showModal("thanks", "/thank-you");
    }

    // Phone alert (ntfy) runs on its own, next to Formspree. Any failure here is ignored,
    // so it can never block the email or show the customer an error.
    if(location.protocol !== "file:" && !data.company){
      try {
        fetch("/api/notify", {
          method:"POST", keepalive:true,
          headers:{ "Content-Type":"application/json" },
          body: JSON.stringify(data)
        }).catch(function(){});
      } catch(e){}
    }

    if(FORM_ENDPOINT){
      var toFormspree = FORM_ENDPOINT === FORMSPREE_URL;
      // Formspree: readable labels in the email, reply goes straight to the customer,
      // and the hidden "company" field becomes Formspree's spam trap (_gotcha).
      var payload = toFormspree ? {
        "_subject": "Quote request: " + data.name + " (" + (data.service || "service not chosen") + ")",
        "email": data.email || "",
        "Name": data.name,
        "Phone": data.phone,
        "Vehicle / property": data.type || "not given",
        "Service needed": data.service || "not given",
        "Preferred date": data.date || "not given",
        "Area / ZIP": data.zip || "not given",
        "Details": data.message || "not given",
        "_gotcha": data.company || ""
      } : data;
      fetch(FORM_ENDPOINT, {
        method:"POST",
        headers: toFormspree ? { "Content-Type":"application/json", "Accept":"application/json" } : { "Content-Type":"text/plain" },
        body: JSON.stringify(payload)
      }).then(function(r){
        return r.json().catch(function(){ return {}; }).then(function(j){
          if(!r.ok) throw new Error((j.errors && j.errors[0] && j.errors[0].message) || j.error || "bad response");
        });
      }).then(function(){
        noteSend();
        track("generate_lead", { form_name: "quote", service: data.service || "not given" });
        done("Thanks " + (data.name.split(" ")[0] || "") + ", your request is in. We'll come back to you with a shade recommendation and a price.");
      }).catch(function(err){
        btn.disabled = false;
        btn.style.opacity = "";
        var msg = err && err.message && err.message !== "bad response" && err.message !== "Failed to fetch" ? err.message + " " : "";
        status.textContent = msg + "If it keeps failing, call or text us on (954) 213-7808.";
      });
    } else {
      // No endpoint configured — hand the details to the customer's email app.
      var lines = [
        "Name: " + data.name,
        "Phone: " + data.phone,
        "Email: " + (data.email || "not given"),
        "Vehicle / property: " + data.type,
        "Service needed: " + data.service,
        "Preferred date: " + (data.date || "not given"),
        "Area / ZIP: " + (data.zip || "not given"),
        "",
        "Details:",
        (data.message || "not given")
      ].join("\n");
      var href = "mailto:" + BUSINESS_EMAIL +
                 "?subject=" + encodeURIComponent("Quote request: " + data.name + " (" + data.service + ")") +
                 "&body=" + encodeURIComponent(lines);
      var a = document.createElement("a");
      a.href = href; a.rel = "noopener"; a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      setTimeout(function(){ a.remove(); }, 0);
      done("Your email app should be opening with the details filled in. Hit send and it's on its way. If nothing opened, call or text us on (954) 213-7808.", "Almost done!");
    }
  });

  again.addEventListener("click", function(){
    form.classList.remove("sent");
    form.reset();
    $$(".field", form).forEach(function(f){ f.classList.remove("invalid"); });
    status.textContent = "";
    var n = $("#f-name"); if(n) n.focus();
  });

  // don't allow past dates
  var d = $("#f-date");
  if(d){
    var t = new Date(); t.setMinutes(t.getMinutes() - t.getTimezoneOffset());
    d.min = t.toISOString().slice(0,10);
  }
})();

/* ---------- visit analytics (first-party, no cookies) ---------- */
(function(){
  if(location.protocol === "file:" || !API_URL) return;
  var owner = false;
  try{
    // The dashboard's "don't count this device" button opens the site with ?cns_owner=1 (or 0).
    var flag = new URLSearchParams(location.search).get("cns_owner");
    if(flag === "1" || flag === "0"){
      localStorage.setItem("cns_owner", flag);
      history.replaceState(null, "", location.pathname + location.hash);
    }
    owner = localStorage.getItem("cns_owner") === "1";
  }catch(e){}
  if(owner) return; // the business owner's own devices aren't counted
  try{
    var qs = new URLSearchParams(location.search);
    fetch(API_URL + "/api/visit", {
      method:"POST", keepalive:true,
      headers:{ "Content-Type":"text/plain" },
      body: JSON.stringify({ path: location.pathname, referrer: document.referrer, utm: qs.get("utm_source") || "" })
    }).catch(function(){});
  }catch(e){}

  // "On the site now": each open tab checks in every 20s while it's visible.
  // Stop pinging when hidden and the dashboard drops them within ~45s.
  var sid = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2);
  var timer = null;
  function ping(leaving){
    var payload = JSON.stringify({ sid: sid, path: location.pathname, leaving: !!leaving });
    if(leaving && navigator.sendBeacon){ navigator.sendBeacon(API_URL + "/api/ping", payload); return; }
    fetch(API_URL + "/api/ping", { method:"POST", keepalive:true, headers:{ "Content-Type":"text/plain" }, body: payload }).catch(function(){});
  }
  function start(){ if(timer) return; ping(false); timer = setInterval(function(){ ping(false); }, 20000); }
  function stop(){ clearInterval(timer); timer = null; }
  document.addEventListener("visibilitychange", function(){ document.hidden ? stop() : start(); });
  window.addEventListener("pagehide", function(){ stop(); ping(true); });
  if(!document.hidden) start();
})();

})();
