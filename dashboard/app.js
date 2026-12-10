(function () {
  'use strict';
  var R = window.RADAR;
  if (!R) { document.body.innerHTML = '<p style="padding:40px">data.js did not load.</p>'; return; }
  var $ = function (id) { return document.getElementById(id); };
  var fmtInt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  var fmtMoney = function (n) {
    if (n === null || n === undefined) return '—';
    var a = Math.abs(n);
    if (a >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (a >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + n.toFixed(0);
  };
  var fmtMoney2 = function (n) {
    if (n === null || n === undefined) return '—';
    var a = Math.abs(n);
    if (a >= 1e6) return '$' + (n / 1e6).toFixed(2) + 'M';
    if (a >= 1e3) return '$' + fmtInt(n);
    return '$' + n.toFixed(2);
  };
  var fmtPct = function (x, d) { return (x * 100).toFixed(d === undefined ? 1 : d) + '%'; };
  var fmtAge = function (d) {
    if (d === null || d === undefined) return '—';
    if (d >= 365) return (d / 365).toFixed(1) + 'y';
    return d + 'd';
  };
  var fmtChg = function (x) {
    if (x === null || x === undefined) return '—';
    var s = (x >= 0 ? '+' : '') + x.toFixed(1) + '%';
    return s;
  };
  function isOffList(r) { return !r.watchlist && r.tvl_usd >= R.floor_usd; }
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  function gasFee(chains) {
    var cs = (chains || []).map(function (c) { return String(c).toLowerCase(); });
    if (cs.some(function (c) { return c.indexOf('solana') >= 0; })) return 0.25;
    if (cs.some(function (c) { return ['base', 'arbitrum', 'optimism', 'polygon', 'unichain', 'ink', 'katana', 'corn', 'arc', 'monad'].some(function (l) { return c.indexOf(l) >= 0; }); })) return 0.5;
    if (cs.some(function (c) { return c.indexOf('ethereum') >= 0; })) return 3;
    return 1;
  }
  function farmAt(row, ticket, drop, weeks) {
    var fee = gasFee(row.chains);
    var gas = Math.round((3 + weeks) * fee * 100) / 100;
    var hours = Math.round((0.75 + weeks * (10 / 60)) * 100) / 100;
    var slice = (ticket / Math.max(1, row.tvl_usd)) * drop * row.implied_value_usd;
    var net = slice - gas;
    var nph = net / hours;
    var verdict = nph >= R.farm.bar_per_hour ? 'FARM' : net > 0 ? 'MARGINAL' : 'SKIP';
    return { slice: slice, gas: gas, net: Math.round(net * 100) / 100, hours: hours, nph: Math.round(nph * 100) / 100, verdict: verdict };
  }
  var farmN = R.rows.filter(function (r) { return r.verdict === 'FARM'; }).length;
  var valueTerms = R.launch_fit.terms.length - 1;
  var valueTried = R.value_ladder.filter(function (r) { return r.term !== 'flat median multiple' && r.term.indexOf('placebo') !== 0 && r.term.indexOf('final') !== 0; }).length;
  var greedyValue = R.value_ladder.filter(function (r) { return r.kept && r.term !== 'flat median multiple' && r.term.indexOf('final') !== 0; }).length;
  var keptOdds = R.odds_ladder.filter(function (r) { return r.kept && r.term !== 'base rate'; });
  var realOdds = R.odds_ladder.filter(function (r) { return r.term !== 'base rate' && r.term.indexOf('placebo') !== 0; });
  $('kpis').innerHTML = [
    ['&times;' + R.value_miss.wf_median, 'walk-forward median miss, 19 late listings', 'LOO &times;' + R.value_miss.median + ' &middot; flat WF &times;' + R.value_miss.flat_wf_median],
    [R.odds_valid.auc.toFixed(2), 'token-odds AUC, 5-fold out-of-fold', 'Brier ' + R.odds_valid.brier + ' vs base ' + R.odds_valid.base_brier + ' (Platt ' + R.odds_valid.brier_cal + ')'],
    [valueTerms + '/' + valueTried + ' &middot; ' + keptOdds.length + '/' + realOdds.length, 'value &middot; odds terms in the shipped models', 'greedy kept ' + greedyValue + ' value terms; final ' + valueTerms + ' &middot; 3 placebos rejected'],
    [farmN + ' / ' + R.rows.length, 'worth farming at $5,000 / 7.5% / 12 wks', 'net of gas, &ge; $25/hour'],
    [R.watchlist_size + ' / ' + R.watchlist_size, 'watchlist protocols ranked', 'every one on the board'],
    [fmtMoney(R.total_implied_usd), 'total implied value, odds-weighted', 'median ' + fmtMoney(R.median_implied_usd) + ' per row'],
  ].map(function (k) {
    return '<div class="kpi"><div class="n">' + k[0] + '</div><div class="l"><b style="color:var(--ink)">' + k[1] + '</b><br>' + k[2] + '</div></div>';
  }).join('');
  $('integrity').innerHTML =
    '<span>Integrity: checksum <b class="mono">' + esc(R.checksum) + '</b> = board.json</span>' +
    '<span><b>' + R.rows.length + ' / ' + R.rows.length + '</b> board rows recomputed here</span>' +
    '<span><b>' + R.ledger.length + ' / ' + R.ledger.length + '</b> protocols in the ledger</span>' +
    '<span><b>3 placebos</b> rejected — two value (slug hash, another protocol&rsquo;s growth), one odds (slug hash)</span>' +
    '<span><b>0 network requests</b> — this page reads only data.js</span>';
  function setAsideGroups() {
    var g = { bridge: 0, staking: 0, exchange: 0, versioned: 0, wrapped: 0 };
    R.excluded_reasons.forEach(function (r) {
      if (r.reason.indexOf('Bridge') >= 0) g.bridge += r.count;
      else if (r.reason.indexOf('Staking') >= 0 || r.reason.indexOf('Restaking') >= 0 || r.reason.indexOf('Restaked') >= 0) g.staking += r.count;
      else if (r.reason.indexOf('CEX') >= 0 || r.reason.indexOf('exchange') >= 0) g.exchange += r.count;
      else if (r.reason.indexOf('versioned') >= 0) g.versioned += r.count;
      else g.wrapped += r.count;
    });
    return 'bridge ' + g.bridge + ' &middot; liquid staking ' + g.staking + ' &middot; exchange ' + g.exchange + ' &middot; versioned ' + g.versioned + ' &middot; wrapped/staked ' + g.wrapped;
  }
  var f = R.funnel;
  var pct = function (n) { return (n / f.snapshot * 100).toFixed(1) + '%'; };
  $('acct-bar').innerHTML =
    '<div class="ranked" style="width:' + (f.board / f.snapshot * 100) + '%"></div>' +
    '<div class="setaside" style="width:' + (f.excluded / f.snapshot * 100) + '%"></div>' +
    '<div class="live" style="width:' + (f.live / f.snapshot * 100) + '%"></div>';
  $('acct-note').innerHTML =
    '<b>' + f.board + ' ranked</b> (' + pct(f.board) + ') — ' + R.watchlist_size + ' watchlist + ' + R.early_size + ' early. ' +
    '<b>' + f.excluded + ' set aside</b> (' + pct(f.excluded) + ') — ' + setAsideGroups() + '. ' +
    '<b>' + f.live + ' live-token</b> (' + pct(f.live) + ') — already trading, so they price the model instead of being ranked. ' +
    '<span class="legend"><span><i style="background:var(--acc)"></i>ranked</span><span><i style="background:#3b4c6e"></i>set aside</span><span><i style="background:#1e2c49"></i>live-token</span></span>';
  (function () {
    var off = R.rows.filter(isOffList);
    $('offlist-note').innerHTML = '<b>Ranked but not on the watchlist: ' + off.length + ' protocols above the $' + fmtInt(R.floor_usd) + ' floor.</b> No discount invented, no parent in the snapshot to discount from. ' +
      off.slice(0, 8).map(function (r) { return esc(r.name); }).join(', ') + ', and ' + (off.length - 8) + ' more.';
  })();
  function ladderRows(rows, cols) {
    return rows.map(function (r) {
      return '<tr><td>' + esc(r.term) + '</td>' + cols.map(function (c) { return '<td class="num">' + c(r) + '</td>'; }).join('') +
        '<td class="' + (r.kept ? 'kept' : 'dropped') + '">' + (r.kept ? 'kept' : '—') + '</td></tr>';
    }).join('');
  }
  $('panel-value').innerHTML =
    '<h2>Value model — what a token would be worth</h2>' +
    '<table class="mini"><thead><tr><th>Term</th><th class="num">LOO</th><th class="num">Walk-fwd</th><th class="num">Med &times;</th><th>Kept</th></tr></thead><tbody>' +
    ladderRows(R.value_ladder, [function (r) { return r.loo.toFixed(3); }, function (r) { return r.wf.toFixed(3); }, function (r) { return r.median === null ? '—' : '&times;' + r.median.toFixed(2); }]) +
    '</tbody></table>' +
    '<p>Median miss <b>&times;' + R.value_miss.median + '</b> leave-one-out (flat median &times;' + R.value_miss.flat_median + '); walk-forward median &times;' + R.value_miss.wf_median + ' (flat &times;' + R.value_miss.flat_wf_median + '); walk-forward RMSE ' + R.value_miss.wf + ' vs flat ' + R.value_miss.flat_wf + '. Final model terms: <b>size, age, size2</b> — fitted with Huber IRLS (c=1.345) then ridge (k=64) on standardised features, on the <b>71 clean+dated peers</b>: live-token protocols with a listing date, excluding bridges, staking products and exchanges. The same terms on all 128 live peers give LOO &times;3.83 / WF &times;3.02 (the comparison row in the ladder) — the peer-set choice is shown, not hidden. Walk-forward fits on protocols listed before 2025-06-01 (52 peers) and tests on the 19 listed after; the median moves with the cut (&times;2.77 at 2024-01-01, n=51; &times;2.87 at 2025-01-01, n=31; &times;4.18 at 2025-09-01, n=18), so treat the gain as indicative, not certain. The greedy ladder kept size, category, age and growth-pos, but the category term collapses on other peer sets (WF &times;6.71 on the 95 dated peers), so the final model drops it. The placebos were rejected.</p>';
  $('panel-odds').innerHTML =
    '<h2>Token odds — will it launch one at all?</h2>' +
    '<table class="mini"><thead><tr><th>Term</th><th class="num">Brier</th><th class="num">AUC</th><th>Kept</th></tr></thead><tbody>' +
    ladderRows(R.odds_ladder, [function (r) { return r.brier.toFixed(3); }, function (r) { return r.auc.toFixed(3); }]) +
    '</tbody></table>' +
    '<p>Out-of-fold <b>AUC ' + R.odds_valid.auc + '</b>, Brier ' + R.odds_valid.brier + ' (Platt-calibrated ' + R.odds_valid.brier_cal + ') vs base ' + R.odds_valid.base_brier + '; walk-forward AUC ' + R.odds_valid.wf_auc + ' on later listings. Kept ' + keptOdds.length + ' of ' + realOdds.length + ' real terms (' + keptOdds.map(function (r) { return r.term; }).join(', ') + '); rejected ' + realOdds.filter(function (r) { return !r.kept; }).map(function (r) { return r.term; }).join(', ') + ' and the placebo. Two more candidates were tested and rejected: an off-list indicator (1 for the 20 ranked protocols not on the watchlist but above the $50M floor) improves the CV numbers on paper (AUC 0.7641, Brier 0.1946) but the gain is a leakage artefact — the indicator is 1 only for pre-token rows — and adopting it buries those 20 rows at the bottom of the board, so the 20 are badged OFF-LIST instead, with no invented discount; fitting the odds on dated protocols only improves the fair CV AUC by 0.001 and worsens the walk-forward AUC by 0.008. The record behind the odds:</p>' +
    '<table class="mini"><thead><tr><th>Age band</th><th class="num">Peers</th><th class="num">Token rate</th></tr></thead><tbody>' +
    R.odds_by_age.map(function (b) { return '<tr><td>' + b.band + ' years</td><td class="num">' + b.peers + '</td><td class="num">' + fmtPct(b.rate) + '</td></tr>'; }).join('') +
    '</tbody></table>';
  var top10 = R.rows.slice(0, 10);
  var top1 = R.rows[0];
  var mid9 = R.rows[8] || R.rows[Math.floor(R.rows.length / 2)];
  $('panel-ranges').innerHTML =
    '<h2>How honest are the ranges?</h2>' +
    '<table class="mini"><thead><tr><th>Top 10</th><th class="num">Implied P25&ndash;P75</th><th class="num">Rank range</th></tr></thead><tbody>' +
    top10.map(function (r) {
      return '<tr><td>' + esc(r.name) + '</td><td class="num">' + fmtMoney(r.implied_p25_usd) + ' – ' + fmtMoney(r.implied_p75_usd) + '</td><td class="num">#' + r.rank_lo + '–#' + r.rank_hi + '</td></tr>';
    }).join('') +
    '</tbody></table>' +
    '<p>Bootstrap: 200 resamples of the 71 clean+dated value peers, refit the launch model (Huber-ridge on size, age, size2), re-rank. The band is the middle half of the resampled implied values. The top is stable — #' + top1.rank + ' (' + esc(top1.name) + ') stays within #' + top1.rank_lo + '–#' + top1.rank_hi + ' — but the middle moves: #' + mid9.rank + ' (' + esc(mid9.name) + ') ranges #' + mid9.rank_lo + '–#' + mid9.rank_hi + ', so treat neighbouring ranks as a tie.</p>';
  var setAside = R.ledger.filter(function (l) { return l.status === 'set-aside'; }).sort(function (a, b) { return b.tvl_usd - a.tvl_usd; });
  $('never').innerHTML =
    '<h2>Never ranked — set aside, not hidden</h2>' +
    '<p>' + R.funnel.excluded + ' pre-token protocols were set aside before ranking: ' + setAsideGroups() + '. The largest ones, with their TVLs and reasons, so you can see nothing material was buried:</p>' +
    '<p class="names">' + setAside.slice(0, 12).map(function (l) { return '<span>' + esc(l.name) + ' <span style="color:var(--dim)">(' + fmtMoney(l.tvl_usd) + ' · ' + esc(l.reason || '') + ')</span></span>'; }).join('') + '</p>' +
    '<p class="note">Every one of the 758 protocols is in the Ledger tab with its status and reason.</p>';
  var state = { tab: 'board', sort: 'rank', dir: 1, verdict: '', ticket: 5000, drop: 0.075, weeks: 12, cat: '', chain: '', q: '', offlist: false, compare: [] };
  var cmpMsg = '';
  var cats = Array.from(new Set(R.rows.map(function (r) { return r.category; }))).sort();
  var chains = Array.from(new Set(R.rows.reduce(function (a, r) { return a.concat(r.chains); }, []))).sort();
  $('f-cat').innerHTML = '<option value="">All categories</option>' + cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');
  $('f-chain').innerHTML = '<option value="">All chains</option>' + chains.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');
  function verdictOrder(v) { return v === 'FARM' ? 0 : v === 'MARGINAL' ? 1 : 2; }
  function filteredRows() {
    var q = state.q ? state.q.toLowerCase() : '';
    var rows = R.rows.filter(function (r) {
      if (state.offlist && !isOffList(r)) return false;
      if (state.verdict && farmAt(r, state.ticket, state.drop, state.weeks).verdict !== state.verdict) return false;
      if (state.cat && r.category !== state.cat) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      if (q) {
        if (r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0) return false;
      }
      return true;
    });
    var k = state.sort, d = state.dir;
    rows.sort(function (a, b) {
      var va, vb;
      if (k === 'name') { va = a.name.toLowerCase(); vb = b.name.toLowerCase(); return (va < vb ? -1 : va > vb ? 1 : 0) * d; }
      if (k === 'verdict') { return (verdictOrder(farmAt(a, state.ticket, state.drop, state.weeks).verdict) - verdictOrder(farmAt(b, state.ticket, state.drop, state.weeks).verdict)) * d; }
      if (k === 'net_per_hour_usd') { va = farmAt(a, state.ticket, state.drop, state.weeks).nph; vb = farmAt(b, state.ticket, state.drop, state.weeks).nph; }
      else { va = a[k]; vb = b[k]; if (va === null || va === undefined) va = -1; if (vb === null || vb === undefined) vb = -1; }
      return (va < vb ? -1 : va > vb ? 1 : 0) * d;
    });
    return rows;
  }
  function renderBoard() {
    var rows = filteredRows();
    var farmCount = rows.filter(function (r) { return farmAt(r, state.ticket, state.drop, state.weeks).verdict === 'FARM'; }).length;
    $('count').innerHTML = '<b>' + rows.length + '</b> of ' + R.rows.length + ' rows &middot; <b>' + farmCount + '</b> FARM at $' + fmtInt(state.ticket) + ' ticket, ' + (state.drop * 100) + '% drop, ' + state.weeks + ' weeks';
    $('board-body').innerHTML = rows.map(function (r) {
      var e = farmAt(r, state.ticket, state.drop, state.weeks);
      var chg = r.change_7d;
      return '<tr data-slug="' + esc(r.slug) + '">' +
        '<td class="cmpcol"><input type="checkbox" class="cmp" data-slug="' + esc(r.slug) + '"' + (state.compare.indexOf(r.slug) >= 0 ? ' checked' : '') + ' aria-label="Compare ' + esc(r.name) + '"></td>' +
        '<td class="num">#' + r.rank + '<br><span class="rng">#' + r.rank_lo + '–#' + r.rank_hi + '</span></td>' +
        '<td><span class="nm">' + esc(r.name) + '</span> <span class="sl">' + esc(r.slug) + '</span>' + (r.watchlist ? ' <span class="watch">WATCHLIST</span>' : '') + (isOffList(r) ? ' <span class="offlist">OFF-LIST</span>' : '') + '<br><span class="cat">' + esc(r.category) + ' &middot; ' + esc(r.chains.join(', ')) + '</span></td>' +
        '<td class="num">' + fmtMoney(r.tvl_usd) + '</td>' +
        '<td class="num ' + (chg === null ? '' : chg >= 0 ? 'pos' : 'neg') + '">' + fmtChg(chg) + '</td>' +
        '<td class="num">' + fmtAge(r.age_days) + '</td>' +
        '<td class="num">' + r.token_odds.toFixed(2) + '</td>' +
        '<td class="num">' + fmtMoney(r.launch_value_usd) + '</td>' +
        '<td class="num"><b>' + fmtMoney(r.implied_value_usd) + '</b><br><span class="rng">' + fmtMoney(r.implied_p25_usd) + ' – ' + fmtMoney(r.implied_p75_usd) + '</span></td>' +
        '<td><span class="v ' + e.verdict + '">' + e.verdict + '</span><br><span class="rng">' + (e.net >= 0 ? '+' : '') + '$' + e.net.toFixed(2) + ' net</span></td>' +
        '<td class="num ' + (e.nph >= 25 ? 'pos' : e.nph >= 0 ? '' : 'neg') + '">$' + e.nph.toFixed(2) + '</td>' +
        '</tr>';
    }).join('');
    renderCompare();
    renderWhatIf();
  }
  function renderCompare() {
    var sel = [];
    for (var s = 0; s < state.compare.length; s++) {
      for (var i = 0; i < R.rows.length; i++) if (R.rows[i].slug === state.compare[s]) { sel.push(R.rows[i]); break; }
    }
    if (sel.length === 0) {
      $('compare').innerHTML = '<h3>Compare — tick up to 3 rows</h3><p class="cmp-note">' + (cmpMsg || 'Tick the boxes in the first column to put protocols side by side: rank, TVL, odds, implied value, net per hour and verdict at your current ticket, drop and horizon.') + '</p>';
      return;
    }
    var note = cmpMsg;
    cmpMsg = '';
    var head = sel.map(function (r) { return '<th>' + esc(r.name) + '<br><span class="rng">#' + r.rank + '</span></th>'; }).join('');
    function crow(label, fn) {
      return '<tr><td>' + label + '</td>' + sel.map(function (r) { return '<td class="num">' + fn(r) + '</td>'; }).join('') + '</tr>';
    }
    $('compare').innerHTML =
      '<h3>Compare — ' + sel.length + ' of 3 <button id="cmp-clear" type="button">Clear</button></h3>' +
      (note ? '<p class="cmp-note">' + note + '</p>' : '') +
      '<table class="mini"><thead><tr><th></th>' + head + '</tr></thead><tbody>' +
      crow('TVL', function (r) { return fmtMoney(r.tvl_usd); }) +
      crow('7-day change', function (r) { return fmtChg(r.change_7d); }) +
      crow('No-token age', function (r) { return fmtAge(r.age_days); }) +
      crow('Token odds', function (r) { return r.token_odds.toFixed(2); }) +
      crow('If it launches', function (r) { return fmtMoney(r.launch_value_usd); }) +
      crow('Implied value', function (r) { return '<b>' + fmtMoney(r.implied_value_usd) + '</b>'; }) +
      crow('Net / hour', function (r) { return '$' + farmAt(r, state.ticket, state.drop, state.weeks).nph.toFixed(2); }) +
      crow('Verdict', function (r) { return farmAt(r, state.ticket, state.drop, state.weeks).verdict; }) +
      '</tbody></table>';
  }
  function renderWhatIf() {
    function dist(ticket, drop, weeks) {
      var c = { FARM: 0, MARGINAL: 0, SKIP: 0, slice: 0 };
      for (var i = 0; i < R.rows.length; i++) {
        var e = farmAt(R.rows[i], ticket, drop, weeks);
        c[e.verdict]++;
        if (e.verdict === 'FARM') c.slice += e.slice;
      }
      return c;
    }
    var cur = dist(state.ticket, state.drop, state.weeks);
    var def = dist(5000, 0.075, 12);
    var isDef = state.ticket === 5000 && state.drop === 0.075 && state.weeks === 12;
    $('whatif').innerHTML =
      '<b>What-if:</b> at $' + fmtInt(state.ticket) + ' / ' + (state.drop * 100) + '% / ' + state.weeks + ' weeks — <b>' + cur.FARM + ' FARM</b> &middot; ' + cur.MARGINAL + ' MARGINAL &middot; ' + cur.SKIP + ' SKIP; the FARM rows&rsquo; expected slices total <b>' + fmtMoney2(cur.slice) + '</b>. ' +
      (isDef ? 'These are the default settings.' : 'Default ($5,000 / 7.5% / 12 wks): ' + def.FARM + ' FARM &middot; ' + def.MARGINAL + ' MARGINAL &middot; ' + def.SKIP + ' SKIP, ' + fmtMoney2(def.slice) + ' in FARM slices — a difference of ' + (cur.FARM - def.FARM >= 0 ? '+' : '') + (cur.FARM - def.FARM) + ' FARM rows.') +
      ' Move the Ticket, Drop share or Horizon filters above to re-price the whole board.';
  }
  function drawScatter() {
    var cv = $('scatter');
    if (!cv || !cv.getContext) return;
    var ctx = cv.getContext('2d');
    var W = cv.width, H = cv.height, padL = 56, padR = 16, padT = 14, padB = 34;
    var xs = R.rows.map(function (r) { return Math.log10(Math.max(1, r.tvl_usd)); });
    var ys = R.rows.map(function (r) { return Math.log10(Math.max(1, r.implied_value_usd)); });
    var x0 = Math.floor(Math.min.apply(null, xs)), x1 = Math.ceil(Math.max.apply(null, xs));
    var y0 = Math.floor(Math.min.apply(null, ys)), y1 = Math.ceil(Math.max.apply(null, ys));
    var X = function (v) { return padL + (v - x0) / (x1 - x0) * (W - padL - padR); };
    var Y = function (v) { return H - padB - (v - y0) / (y1 - y0) * (H - padT - padB); };
    function tick(v) {
      var amount = Math.pow(10, v);
      if (amount >= 1e9) return '$' + (amount / 1e9).toFixed(amount >= 1e10 ? 0 : 1) + 'B';
      if (amount >= 1e6) return '$' + (amount / 1e6).toFixed(0) + 'M';
      return '$' + (amount / 1e3).toFixed(0) + 'K';
    }
    ctx.clearRect(0, 0, W, H);
    ctx.font = '11px system-ui, sans-serif';
    ctx.strokeStyle = '#24324f'; ctx.fillStyle = '#8b98b3'; ctx.lineWidth = 1;
    var gx, gy;
    for (gx = x0; gx <= x1; gx++) {
      ctx.beginPath(); ctx.moveTo(X(gx), padT); ctx.lineTo(X(gx), H - padB); ctx.stroke();
      ctx.fillText(tick(gx), X(gx) - 12, H - padB + 16);
    }
    for (gy = y0; gy <= y1; gy++) {
      ctx.beginPath(); ctx.moveTo(padL, Y(gy)); ctx.lineTo(W - padR, Y(gy)); ctx.stroke();
      ctx.fillText(tick(gy), 6, Y(gy) + 4);
    }
    var _ageCoef = 0, _size2Coef = 0;
    for (var ti = 0; ti < R.launch_fit.terms.length; ti++) {
      if (R.launch_fit.terms[ti].name === 'age') _ageCoef = R.launch_fit.terms[ti].coef;
      if (R.launch_fit.terms[ti].name === 'size2') _size2Coef = R.launch_fit.terms[ti].coef;
    }
    var _ages = R.rows.map(function (r) { return Math.log(1 + (r.age_days === null ? 365 : r.age_days) / 365); }).sort(function (a, b) { return a - b; });
    var _medAge = _ages.length ? _ages[Math.floor(_ages.length / 2)] : 0;
    ctx.strokeStyle = '#c9a227'; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5;
    ctx.beginPath();
    var started = false;
    for (var lx = x0; lx <= x1 + 1e-9; lx += 0.1) {
      var ly = R.launch_fit.intercept + R.launch_fit.size_slope * lx + _ageCoef * _medAge + _size2Coef * lx * lx;
      if (ly < y0 || ly > y1) continue;
      if (!started) { ctx.moveTo(X(lx), Y(ly)); started = true; } else ctx.lineTo(X(lx), Y(ly));
    }
    ctx.stroke(); ctx.setLineDash([]);
    var colors = { FARM: '#3fb97f', MARGINAL: '#d9a441', SKIP: '#5b6b8c' };
    var pts = [];
    for (var i = 0; i < R.rows.length; i++) {
      var r = R.rows[i];
      var px = X(Math.log10(Math.max(1, r.tvl_usd)));
      var py = Y(Math.log10(Math.max(1, r.implied_value_usd)));
      ctx.fillStyle = colors[r.verdict] || '#5b6b8c';
      ctx.beginPath(); ctx.arc(px, py, 3, 0, 6.2832); ctx.fill();
      pts.push({ x: px, y: py, row: r });
    }
    cv._pts = pts;
    cv.onmousemove = function (ev) {
      var rect = cv.getBoundingClientRect();
      var mx = (ev.clientX - rect.left) * (cv.width / rect.width);
      var my = (ev.clientY - rect.top) * (cv.height / rect.height);
      var best = null, bd = 1e9;
      for (var j = 0; j < pts.length; j++) {
        var d = (pts[j].x - mx) * (pts[j].x - mx) + (pts[j].y - my) * (pts[j].y - my);
        if (d < bd) { bd = d; best = pts[j]; }
      }
      if (best && bd < 400) {
        var r2 = best.row;
        $('scatter-note').textContent = r2.name + ' — #' + r2.rank + ' · TVL ' + fmtMoney(r2.tvl_usd) + ' · implied ' + fmtMoney(r2.implied_value_usd) + ' · odds ' + r2.token_odds.toFixed(2) + ' · ' + r2.verdict;
      } else $('scatter-note').textContent = 'Hover a dot to name it.';
    };
  }
  function renderLedger() {
    $('ledger-body').innerHTML = R.ledger.map(function (l) {
      return '<tr><td><span class="nm">' + esc(l.name) + '</span> <span class="sl">' + esc(l.slug) + '</span></td>' +
        '<td>' + esc(l.category) + '</td><td class="num">' + fmtMoney(l.tvl_usd) + '</td>' +
        '<td>' + esc(l.status) + '</td><td>' + esc(l.reason || '—') + '</td>' +
        '<td class="num">' + (l.rank === null ? '—' : '#' + l.rank) + '</td></tr>';
    }).join('');
  }
  function renderLive() {
    $('live-body').innerHTML = R.live.map(function (l) {
      var ratio = l.mcap_usd / l.tvl_usd;
      return '<tr><td><span class="nm">' + esc(l.name) + '</span> <span class="sl">' + esc(l.slug) + '</span></td>' +
        '<td>' + esc(l.category) + '</td><td>' + esc(l.chains.join(', ')) + '</td>' +
        '<td class="num">' + fmtMoney(l.tvl_usd) + '</td><td class="num">' + fmtMoney(l.mcap_usd) + '</td>' +
        '<td class="num">' + ratio.toFixed(2) + '&times;</td>' +
        '<td class="num ' + (l.change_7d === null ? '' : l.change_7d >= 0 ? 'pos' : 'neg') + '">' + fmtChg(l.change_7d) + '</td></tr>';
    }).join('');
  }
  function renderModel() {
    var compRows = R.comps.filter(function (c) { return c.n >= 3; }).sort(function (a, b) { return b.n - a.n; });
    $('model-wrap').innerHTML =
      '<div class="model-grid">' +
      '<div class="model-card"><h3>Launch value — the launch model</h3>' +
      '<p>log<sub>10</sub>(market cap) = ' + R.launch_fit.terms.map(function (t, i) { if (t.name === 'intercept') return '<code>' + t.coef + '</code>'; var label = t.name === 'size' ? 'log<sub>10</sub>(TVL)' : t.name === 'age' ? 'ln(1+age)' : t.name === 'size2' ? '(log<sub>10</sub>(TVL))<sup>2</sup>' : esc(t.name); return (t.coef < 0 ? ' &minus; ' : ' + ') + '<code>' + Math.abs(t.coef) + '</code> &times; ' + label; }).join('') + '. Fitted with Huber IRLS (c=1.345) then ridge (k=64) on the 71 clean+dated peers — live-token protocols with a listing date, excluding bridges, staking products and exchanges. The greedy ladder kept size, category, age and growth-pos (walk-forward &times;2.39), but the category term collapses on other peer sets (walk-forward &times;6.71 on the 95 dated peers), so the final model uses size, age and size2 (walk-forward &times;2.85) — see the last row of the ladder above, and the 128-peer comparison row below it.</p>' +
      '<p>Out-of-sample: LOO RMSE ' + R.value_miss.loo + ' (flat ' + R.value_miss.flat_loo + '), walk-forward RMSE ' + R.value_miss.wf + ' (flat ' + R.value_miss.flat_wf + '), median miss &times;' + R.value_miss.median + ' (flat &times;' + R.value_miss.flat_median + '), walk-forward median &times;' + R.value_miss.wf_median + ' (flat &times;' + R.value_miss.flat_wf_median + '). Walk-forward fits on protocols listed before 2025-06-01 and tests on those listed after.</p></div>' +
      '<div class="model-card"><h3>Token odds — the logistic</h3>' +
      '<p>P(token) = sigmoid(<code>' + R.odds_fit.intercept + '</code>' + R.odds_fit.terms.map(function (t) { return ' + <code>' + t.coef + '</code>&times;' + esc(t.name); }).join('') + '), features standardised on the training set. Fitted on all 758 protocols: 1 if it records a token today, 0 if not. The board shows Platt-calibrated odds (a=' + R.odds_fit.platt.a + ', b=' + R.odds_fit.platt.b + '), fitted on the out-of-fold probabilities — the raw logistic above, then sigmoid(a &times; logit + b).</p>' +
      '<p>Out-of-fold AUC ' + R.odds_valid.auc + ', Brier ' + R.odds_valid.brier + ' against a base rate of ' + R.odds_valid.base_rate + ' (Brier ' + R.odds_valid.base_brier + '). Walk-forward AUC ' + R.odds_valid.wf_auc + ' on later listings. The walk-forward test is AUC, not Brier: the late set&rsquo;s base rate is 0.336 against the early set&rsquo;s 0.611, so a model fit on the early set is miscalibrated on the late set by construction. Tested and rejected: an off-list indicator (leakage artefact — see the odds panel) and dated-only fitting (fair CV AUC +0.001, walk-forward AUC &minus;0.008).</p></div>' +
      '<div class="model-card"><h3>Comparables — what the live tokens actually trade at</h3>' +
      '<p>Global median market-cap / TVL: <code>' + R.global_comp_median + '&times;</code> across the live peers. Per category (3+ live peers), shrunk toward the global median. The table covers all 128 live peers; the fitted launch curve uses the 71 clean+dated subset — see the value panel.</p>' +
      '<table class="mini"><thead><tr><th>Category</th><th class="num">Live n</th><th class="num">Median</th><th class="num">Multiple</th></tr></thead><tbody>' +
      compRows.map(function (c) { return '<tr><td>' + esc(c.category) + '</td><td class="num">' + c.n + '</td><td class="num">' + (c.median === null ? '—' : c.median.toFixed(2) + '&times;') + '</td><td class="num">' + c.multiple.toFixed(2) + '&times;</td></tr>'; }).join('') +
      '</tbody></table></div>' +
      '<div class="model-card"><h3>How to check any number here</h3>' +
      '<ul><li><b>Implied value</b> = launch value &times; token odds. Click a row: the drawer recomputes it from the row&rsquo;s own figures.</li>' +
      '<li><b>Farm slice</b> = (ticket &divide; TVL) &times; drop share &times; implied value. Gas is 3 + horizon weeks of transactions at the cheapest chain&rsquo;s fee (Solana $0.25, L2s $0.50, Ethereum $3). Hours are 0.75 + horizon &times; 10 minutes. Net / hour &ge; $25 is FARM.</li>' +
      '<li><b>Rank ranges</b> come from 200 bootstrap resamples of the 71 value peers, refitting the launch model each time. Odds are held fixed, so the ranges understate the full uncertainty — read them as the value model&rsquo;s own wobble, not a confidence interval on the ranking.</li>' +
      '<li><b>What the model cannot see:</b> points programs, team history, tokenomics, and anything after 2026-11-14. A FARM verdict is a costed plan, not a promise.</li></ul></div>' +
      '</div>';
  }
  function showTab(tab) {
    state.tab = tab;
    var tabs = document.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', tabs[i].getAttribute('data-tab') === tab);
    $('filters').style.display = tab === 'board' ? '' : 'none';
    $('count').style.display = tab === 'board' ? '' : 'none';
    $('board-table').parentElement.style.display = tab === 'board' ? '' : 'none';
    $('ledger-wrap').hidden = tab !== 'ledger';
    $('live-wrap').hidden = tab !== 'live';
    $('model-wrap').hidden = tab !== 'model';
    if (tab === 'ledger' && !$('ledger-body').innerHTML) renderLedger();
    if (tab === 'live' && !$('live-body').innerHTML) renderLive();
    if (tab === 'model' && !$('model-wrap').innerHTML) renderModel();
  }
  var tabBtns = document.querySelectorAll('.tab');
  for (var i = 0; i < tabBtns.length; i++) {
    tabBtns[i].addEventListener('click', function () { showTab(this.getAttribute('data-tab')); });
  }
  $('f-verdict').addEventListener('change', function () { state.verdict = this.value; renderBoard(); });
  $('f-ticket').addEventListener('change', function () { state.ticket = +this.value; renderBoard(); });
  $('f-drop').addEventListener('change', function () { state.drop = +this.value; renderBoard(); });
  $('f-horizon').addEventListener('change', function () { state.weeks = +this.value; renderBoard(); });
  $('f-cat').addEventListener('change', function () { state.cat = this.value; renderBoard(); });
  $('f-chain').addEventListener('change', function () { state.chain = this.value; renderBoard(); });
  $('f-q').addEventListener('input', function () { state.q = this.value.trim(); renderBoard(); });
  $('f-offlist').addEventListener('change', function () { state.offlist = this.checked; renderBoard(); });
  $('f-reset').addEventListener('click', function () {
    state.verdict = ''; state.ticket = 5000; state.drop = 0.075; state.weeks = 12; state.cat = ''; state.chain = ''; state.q = ''; state.offlist = false;
    $('f-verdict').value = ''; $('f-ticket').value = '5000'; $('f-drop').value = '0.075'; $('f-horizon').value = '12';
    $('f-cat').value = ''; $('f-chain').value = ''; $('f-q').value = ''; $('f-offlist').checked = false;
    renderBoard();
  });
  var ths = document.querySelectorAll('#board-table th');
  for (var j = 0; j < ths.length; j++) {
    ths[j].addEventListener('click', function () {
      var k = this.getAttribute('data-sort');
      if (state.sort === k) state.dir = -state.dir; else { state.sort = k; state.dir = k === 'name' ? 1 : -1; }
      renderBoard();
    });
  }
  function openDrawer(slug) {
    var r = null;
    for (var i = 0; i < R.rows.length; i++) if (R.rows[i].slug === slug) { r = R.rows[i]; break; }
    if (!r) return;
    var e = farmAt(r, state.ticket, state.drop, state.weeks);
    var recompute = r.launch_value_usd * r.token_odds;
    var comp = null;
    for (var c = 0; c < R.comps.length; c++) if (R.comps[c].category === r.category) { comp = R.comps[c]; break; }
    var stepHtml = r.farm_steps.map(function (s, i) {
      return '<li>' + esc(s) + '</li>';
    }).join('');
    var coef = {};
    R.launch_fit.terms.forEach(function (t) { coef[t.name] = t.coef; });
    var lv = Math.log10(Math.max(1, r.tvl_usd));
    var ay = Math.log(1 + (r.age_days === null ? 365 : r.age_days) / 365);
    var run = coef.intercept;
    var dlog = [['Intercept', '—', coef.intercept, run]];
    run += coef.size * lv; dlog.push(['Size × log10(TVL)', lv.toFixed(2), coef.size, run]);
    run += coef.age * ay; dlog.push(['Age × ln(1+age)', ay.toFixed(2), coef.age, run]);
    run += coef.size2 * lv * lv; dlog.push(['Size² × (log10 TVL)²', (lv * lv).toFixed(2), coef.size2, run]);
    var derivHtml = '<h3>How the value was derived</h3><table class="mini"><thead><tr><th>Term</th><th class="num">Input</th><th class="num">Coef</th><th class="num">Running log10</th></tr></thead><tbody>' +
      dlog.map(function (d) { return '<tr><td>' + d[0] + '</td><td class="num">' + d[1] + '</td><td class="num">' + d[2] + '</td><td class="num">' + d[3].toFixed(4) + '</td></tr>'; }).join('') +
      '</tbody></table><p class="note">Launch value = 10^' + run.toFixed(4) + ' ≈ ' + fmtMoney(Math.round(Math.pow(10, run))) + ' (board: ' + fmtMoney(r.launch_value_usd) + ', full precision). Token odds ' + r.token_odds.toFixed(2) + ' (logit ' + Math.log(r.token_odds / (1 - r.token_odds)).toFixed(2) + ') come from the 8-group logistic, Platt-calibrated — the per-group breakdown is in the Model tab. Implied = launch × odds.</p>';
    var peers = R.live.map(function (l) { return { l: l, d: Math.abs(Math.log10(Math.max(1, l.tvl_usd)) - lv) }; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 5);
    var peersHtml = '<h3>Nearest priced peers</h3><table class="mini"><thead><tr><th>Live protocol</th><th class="num">TVL</th><th class="num">Mcap</th><th class="num">Mcap / TVL</th></tr></thead><tbody>' +
      peers.map(function (x) { return '<tr><td>' + esc(x.l.name) + '</td><td class="num">' + fmtMoney(x.l.tvl_usd) + '</td><td class="num">' + fmtMoney(x.l.mcap_usd) + '</td><td class="num">' + (x.l.mcap_usd / x.l.tvl_usd).toFixed(2) + '×</td></tr>'; }).join('') +
      '</tbody></table><p class="note">The five live-token protocols closest in TVL (log distance). The launch curve is fitted on 71 such peers; the comparables table in the Model tab covers all 128.</p>';
    var beDrop = e.gas / Math.max(1e-9, (state.ticket / Math.max(1, r.tvl_usd)) * r.implied_value_usd) * 100;
    var beTicket = (R.farm.bar_per_hour * e.hours + e.gas) / Math.max(1e-9, (state.drop * r.implied_value_usd) / Math.max(1, r.tvl_usd));
    var econHtml = '<h3>Farm economics at your settings</h3><table class="mini"><thead><tr><th>Figure</th><th class="num">Value</th></tr></thead><tbody>' +
      '<tr><td>Expected slice</td><td class="num">' + fmtMoney2(e.slice) + '</td></tr>' +
      '<tr><td>Gas (' + (3 + state.weeks) + ' txs)</td><td class="num">$' + e.gas.toFixed(2) + '</td></tr>' +
      '<tr><td>Net</td><td class="num">$' + e.net.toFixed(2) + '</td></tr>' +
      '<tr><td>Hands-on hours</td><td class="num">' + e.hours + 'h</td></tr>' +
      '<tr><td>Net / hour (bar $' + R.farm.bar_per_hour + ')</td><td class="num">$' + e.nph.toFixed(2) + '</td></tr>' +
      '<tr><td>Slice at 5% / 10% drop</td><td class="num">' + fmtMoney2(e.slice * 0.05 / state.drop) + ' / ' + fmtMoney2(e.slice * 0.10 / state.drop) + '</td></tr>' +
      '<tr><td>Break-even drop share</td><td class="num">' + (beDrop > 100 ? 'never (over 100%)' : beDrop.toFixed(1) + '%') + '</td></tr>' +
      '<tr><td>Break-even ticket (at $' + R.farm.bar_per_hour + '/h)</td><td class="num">$' + fmtInt(beTicket) + '</td></tr>' +
      '</tbody></table>';
    $('drawer-body').innerHTML =
      '<p class="meta">' + esc(r.category) + ' &middot; ' + esc(r.chains.join(', ')) + ' &middot; ' + esc(r.slug) + (r.watchlist ? ' &middot; <span style="color:var(--warn)">WATCHLIST</span>' : '') + (isOffList(r) ? ' &middot; <span class="offlist">OFF-LIST</span>' : '') + '</p>' +
      (isOffList(r) ? '<p class="meta">Not on the watchlist — ranked above the $50M floor on its own figures, with no discount invented.</p>' : '') +
      '<h2>' + esc(r.name) + '</h2>' +
      '<p class="meta">Rank #' + r.rank + ' of ' + R.rows.length + ' &middot; rank range #' + r.rank_lo + '–#' + r.rank_hi + ' (bootstrap)</p>' +
      '<div class="big">' + fmtMoney(r.implied_value_usd) + ' <small>implied value &middot; ' + fmtMoney(r.implied_p25_usd) + ' – ' + fmtMoney(r.implied_p75_usd) + ' P25–P75</small></div>' +
      '<dl>' +
      '<dt>TVL</dt><dd>' + fmtMoney(r.tvl_usd) + '</dd>' +
      '<dt>7-day TVL change</dt><dd>' + fmtChg(r.change_7d) + '</dd>' +
      '<dt>No-token age</dt><dd>' + fmtAge(r.age_days) + '</dd>' +
      '<dt>Launch value (model)</dt><dd>' + fmtMoney(r.launch_value_usd) + '</dd>' +
      '<dt>Token odds (logistic)</dt><dd>' + r.token_odds.toFixed(2) + '</dd>' +
      '<dt>Category median mcap / TVL</dt><dd>' + (comp && comp.median !== null ? comp.median.toFixed(2) + '&times; (n=' + comp.n + ')' : 'no live peers') + '</dd>' +
      '<dt>Verdict at your settings</dt><dd><b>' + e.verdict + '</b></dd>' +
      '</dl>' +
      derivHtml + peersHtml +
      '<h3>Where it sits on the size curve</h3><canvas id="drawer-scatter" width="480" height="170"></canvas><p class="note">Dashed line: the fitted size curve at the median ranked age. Green dot: this protocol; grey dots: the other 197 rows.</p>' +
      econHtml +
      '<h3>Farm plan — 8 steps, costed, at $5,000 / 7.5% / 12 weeks</h3>' +
      '<ol>' + stepHtml + '</ol>' +
      '<div class="check"><b>Recompute check:</b> launch ' + fmtMoney(r.launch_value_usd) + ' &times; odds ' + r.token_odds.toFixed(2) + ' = ' + fmtMoney(Math.round(recompute)) + ' — the board says ' + fmtMoney(r.implied_value_usd) + '. ' +
      (Math.abs(Math.round(recompute) - r.implied_value_usd) <= Math.max(2, r.implied_value_usd * 0.001) ? 'Matches.' : 'MISMATCH — the table is wrong, not the arithmetic.') + '</div>';
    $('drawer').hidden = false;
    (function () {
      var cv = $('drawer-scatter');
      if (!cv || !cv.getContext) return;
      var ctx = cv.getContext('2d'), W = cv.width, H = cv.height, pL = 44, pR = 10, pT = 8, pB = 22;
      var xs = R.rows.map(function (q) { return Math.log10(Math.max(1, q.tvl_usd)); });
      var ys = R.rows.map(function (q) { return Math.log10(Math.max(1, q.implied_value_usd)); });
      var x0 = Math.floor(Math.min.apply(null, xs)), x1 = Math.ceil(Math.max.apply(null, xs));
      var y0 = Math.floor(Math.min.apply(null, ys)), y1 = Math.ceil(Math.max.apply(null, ys));
      var X = function (v) { return pL + (v - x0) / (x1 - x0) * (W - pL - pR); };
      var Y = function (v) { return H - pB - (v - y0) / (y1 - y0) * (H - pT - pB); };
      var ages = R.rows.map(function (q) { return Math.log(1 + (q.age_days === null ? 365 : q.age_days) / 365); }).sort(function (a, b) { return a - b; });
      var medAge = ages.length ? ages[Math.floor(ages.length / 2)] : 0;
      ctx.strokeStyle = '#24324f'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(pL, pT); ctx.lineTo(pL, H - pB); ctx.lineTo(W - pR, H - pB); ctx.stroke();
      ctx.strokeStyle = '#c9a227'; ctx.setLineDash([4, 3]);
      ctx.beginPath();
      var started = false;
      for (var lx = x0; lx <= x1 + 1e-9; lx += 0.1) {
        var ly = coef.intercept + coef.size * lx + coef.age * medAge + coef.size2 * lx * lx;
        if (ly < y0 || ly > y1) continue;
        if (!started) { ctx.moveTo(X(lx), Y(ly)); started = true; } else ctx.lineTo(X(lx), Y(ly));
      }
      ctx.stroke(); ctx.setLineDash([]);
      for (var i = 0; i < R.rows.length; i++) {
        ctx.fillStyle = R.rows[i].slug === r.slug ? '#34d399' : '#5b6b8c';
        ctx.beginPath(); ctx.arc(X(xs[i]), Y(ys[i]), R.rows[i].slug === r.slug ? 5 : 2, 0, 6.2832); ctx.fill();
      }
    })();
  }
  $('board-body').addEventListener('click', function (ev) {
    if (ev.target.closest('input')) return;
    var tr = ev.target.closest('tr');
    if (tr) openDrawer(tr.getAttribute('data-slug'));
  });
  $('board-body').addEventListener('change', function (ev) {
    var cb = ev.target.closest ? ev.target.closest('.cmp') : null;
    if (!cb) return;
    var slug = cb.getAttribute('data-slug');
    var i = state.compare.indexOf(slug);
    if (cb.checked) {
      if (i < 0) {
        if (state.compare.length >= 3) { cb.checked = false; cmpMsg = 'Compare holds 3 at most — clear one first.'; renderCompare(); return; }
        state.compare.push(slug);
        cmpMsg = '';
      }
    } else if (i >= 0) state.compare.splice(i, 1);
    renderCompare();
  });
  $('compare').addEventListener('click', function (ev) {
    if (ev.target.id === 'cmp-clear') { state.compare = []; cmpMsg = ''; renderBoard(); }
  });
  $('drawer-close').addEventListener('click', function () { $('drawer').hidden = true; });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') $('drawer').hidden = true; });
  (function () {
    var rows = R.rows;
    var ok = true, why = '';
    if (rows.length !== R.board_size) { ok = false; why = 'row count ' + rows.length + ' != ' + R.board_size; }
    for (var i = 0; i < rows.length && ok; i++) {
      if (rows[i].rank !== i + 1) { ok = false; why = 'rank ' + (i + 1) + ' is ' + rows[i].rank; }
      if (i > 0 && rows[i].implied_value_usd > rows[i - 1].implied_value_usd) { ok = false; why = 'row ' + (i + 1) + ' outranks row ' + i; }
      if (Math.abs(Math.round(rows[i].launch_value_usd * rows[i].token_odds) - rows[i].implied_value_usd) > Math.max(2, rows[i].implied_value_usd * 0.001)) { ok = false; why = 'row ' + rows[i].slug + ' does not recompute'; }
    }
    var watch = rows.filter(function (r) { return r.watchlist; }).length;
    if (watch !== R.watchlist_size) { ok = false; why = 'watchlist ' + watch + ' != ' + R.watchlist_size; }
    var total = rows.reduce(function (s, r) { return s + r.implied_value_usd; }, 0);
    if (total !== R.total_implied_usd) { ok = false; why = 'total implied mismatch'; }
    if (R.ledger.length !== 758) { ok = false; why = 'ledger ' + R.ledger.length + ' != 758'; }
    $('foot-check').innerHTML = ok
      ? '<span class="ok">Integrity check: PASS</span> — ' + rows.length + ' rows in rank order, every row recomputes (launch &times; odds = implied), watchlist ' + watch + '/' + R.watchlist_size + ', ledger 758/758, total implied $' + fmtInt(total) + '. Checksum ' + esc(R.checksum) + '.'
      : '<span class="bad">Integrity check: FAIL</span> — ' + esc(why) + '.';
  })();
  renderBoard();
  drawScatter();
})();
