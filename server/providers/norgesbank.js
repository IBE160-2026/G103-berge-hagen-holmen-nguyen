'use strict';
// Norges Bank exchange rates (SDMX-JSON). Values are NOK per 1 unit of each currency.
const { getJSON } = require('../lib/http');
const { cached } = require('../lib/cache');

const CURRENCIES = ['EUR', 'USD', 'GBP', 'SEK', 'DKK', 'CHF', 'PLN', 'JPY', 'CAD', 'AUD'];

async function rates() {
  const url = `https://data.norges-bank.no/api/data/EXR/B.${CURRENCIES.join('+')}.NOK.SP?format=sdmx-json&lastNObservations=1&locale=en`;
  return cached('norgesbank', url, 6 * 3600e3, async () => {
    const j = await getJSON(url, { service: 'Norges Bank', timeout: 15000 });
    const st = j.data.structure;
    const seriesDims = st.dimensions.series;
    const baseDim = seriesDims.findIndex(d => d.id === 'BASE_CUR');
    const attrs = st.attributes.series;
    const multIdx = attrs.findIndex(a => a.id === 'UNIT_MULT');
    const obsDates = st.dimensions.observation[0].values;
    const out = { NOK: 1 };
    let date = null;
    for (const [key, s] of Object.entries(j.data.dataSets[0].series)) {
      const parts = key.split(':').map(Number);
      const cur = seriesDims[baseDim].values[parts[baseDim]].id;
      const obsKeys = Object.keys(s.observations);
      const last = obsKeys[obsKeys.length - 1];
      const val = Number(s.observations[last][0]);
      const mult = multIdx >= 0 ? Number(attrs[multIdx].values[s.attributes[multIdx]].id) : 0;
      out[cur] = val / 10 ** mult;
      date = obsDates[Number(last)]?.id || date;
    }
    return { date, nokPer: out, source: { name: 'Norges Bank exchange rates', url: 'https://www.norges-bank.no/en/topics/Statistics/exchange_rates/' } };
  });
}

async function toNOK(amount, currency) {
  if (!currency || currency === 'NOK') return amount;
  const r = await rates();
  const f = r.nokPer[currency.toUpperCase()];
  return f ? amount * f : null;
}

module.exports = { rates, toNOK, CURRENCIES };
