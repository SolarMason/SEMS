/* Where the SEMS price service lives (worker/prices-worker.mjs). Visitors read prices from it; the admin page
   (prices.html) sends the password with each change and the service checks it. Leave empty to show no prices. */
window.SEMS_PRICES = {
  endpoint: 'https://sems-prices.noel-segui.workers.dev'
};
