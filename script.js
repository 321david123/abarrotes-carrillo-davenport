/* =========================================================
   ABARROTES CARRILLO — interactions
   Lenis smooth scroll · GSAP/ScrollTrigger reveals · Swiper
   ========================================================= */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Lenis smooth scroll (single RAF driver) ---------- */
  var lenis = null;
  if (window.Lenis && !reduceMotion) {
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1 });
    function raf(t) { lenis.raf(t); requestAnimationFrame(raf); }
    requestAnimationFrame(raf);
  }

  /* ---------- GSAP / ScrollTrigger ---------- */
  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    if (lenis) { lenis.on("scroll", ScrollTrigger.update); }

    /* Reveal on scroll */
    if (!reduceMotion) {
      gsap.utils.toArray("[data-reveal]").forEach(function (el) {
        gsap.fromTo(el, { opacity: 0, y: 28 }, {
          opacity: 1, y: 0, duration: 0.9, ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 88%", once: true },
          onComplete: function () { el.classList.add("is-visible"); }
        });
      });

      /* Hero parallax (background drifts up) */
      var heroImg = document.getElementById("heroImg");
      if (heroImg) {
        gsap.to(heroImg, {
          yPercent: 12, ease: "none",
          scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true }
        });
      }

      /* Parallax images inside figures */
      gsap.utils.toArray("[data-parallax]").forEach(function (img) {
        gsap.fromTo(img, { yPercent: -6 }, {
          yPercent: 6, ease: "none",
          scrollTrigger: { trigger: img.closest("[data-parallax-wrap]") || img, start: "top bottom", end: "bottom top", scrub: true }
        });
      });

      /* Letter-stagger on signature titles */
      gsap.utils.toArray("[data-letters]").forEach(function (title) {
        var text = title.textContent;
        title.innerHTML = "";
        text.split("").forEach(function (ch) {
          var s = document.createElement("span");
          s.className = "ltr";
          s.textContent = ch === " " ? " " : ch;
          title.appendChild(s);
        });
        gsap.from(title.querySelectorAll(".ltr"), {
          opacity: 0, yPercent: 60, duration: 0.5, ease: "power3.out", stagger: 0.018,
          scrollTrigger: { trigger: title, start: "top 86%", once: true }
        });
      });
    } else {
      document.querySelectorAll("[data-reveal]").forEach(function (el) { el.classList.add("is-visible"); });
    }

    /* Stat counters */
    gsap.utils.toArray("[data-count]").forEach(function (el) {
      var end = parseFloat(el.getAttribute("data-count"));
      var dec = parseInt(el.getAttribute("data-decimals") || "0", 10);
      var suffix = el.getAttribute("data-suffix") || "";
      var obj = { v: 0 };
      ScrollTrigger.create({
        trigger: el, start: "top 90%", once: true,
        onEnter: function () {
          gsap.to(obj, {
            v: end, duration: 1.8, ease: "power2.out",
            onUpdate: function () {
              var n = dec ? obj.v.toFixed(dec) : Math.round(obj.v).toLocaleString("en-US");
              el.textContent = n + suffix;
            }
          });
        }
      });
    });
  } else {
    document.querySelectorAll("[data-reveal]").forEach(function (el) { el.classList.add("is-visible"); });
  }

  /* ---------- Nav: transparent -> solid ---------- */
  var nav = document.getElementById("nav");
  function onScroll() {
    if (!nav) { return; }
    if (window.scrollY > 40) { nav.classList.add("is-solid"); }
    else { nav.classList.remove("is-solid"); }
  }
  if (nav) {
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ---------- Mobile overlay ---------- */
  var toggle = document.getElementById("navToggle");
  var overlay = document.getElementById("overlay");
  var overlayClose = document.getElementById("overlayClose");
  function openOverlay() {
    if (!overlay) { return; }
    overlay.classList.add("is-open");
    if (toggle) { toggle.setAttribute("aria-expanded", "true"); }
    if (lenis) { lenis.stop(); }
    document.body.style.overflow = "hidden";
  }
  function closeOverlay() {
    if (!overlay) { return; }
    overlay.classList.remove("is-open");
    if (toggle) { toggle.setAttribute("aria-expanded", "false"); }
    if (lenis) { lenis.start(); }
    document.body.style.overflow = "";
  }
  if (toggle) { toggle.addEventListener("click", openOverlay); }
  if (overlayClose) { overlayClose.addEventListener("click", closeOverlay); }
  if (overlay) {
    overlay.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", closeOverlay); });
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { closeOverlay(); } });

  /* ---------- Smooth-scroll anchor links via Lenis ---------- */
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener("click", function (e) {
      var id = a.getAttribute("href");
      if (id.length < 2) { return; }
      var target = document.querySelector(id);
      if (!target) { return; }
      e.preventDefault();
      if (lenis) { lenis.scrollTo(target, { offset: -70 }); }
      else { target.scrollIntoView({ behavior: "smooth" }); }
    });
  });

  /* ---------- Menu tabs ---------- */
  var tabs = document.querySelectorAll(".menu__tab");
  var panels = document.querySelectorAll(".menu__panel");
  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      var name = tab.getAttribute("data-tab");
      tabs.forEach(function (t) {
        var on = t === tab;
        t.classList.toggle("is-active", on);
        t.setAttribute("aria-selected", on ? "true" : "false");
      });
      panels.forEach(function (p) {
        p.classList.toggle("is-active", p.getAttribute("data-panel") === name);
      });
      if (window.ScrollTrigger) { ScrollTrigger.refresh(); }
    });
  });

  /* ---------- Highlight today's row ONLY when actually open now ---------- */
  (function () {
    if (!document.getElementById("hours")) { return; }
    // open/close in minutes from midnight, mirroring the hours table:
    // Mon-Sat 8:00 AM - 8:00 PM · Sun 8:00 AM - 6:00 PM.
    // close > 1440 would mean past midnight (credited to the previous day's
    // row); a closed day would be null (no highlight).
    var HRS = {
      0: { o: 480, c: 1080 },  // Sun 8:00 AM - 6:00 PM
      1: { o: 480, c: 1200 },  // Mon 8:00 AM - 8:00 PM
      2: { o: 480, c: 1200 },  // Tue 8:00 AM - 8:00 PM
      3: { o: 480, c: 1200 },  // Wed 8:00 AM - 8:00 PM
      4: { o: 480, c: 1200 },  // Thu 8:00 AM - 8:00 PM
      5: { o: 480, c: 1200 },  // Fri 8:00 AM - 8:00 PM
      6: { o: 480, c: 1200 }   // Sat 8:00 AM - 8:00 PM
    };
    var d = new Date();
    var day = d.getDay();                      // 0 Sun .. 6 Sat, matches data-day
    var now = d.getHours() * 60 + d.getMinutes();
    var openDay = -1;
    var t = HRS[day];
    if (t && now >= t.o && now < Math.min(t.c, 1440)) { openDay = day; }
    var yd = (day + 6) % 7;                    // yesterday's late shift past midnight
    var yt = HRS[yd];
    if (openDay < 0 && yt && yt.c > 1440 && now < yt.c - 1440) { openDay = yd; }
    if (openDay < 0) { return; }               // closed right now -> no "Open now"
    var cell = document.querySelector('#hours td[data-day="' + openDay + '"]');
    if (cell && cell.parentElement) { cell.parentElement.classList.add("is-now"); }
  })();

  /* ---------- Swiper: gallery ---------- */
  if (window.Swiper) {
    if (document.querySelector(".gallery__swiper")) {
      new Swiper(".gallery__swiper", {
        slidesPerView: "auto",
        spaceBetween: 18,
        grabCursor: true,
        navigation: { prevEl: ".gallery__btn--prev", nextEl: ".gallery__btn--next" },
        breakpoints: { 760: { spaceBetween: 28 } }
      });
    }

    if (document.querySelector(".reviews__swiper")) {
      new Swiper(".reviews__swiper", {
        slidesPerView: 1,
        loop: true,
        autoplay: { delay: 5200, disableOnInteraction: false },
        pagination: { el: ".reviews__dots", clickable: true },
        effect: "fade",
        fadeEffect: { crossFade: true }
      });
    }
  }
})();
