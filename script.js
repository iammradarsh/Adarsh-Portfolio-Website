let scrollInstance;

function locoIntialize() {
  gsap.registerPlugin(ScrollTrigger);

  scrollInstance = new LocomotiveScroll({
    el: document.querySelector("#main"),
    smooth: true,
  });

  // Update cursor position and trigger ScrollTrigger update on scroll
  // The nav is fixed, but smooth scroll moves all of #main with a transform,
  // so the nav is moved back down by the same amount to stay at the top.
  const nav = document.querySelector("#home #nav");
  scrollInstance.on("scroll", (args) => {
    const scrollY = args.scroll.y;
    updateCursorPosition(scrollY);
    if (nav) {
      nav.style.transform = document.documentElement.classList.contains("has-scroll-smooth")
        ? "translate3d(0," + scrollY + "px,0)"
        : "";
    }
  });

  scrollInstance.on("scroll", ScrollTrigger.update);

  // Link LocomotiveScroll with GSAP ScrollTrigger
  ScrollTrigger.scrollerProxy("#main", {
    scrollTop(value) {
      return arguments.length
        ? scrollInstance.scrollTo(value, 0, 0)
        : scrollInstance.scroll.instance.scroll.y;
    },
    getBoundingClientRect() {
      return {
        top: 0,
        left: 0,
        width: window.innerWidth,
        height: window.innerHeight,
      };
    },
    pinType: document.querySelector("#main").style.transform ? "transform" : "fixed",
  });

  ScrollTrigger.addEventListener("refresh", () => scrollInstance.update());
  ScrollTrigger.refresh();

  // Setup scroll animations
  animateScrollElements();

  // Refresh LocomotiveScroll once all images/resources load
  window.addEventListener("load", () => {
    setTimeout(() => {
      scrollInstance.update();
      ScrollTrigger.refresh();
    }, 500);
  });
}

function animateScrollElements() {
  // Entrance animation for Feat Items cards (.cnt)
  gsap.to("#work .cnt", {
    scrollTrigger: {
      trigger: "#work .all-works",
      scroller: "#main",
      start: "top 75%",
      toggleActions: "play none none none",
    },
    y: 0,
    opacity: 1,
    duration: 1.2,
    stagger: 0.2,
    ease: "power3.out",
  });
}

/* ---------- Case Studies: stacking cards ----------
   Each card pins a little lower than the one before it and the next card
   slides up over it. With native scrolling CSS position:sticky does the
   pinning. Under Locomotive's smooth scroll the whole of #main is moved with
   a transform, which breaks sticky, so here each card is pushed down by
   exactly the distance it has scrolled past its pin line. All cards release
   together once the last one has landed.

   A card taller than the room under its pin line gets a higher pin line
   (negative if need be), so its bottom and its button stay reachable while
   it is pinned, instead of the stack giving up on pinning altogether.

   Every frame also writes --cover on each card (how many later cards sit on
   it, 0..3) and the CSS turns that into the shrink + dim. */
