# SEMS prices

The admin sets prices at **semsus.com/prices** with one password. Nothing else is asked for.

## How it works

- semsus.com is a static site, so it cannot check a password or keep a shared price list by itself. A very small
  service does both: `worker/prices-worker.mjs`, about 80 lines, run on Cloudflare's free tier.
- **Visitors** read the price list from the service. The configurator shows it in the parts list, exports and quote.
- **The admin** types the password on `/prices`. The password goes with each change and the service checks it.
  The password is not stored anywhere: the service keeps only a salted, stretched hash of it.
- Eight wrong passwords from one address within 15 minutes and that address has to wait.
- Changes are accepted only from pages on semsus.com.
- The service can change the price list and the admin password. It can reach nothing else.

## Publish the service (once, and again after changing its code)

1. `npx wrangler login` (opens Cloudflare in the browser; press Allow).
2. `SEMS_ADMIN_PASSWORD='the password' sh worker/deploy.sh` (prints the service address).
3. Put that address in `site/js/sems-prices-config.js` as `endpoint`, and publish the site.

## Everyday

- **Change a price:** unlock, type, *Save prices*. Empty means "on request" on the website.
- **Change the password:** unlock, *Change password*.
- **Forgot the password:** run step 2 again with a new password.
- **Undo a bad change:** type the old price back; *Recent changes* shows what it was.

**One schedule, two sources.** This page and its service price SEMS **manufactured parts only**. Modules and
other bought-in equipment are not listed here and the service refuses them: their prices are in
`site/data/equipment-prices.json`, changed through GitHub, and a live price feed can be plugged in in front of
that file. Every page, and Solar Mason, reads both sources through the same function and shows the same number.
See `docs/UNIFIED-BACKEND.md`, section 6. After this change is published, run the service deploy step again so
the service also refuses equipment prices.

Price keys are the parts-list keys in `site/js/sems-engine.js` (`BOM_ITEMS`) plus six `cost.*` lines for the
rough cost card (dollars per watt). The module is priced per watt in the equipment price file, so one price covers every module model.

## Quote requests

The same service keeps quote requests sent from the configurator.

- A visitor's request is posted to `/quote`. No password is needed to leave one, but only the SEMS website can post,
  each request is limited to 60 KB, each connection to 6 an hour, and 400 are kept in total. When any limit is hit
  the form falls back to the visitor's email app.
- Requests are read on the Admin page (`/prices`) after unlocking with the admin password: list, open, mark done,
  delete. They are never part of the public price list.
- A request holds the visitor's contact details. Delete requests you no longer need.
- Stored under `quote:<id>` in the same `PRICES` store; the id counts down with time, so the newest lists first.

## Engineering review

The same service keeps the record of which code values an engineer has checked (one small document, `signoff`).

- Anyone can read it (`GET /signoff`); the configurator does, so sheets show the right status.
- Recording or withdrawing a check needs the admin password, on the Admin page under Engineering review.
- Each record holds the engineer's name, licence, an optional note, the time, and a fingerprint of the entry as
  it was reviewed. The website ignores a record whose fingerprint no longer matches the entry.
- The record says a named engineer compared a value with the standard. It is not a seal: every package still
  goes to the engineer of record for review and seal.
