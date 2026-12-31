# Deploying VajraDefend on Render

Everything runs on [Render](https://render.com): the website is a **Static Site** and
the contact form is a small **Node Web Service**. No servers, buckets or AWS resources.
GitHub repo: <https://github.com/err0rgod/vajradefend> (branch `main`).

## Live services

| Service | Render ID | Type | URL | Root |
| --- | --- | --- | --- | --- |
| `vajradefend` | `srv-dcr81qp42hec73depcag` | Static Site | https://vajradefend.onrender.com | `site/` |
| `vajradefend-contact` | `srv-dcr81snlk1mc738hnn10` | Web Service (Node, free, oregon) | https://vajradefend-contact.onrender.com | `contact-api/` |

**Contact form status:** the API is live, but email delivery is **not connected**.
No Resend key or recipient inbox is stored on the service right now, so submissions
return `503` ("The contact form is not connected yet"). See
[Connect the contact form](#connect-the-contact-form) to finish it with the owner's
own Resend account.

`site/config.js` points the form at the contact service:

```js
window.VD_CONFIG = { contactApi: "https://vajradefend-contact.onrender.com/" };
```

Both services auto-deploy on pushes to `main`: the static site on any change, the
contact API when files under `contact-api/` change.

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

| Key | Current value | Notes |
| --- | --- | --- |
| `RESEND_API_KEY` | *(not set)* | Secret key from the owner's own Resend account, with send permission |
| `TO_EMAIL` | *(not set)* | Inbox that receives enquiries; comma-separated list allowed |
| `FROM_EMAIL` | `VajraDefend <onboarding@resend.dev>` | Resend test sender; only delivers to the Resend account owner's address |
| `ALLOWED_ORIGIN` | `https://vajradefend.onrender.com` | Comma-separated list of allowed site origins |
| `RATE_LIMIT_MAX` | `8` (default) | Submissions per IP per 10 minutes |

### Connect the contact form

1. Create a [Resend](https://resend.com) account for VajraDefend (or use the owner's
   existing one) and create an API key with send permission.
2. In Render, open `vajradefend-contact` > Environment and set `RESEND_API_KEY` and
   `TO_EMAIL` (the owner's inbox). For real use, verify a domain in Resend (e.g.
   `vajradefend.com`) and set `FROM_EMAIL` to an address on it, such as
   `VajraDefend <contact@vajradefend.com>`. The default `onboarding@resend.dev`
   sender only delivers to the Resend account owner's own address.
3. Save and let the service redeploy, then check
   `https://vajradefend-contact.onrender.com/health` returns `"configured":true`.
   If you change variables through the Render API instead of the dashboard,
   trigger a deploy afterwards (`render deploys create srv-dcr81snlk1mc738hnn10 --confirm`);
   a plain restart may keep the old environment.

Endpoints on `vajradefend-contact`:

- `GET /` or `GET /health` -> `{"ok":true,"service":"vajradefend-contact","configured":false}` until `RESEND_API_KEY` and `TO_EMAIL` are set (also wakes a sleeping free instance)
- `POST /` -> JSON body `{name, email, service, message, website}` -> `{"ok":true}` when configured, `503` when not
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
  --env-var "RESEND_API_KEY=re_YOUR_OWN_KEY" \
  --env-var "TO_EMAIL=owner@example.com" \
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

- Connect email delivery with the owner's own Resend account: set `RESEND_API_KEY`
  and `TO_EMAIL`, and replace the test sender (`onboarding@resend.dev`) with an
  address on a verified domain.
- Add real contact details or extra pages when available. No contact address is
  shown publicly on the site; the form emails the address in `TO_EMAIL`.
