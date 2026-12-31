(function () {
  var form = document.getElementById("contact-form");
  var status = document.getElementById("form-status");
  if (!form || !status) return;
  var api = String((window.VD_CONFIG || {}).contactApi || "").trim();
  var button = form.querySelector('button[type="submit"]');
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
    if (button) { button.disabled = true; button.textContent = "Sending..."; }
    function done(msg, cls) {
      say(msg, cls);
      if (button) { button.disabled = false; button.textContent = "Send message"; }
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
