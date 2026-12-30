/* Case study detail pages: drawer, reveal on scroll, draggable
   screen strips and a video that loads only when it is played. */
(function () {
  "use strict";

  /* ---------- mobile drawer ---------- */
  var toggle = document.getElementById("mobile-nav-toggle");
  var drawer = document.getElementById("mobile-drawer");
  var overlay = document.getElementById("drawer-overlay");

  function setDrawer(open) {
    if (!toggle) return;
    toggle.classList.toggle("is-open", open);
    drawer.classList.toggle("is-open", open);
    overlay.classList.toggle("is-open", open);
    document.body.classList.toggle("drawer-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    drawer.setAttribute("aria-hidden", String(!open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }

  if (toggle && drawer && overlay) {
    toggle.addEventListener("click", function () {
      setDrawer(toggle.getAttribute("aria-expanded") !== "true");
    });
    overlay.addEventListener("click", function () { setDrawer(false); });
    drawer.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () { setDrawer(false); });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setDrawer(false);
        toggle.focus();
      }
    });
  }

  /* ---------- reveal on scroll ----------
     The observer watches the viewport, so it works whether the window
     or (on phones, where style.css makes it scroll) the body scrolls. */
  var items = document.querySelectorAll(".rv");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reduce || !("IntersectionObserver" in window)) {
    items.forEach(function (el) { el.classList.add("is-in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  }

  /* ---------- drag to scroll the phone strips (mouse only) ---------- */
  document.querySelectorAll(".cd-phones").forEach(function (strip) {
    var down = false, startX = 0, startLeft = 0, moved = false;

    strip.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      if (e.target.closest(".cd-phone-scroll")) return;
      down = true;
      moved = false;
      startX = e.clientX;
      startLeft = strip.scrollLeft;
    });

    window.addEventListener("pointermove", function (e) {
      if (!down) return;
      var dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 4) {
        moved = true;
        strip.classList.add("is-dragging");
      }
      if (moved) strip.scrollLeft = startLeft - dx;
    });

    window.addEventListener("pointerup", function () {
      if (!down) return;
      down = false;
      strip.classList.remove("is-dragging");
    });
  });

  /* ---------- video: swap the poster for the player on click ---------- */
  document.querySelectorAll(".cd-video[data-yt]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var id = btn.getAttribute("data-yt");
      var frame = document.createElement("iframe");
      frame.src = "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&rel=0";
      frame.title = btn.getAttribute("aria-label") || "Video";
      frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      frame.allowFullscreen = true;
      var box = document.createElement("div");
      box.className = "cd-video";
      box.style.cursor = "default";
      box.appendChild(frame);
      btn.replaceWith(box);
      frame.focus();
    }, { once: true });
  });
})();
