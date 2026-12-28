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

Price keys are the parts-list keys in `site/js/sems-engine.js` (`BOM_ITEMS`) plus six `cost.*` lines for the
rough cost card (dollars per watt). The module is priced per watt, so one price covers every module model.
