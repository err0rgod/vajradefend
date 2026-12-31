# Deploying VajraDefend on Render

Everything runs on [Render](https://render.com): the website is a **Static Site** and
the contact form is a small **Node Web Service**. No servers, buckets or AWS resources.
GitHub repo: <https://github.com/err0rgod/vajradefend> (branch `main`).

## Live services

| Service | Render ID | Type | URL | Root |
| --- | --- | --- | --- | --- |
| `vajradefend` | `srv-dcr81qp42hec73depcag` | Static Site | https://vajradefend.onrender.com | `site/` |
| `vajradefend-contact` | `srv-dcr81snlk1mc738hnn10` | Web Service (Node, free, oregon) | https://vajradefend-contact.onrender.com | `contact-api/` |

`site/config.js` points the form at the contact service:

```js
window.VD_CONFIG = { contactApi: "https://vajradefend-contact.onrender.com/" };
```

Both services auto-deploy on every push to `main`. A push that only changes
`contact-api/` still triggers the static site (and vice versa), which is harmless.

## Contact service settings

| Setting | Value |
| --- | --- |
| Runtime | Node (no npm dependencies) |
| Root directory | `contact-api` |
| Build command | `npm install --omit=dev` |
| Start command | `node server.mjs` |
| Health check path | `/health` |
| Plan / region | free / oregon |

Environment variables (Render dashboard > `vajradefend-contact` > Environment):

| Key | Value | Notes |
| --- | --- | --- |
| `RESEND_API_KEY` | `re_...` (secret) | Resend API key with send permission |
| `TO_EMAIL` | `nirbhay.bin@gmail.com` | Inbox that receives enquiries; comma-separated list allowed |
| `FROM_EMAIL` | `VajraDefend <onboarding@resend.dev>` | Resend test sender; delivers only to the Resend account's own address |
| `ALLOWED_ORIGIN` | `https://vajradefend.onrender.com` | Comma-separated list of allowed site origins |
| `RATE_LIMIT_MAX` | `8` (default) | Submissions per IP per 10 minutes |

To make the form email a different mailbox or send from a branded address:

1. Verify a domain in Resend (e.g. `vajradefend.com`) and set `FROM_EMAIL` to an address on it
   (e.g. `VajraDefend <contact@vajradefend.com>`), then set `TO_EMAIL` to any inbox.
2. Save the variables in Render. The service restarts automatically.

Endpoints on `vajradefend-contact`:

- `GET /` or `GET /health` -> `{"ok":true,"service":"vajradefend-contact","configured":true}` (also wakes a sleeping free instance)
- `POST /` -> JSON body `{name, email, service, message, website}` -> `{"ok":true}`
- `OPTIONS /` -> CORS preflight for the allowed origin

Free web services sleep after 15 minutes without traffic; the first request after that
can take up to a minute. The site pings the API as soon as a visitor focuses a form
field so it is awake by the time they press Send. Static sites never sleep.

## Redeploy / update

Push to `main`, or trigger a deploy manually:

```bash
render deploys create srv-dcr81qp42hec73depcag --confirm   # static site
render deploys create srv-dcr81snlk1mc738hnn10 --confirm   # contact API
render deploys list srv-dcr81snlk1mc738hnn10
render logs -r srv-dcr81snlk1mc738hnn10 --limit 50
```

Find service IDs with `render services`. Useful checks:

```bash
curl https://vajradefend.onrender.com/
curl https://vajradefend-contact.onrender.com/health
```

## Recreating the services from scratch

Either use the dashboard (**New > Blueprint**, pick this repo, approve `render.yaml`)
or the Render CLI:

```bash
# Static site
render services create --name vajradefend --type static_site \
  --repo https://github.com/err0rgod/vajradefend --branch main \
  --build-command "echo VajraDefend static site - no build step needed" \
  --publish-directory site --confirm --output json

# Contact API
render services create --name vajradefend-contact --type web_service \
  --repo https://github.com/err0rgod/vajradefend --branch main \
  --root-directory contact-api --runtime node \
  --build-command "npm install --omit=dev" --start-command "node server.mjs" \
  --health-check-path /health --plan free --region oregon \
  --env-var "RESEND_API_KEY=re_..." \
  --env-var "TO_EMAIL=nirbhay.bin@gmail.com" \
  --env-var "FROM_EMAIL=VajraDefend <onboarding@resend.dev>" \
  --env-var "ALLOWED_ORIGIN=https://vajradefend.onrender.com" \
  --confirm --output json
```

## Custom domain

In Render: `vajradefend` > Settings > Custom Domains > add `www.vajradefend.com` /
`vajradefend.com`, then create the DNS records Render shows. Add
`https://www.vajradefend.com,https://vajradefend.com` (comma-separated) to
`ALLOWED_ORIGIN` on the contact service so the form keeps working from the new domain.

## Still to fill in

- Replace the placeholder Resend test sender (`onboarding@resend.dev`) with a verified
  domain address, and confirm the inbox that should receive enquiries (`TO_EMAIL`).
- Add real contact details or extra pages when available. The form currently emails
  the address in `TO_EMAIL`; no address is shown publicly on the site.
