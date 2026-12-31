(function () {
  var doc = document;
  doc.documentElement.classList.add("js");

  // Mobile navigation (details/summary): close after choosing a link, on Escape
  // or when clicking outside the menu.
  var menu = doc.querySelector(".nav-mobile");
  if (menu) {
    var closeMenu = function () { menu.removeAttribute("open"); };
    menu.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest("a")) closeMenu();
    });
    doc.addEventListener("click", function (e) {
      if (menu.open && !menu.contains(e.target)) closeMenu();
    });
    doc.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.open) {
        closeMenu();
        var summary = menu.querySelector("summary");
        if (summary) summary.focus();
      }
    });
  }

  // Subtle header shadow once the page scrolls.
  var header = doc.getElementById("site-header");
  if (header) {
    var onScroll = function () { header.classList.toggle("is-scrolled", window.scrollY > 8); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  // Reveal sections as they enter the viewport (skipped for reduced motion).
  var reveals = Array.prototype.slice.call(doc.querySelectorAll("[data-reveal]"));
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reveals.length && "IntersectionObserver" in window && !reduceMotion) {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    reveals.forEach(function (el) { revealObserver.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("is-visible"); });
  }

  // Highlight the nav link for the section currently in view.
  var navLinks = Array.prototype.slice.call(doc.querySelectorAll('.nav-links a[href^="#"]'));
  if (navLinks.length && "IntersectionObserver" in window) {
    var linkFor = {};
    navLinks.forEach(function (a) { linkFor[a.getAttribute("href").slice(1)] = a; });
    var setActive = function (id) {
      navLinks.forEach(function (a) { a.classList.remove("is-active"); });
      if (linkFor[id]) linkFor[id].classList.add("is-active");
    };
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) setActive(entry.target.id);
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    ["services", "approach", "team", "contact"].forEach(function (id) {
      var section = doc.getElementById(id);
      if (section) spy.observe(section);
    });
  }

  // Contact form — opens the visitor's email app with the message addressed to
  // the inbox configured in config.js. No backend is required.
  var form = doc.getElementById("contact-form");
  var status = doc.getElementById("form-status");
  if (!form || !status) return;
  var inbox = String((window.VD_CONFIG || {}).contactEmail || "vajradefend@gmail.com").trim();

  function say(msg, cls) { status.textContent = msg; status.className = cls || ""; }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var d = Object.fromEntries(new FormData(form).entries());
    var name = String(d.name || "").trim();
    var email = String(d.email || "").trim();
    var service = String(d.service || "General enquiry").trim();
    var message = String(d.message || "").trim().replace(/\r?\n/g, "\r\n");
    if (!name || !/^\S+@\S+\.\S+$/.test(email) || !message) {
      say("Please enter your name, a valid email and a message.", "err");
      return;
    }
    if (!inbox) {
      say("Email is not configured yet. Please try again soon.", "err");
      return;
    }
    var subject = ("VajraDefend enquiry: " + service + " - " + name).replace(/[\r\n]+/g, " ").slice(0, 180);
    var body = [
      "Name: " + name,
      "Email: " + email,
      "Service: " + service,
      "",
      "Message:",
      message,
      "",
      "--",
      "Sent from the VajraDefend website contact form."
    ].join("\r\n");
    var href = "mailto:" + inbox +
      "?subject=" + encodeURIComponent(subject) +
      "&body=" + encodeURIComponent(body);
    say("Your email app should now be open with the message ready to send. If nothing opened, email us directly at " + inbox + ".", "ok");
    window.location.href = href;
  });
})();