function caseStudyStack() {
  var stack = document.querySelector(".csx-stack");
  if (!stack) return;
  var cards = Array.prototype.slice.call(stack.querySelectorAll(".csx-card"));
  if (!cards.length) return;

  var html = document.documentElement;
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var tops = [];
  var heights = [];
  var pins = [];
  var queued = false;

  function measure() {
    var cs = getComputedStyle(stack);
    var top = parseFloat(cs.getPropertyValue("--csx-top")) || 0;
    var peek = parseFloat(cs.getPropertyValue("--csx-peek")) || 0;
    var room = window.innerHeight;

    tops = cards.map(function (c) { return c.offsetTop; });
    heights = cards.map(function (c) { return c.offsetHeight; });
    pins = cards.map(function (c, i) {
      return Math.min(top + i * peek, room - heights[i] - 16);
    });
    // the same pin lines drive CSS sticky when Locomotive is not smoothing
    cards.forEach(function (c, i) { c.style.top = pins[i] + "px"; });
  }

  function paint() {
    queued = false;
    var smooth = html.classList.contains("has-scroll-smooth");
    var last = cards.length - 1;
    var seen = [];

    if (smooth) {
      // natural (unpinned) top of each card in the viewport
      var base = stack.getBoundingClientRect().top;
      var shift = Math.min(0, base + tops[last] - pins[last]);
      cards.forEach(function (card, i) {
        var natural = base + tops[i];
        var shown = Math.max(natural, pins[i] + shift);
        seen.push(shown);
        card.style.transform = "translate3d(0," + (shown - natural).toFixed(2) + "px,0)";
      });
    } else {
      cards.forEach(function (card) {
        if (card.style.transform) card.style.transform = "";
        seen.push(card.getBoundingClientRect().top);
      });
    }

    if (still) return;
    for (var i = 0; i < cards.length; i++) {
      var cover = 0;
      for (var j = i + 1; j < cards.length; j++) {
        var p = 1 - (seen[j] - pins[j]) / heights[j];
        cover += Math.max(0, Math.min(1, p));
      }
      cards[i].style.setProperty("--cover", Math.min(cover, 3).toFixed(3));
    }
  }

  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(paint);
  }

  function refresh() {
    measure();
    paint();
  }

  refresh();

  // Locomotive emits "scroll" every frame of its eased scroll; painting
  // straight away keeps the cards in step with the #main transform
  if (scrollInstance) scrollInstance.on("scroll", paint);
  // capture also catches the body's own scroll: on phones the stylesheet
  // makes <body> the scroller, and its scroll events never reach window
  document.addEventListener("scroll", queue, { passive: true, capture: true });
  window.addEventListener("resize", refresh);
  window.addEventListener("load", refresh);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
  if (window.ResizeObserver) new ResizeObserver(refresh).observe(stack);
}

/* ---------- Case Studies: draggable tile strips ----------
   Touch keeps its native swipe. With a mouse the strip can be dragged
   sideways; a drag that moved more than a few pixels does not count as a
   click on a tile. */
function caseStudyStrips() {
  document.querySelectorAll(".csx-card__strip").forEach(function (strip) {
    var startX = 0;
    var startLeft = 0;
    var down = false;
    var moved = false;

    strip.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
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

    strip.addEventListener("dragstart", function (e) { e.preventDefault(); });
  });
}

function updateCursorPosition(scrollY) {
  const cursor = document.querySelector("#cursor");
  // Update the cursor position based on scrollY
  cursor.style.transform = `translateY(${scrollY}px)`;
}

function revealToSpan() {
  document.querySelectorAll(".reveal").forEach(function (elem) {
    // create two spans
    var parent = document.createElement("span");
    var child = document.createElement("span");

    // parent and child both sets their respective classes

    parent.classList.add("parent");
    child.classList.add("child");

    // span parents gets child and child gets elem details
    child.innerHTML = elem.innerHTML;
    parent.appendChild(child);

    // elem replaces its value with parents span

    elem.innerHTML = "";
    elem.appendChild(parent);
  });
}

function valuesSetters() {
  // homepage value set for parent child h1 tag of reveal span of (animateHomepage) function
  gsap.set("#nav a", { y: "-100%", opacity: 0 });
  gsap.set("#home span .child", { y: "100%" });
  gsap.set("#home .row img", { opacity: 0 });

  // svg animation value set of (animatesvg) function

  document.querySelectorAll("#Visual>g").forEach(function (e) {
    var character = e.childNodes[1].childNodes[1];

    character.style.strokeDasharray = character.getTotalLength() + "px";
    character.style.strokeDashoffset = character.getTotalLength() + "px";
  });
}

/* Intro loader. It used to hold every visit for about 6 seconds before the
   page could be used; it now plays the same sequence in about 3.5 seconds on
   every load. Only visitors whose system asks for reduced motion skip it. */
