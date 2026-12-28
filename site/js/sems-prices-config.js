/* Where the SEMS price list is kept: one small public GitHub repository that holds only prices.json and
   the admin lock. No database. Visitors read the file; the admin page (prices.html) writes it.
   If the repository does not exist yet, the site simply shows no prices. Setup: docs/PRICES.md */
window.SEMS_PRICES = {
  repo: 'SolarMason/sems-prices',
  branch: 'main'
};
