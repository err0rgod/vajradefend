# VajraDefend

Marketing website for VajraDefend, a cybersecurity and digital consultancy, deployed on
[Render](https://render.com).

| Render service | Type | URL | Source |
| --- | --- | --- | --- |
| `vajradefend` | Static Site | https://vajradefend.onrender.com | `site/` |
| `vajradefend-contact` | Web Service (Node, free plan) | https://vajradefend-contact.onrender.com | `contact-api/` |

```
site/                  Static website (HTML, CSS, JS, emblem, favicon)
site/config.js         Contact inbox used by the contact form
contact-api/server.mjs Optional Node contact API (Resend email delivery)
render.yaml            Render Blueprint describing both services
DEPLOY.md              Deployment notes, email settings and domain setup
```

## Contact form

Public email: **vajradefend@gmail.com** (shown in the contact section and footer, and
used by every `mailto:` link).

When a visitor submits the form, `site/script.js` validates the fields and opens their
default email app with a pre-filled message addressed to the inbox in `site/config.js`:

```js
window.VD_CONFIG = { contactEmail: "vajradefend@gmail.com" };
```

No backend or API key is required for the form. `contact-api/` is an optional Node
service from an earlier iteration (it emails enquiries through
[Resend](https://resend.com)); it is still deployed on Render but the site no longer
calls it.

## Local preview

```powershell
cd site
python -m http.server 8123
# open http://127.0.0.1:8123/
```

Submitting the form opens your own email app; nothing is sent until you press Send there.