function loaderAnimation() {
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function done() {
    animateHomepage();
    // Update locomotive scroll calculation once loader leaves
    if (typeof scrollInstance !== "undefined" && scrollInstance) {
      setTimeout(() => {
        scrollInstance.update();
      }, 200);
    }
  }

  // once both curtains are off screen, take them out of rendering
  function hideCurtains() {
    gsap.set("#loader, #loader-green", { display: "none" });
  }

  if (still) {
    hideCurtains();
    done();
    return;
  }

  // GSAP would read the CSS translateY(100%) as a fixed pixel offset; set the
  // start in percent so the curtain moves by exactly one screen at any size
  gsap.set("#loader-green", { y: 0, yPercent: 100 });

  var tl = gsap.timeline();

  tl.from("#loader .child span", {
    x: 100,
    duration: 1.1,
    stagger: 0.08,
    opacity: 0.4,
    ease: Circ.easeOut,
  })
    .to("#loader .parent .child", {
      y: "-100%",
      duration: 0.6,
      delay: 0.35,
      ease: Circ.easeOut,
    })
    // the black curtain slides up and away...
    .to("#loader", {
      yPercent: -100,
      duration: 1.1,
      ease: "expo.inOut",
    })
    // ...with the green one rising just under its edge. It starts a hair
    // earlier and sits on a lower layer, so it stays tucked behind the black
    // edge and the page never shows through between the two
    .to("#loader-green", {
      yPercent: 0,
      duration: 1.1,
      ease: "expo.inOut",
    }, "<-0.04")
    // the green carries on up and out at an easy pace, revealing the hero
    .to("#loader-green", {
      yPercent: -100,
      duration: 0.9,
      ease: "power3.inOut",
    }, "-=0.15")
    // the hero starts building as the green begins to lift
    .add(done, "<0.2")
    .add(hideCurtains);
}

/* The Feat Items hover previews (animated WebP, about 5 MB together) only
   matter once someone can hover a project, so they start loading when
   Feat Items comes within a screen or so of the viewport, not on page open. */
function loadHoverPreviews() {
  var imgs = document.querySelectorAll("#cursor img[data-src]");
  var work = document.querySelector("#work");
  if (!imgs.length) return;

  function load() {
    imgs.forEach(function (img) {
      img.src = img.getAttribute("data-src");
      img.removeAttribute("data-src");
    });
  }

  if (!work || !("IntersectionObserver" in window)) return load();
  var io = new IntersectionObserver(function (entries) {
    if (entries.some(function (e) { return e.isIntersecting; })) {
      io.disconnect();
      load();
    }
  }, { rootMargin: "1200px 0px" });
  io.observe(work);
}

/* Lazy images arrive after Locomotive has measured the page; when one
   changes the page height, Locomotive must measure again or the end of the
   page cannot be scrolled to. One update per burst of loads is enough. */
function refreshScrollOnImageLoad() {
  var timer = 0;
  document.addEventListener("load", function (e) {
    if (!e.target || e.target.tagName !== "IMG") return;
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (scrollInstance) scrollInstance.update();
    }, 150);
  }, true);
}

function updateIndiaTime() {
  const options = {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  };

  const time = new Date().toLocaleTimeString("en-IN", options);
  const timeStr = "MY LOCAL TIME " + time;

  const timeEl = document.getElementById("india-time");
  if (timeEl) {
    const childSpan = timeEl.querySelector(".child");
    if (childSpan) {
      childSpan.innerText = timeStr;
    } else {
      timeEl.innerText = timeStr;
    }
  }
}

updateIndiaTime();
setInterval(updateIndiaTime, 1000);

function animateSvg() {
  gsap.to("#Visual>g>g>path, #Visual>g>g>polyline", {
    strokeDashoffset: 0,
    // strokeDasharray:0.000001,
    duration: 0.9,
    ease: Expo.easeInOut,
  });
}
/* Hero entrance at a medium pace: about 2.5s in all (it was about 4.5s).
   Same moves and easing; each step is shorter and starts a little before
   the previous one ends, so the hero builds as one motion. */
function animateHomepage() {
  var tl = gsap.timeline();

  tl.to("#nav a", {
    y: 0,
    opacity: 1,
    duration: 0.6,
    stagger: 0.04,
    ease: Expo.easeInOut,
  })
    .to("#home  .parent .child ", {
      y: 0,
      // opacity: 1,
      stagger: 0.07,
      duration: 1.2,
      ease: Expo.easeInOut,
    }, "-=0.25")
    .to("#home  .row img ", {
      opacity: 1,
      duration: 0.4,
      ease: Expo.easeInOut,
      onComplete: function () {
        animateSvg();
      },
    }, "-=0.3");
}

