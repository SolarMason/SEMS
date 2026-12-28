# SEMS prices

The admin sets prices at **semsus.com/prices** with one password. There is no database.

## How it works

- Prices are one small file, `prices.json`, in its own public GitHub repository (`SolarMason/sems-prices`).
  Every page of the website reads that file. A change shows for visitors within about five minutes.
- The admin page saves the file through GitHub. To be allowed to, it uses an access token that can write to
  that one repository and nothing else. The token is sealed with the admin password and stored beside the
  prices as `admin.json`. The password itself is stored nowhere.
- Unlocking: the page opens the seal with the typed password, in the browser. A wrong password opens nothing.
- The page forgets the token when it is locked, closed or reloaded.

## What the password protects, plainly

The sealed token is in a public file, so someone could try passwords against it offline, as fast as their
computer allows, with no lock-out. If they find it they can change `prices.json` and `admin.json`. They cannot
touch the website's code, the configurator or anything else, because the token only reaches the price
repository. Every change is a recorded commit and can be undone. A long password (four random words) makes
guessing impractical; a short or common one does not.

## One-time setup

1. Create the public repository `SolarMason/sems-prices` (empty, with a README so it has a `main` branch).
2. On GitHub: *Settings → Developer settings → Fine-grained tokens → Generate new token*.
   Repository access: *Only select repositories* → `sems-prices`. Permissions: *Contents → Read and write*.
   Choose an expiry you are comfortable with; when it expires, step 3 is repeated with a new token.
3. Open semsus.com/prices. It shows the setup form: paste the token, choose the admin password, save.

After that the page asks only for the password.

## Everyday

- **Change a price:** unlock, type, *Save prices*. Empty means "on request" on the website.
- **Change the password:** unlock, *Change password*.
- **Forgot the password, or the token expired:** on the password screen choose *Forgot the password…*,
  and repeat steps 2 and 3. Whoever holds a valid token for the repository can always reset the password.
- **Undo a bad change:** type the old price back (the *Recent changes* list shows it), or revert the commit
  in the `sems-prices` repository.
- **Lock everyone out at once:** delete the token on GitHub.

Price keys are the parts-list keys in `site/js/sems-engine.js` (`BOM_ITEMS`) plus six `cost.*` lines for the
rough cost card (dollars per watt). The module is priced per watt, so one price covers every module model.
