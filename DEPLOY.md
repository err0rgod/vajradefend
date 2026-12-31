# Deploying VajraDefend on Render

VajraDefend runs on [Render](https://render.com) with no AWS resources. The website is a
**Static Site**; the contact form uses a **`mailto:`** link to `vajradefend@gmail.com`,
so no contact backend or API key is needed.

GitHub repo: <https://github.com/err0rgod/vajradefend> (branch `main`).

## Live services

| Service | Render ID | Type | URL | Root |
| --- | --- | --- | --- | --- |
| `vajradefend` | `srv-dcr81qp42hec73depcag` | Static Site | https://vajradefend.onrender.com | `site/` |
| `vajradefend-contact` | `srv-dcr81snlk1mc738hnn10` | Web Service (Node, free, oregon) | https://vajradefend-contact.onrender.com | `contact-api/` |

Only the static site is required. `vajradefend-contact` is an optional backend from an
earlier iteration; the current site does not call it. It can stay as an unused service
or be removed with `render services delete srv-dcr81snlk1mc738hnn10 --confirm`.

Both services auto-deploy on pushes to `main`: the static site on any change, the
contact API when files under `contact-api/` change.

## Contact form and public email

- Public email shown on the site: **vajradefend@gmail.com**
- The contact inbox for the form is set in `site/config.js`:

```js
window.VD_CONFIG = { contactEmail: "vajradefend@gmail.com" };
```

- Direct links (`mailto:vajradefend@gmail.com`) are in `site/index.html`: the "Email us
  directly" card in the contact section, the form note and the footer.
- On submit, `site/script.js` validates name, email and message, then opens the
  visitor's default email app with a pre-filled message:

```
mailto:vajradefend@gmail.com?subject=VajraDefend%20enquiry%3A%20<service>%20-%20<name>
  &body=Name...%0D%0AEmail...%0D%0AService...%0D%0A%0D%0AMessage...%0D%0A
```

The browser hands the message to the visitor's mail client; the site itself does not
send anything, so there is nothing to configure on Render. The form keeps the entered
text after opening the mail app and shows a fallback message with the email address in
case no mail app opens.

If the inbox changes later, update `site/config.js` (form recipient) and the `mailto:`
links/text in `site/index.html`, then push to `main`.

## Redeploy / update

Push to `main`, or trigger a deploy manually:

```bash
render deploys create srv-dcr81qp42hec73depcag --confirm   # static site
render deploys list srv-dcr81qp42hec73depcag
```

Useful checks:

```bash
curl -I https://vajradefend.onrender.com/
curl -s https://vajradefend.onrender.com/config.js
curl -s https://vajradefend.onrender.com/ | grep -o "vajradefend@gmail.com" | head -1
```

## Recreating the static site

Use the dashboard (**New > Blueprint**, pick this repo, approve `render.yaml`) or the
Render CLI:

```bash
render services create --name vajradefend --type static_site \
  --repo https://github.com/err0rgod/vajradefend --branch main \
  --build-command "echo VajraDefend static site - no build step needed" \
  --publish-directory site --confirm --output json
```

No environment variables, build step or secrets are needed for the website.

## Custom domain

In Render: `vajradefend` > Settings > Custom Domains > add `www.vajradefend.com` /
`vajradefend.com`, then create the DNS records Render shows. The contact form uses
`mailto:` so it keeps working from any domain without extra CORS settings.

## Optional: contact API service

`contact-api/server.mjs` is a dependency-free Node service that validates submissions,
rate-limits by IP and emails them through Resend. The current site does not use it.
If you ever want to switch the form back to a server-side POST:

1. Create a [Resend](https://resend.com) account and API key with send permission.
2. Set `RESEND_API_KEY`, `TO_EMAIL` (e.g. `vajradefend@gmail.com`) and `ALLOWED_ORIGIN`
   (`https://vajradefend.onrender.com`) in Render > `vajradefend-contact` > Environment.
   Use `FROM_EMAIL` with a verified domain once available; the default
   `VajraDefend <onboarding@resend.dev>` only delivers to the Resend account owner.
3. Redeploy (`render deploys create srv-dcr81snlk1mc738hnn10 --confirm`) and check
   `https://vajradefend-contact.onrender.com/health` returns `"configured":true`.
4. Update `site/script.js` to POST to the API again (`site/config.js` would then also
   need the API URL). Earlier commits in git history contain the fetch-based version.

Endpoints (optional service): `GET /` or `GET /health` -> status JSON; `POST /` -> JSON
`{name, email, service, message, website}` -> `{"ok":true}` or `503` when not configured;
`OPTIONS /` -> CORS preflight. Free web services sleep after 15 minutes idle and take up
to a minute to wake.

## Still to fill in

- Add extra pages or more detail when available.
- Keep the public inbox (`vajradefend@gmail.com`) monitored; every form submission is
  sent from the visitor's own email app, so replies go directly to the visitor.
