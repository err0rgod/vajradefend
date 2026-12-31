# VajraDefend

Marketing site and contact form for VajraDefend, a cybersecurity and digital consultancy.
Deployed on [Render](https://render.com) as two services from this repository:

| Render service | Type | URL | Source |
| --- | --- | --- | --- |
| `vajradefend` | Static Site | https://vajradefend.onrender.com | `site/` |
| `vajradefend-contact` | Web Service (Node, free plan) | https://vajradefend-contact.onrender.com | `contact-api/` |

```
site/                  Static website (HTML, CSS, JS, emblem, favicon)
site/config.js         Contact API URL used by the form
contact-api/server.mjs Contact form API: validates, rate-limits, emails via Resend
render.yaml            Render Blueprint describing both services
DEPLOY.md              How it is deployed and how to change email/domain settings
```

## Contact form

The form on the site POSTs JSON (`name`, `email`, `service`, `message`, plus a hidden
`website` honeypot field) to the Render contact service, which sends the enquiry by
email through [Resend](https://resend.com). Email delivery is not connected yet: add
`RESEND_API_KEY` and `TO_EMAIL` on the Render service to switch it on (see
[DEPLOY.md](DEPLOY.md) for details, environment variables and redeployment steps).

## Local preview

```powershell
# static site
cd site; python -m http.server 8123

# contact API (in another terminal)
$env:RESEND_API_KEY = "re_..."; $env:TO_EMAIL = "you@example.com"
$env:ALLOWED_ORIGIN = "http://127.0.0.1:8123"; $env:PORT = "10000"
cd contact-api; node server.mjs
```

With the API running, point `contactApi` in `site/config.js` at `http://127.0.0.1:10000/`.
