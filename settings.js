// Atlas settings: language, savings, currency conversion.
// Canonical money in data is CNY. Display converts via rates (1 CNY = rate units).
(function () {
  var CURRENCIES = [
    { code: 'CNY', symbol: '¥', name: '人民币', fallback: 1 },
    { code: 'USD', symbol: '$', name: 'US Dollar', fallback: 0.14 },
    { code: 'EUR', symbol: '€', name: 'Euro', fallback: 0.13 },
    { code: 'GBP', symbol: '£', name: 'British Pound', fallback: 0.11 },
    { code: 'JPY', symbol: '¥', name: '日本円', fallback: 21.5 },
    { code: 'KRW', symbol: '₩', name: '한국 원', fallback: 195 },
    { code: 'THB', symbol: '฿', name: 'บาท', fallback: 4.9 },
    { code: 'VND', symbol: '₫', name: 'Việt Nam đồng', fallback: 3550 },
    { code: 'IDR', symbol: 'Rp', name: 'Rupiah', fallback: 2250 },
    { code: 'INR', symbol: '₹', name: 'Indian Rupee', fallback: 11.8 },
    { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', fallback: 0.21 },
    { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', fallback: 0.19 },
    { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', fallback: 0.18 },
    { code: 'MYR', symbol: 'RM', name: 'Ringgit', fallback: 0.62 },
    { code: 'PHP', symbol: '₱', name: 'Philippine Peso', fallback: 8.2 },
    { code: 'MXN', symbol: 'MX$', name: 'Mexican Peso', fallback: 2.5 }
  ];
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('atlas.' + k); return v == null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('atlas.' + k, v); } catch (e) {} }
  };
  var state = {
    lang: store.get('lang', 'en'), // first visit defaults to English (contest judges); saved choice respected
    currency: store.get('currency', 'CNY'),
    savingsCNY: Math.max(0, +store.get('savingsCNY', 50000) || 0),
    rates: {}, rateSource: 'fallback', rateDate: '2026-12 approx.'
  };
  CURRENCIES.forEach(function (c) { state.rates[c.code] = c.fallback; });
  if (!CURRENCIES.some(function (c) { return c.code === state.currency; })) state.currency = 'CNY';

  function cur() { return CURRENCIES.find(function (c) { return c.code === state.currency; }) || CURRENCIES[0]; }
  function rate(code) { return state.rates[code || state.currency] || 1; }
  function fromCNY(cny, code) { return (+cny || 0) * rate(code); }
  function toCNY(amount, code) { return (+amount || 0) / rate(code); }
  function fmt(cny, opts) {
    opts = opts || {};
    var v = fromCNY(cny);
    var digits = Math.abs(v) >= 1000 || v === Math.round(v) ? 0 : 2;
    var num;
    try { num = v.toLocaleString(state.lang, { maximumFractionDigits: digits, minimumFractionDigits: opts.exact ? digits : 0 }); }
    catch (e) { num = String(Math.round(v)); }
    return cur().symbol + num + (opts.code ? ' ' + state.currency : '');
  }
  function fmtSigned(cny) { return (cny >= 0 ? '+' : '−') + fmt(Math.abs(cny)); }
  function setCurrency(code) {
    if (!CURRENCIES.some(function (c) { return c.code === code; })) return;
    state.currency = code; store.set('currency', code);
  }
  function setLang(lang) { state.lang = lang; store.set('lang', lang); }
  function setSavingsCNY(v) { state.savingsCNY = Math.max(0, +v || 0); store.set('savingsCNY', state.savingsCNY); }
  function setSavingsIn(amount, code) { setSavingsCNY(Math.round(toCNY(amount, code || state.currency))); }
  function savingsIn(code) { return fromCNY(state.savingsCNY, code); }

  function loadRates() {
    var symbols = CURRENCIES.map(function (c) { return c.code; }).filter(function (c) { return c !== 'CNY'; }).join(',');
    return fetch('https://api.frankfurter.dev/v1/latest?from=CNY&to=' + symbols)
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) {
        if (!j || !j.rates) throw new Error('no rates');
        Object.keys(j.rates).forEach(function (k) { if (j.rates[k] > 0) state.rates[k] = j.rates[k]; });
        state.rates.CNY = 1; state.rateSource = 'frankfurter.app'; state.rateDate = j.date || '';
        return state;
      })
      .catch(function () { state.rateSource = 'fallback'; return state; });
  }

  window.AtlasSettings = {
    CURRENCIES: CURRENCIES, state: state, cur: cur, rate: rate,
    fromCNY: fromCNY, toCNY: toCNY, fmt: fmt, fmtSigned: fmtSigned,
    setCurrency: setCurrency, setLang: setLang,
    setSavingsCNY: setSavingsCNY, setSavingsIn: setSavingsIn, savingsIn: savingsIn,
    loadRates: loadRates
  };
})();
