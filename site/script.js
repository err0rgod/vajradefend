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

  // Contact form
  var form = doc.getElementById("contact-form");
  var status = doc.getElementById("form-status");
  if (!form || !status) return;
  var api = String((window.VD_CONFIG || {}).contactApi || "").trim();
  var button = form.querySelector('button[type="submit"]');
  var buttonLabel = button ? button.querySelector(".btn-label") : null;
  var woke = false;

  function say(msg, cls) { status.textContent = msg; status.className = cls || ""; }

  // Render's free web services sleep when idle. Wake the contact API as soon as
  // someone starts filling in the form, so the first message is not delayed.
  function wake() {
    if (!api || woke) return;
    woke = true;
    fetch(api, { method: "GET", cache: "no-store" }).catch(function () {});
  }
  form.addEventListener("focusin", wake);

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var d = Object.fromEntries(new FormData(form).entries());
    if (!String(d.name || "").trim() || !/^\S+@\S+\.\S+$/.test(String(d.email || "")) || !String(d.message || "").trim()) {
      say("Please enter your name, a valid email and a message.", "err");
      return;
    }
    if (!api) { say("The contact form is not connected yet. Please check back soon.", "err"); return; }
    say("Sending...");
    form.setAttribute("aria-busy", "true");
    if (button) button.disabled = true;
    if (buttonLabel) buttonLabel.textContent = "Sending...";
    function done(msg, cls) {
      form.removeAttribute("aria-busy");
      say(msg, cls);
      if (button) button.disabled = false;
      if (buttonLabel) buttonLabel.textContent = "Send message";
    }
    fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (data) {
          if (!r.ok) throw new Error((data && data.error) || "Could not send your message. Please try again.");
        });
      })
      .then(function () { form.reset(); done("Message sent. We will reply by email.", "ok"); })
      .catch(function (err) {
        done((err && err.message) || "Could not send your message. Please try again.", "err");
      });
  });
})();