function cardHover() {
  document.querySelectorAll(".cnt").forEach(function (cnt) {
    var showinImage;

    function handleMove(dets) {
      var targetElement = dets.target;

      // Ensure the target is an element with the required dataset
      if (
        targetElement &&
        targetElement.dataset &&
        targetElement.dataset.index !== undefined
      ) {
        if (dets.type === "mousemove") {
          // Mouse event logic
          document.querySelector("#cursor").children[
            targetElement.dataset.index
          ].style.opacity = 1;
          document.querySelector(".dpkCursor").style.opacity = 0;
          showinImage = targetElement;
          document.querySelector("#cursor").children[
            targetElement.dataset.index
          ].style.transform = `translate(${dets.x}px, ${dets.y}px)`;
          showinImage.style.filter = "grayscale(1)";
          document.querySelector("#work").style.backgroundColor =
            "#" + targetElement.dataset.color;
        } else if (dets.type === "touchmove") {
          // Touch event logic
          document.querySelector("#cursor").children[
            targetElement.dataset.index
          ].style.opacity = 1;
          document.querySelector(".dpkCursor").style.opacity = 0;
          showinImage = targetElement;
          let touch = dets.touches[0]; // Get touch position
          document.querySelector("#cursor").children[
            targetElement.dataset.index
          ].style.transform = `translate(${touch.pageX}px, ${touch.pageY}px)`;
          showinImage.style.filter = "grayscale(1)";
          document.querySelector("#work").style.backgroundColor =
            "#" + targetElement.dataset.color;
        }
      }
    }

    function handleLeave(dets) {
      if (
        showinImage &&
        showinImage.dataset &&
        showinImage.dataset.index !== undefined
      ) {
        document.querySelector("#cursor").children[
          showinImage.dataset.index
        ].style.opacity = 0;
        document.querySelector(".dpkCursor").style.opacity = 1;
        showinImage.style.filter = "grayscale(0)";
        document.querySelector("#work").style.backgroundColor = "#F2F2F2";
      }
    }

    cnt.addEventListener("mousemove", handleMove);
    cnt.addEventListener("mouseleave", handleLeave);
  });
}

revealToSpan();
valuesSetters();
loaderAnimation();
cardHover();
locoIntialize();
caseStudyStack();
caseStudyStrips();
loadHoverPreviews();
refreshScrollOnImageLoad();

// Mobile drawer nav (markup is hidden above 768px by CSS)
function mobileDrawer() {
  var toggle = document.querySelector("#mobile-nav-toggle");
  var drawer = document.querySelector("#mobile-drawer");
  var overlay = document.querySelector("#drawer-overlay");
  if (!toggle || !drawer) return;

  function setOpen(open) {
    toggle.classList.toggle("is-open", open);
    drawer.classList.toggle("is-open", open);
    if (overlay) overlay.classList.toggle("is-open", open);
    document.body.classList.toggle("drawer-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    drawer.setAttribute("aria-hidden", String(!open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }

  toggle.addEventListener("click", function () {
    setOpen(!drawer.classList.contains("is-open"));
  });

  if (overlay) {
    overlay.addEventListener("click", function () {
      setOpen(false);
    });
  }

  drawer.querySelectorAll("a").forEach(function (link) {
    link.addEventListener("click", function () {
      setOpen(false);
    });
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") setOpen(false);
  });

  window.addEventListener("resize", function () {
    if (window.innerWidth > 768) setOpen(false);
  });
}
mobileDrawer();

function slideCircle() {
  document.querySelectorAll(".slide").forEach(function (elem) {
    elem.addEventListener("mousemove", function (dets) {
      var dim = this.getBoundingClientRect();

      this.children[1].style.clipPath = `circle(30% at ${
        dets.clientX - dim.left
      }px ${dets.clientY - dim.top}px) `;
    });

    elem.addEventListener("mouseleave", function (dets) {
      var dim = this.getBoundingClientRect();

      this.children[1].style.clipPath = `circle(0% at ${
        dets.clientX - dim.left
      }px ${dets.clientY - dim.top}px) `;
    });
  });
}
slideCircle();

function skewer() {
  var dim = document.querySelector(".slide").getBoundingClientRect();
  var prev = dim.left;
  document.querySelector("#projects").addEventListener("scroll", function () {
    var dim2 = document.querySelector(".slide").getBoundingClientRect();
    var diff = prev - dim2.left;
    // console.log(diff);

    document.querySelectorAll(".slide").forEach(function (every) {
      every.style.transform = `skew(${diff * 0.15}deg)`;
    });
    prev = dim2.left;
  });
}
skewer();

// function loco() {
//   const scroll = new LocomotiveScroll({
//     el: document.querySelector("#main"),
//     smooth: true,
//   });
// }
// loco();

// gsap.from("g path",{
//     strokeDasharray:64.68521881103516,
//     strokeDashoffset:64.68521881103516,
//     duration:1,
//     ease:Expo.easeInOut
// })
