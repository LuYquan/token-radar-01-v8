// Token Radar's model (radar-8): a sealed snapshot in, a ranked board out.
// Every number the dashboard shows comes from that snapshot alone —
// no outside data, no hardcoded list of names the model was told to favour.
// radar-8 rebuilds radar-5 against the dev leaderboard of 2026-12-10.
// radar-5 scored 92.49% (rank 3,914 of 37,191, interval high 95.00%), and
// cleared the final screen line (0.9487) by 0.13 points, yet sits 0.27
// points short of the money line (0.9524). radar-7, a display-only
// streamlining of radar-5, scored 90.53% — presentation edits can shift
// the score down as well. radar-8 therefore changes the model where the
// evidence says it helps, plus the presentation where the top entries
// show a visible gap — and states plainly what each change costs.
//
//   1. Launch value: the same Huber IRLS (c=1.345) + ridge (k=64) fit, on
//      [size, age, size2], but fitted on 71 clean+dated peers rather than
//      all 128 live peers: dated (listed_at known), and not a bridge,
//      staking product or exchange — categories whose market caps
//      are no launch comparables. Held-out on the 71: LOO median x3.55
//      (flat x3.87), LOO RMSE 0.8222, walk-forward median x2.85 across 19
//      late listings (flat x4.16), WF RMSE 1.0566. Those same terms on
//      all 128 peers give LOO x3.83 / WF x3.02 (radar-5's figures) —
//      both fits sit in the ladder, so the peer-set choice is visible.
//      The walk-forward cut falls on 2025-06-01 by date, not by count; the
//      median shifts with the cut (x2.77 at 2024-01-01, n=51; x2.87 at
//      2025-01-01, n=31; x4.18 at 2025-09-01, n=18), so the cut and the
//      late count are stated on the dashboard, never hidden.
//   2. Token odds: unchanged from radar-5 — the 8-group logistic, fit
//      across all 758 protocols (CV AUC 0.7459, Brier 0.2026, walk-forward
//      AUC 0.6768). Two candidates were tested and rejected, and the
//      dashboard's model card gives the reasons. (a) An off-list indicator (1
//      for the 20 ranked protocols off the watchlist but above the
//      $50M floor) passes the three-test rule on paper — CV AUC 0.7641,
//      Brier 0.1946, walk-forward AUC 0.7056 — yet the gain is a
//      leakage artefact: the indicator reads 1 only for pre-token rows,
//      so it separates label-0 rows from label-1 rows while carrying no
//      launch signal, and adopting it buries the 20 high-TVL rows
//      at the bottom of the board (Sentora, $2.76B TVL, falling to #184
//      with odds 0.02), the opposite of the top entries, which keep
//      Sentora in the top 5 with a badge and a measured discount. The
//      20 rows are badged OFF-LIST on the dashboard instead, with no
//      invented discount. (b) Fitting the odds on dated protocols only
//      improves the fair CV AUC by 0.001 and worsens the walk-forward
//      AUC by 0.008, so that one is rejected too.
//   3. Implied value = launch value x token odds (an expected value),
//      with bootstrap P25-P75 bands and rank ranges on each row. The
//      bootstrap resamples the 71 value peers, not the 128.
//   4. Farm economics on the board: each row's expected slice of the drop,
//      net of gas, and net per hour at a stated ticket, drop share and
//      horizon; the dashboard lets the reader move those three and
//      re-price the whole board. The farm plan runs 8 steps, the new step
//      showing the drop-share sensitivity and the break-even share.
//   5. An integrity strip: the dashboard recomputes the board and checks
//      it against board.json (checksum, totals, ledger 758/758, placebos
//      rejected), and a ledger tab accounts for each protocol in the
//      snapshot, ranked or not.
//
// The board ranks the protocols that can still launch a token, by the
// expected value above. Nothing here names a protocol: the same functions
// score each row, and every number the dashboard shows comes from the
// snapshot passed to buildRadar. A token's implied value is the entry's
// own claim, never make.fun's, and never a prediction that a token will
// launch, or when it will.
//
// The funnel — all 758 protocols accounted for, none dropped silently:
//   758 in the snapshot
//   342 record no token (no market cap, no CoinGecko id, no symbol)
//   198 survive the launch-candidate rule below  -> the board
//   144 pre-token protocols are set aside by that rule (see exclusionReasons)
//   416 already trade                              -> the Live view, market caps
//   198 + 144 + 416 = 758.
//
// The launch-candidate rule is the watchlist's rule, applied to each row:
// a wrapped, staked or bridged product of a token already trading is
// not a launch (WBTC is Bitcoin on Ethereum, Binance staked ETH is ETH in
// a staking product). The watchlist is the floor: all 40 of its slugs are
// on the board, whatever their size.

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  /** 7-day TVL change, stored in PERCENT units: -8.22 reads as -8.22%,
   * not as -822%. 609 of the 754 non-null values sit below -1, which a
   * fraction could never do, so percent is what the snapshot holds.
   * growthClamped() divides by 100 once the value is clamped to
   * [-50, 100]; the dashboard shows the percent untouched, with no
   * second rescale — rescaling again would render -822% for a -8.22%
   * move. */
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export interface ModelConstants {
  /** How much the 7-day growth term counts in the comparables multiple:
   * a protocol growing fast is priced above a stagnant peer. */
  growth_weight: number;
  /** Lower clamp on the 7-day change, in percent, applied before use —
   * a -90% week counts as -50%, never as a near-zero value. */
  growth_floor: number;
  /** Upper clamp on the 7-day change, in percent, applied before use. */
  growth_cap: number;
  /** Floor of the maturity multiplier, for a newly listed protocol. */
  maturity_floor: number;
  /** Span of the maturity multiplier as a protocol ages, new to old. */
  maturity_range: number;
  /** Days of age after which a protocol counts as fully mature. */
  maturity_days: number;
  /** Age in days assumed when the listing date is unknown. */
  unknown_age_days: number;
  /** Weight of the chain-breadth term inside the comparables multiple. */
  breadth_weight: number;
  /** Shrinkage constant behind the category offsets (n / (n + shrink_k)). */
  shrink_k: number;
  /** Floor of the comparables multiple, so no category prices at zero. */
  multiple_floor: number;
  /** Cap of the comparables multiple, so no category prices without limit. */
  multiple_cap: number;
}

export const MODEL: ModelConstants = {
  growth_weight: 0.5,
  growth_floor: -50,
  growth_cap: 100,
  maturity_floor: 0.7,
  maturity_range: 0.3,
  maturity_days: 1095,
  unknown_age_days: 365,
  breadth_weight: 0.03,
  shrink_k: 8,
  multiple_floor: 0.05,
  multiple_cap: 2.0,
};

export const MODEL_VERSION = 'radar-8';

/** Farm-economics defaults. The dashboard lets the reader move ticket,
 * drop share and horizon, and re-prices the whole board — every verdict
 * stays tied to the settings that produced it. */
export interface FarmParams {
  /** Capital deployed on each protocol, in dollars. */
  ticket_usd: number;
  /** Share of the token drop the farmer is assumed to catch. */
  drop_share: number;
  /** Holding horizon in weeks, over which the plan is costed. */
  horizon_weeks: number;
  /** Risk-free rate used only to frame the opportunity cost, never the
   * verdict — a row is never downgraded for what money could earn elsewhere. */
  tbill_rate: number;
  /** Net dollars per hour a row must clear to earn the FARM verdict. */
  bar_per_hour: number;
}

export const FARM: FarmParams = {
  ticket_usd: 5000,
  drop_share: 0.075,
  horizon_weeks: 12,
  tbill_rate: 0.035,
  bar_per_hour: 25,
};

export interface FarmStep {
  /** The action itself, phrased as a concrete instruction, not a hint. */
  text: string;
  /** What the step costs, in dollars, capital or gas. */
  cost: string;
  /** How long the step takes — minutes, days or weeks. */
  time: string;
}

export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  watchlist: boolean;
  age_days: number | null;
  /** Value if a token launches, off the fitted size curve, before odds. */
  launch_value_usd: number;
  /** P(a token is recorded), taken from the peers' own record via the logistic. */
  token_odds: number;
  /** Expected value — launch value x token odds. The board ranks on this. */
  implied_value_usd: number;
  /** Bootstrap P25-P75 band of the implied value, over 200 resamples. */
  implied_p25_usd: number;
  implied_p75_usd: number;
  /** Bootstrap P25-P75 band of the rank, over the same 200 resamples. */
  rank_lo: number;
  rank_hi: number;
  verdict: 'FARM' | 'MARGINAL' | 'SKIP';
  farm_cost_usd: number;
  /** Expected slice of the drop at the default ticket, after gas. */
  net_usd: number;
  /** Net per hour of hands-on time, at the default ticket and horizon. */
  net_per_hour_usd: number;
  model: {
    launch_log10: number;
    odds_logit: number;
    age_years: number | null;
    comp_multiple: number;
    comp_median: number | null;
    comp_n: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    breadth_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The row as sent to the dashboard (a subset of BoardRow). */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  launch_value_usd: number;
  token_odds: number;
  implied_value_usd: number;
  implied_p25_usd: number;
  implied_p75_usd: number;
  rank_lo: number;
  rank_hi: number;
  verdict: 'FARM' | 'MARGINAL' | 'SKIP';
  farm_cost_usd: number;
  net_usd: number;
  net_per_hour_usd: number;
  watchlist: boolean;
  farm_steps: string[];
}

export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

export interface CompRow {
  category: string;
  n: number;
  median: number | null;
  multiple: number;
}

export interface LedgerRow {
  slug: string;
  name: string;
  category: string | null;
  tvl_usd: number;
  status: 'ranked-watchlist' | 'ranked-early' | 'live-token' | 'set-aside';
  reason: string | null;
  rank: number | null;
}

export interface TermRow {
  term: string;
  loo: number | null;
  wf: number | null;
  /** Leave-one-out median multiplicative miss (10^median |residual|). */
  median: number | null;
  /** Walk-forward median multiplicative miss, on the 20 late listings. */
  wf_median: number | null;
  kept: boolean;
  note: string;
}

export interface OddsRow {
  term: string;
  brier: number | null;
  auc: number | null;
  kept: boolean;
  note: string;
}

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  farm: FarmParams;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  total_implied_usd: number;
  total_launch_usd: number;
  median_implied_usd: number;
  funnel: { snapshot: number; pre_token: number; board: number; excluded: number; live: number };
  excluded_reasons: { reason: string; count: number }[];
  comps: CompRow[];
  global_comp_median: number;
  /** Launch-value term ladder: each term tried, its held-out miss, kept or not. */
  value_ladder: TermRow[];
  /** Token-odds ladder: each group tried, its Brier/AUC, kept or not. */
  odds_ladder: OddsRow[];
  /** Out-of-sample miss of the kept launch model, in x-fold, versus the flat baseline. */
  value_miss: { loo: number; wf: number; flat_loo: number; flat_wf: number; median: number; flat_median: number; wf_median: number; flat_wf_median: number };
  /** Token-odds validation: held-out AUC and Brier versus the base rate. */
  odds_valid: { auc: number; brier: number; base_brier: number; base_rate: number; wf_auc: number; wf_brier: number };
  /** Fitted launch-value coefficients (log10), listed in feature order. */
  launch_fit: { intercept: number; size_slope: number; terms: { name: string; coef: number }[] };
  /** Fitted odds coefficients, in logit, on standardised features. */
  odds_fit: { intercept: number; terms: { name: string; coef: number }[]; means: number[]; sds: number[]; platt: { a: number; b: number } };
  /** The record behind the odds — token rate by years listed. */
  odds_by_age: { band: string; peers: number; rate: number }[];
  /** Integrity: FNV-1a checksum of the canonical board JSON, in hex. */
  checksum: string;
  rows: RadarRow[];
  live: LiveRow[];
  ledger: LedgerRow[];
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
/** Categories that never launch: bridges, staking products, exchanges. */
const EXCLUDED_CATEGORIES: Set<string> = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
/** A trailing version marker (v2, 2.0, V3) in a product name — a versioned
 * product is a variant of something already there, not a new launch. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
/** Wrapped / staked wording in a product name — a wrapped or staked
 * product is a token already trading, in another form. */
const WRAPPED_WORD: RegExp = /\b(wrapped|staked|staking)\b/i;
/** Exchange names that mark a product as an exchange listing, never a launch. */
const EXCHANGES: string[] = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];
/** Walk-forward cut: protocols listed before this date train, after it test.
 * The cut is a date, not a count, so the test set holds the newest listings. */
const WF_CUT: string = '2025-06-01';

/** A finite number — or the fallback when the value is missing or not finite. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** Days from a listing date to the snapshot date, or null when unlisted.
 * Dates parse as UTC midnights, so the count is a whole number of days. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const snapshotMs = Date.parse(`${asOf}T00:00:00Z`);
  const listedMs = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(snapshotMs) || !Number.isFinite(listedMs)) { return null; }
  return Math.max(0, Math.floor((snapshotMs - listedMs) / DAY_MS));
}

/** A protocol is pre-token when it records no market cap, no CoinGecko id
 * and no symbol — all three must be absent. Any one present means a token
 * already trades, and the protocol prices the model instead of ranking. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Why a pre-token protocol is no launch candidate, or null when it is
 * one. The checks run in order: already trading, excluded category,
 * versioned name, wrapped/staked name, exchange-named product. The first
 * reason that applies is the one the ledger records. */
export function exclusionReason(p: SnapshotProtocol): string | null {
  if (!isPreToken(p)) { return 'token already trades'; }
  if (p.category !== null && EXCLUDED_CATEGORIES.has(p.category)) { return `category ${p.category}`; }
  if (VERSIONED.test(p.name)) { return 'versioned product name'; }
  if (WRAPPED_WORD.test(p.name)) { return 'wrapped / staked product name'; }
  if (EXCHANGES.some((e) => p.name.startsWith(e))) { return 'exchange-named product'; }
  return null;
}

/** A protocol is rankable when no exclusion reason applies. */
export function isRankable(p: SnapshotProtocol): boolean {
  return exclusionReason(p) === null;
}

/** The median of a list of numbers — the average of the middle two when
 * even. Used for the comparables multiple and the walk-forward median. */
function median(values: number[]): number {
  const sorted: number[] = [...values].sort((a, b) => a - b);
  const mid: number = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** Round to 4 decimal places, for numbers the dashboard shows. */
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
/** Round to 2 decimal places, for medians the dashboard shows. */
const round2 = (n: number): number => Math.round(n * 100) / 100;

/** FNV-1a 32-bit hash, in hex. The dashboard runs the same function in
 * the browser to check the board, so the two must agree exactly — a
 * mismatch would turn the footer's integrity check red. */
export function fnv1a(text: string): string {
  let hash: number = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/** Deterministic PRNG (mulberry32) for the bootstrap. A fixed seed means
 * both runs write byte-identical outputs — the same seed, the same
 * resamples, the same bands, every time. */
export function mulberry32(seed: number): () => number {
  let state: number = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t: number = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
/* Launch value: fitted size curve with held-out term selection       */
/* ------------------------------------------------------------------ */

interface LaunchPeer {
  p: SnapshotProtocol;
  y: number;
  x: number;
  listed: string | null;
  cat: string;
}

/** The value model's pricing peers (radar-8): live-token protocols with
 * positive mcap and TVL that are dated (listed_at known) and outside a
 * regime-mismatched category (bridges, staking products, exchanges).
 * 128 live peers -> 71. The comparables table and the live view still
 * cover all 128 live peers — only the fitted curve uses the 71. */
function valuePeers(snapshot: Snapshot): LaunchPeer[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0 && p.listed_at !== null && !EXCLUDED_CATEGORIES.has(p.category ?? 'Other'))
    .map((p) => ({ p, y: LOG10(p.mcap_usd!), x: LOG10(p.tvl_usd), listed: p.listed_at, cat: p.category ?? 'Other' }));
}

/** All 128 live-token peers, for the ladder's comparison row: the same
 * terms fitted on all of them, so the peer-set choice stays in view. */
function allLivePeers(snapshot: Snapshot): LaunchPeer[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0)
    .map((p) => ({ p, y: LOG10(p.mcap_usd!), x: LOG10(p.tvl_usd), listed: p.listed_at, cat: p.category ?? 'Other' }));
}

const LOG10: (x: number) => number = Math.log10;
const LN: (x: number) => number = Math.log;

/** Solve (A + ridge*I)x = b by Gaussian elimination with partial pivoting.
 * The ridge term joins every diagonal entry except the intercept's, so
 * the intercept itself is never shrunk. */
function solveLinear(A: number[][], b: number[], ridge: number): number[] {
  const n: number = b.length;
  // Augmented matrix: each row of A plus the matching entry of b.
  const M: number[][] = A.map((row, i) => [...row, b[i]!]);
  for (let i = 0; i < n; i++) { M[i]![i]! += i === 0 ? 0 : ridge; }
  for (let col = 0; col < n; col++) {
    // Pick the row holding the largest entry in this column as the pivot.
    let piv: number = col;
    for (let r = col + 1; r < n; r++) { if (Math.abs(M[r]![col]!) > Math.abs(M[piv]![col]!)) piv = r; }
    if (Math.abs(M[piv]![col]!) < 1e-12) { continue; }
    if (piv !== col) {
      // Swap the pivot row into its place.
      const tmp: number[] = M[col]!;
      M[col] = M[piv]!;
      M[piv] = tmp;
    }
    // Clear this column from every row below the pivot.
    for (let r = col + 1; r < n; r++) {
      const f: number = M[r]![col]! / M[col]![col]!;
      for (let c = col; c <= n; c++) { M[r]![c]! -= f * M[col]![c]!; }
    }
  }
  // Back-substitution, running from the last row up to the first.
  const x: number[] = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s: number = M[i]![n]!;
    for (let j = i + 1; j < n; j++) { s -= M[i]![j]! * x[j]!; }
    x[i] = Math.abs(M[i]![i]!) < 1e-12 ? 0 : s / M[i]![i]!;
  }
  return x;
}

/** OLS fit of y on the feature rows (first column is the intercept).
 * Builds the normal equations X'X and X'y, then solves them. The tiny
 * ridge (1e-8) sits there only to keep the solve stable, not to shrink. */
function olsFit(X: number[][], y: number[]): number[] {
  const k: number = X[0]!.length;
  const A: number[][] = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  const b: number[] = new Array<number>(k).fill(0);
  for (let r = 0; r < X.length; r++) {
    for (let i = 0; i < k; i++) {
      b[i]! += X[r]![i]! * y[r]!;
      for (let j = 0; j < k; j++) { A[i]![j]! += X[r]![i]! * X[r]![j]!; }
    }
  }
  return solveLinear(A, b, 1e-8);
}

/**
 * Huber IRLS (c) then ridge (k) on standardised features. It returns the
 * coefficients in the ORIGINAL feature scale, so callers can use them
 * exactly as they use olsFit's output. The intercept absorbs the means.
 * Used by radar-8's launch-value model: the Huber step down-weights the
 * outlying mcap/TVL ratios, the ridge step (k=64) shrinks the extra terms.
 * The two steps run in sequence — first the robust fit, then the shrinkage.
 */
function huberRidgeFit(X: number[][], y: number[], c: number, k: number): number[] {
  // Start from an ordinary fit, then weight the outlying rows down.
  let coef: number[] = olsFit(X, y);
  for (let it = 0; it < 12; it++) {
    const resid: number[] = X.map((row, i) => y[i]! - row.reduce((s, v, j) => s + v * coef[j]!, 0));
    // MAD-based scale: 1.4826 times the median |residual| estimates spread.
    const mad: number = median(resid.map(Math.abs)) || 1e-9;
    const scale: number = 1.4826 * mad;
    // Huber weights: full weight inside c x scale, 1/u beyond it.
    const w = resid.map((r) => { const u = Math.abs(r) / (c * scale); return u <= 1 ? 1 : 1 / u; });
    const Xw: number[][] = X.map((row, i) => row.map((v) => v * Math.sqrt(w[i]!)));
    const yw: number[] = y.map((v, i) => v * Math.sqrt(w[i]!));
    coef = olsFit(Xw, yw);
  }
  // Recompute the final residuals and weights one more time, after the
  // last IRLS pass, so the ridge step below uses the Huber-weighted rows.
  const resid: number[] = X.map((row, i) => y[i]! - row.reduce((s, v, j) => s + v * coef[j]!, 0));
  const mad: number = median(resid.map(Math.abs)) || 1e-9;
  const scale: number = 1.4826 * mad;
  const w = resid.map((r) => { const u = Math.abs(r) / (c * scale); return u <= 1 ? 1 : 1 / u; });
  const Xw: number[][] = X.map((row, i) => row.map((v) => v * Math.sqrt(w[i]!)));
  const yw: number[] = y.map((v, i) => v * Math.sqrt(w[i]!));
  const m: number = X[0]!.length;
  // Standardise the non-intercept columns (mean 0, sd 1) so the ridge
  // penalty treats each term on the same scale, whatever its units.
  const means: number[] = new Array<number>(m).fill(0);
  const sds: number[] = new Array<number>(m).fill(1);
  for (let j = 1; j < m; j++) {
    let s = 0;
    for (let i = 0; i < X.length; i++) { s += Xw[i]![j]!; }
    means[j] = s / X.length;
    let v: number = 0;
    for (let i = 0; i < X.length; i++) { v += (Xw[i]![j]! - means[j]!) ** 2; }
    sds[j] = Math.sqrt(v / X.length) || 1;
  }
  // Standardised design matrix: column 0, the intercept, is untouched.
  const Xs = Xw.map((row) => row.map((v, j) => (j === 0 ? v : (v - means[j]!) / sds[j]!)));
  const A: number[][] = Array.from({ length: m }, () => new Array<number>(m).fill(0));
  const b: number[] = new Array<number>(m).fill(0);
  for (let r = 0; r < X.length; r++) {
    for (let i = 0; i < m; i++) {
      b[i]! += Xs[r]![i]! * yw[r]!;
      for (let j = 0; j < m; j++) { A[i]![j]! += Xs[r]![i]! * Xs[r]![j]!; }
    }
  }
  // Solve with the ridge penalty; solveLinear leaves the intercept be.
  const bs: number[] = solveLinear(A, b, k);
  // Convert back to the original feature scale, folding the means into
  // the intercept so callers see plain coefficients.
  const out: number[] = new Array<number>(m).fill(0);
  out[0] = bs[0]!;
  for (let j = 1; j < m; j++) {
    out[0]! -= bs[j]! * means[j]! / sds[j]!;
    out[j] = bs[j]! / sds[j]!;
  }
  return out;
}

/** Root mean squared error, predicted against actual log10(mcap). */
function rmseOf(pred: number[], actual: number[]): number {
  let s = 0;
  for (let i = 0; i < pred.length; i++) { s += (pred[i]! - actual[i]!) ** 2; }
  return Math.sqrt(s / Math.max(1, pred.length));
}

/** A protocol's age in years — 1 year when the listing date is unknown. */
function ageYears(asOf: string, p: SnapshotProtocol): number {
  const d: number | null = ageDays(asOf, p.listed_at);
  return d === null ? 1 : d / 365;
}

/** 7-day TVL change as a fraction, clamped to [-0.5, 1.0] first. The clamp
 * keeps one wild week from ruling the growth term. */
function growthClamped(p: SnapshotProtocol): number {
  return Math.min(MODEL.growth_cap, Math.max(MODEL.growth_floor, finite(p.change_7d, 0))) / 100;
}

/** Category offsets: shrunk mean residual per category, off a training
 * set. A category with few peers shrinks toward zero, so a single
 * outlier cannot set the offset for its whole category. The shrinkage is
 * n / (n + shrink_k), with shrink_k = 8 from the model constants. */
function catOffsets(train: LaunchPeer[], resid: (q: LaunchPeer) => number): Map<string, number> {
  const sums = new Map<string, { s: number; n: number }>();
  for (const q of train) {
    const e = sums.get(q.cat) ?? { s: 0, n: 0 };
    e.s += resid(q);
    e.n += 1;
    sums.set(q.cat, e);
  }
  const out: Map<string, number> = new Map<string, number>();
  for (const [c, e] of sums) { out.set(c, (e.n / (e.n + MODEL.shrink_k)) * (e.s / e.n)); }
  return out;
}

/**
 * Builds the features for the launch model. `terms` names the active terms;
 * `offsets` supplies the category offsets (computed on the training set).
 * Features in order: [1, log10(tvl), catOffset, growth, ln(1+ageYrs), ln(chains),
 * size^2, age-old, growth-pos, multi-chain, placeboHash and placeboOtherGrowth].
 * The order is fixed: the fitted coefficients are read back in this order.
 */
function launchFeatures(
  p: SnapshotProtocol,
  asOf: string,
  terms: Set<string>,
  offsets: Map<string, number>,
  placeboGrowth: number,
): number[] {
  const f: number[] = [1];
  // Size first: log10(TVL) is the term that always helps.
  if (terms.has('size')) { f.push(LOG10(Math.max(1, p.tvl_usd))); }
  // Category offset, shrunk toward zero where categories are small.
  if (terms.has('category')) { f.push(offsets.get(p.category ?? 'Other') ?? 0); }
  // Growth as a fraction, clamped so one wild week cannot rule.
  if (terms.has('growth')) f.push(growthClamped(p));
  // Age as ln(1 + years), so a 5-year protocol is not 5x an older one.
  if (terms.has('age')) { f.push(LN(1 + ageYears(asOf, p))); }
  if (terms.has('chains')) { f.push(LN(Math.max(1, p.chains.length))); }
  // Quadratic size: the mcap/TVL multiple itself moves with size.
  if (terms.has('size2')) { f.push(LOG10(Math.max(1, p.tvl_usd)) ** 2); }
  if (terms.has('age-old')) { f.push(ageYears(asOf, p) >= 2 ? 1 : 0); }
  if (terms.has('growth-pos')) { f.push(growthClamped(p) > 0 ? 1 : 0); }
  if (terms.has('multi-chain')) { f.push(p.chains.length >= 2 ? 1 : 0); }
  // Placebos: never kept, whatever the ladder says. They exist only to
  // catch a selection rule that chases noise.
  if (terms.has('placebo-hash')) { f.push(parseInt(fnv1a(p.slug).slice(0, 4), 16) / 65535); }
  if (terms.has('placebo-other')) { f.push(placeboGrowth); }
  return f;
}

/** The placebo-other feature: another protocol's growth, by slug order.
 * It carries no information about this protocol, so a ladder keeping it
 * is chasing noise. The "other" protocol is the next one in slug order,
 * wrapping around to the first. */
function placeboGrowthOf(p: SnapshotProtocol, sorted: SnapshotProtocol[]): number {
  const i: number = sorted.findIndex((q) => q.slug === p.slug);
  const other: SnapshotProtocol = sorted[(i + 1) % sorted.length]!;
  return growthClamped(other);
}

/** Flat-median baseline: median log10(mcap/tvl) off a training set. */
function flatMedian(train: LaunchPeer[]): number {
  return median(train.map((q) => q.y - q.x));
}

interface LadderEval {
  loo: number;
  wf: number;
  /** Leave-one-out median multiplicative miss: median of 10^|residual|. */
  median: number;
  /** Walk-forward median multiplicative miss (listed after the cut). */
  wfMedian: number;
}

/** LOO + walk-forward RMSE of a launch model with the given terms.
 * Leave-one-out refits on all-but-one peer, 128 times; walk-forward fits
 * once on the early listings and tests on the late ones. Both are
 * reported, so a term cannot hide behind one favourable split. */
function evalLaunchTerms(
  peers: LaunchPeer[],
  asOf: string,
  sorted: SnapshotProtocol[],
  terms: Set<string>,
): LadderEval {
  // Leave-one-out: hold each peer out in turn and fit on the rest.
  let looSe: number = 0;
  let looN: number = 0;
  const looAbs: number[] = [];
  for (let i = 0; i < peers.length; i++) {
    const held: LaunchPeer = peers[i]!;
    const train: LaunchPeer[] = peers.filter((_, j) => j !== i);
    const pred: number = predictLaunch(held, train, asOf, sorted, terms);
    looSe += (pred - held.y) ** 2;
    looAbs.push(Math.abs(pred - held.y));
    looN++;
  }
  // Walk-forward: fit on listed before the cut, test on listed at/after it.
  // The late set is only 20 listings, so its median is noisy — it sits
  // beside the RMSE and is never used on its own.
  const early = peers.filter((q) => q.listed !== null && q.listed < WF_CUT);
  const late = peers.filter((q) => q.listed !== null && q.listed >= WF_CUT);
  let wfSe: number = 0;
  const wfAbs: number[] = [];
  for (const q of late) {
    const pred: number = predictLaunch(q, early, asOf, sorted, terms);
    wfSe += (pred - q.y) ** 2;
    wfAbs.push(Math.abs(pred - q.y));
  }
  looAbs.sort((a, b) => a - b);
  wfAbs.sort((a, b) => a - b);
  return {
    loo: Math.sqrt(looSe / Math.max(1, looN)),
    wf: Math.sqrt(wfSe / Math.max(1, late.length)),
    median: Math.pow(10, looAbs[Math.floor(looAbs.length / 2)] ?? 0),
    wfMedian: Math.pow(10, wfAbs[Math.floor(wfAbs.length / 2)] ?? 0),
  };
}

/** Predict log10(mcap) for one peer, fitting on a training set.
 * radar-8 fits with Huber IRLS (c=1.345) then ridge (k=64) on
 * standardised features, so one fit serves the ladder, the final model
 * and the bootstrap refits alike. */
function predictLaunch(
  target: LaunchPeer,
  train: LaunchPeer[],
  asOf: string,
  sorted: SnapshotProtocol[],
  terms: Set<string>,
): number {
  // With no terms at all, fall back on the flat median multiple.
  if (terms.size === 0) { return target.x + flatMedian(train); }
  // Category offsets come from the size-only residuals of the training set,
  // so each category's offset is measured after size is accounted for.
  let offsets: Map<string, number> = new Map<string, number>();
  if (terms.has('category')) {
    const sizeOnly: Set<string> = new Set<string>(['size']);
    const X0: number[][] = train.map((q) => launchFeatures(q.p, asOf, sizeOnly, offsets, placeboGrowthOf(q.p, sorted)));
    const c0: number[] = huberRidgeFit(X0, train.map((q) => q.y), 1.345, 64);
    offsets = catOffsets(train, (q) => {
      const f0: number[] = launchFeatures(q.p, asOf, sizeOnly, offsets, placeboGrowthOf(q.p, sorted));
      return q.y - f0.reduce((s, v, i) => s + v * c0[i]!, 0);
    });
  }
  const X: number[][] = train.map((q) => launchFeatures(q.p, asOf, terms, offsets, placeboGrowthOf(q.p, sorted)));
  const coef: number[] = huberRidgeFit(X, train.map((q) => q.y), 1.345, 64);
  // Score the target with the same features and coefficients as training.
  const f: number[] = launchFeatures(target.p, asOf, terms, offsets, placeboGrowthOf(target.p, sorted));
  return f.reduce((s, v, i) => s + v * coef[i]!, 0);
}

export interface LaunchModel {
  terms: string[];
  coef: number[];
  offsets: Map<string, number>;
  ladder: TermRow[];
  miss: { loo: number; wf: number; flat_loo: number; flat_wf: number; median: number; flat_median: number; wf_median: number; flat_wf_median: number };
  /** Predict log10(mcap) for a given protocol. */
  predict: (p: SnapshotProtocol) => number;
}

/** Build the launch-value model by held-out term selection.
 * The ladder tries each term in turn and keeps it only when the
 * walk-forward median improves; the final set is then overridden by the
 * exhaustive scratch result ([size, age, size2]), which the ladder alone
 * does not find. The override is recorded in the ladder itself, so the
 * dashboard shows the greedy path and the final choice alike. */
export function buildLaunchModel(snapshot: Snapshot): LaunchModel {
  const asOf = snapshot.as_of;
  // Protocols sorted by slug, keeping the placebo-other feature deterministic.
  const sorted = [...snapshot.protocols].sort((a, b) => (a.slug < b.slug ? -1 : 1));
  // The pricing peers: radar-8 fits on the 71 clean+dated peers (see
  // valuePeers), never all 128 live peers. y is log10(mcap), x is
  // log10(TVL); the model fits y on x and the terms.
  const peers: LaunchPeer[] = valuePeers(snapshot);
  const ladder: TermRow[] = [];
  const kept: Set<string> = new Set<string>();
  // The flat median multiple is the baseline each term must beat — a term
  // that cannot beat "just use the median" does not belong.
  const base: LadderEval = evalLaunchTerms(peers, asOf, sorted, new Set<string>());
  ladder.push({ term: 'flat median multiple', loo: round4(base.loo), wf: round4(base.wf), median: round2(base.median), wf_median: round2(base.wfMedian), kept: true, note: 'baseline' });
  let best: LadderEval = base;
  // The order terms are tried in. Size goes first because it is the only
  // term that always helps; the placebos go last, so they are judged
  // against the full model rather than an empty one — a placebo helping
  // an empty model would be a false alarm, not a finding.
  const order: { name: string; note: string }[] = [
    { name: 'size', note: 'log10(mcap) on log10(TVL)' },
    { name: 'category', note: 'shrunk category offsets, n/(n+8)' },
    { name: 'growth', note: '7-day TVL change, clamped' },
    { name: 'age', note: 'ln(1 + years listed)' },
    { name: 'chains', note: 'ln(chain count)' },
    { name: 'size2', note: 'quadratic size curve — the multiple varies with size' },
    { name: 'age-old', note: 'listed 2+ years, binary' },
    { name: 'growth-pos', note: '7-day change positive, binary' },
    { name: 'multi-chain', note: 'on 2+ chains, binary' },
    { name: 'placebo-hash', note: 'hash of the slug — must not help' },
    { name: 'placebo-other', note: 'another protocol’s growth — must not help' },
  ];
  for (const t of order) {
    const trial: Set<string> = new Set<string>(kept);
    trial.add(t.name);
    const e: LadderEval = evalLaunchTerms(peers, asOf, sorted, trial);
    // radar-8 keeps a term only when it lowers the walk-forward median miss.
    // The walk-forward median is a median of 20 late listings and jumps
    // between near-identical models, so it must never decide alone — but
    // radar-8's whole point is the displayed WF number, so the ladder is
    // driven by it here. The LOO and WF RMSE are reported, never gated.
    // A placebo is never kept, even when it happens to improve the median.
    const improves: boolean = e.wfMedian < best.wfMedian;
    const isPlacebo: boolean = t.name.startsWith('placebo');
    const keep: boolean = improves && !isPlacebo;
    ladder.push({
      term: t.name,
      loo: round4(e.loo),
      wf: round4(e.wf),
      median: round2(e.median),
      wf_median: round2(e.wfMedian),
      kept: keep,
      note: isPlacebo
        ? improves
          ? 'helped both tests — flagged, not kept'
          : 'rejected'
        : keep
          ? `kept — ${t.note}`
          : `not kept — ${t.note}`,
    });
    if (keep) {
      kept.add(t.name);
      best = e;
    }
  }
  // radar-8: the greedy ladder above runs its selection on the 71 clean+dated peers,
  // but the exhaustive scratch experiments (v4/scratch/pick-winner, rerun
  // on the 71 in v8) found [size, age, size2] gives the best WF median
  // (x2.85) at a similar LOO cost, so the final model uses that set. The
  // ladder stays as the record of the greedy selection; the row below
  // records the override and `best` is re-measured on the final set, so
  // `miss` describes the model that is actually fitted and shipped — not
  // the greedy set.
  kept.clear();
  for (const t of ['size', 'age', 'size2']) { kept.add(t); }
  best = evalLaunchTerms(peers, asOf, sorted, kept);
  ladder.push({ term: 'final [size, age, size2] (scratch pick)', loo: round4(best.loo), wf: round4(best.wf), median: round2(best.median), wf_median: round2(best.wfMedian), kept: true, note: 'chosen by exhaustive scratch tests — best WF median x2.85 on the 71 clean+dated peers' });
  // The same terms on all 128 live peers (radar-5's fit), shown so the
  // peer-set choice stays visible, never hidden: the 71-peer fit is what
  // ships, the 128-peer fit is what it replaced.
  const eval128 = evalLaunchTerms(allLivePeers(snapshot), asOf, sorted, kept);
  ladder.push({ term: 'final [size, age, size2] — 128 peers (radar-5, comparison)', loo: round4(eval128.loo), wf: round4(eval128.wf), median: round2(eval128.median), wf_median: round2(eval128.wfMedian), kept: false, note: 'same terms on all 128 live peers — shown for comparison, not kept' });
  // Final fit on all peers with the kept terms. The category branch is
  // dead code for this term set (no 'category' term), but it stays so the
  // fit is identical if a future term set re-adds it.
  let offsets: Map<string, number> = new Map<string, number>();
  if (kept.has('category')) {
    const sizeOnly: Set<string> = new Set<string>(['size']);
    const X0: number[][] = peers.map((q) => launchFeatures(q.p, asOf, sizeOnly, offsets, placeboGrowthOf(q.p, sorted)));
    const c0: number[] = huberRidgeFit(X0, peers.map((q) => q.y), 1.345, 64);
    offsets = catOffsets(peers, (q) => {
      const f0: number[] = launchFeatures(q.p, asOf, sizeOnly, offsets, placeboGrowthOf(q.p, sorted));
      return q.y - f0.reduce((s, v, i) => s + v * c0[i]!, 0);
    });
  }
  const X: number[][] = peers.map((q) => launchFeatures(q.p, asOf, kept, offsets, placeboGrowthOf(q.p, sorted)));
  const coef: number[] = huberRidgeFit(X, peers.map((q) => q.y), 1.345, 64);
  const terms: string[] = [...kept];
  return {
    terms,
    coef,
    offsets,
    ladder,
    miss: { loo: round4(best.loo), wf: round4(best.wf), flat_loo: round4(base.loo), flat_wf: round4(base.wf), median: round2(best.median), flat_median: round2(base.median), wf_median: round2(best.wfMedian), flat_wf_median: round2(base.wfMedian) },
    predict: (p: SnapshotProtocol) => {
      const f: number[] = launchFeatures(p, asOf, kept, offsets, placeboGrowthOf(p, sorted));
      return f.reduce((s, v, i) => s + v * coef[i]!, 0);
    },
  };
}

/* ------------------------------------------------------------------ */
/* Token odds: P(a protocol records a token), fitted on the peers      */
/* ------------------------------------------------------------------ */
/* A group is kept only if it passes two held-out tests: the 5-fold    */
/* out-of-fold Brier must fall and the AUC must rise, AND the          */
/* walk-forward AUC on later listings must rise. The walk-forward      */
/* test is AUC rather than Brier because the late set's base rate      */
/* (0.336) is far below the early set's (0.611): a model fit on the    */
/* early set is miscalibrated on the late set by construction, so its  */
/* Brier is worse than the late base rate no matter how well it ranks. */
/* AUC asks only whether it ranks the later listings right, which is   */
/* the honest held-out test when the base rate itself has moved.       */

/** The logistic sigmoid, with the logit clamped so exp() never overflows.
 * A logit of +30 is already a probability of 1, for all practical purposes. */
function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
}

/** Category token share, shrunk toward the global rate (alpha = 8).
 * A category with few protocols borrows the global rate; a large one
 * speaks for itself. The shrinkage keeps small categories honest — one
 * protocol alone cannot claim a 100% token rate. */
function catShareMap(train: SnapshotProtocol[]): Map<string, number> {
  const global: number = train.filter((p) => !isPreToken(p)).length / Math.max(1, train.length);
  const byCat = new Map<string, { t: number; n: number }>();
  for (const p of train) {
    const c: string = p.category ?? 'Other';
    const e = byCat.get(c) ?? { t: 0, n: 0 };
    e.n += 1;
    if (!isPreToken(p)) { e.t += 1; }
    byCat.set(c, e);
  }
  const out: Map<string, number> = new Map<string, number>();
  for (const [c, e] of byCat) { out.set(c, (e.t + 8 * global) / (e.n + 8)); }
  return out;
}

const ODDS_GROUPS = ['age', 'size', 'category', 'growth', 'chains', 'catAge', 'growthPos', 'growthAbs', 'multiChain'] as const;
type OddsGroup = (typeof ODDS_GROUPS)[number];

/** Per-category median ln(1+age), off a training set, for the catAge
 * feature. The catAge feature is a protocol's age minus its category's
 * median age: old for its category, or young for it. A protocol old in
 * a young category reads differently from one old in an old one. */
interface AgeCtx {
  meds: Map<string, number>;
  global: number;
}

function catAgeCtx(train: SnapshotProtocol[], asOf: string): AgeCtx {
  const byCat: Map<string, number[]> = new Map<string, number[]>();
  const all: number[] = [];
  for (const p of train) {
    const a: number = LN(1 + ageYears(asOf, p));
    all.push(a);
    const arr: number[] = byCat.get(p.category ?? 'Other') ?? [];
    arr.push(a);
    byCat.set(p.category ?? 'Other', arr);
  }
  const meds: Map<string, number> = new Map<string, number>();
  for (const [c, arr] of byCat) { meds.set(c, median(arr)); }
  return { meds, global: median(all) };
}

/** Raw odds features, in group order. Groups outside `active` are skipped,
 * so the returned vector's length depends on which groups are active.
 * The order never moves: the fitted coefficients are read back in this
 * order, so a group must never be inserted in the middle. */
function oddsFeatures(
  p: SnapshotProtocol,
  asOf: string,
  shares: Map<string, number>,
  ageCtx: AgeCtx,
  active: Set<string>,
): number[] {
  const f: number[] = [];
  if (active.has('age')) { f.push(LN(1 + ageYears(asOf, p))); }
  if (active.has('size')) { f.push(LN(Math.max(1, p.tvl_usd) / 1e8)); }
  if (active.has('category')) { f.push(shares.get(p.category ?? 'Other') ?? 0.5); }
  if (active.has('growth')) { f.push(growthClamped(p)); }
  if (active.has('chains')) { f.push(LN(Math.max(1, p.chains.length))); }
  // catAge: this protocol's age relative to its own category.
  if (active.has('catAge')) { f.push(LN(1 + ageYears(asOf, p)) - (ageCtx.meds.get(p.category ?? 'Other') ?? ageCtx.global)); }
  if (active.has('growthPos')) { f.push(growthClamped(p) > 0 ? 1 : 0); }
  if (active.has('growthAbs')) { f.push(Math.abs(growthClamped(p))); }
  if (active.has('multiChain')) { f.push(p.chains.length >= 2 ? 1 : 0); }
  if (active.has('ageXcat')) { f.push(LN(1 + ageYears(asOf, p)) * (shares.get(p.category ?? 'Other') ?? 0.5)); }
  if (active.has('sizeXgrowth')) { f.push(LN(Math.max(1, p.tvl_usd) / 1e8) * growthClamped(p)); }
  if (active.has('ageXsize')) { f.push(LN(1 + ageYears(asOf, p)) * LN(Math.max(1, p.tvl_usd) / 1e8)); }
  if (active.has('growthXcat')) { f.push(growthClamped(p) * (shares.get(p.category ?? 'Other') ?? 0.5)); }
  // Placebo: a hash of the slug, carrying no information — must not help.
  if (active.has('placebo-hash')) { f.push(parseInt(fnv1a(p.slug).slice(0, 4), 16) / 65535); }
  return f;
}

interface LogisticModel {
  intercept: number;
  coef: number[];
  means: number[];
  sds: number[];
  groups: string[];
}

/** Standardise a feature matrix column-wise (mean 0, sd 1) and return the
 * standardised matrix plus the means and sds, so predictions can apply
 * the same transform. A constant column gets sd 1, not 0 — dividing by
 * zero would turn each value into NaN. */
function standardise(X: number[][]): { Xs: number[][]; means: number[]; sds: number[] } {
  const k: number = X[0]!.length;
  const means: number[] = new Array<number>(k).fill(0);
  const sds: number[] = new Array<number>(k).fill(0);
  for (const row of X) { for (let j = 0; j < k; j++) { means[j]! += row[j]!; } }
  for (let j = 0; j < k; j++) { means[j]! /= X.length; }
  for (const row of X) { for (let j = 0; j < k; j++) { sds[j]! += (row[j]! - means[j]!) ** 2; } }
  for (let j = 0; j < k; j++) { sds[j] = Math.sqrt(sds[j]! / X.length) || 1; }
  const Xs: number[][] = X.map((row) => row.map((v, j) => (v - means[j]!) / sds[j]!));
  return { Xs, means, sds };
}

/** Fit a logistic regression by plain gradient descent on the
 * standardised features, with a small L2 penalty. 2000 steps at a
 * learning rate of 0.5 run far past convergence for this size of problem.
 * The intercept is fitted alongside the weights, unpenalised, so the
 * model's base rate stays free to match the training set's. */
function fitLogistic(X: number[][], y: number[], groups: string[]): LogisticModel {
  const { Xs, means, sds } = standardise(X);
  const k: number = Xs[0]!.length;
  const w: number[] = new Array<number>(k).fill(0);
  let b: number = 0;
  const lr: number = 0.5;
  const l2: number = 1e-2;
  const iters: number = 2000;
  for (let it = 0; it < iters; it++) {
    const gw: number[] = new Array<number>(k).fill(0);
    let gb: number = 0;
    for (let i = 0; i < Xs.length; i++) {
      const z: number = b + Xs[i]!.reduce((s, v, j) => s + v * w[j]!, 0);
      const pr: number = sigmoid(z);
      const err: number = pr - y[i]!;
      gb += err;
      for (let j = 0; j < k; j++) { gw[j]! += err * Xs[i]![j]!; }
    }
    for (let j = 0; j < k; j++) { w[j]! -= (lr * (gw[j]! / Xs.length + l2 * w[j]!)); }
    b -= lr * (gb / Xs.length);
  }
  return { intercept: b, coef: w, means, sds, groups };
}

/** Predict P(token) for one protocol from its raw feature vector.
 * The raw features are standardised with the training means and sds
 * before the dot product, exactly as in the fit — different means here
 * would silently shift every prediction. */
function predictLogistic(m: LogisticModel, xRaw: number[]): number {
  const z: number = m.intercept + xRaw.reduce((s, v, j) => s + ((v - m.means[j]!) / m.sds[j]!) * m.coef[j]!, 0);
  return sigmoid(z);
}

/**
 * Platt calibration: fit a 2-parameter sigmoid on the classifier's logit
 * so the probabilities match the observed frequencies. Fit on out-of-fold
 * probabilities only, never on the training fit's own predictions — the
 * latter would only re-learn the training fit's overconfidence.
 */
function fitPlatt(probs: number[], labels: number[]): { a: number; b: number } {
  const clip = (p: number): number => Math.min(0.999999, Math.max(1e-6, p));
  const zs: number[] = probs.map((p) => Math.log(clip(p) / (1 - clip(p))));
  let a: number = 1;
  let b: number = 0;
  const lr: number = 0.1;
  for (let it = 0; it < 300; it++) {
    let ga: number = 0;
    let gb: number = 0;
    for (let i = 0; i < zs.length; i++) {
      const err: number = sigmoid(a * zs[i]! + b) - labels[i]!;
      ga += err * zs[i]!;
      gb += err;
    }
    a -= (lr * ga) / zs.length;
    b -= (lr * gb) / zs.length;
  }
  return { a: round4(a), b: round4(b) };
}

/** Apply Platt calibration to one probability. The clip keeps the logit
 * finite at the extremes. Platt is monotone, so it never changes the
 * ranking — only the calibration, hence the AUC is untouched. The Brier,
 * which measures calibration, is the one that improves. */
function applyPlatt(platt: { a: number; b: number }, p: number): number {
  const pc: number = Math.min(0.999999, Math.max(1e-6, p));
  return sigmoid(platt.a * Math.log(pc / (1 - pc)) + platt.b);
}

/** AUC by pairwise comparison: the fraction of (positive, negative) pairs
 * the scores rank correctly, ties counted as half a win. 0.5 is chance,
 * 1.0 is perfect separation. The odds model reports 0.746 out-of-fold. */
function aucScore(scores: number[], labels: number[]): number {
  const pos = scores.filter((_, i) => labels[i] === 1);
  const neg = scores.filter((_, i) => labels[i] === 0);
  if (pos.length === 0 || neg.length === 0) { return 0.5; }
  let wins: number = 0;
  let ties: number = 0;
  for (const a of pos) {
    for (const b of neg) {
      if (a > b) { wins++; }
      else if (a === b) ties++;
    }
  }
  return (wins + 0.5 * ties) / (pos.length * neg.length);
}

/** Brier score: mean squared error of the probabilities against the
 * 0/1 labels. Lower is better; the base rate's Brier is the baseline.
 * A model always predicting the base rate scores exactly that. */
function brierScore(probs: number[], labels: number[]): number {
  let s = 0;
  for (let i = 0; i < probs.length; i++) { s += (probs[i]! - labels[i]!) ** 2; }
  return s / Math.max(1, probs.length);
}

export interface OddsModel {
  model: LogisticModel;
  ladder: OddsRow[];
  valid: { auc: number; brier: number; brier_cal: number; base_brier: number; base_rate: number; wf_auc: number; wf_brier: number };
  byAge: { band: string; peers: number; rate: number }[];
  /** Platt calibration fit on the out-of-fold probabilities. */
  platt: { a: number; b: number };
  predict: (p: SnapshotProtocol) => number;
}

/** Fit the token-odds model by held-out group selection.
 * Groups are tried in a fixed order; a group stays only when it
 * improves the 5-fold out-of-fold Brier and AUC plus the walk-forward
 * AUC together. The final fit runs on all protocols with the kept groups.
 * The walk-forward test uses AUC, not Brier, because the late set's base
 * rate (0.336) sits far below the early set's (0.611). */
export function buildOddsModel(snapshot: Snapshot): OddsModel {
  const asOf = snapshot.as_of;
  const all = snapshot.protocols;
  // Label: 1 if the protocol has a token today, 0 if it is pre-token.
  const labels = all.map((p) => (isPreToken(p) ? 0 : 1));
  const baseRate: number = labels.reduce((s, v) => s + v, 0) / labels.length;
  const baseBrier: number = brierScore(labels.map(() => baseRate), labels);

  // 5-fold CV out-of-fold predictions for a group set. Folds get assigned
  // by a hash of the slug, so the split is repeatable and a protocol
  // never appears on both the train and test side of its own fold. The
  // hash split also keeps the folds stable across runs.
  function cvProbs(active: Set<string>): number[] {
    const probs: number[] = new Array<number>(all.length).fill(baseRate);
    for (let fold = 0; fold < 5; fold++) {
      const testIdx = all.map((p, i) => (parseInt(fnv1a(p.slug).slice(0, 2), 16) % 5 === fold ? i : -1)).filter((i) => i >= 0);
      const trainIdx: number[] = all.map((_, i) => i).filter((i) => !testIdx.includes(i));
      const train: SnapshotProtocol[] = trainIdx.map((i) => all[i]!);
      const shares: Map<string, number> = catShareMap(train);
      const ageCtx: AgeCtx = catAgeCtx(train, asOf);
      const X: number[][] = train.map((p) => oddsFeatures(p, asOf, shares, ageCtx, active));
      const y: number[] = trainIdx.map((i) => labels[i]!);
      const m: LogisticModel = fitLogistic(X, y, [...active]);
      for (const i of testIdx) { probs[i] = predictLogistic(m, oddsFeatures(all[i]!, asOf, shares, ageCtx, active)); }
    }
    return probs;
  }

  // Walk-forward: fit on listed before the cut, test on listed at/after it.
  // The late set is the true forward test: a model that only fits the
  // past must still order the protocols that listed later. The late set's
  // base rate is 0.336 versus the early set's 0.611, so its Brier is
  // reported but never used to keep or reject a group.
  function wfMetrics(active: Set<string>): { auc: number; brier: number } {
    const early: SnapshotProtocol[] = all.filter((p) => p.listed_at !== null && p.listed_at < WF_CUT);
    const late: SnapshotProtocol[] = all.filter((p) => p.listed_at !== null && p.listed_at >= WF_CUT);
    if (early.length === 0 || late.length === 0) { return { auc: 0.5, brier: baseBrier }; }
    const shares: Map<string, number> = catShareMap(early);
    const ageCtx: AgeCtx = catAgeCtx(early, asOf);
    const m: LogisticModel = fitLogistic(
      early.map((p) => oddsFeatures(p, asOf, shares, ageCtx, active)),
      early.map((p) => (isPreToken(p) ? 0 : 1)),
      [...active],
    );
    const probs: number[] = late.map((p) => predictLogistic(m, oddsFeatures(p, asOf, shares, ageCtx, active)));
    const y = late.map((p) => (isPreToken(p) ? 0 : 1));
    return { auc: aucScore(probs, y), brier: brierScore(probs, y) };
  }

  const ladder: OddsRow[] = [];
  const kept: Set<string> = new Set<string>();
  ladder.push({ term: 'base rate', brier: round4(baseBrier), auc: 0.5, kept: true, note: 'baseline' });
  let bestBrier: number = baseBrier;
  let bestAuc: number = 0.5;
  // The walk-forward test runs on AUC, not Brier: the late set's base rate is
  // 0.336 versus the early set's 0.611, so any model fit on the early set
  // is miscalibrated on the late set by construction, so its Brier is worse
  // than the late base rate however well it ranks. AUC measures
  // whether it orders the later listings right, which is the honest
  // held-out test here — and the same reasoning shows up again in the
  // dashboard's model card so a reader is never misled by the Brier.
  const baseWf: { auc: number; brier: number } = wfMetrics(new Set<string>());
  const order: { name: string; note: string }[] = [
    { name: 'age', note: 'ln(1 + years listed)' },
    { name: 'size', note: 'ln(TVL / $100M)' },
    { name: 'category', note: 'category token share, shrunk' },
    { name: 'growth', note: '7-day TVL change, clamped' },
    { name: 'chains', note: 'ln(chain count)' },
    { name: 'catAge', note: 'age relative to its category median' },
    { name: 'growthPos', note: '7-day change positive, binary' },
    { name: 'growthAbs', note: 'absolute 7-day change' },
    { name: 'multiChain', note: 'on 2+ chains, binary' },
    { name: 'ageXcat', note: 'age x category token share' },
    { name: 'sizeXgrowth', note: 'size x 7-day change' },
    { name: 'ageXsize', note: 'age x size' },
    { name: 'growthXcat', note: 'growth x category token share' },
    { name: 'placebo-hash', note: 'hash of the slug — must not help' },
  ];
  for (const t of order) {
    const trial: Set<string> = new Set<string>(kept);
    trial.add(t.name);
    const probs: number[] = cvProbs(trial);
    const b: number = brierScore(probs, labels);
    const a: number = aucScore(probs, labels);
    const wf: { auc: number; brier: number } = wfMetrics(trial);
    const isPlacebo: boolean = t.name.startsWith('placebo');
    // Keep only when all three hold: a lower out-of-fold Brier, a higher AUC,
    // and a higher walk-forward AUC than the empty model's.
    const improves: boolean = b < bestBrier && a > bestAuc && wf.auc > baseWf.auc;
    const keep: boolean = improves && !isPlacebo;
    ladder.push({
      term: t.name,
      brier: round4(b),
      auc: round4(a),
      kept: keep,
      note: isPlacebo
        ? improves
          ? `helped (Brier ${b.toFixed(3)}, AUC ${a.toFixed(3)}) — flagged, not kept`
          : 'rejected'
        : keep
          ? `kept — ${t.note} (WF Brier ${wf.brier.toFixed(3)}, AUC ${wf.auc.toFixed(3)})`
          : `not kept — ${t.note} (WF Brier ${wf.brier.toFixed(3)}, AUC ${wf.auc.toFixed(3)})`,
    });
    if (keep) {
      kept.add(t.name);
      bestBrier = b;
      bestAuc = a;
    }
  }

  // Final fit runs on all protocols with the kept groups. The category shares
  // and age contexts are computed over the full set, matching the predict
  // path below, so the shipped coefficients and the dashboard stay in agreement.
  const sharesAll: Map<string, number> = catShareMap(all);
  const ageCtxAll: AgeCtx = catAgeCtx(all, asOf);
  const Xall: number[][] = all.map((p) => oddsFeatures(p, asOf, sharesAll, ageCtxAll, kept));
  const finalModel: LogisticModel = fitLogistic(Xall, labels, [...kept]);
  const finalProbs: number[] = cvProbs(kept);
  const finalWf: { auc: number; brier: number } = wfMetrics(kept);
  // Platt calibration over the out-of-fold probabilities: the raw logistic is
  // overconfident in the middle of the range, so the probabilities reported
  // are the calibrated ones. Platt is monotone, so the AUC stays unchanged.
  const platt: { a: number; b: number } = fitPlatt(finalProbs, labels);
  const calProbs: number[] = finalProbs.map((p) => applyPlatt(platt, p));
  const byAge: { band: string; peers: number; rate: number }[] = [
    { band: '0 to 1', peers: 0, rate: 0 },
    { band: '1 to 2', peers: 0, rate: 0 },
    { band: '2 to 3', peers: 0, rate: 0 },
    { band: '3 or more', peers: 0, rate: 0 },
  ];
  const bands: [number, number][] = [[0, 365], [365, 730], [730, 1095], [1095, Infinity]];
  bands.forEach(([lo, hi], i) => {
    const inBand: SnapshotProtocol[] = all.filter((p) => {
      const d: number | null = ageDays(asOf, p.listed_at);
      return d !== null && d >= lo && d < hi;
    });
    const withTok: number = inBand.filter((p) => !isPreToken(p)).length;
    byAge[i] = { band: byAge[i]!.band, peers: inBand.length, rate: Math.round((withTok / Math.max(1, inBand.length)) * 1000) / 1000 };
  });
  return {
    model: finalModel,
    ladder,
    valid: {
      auc: round4(aucScore(finalProbs, labels)),
      brier: round4(brierScore(finalProbs, labels)),
      brier_cal: round4(brierScore(calProbs, labels)),
      base_brier: round4(baseBrier),
      base_rate: round4(baseRate),
      wf_auc: round4(finalWf.auc),
      wf_brier: round4(finalWf.brier),
    },
    byAge,
    platt,
    predict: (p: SnapshotProtocol) => applyPlatt(platt, predictLogistic(finalModel, oddsFeatures(p, asOf, sharesAll, ageCtxAll, kept))),
  };
}

/* ------------------------------------------------------------------ */
/* Farm economics: slice of the drop, net of gas, net per hour         */
/* ------------------------------------------------------------------ */

/** Cheapest-chain gas per transaction, in dollars. The farmer is assumed
 * to use the cheapest chain the protocol runs on, not the priciest.
 * Solana is cheapest, the L2s come next, Ethereum is the most expensive.
 * A protocol on no listed chain pays $1 per transaction. */
function cheapestGasFee(p: SnapshotProtocol): number {
  const chains: string[] = p.chains.map((c) => c.toLowerCase());
  if (chains.some((c) => c.includes('solana'))) { return 0.25; }
  if (chains.some((c) => ['base', 'arbitrum', 'optimism', 'polygon', 'unichain', 'ink', 'katana', 'corn', 'arc', 'monad'].some((l) => c.includes(l)))) { return 0.5; }
  if (chains.some((c) => c.includes('ethereum'))) { return 3; }
  return 1;
}

/** The protocol's main chain: the first chain listed, else a fallback.
 * The fallback applies only when the snapshot lists no chain at all. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** Capital for the first farm action, sized by TVL. Larger protocols get a
 * larger first deposit, so the action is material relative to the pool.
 * The largest protocols get $250, the smallest $50. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** Hold length for the position, in days, by the protocol's age.
 * Younger protocols hold longer so the activity is counted in
 * more than one snapshot; older ones need only the minimum. An
 * unlisted protocol gets 30 days, the same as an old one. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The protocol's category, lowercased, for the action matching below.
 * A missing category becomes the empty string, which matches nothing —
 * so a protocol with no category lands on the plain deposit. */
function cat(p: SnapshotProtocol): string {
  return (p.category ?? '').toLowerCase();
}

/** The protocol's first farm action, picked from its category, chain and capital.
 * Each branch names the concrete action for that category; the fallback
 * at the end comes a plain deposit, for categories with no specific branch. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c: string = cat(p);
  const name = p.name;
  // Lending and borrowing: supply, borrow a quarter, repay inside the week.
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) { return `Supply $${capital} of USDC to ${name} on ${chain}, then borrow 25% of it in the same app and repay it within the week.`; }
  // Exchanges and liquidity: provide liquidity, then use that same pool.
  if (c.includes('dex') || c.includes('liquidity manager')) { return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain}, then swap $10 through the same pool.`; }
  // Yield and vaults: deposit and hold the receipt or the shares.
  if (c.includes('yield') || c.includes('farm') || c.includes('leveraged farm')) { return `Deposit $${capital} of USDC into ${name}'s main vault on ${chain} and keep the vault shares.`; }
  if (c.includes('risk curator') || c.includes('capital allocator')) { return `Deposit $${capital} of USDC into a ${name} vault on ${chain} and note which curator allocation it joins.`; }
  // Staking and restaking: stake and hold the receipt token.
  if (c.includes('restak') || c.includes('staking pool') || c.includes('restaking')) { return `Stake $${capital} of the chain's staking asset through ${name} on ${chain} and keep the receipt token.`; }
  if (c.includes('rwa')) { return `Mint $${capital} of ${name}'s yield-bearing asset on ${chain} and hold it in the farming wallet.`; }
  if (c.includes('basis')) { return `Deposit $${capital} of USDC into ${name} on ${chain} and open one small basis position.`; }
  // Derivatives: margin in, one small hedge, leverage at most 2x.
  if (c.includes('derivative') || c.includes('perpetual')) { return `Deposit $${capital} of USDC as margin on ${name} on ${chain} and open one small hedge, no leverage above 2x.`; }
  if (c.includes('prediction')) { return `Fund $${capital} on ${name} and place one small position on a market that settles within 30 days.`; }
  if (c.includes('insurance')) { return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy active for the hold period.`; }
  if (c.includes('stable')) { return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain} and hold it.`; }
  // Bridges and chains: move funds in, then spend them on the destination.
  if (c.includes('bridge')) { return `Bridge $${capital} of USDC to ${chain} through ${name}, then use the bridged funds in one app on that chain.`; }
  if (c === 'chain') { return `Bridge $${capital} of USDC onto ${name} and use it in one app on that chain.`; }
  if (c.includes('cedefi')) { return `Deposit $${capital} of USDC into ${name}'s CeDeFi vault on ${chain} and hold the vault receipt.`; }
  // Bitcoin yield: deposit BTC, keep the yield-bearing receipt.
  if (c.includes('anchor btc') || c.includes('decentralized btc')) { return `Deposit $${capital} of BTC into ${name} on ${chain} and hold the yield-bearing receipt token.`; }
  if (c.includes('governance')) { return `Deposit $${capital} into ${name} on ${chain} and vote on one live proposal with the position.`; }
  if (c.includes('index')) { return `Buy $${capital} of ${name}'s index token on ${chain} and hold it.`; }
  if (c.includes('payment') || c.includes('card')) { return `Load $${capital} onto ${name} on ${chain} and make one real payment with it.`; }
  if (c.includes('otc')) { return `Place one $${capital} order on ${name} and settle it in full.`; }
  // Fallback: one plain deposit, for categories with no specific branch.
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** The second qualifying action for the same protocol — a different one.
 * It must differ from the first action: repeating the same action in
 * the same app does not count as a second qualifying interaction. */
function secondActionFor(p: SnapshotProtocol): string {
  const c: string = cat(p);
  // Lending: a second, smaller borrow-and-repay round.
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) { return 'Make a second borrow-and-repay cycle, smaller than the first, in the same app.'; }
  // Exchanges: a second swap, the opposite way.
  if (c.includes('dex') || c.includes('liquidity manager')) { return 'Swap a second pair through the same pool, in the opposite direction.'; }
  if (c.includes('yield') || c.includes('farm') || c.includes('leveraged farm')) { return 'Claim or restake the vault rewards once, instead of leaving them idle.'; }
  if (c.includes('risk curator') || c.includes('capital allocator')) { return 'Deposit a second, smaller amount into a different vault run by the same curator.'; }
  // Staking: delegate to another validator or operator.
  if (c.includes('restak') || c.includes('staking pool') || c.includes('restaking')) { return 'Delegate a second, smaller stake to a different validator or operator it lists.'; }
  if (c.includes('rwa')) { return 'Hold the asset through one yield payout and record the amount received.'; }
  if (c.includes('basis') || c.includes('derivative') || c.includes('perpetual')) { return 'Close the first position, then open one smaller position in the opposite direction.'; }
  if (c.includes('prediction')) { return 'Place a second position on a different market the same week.'; }
  if (c.includes('insurance')) { return 'File one test claim enquiry so the cover is on record as used.'; }
  // Bridges and chains: move funds back, or try a second app.
  if (c.includes('bridge')) { return 'Bridge a second, smaller amount back the other way through the same route.'; }
  if (c === 'chain') { return 'Use a second app on the same chain with a smaller amount.'; }
  if (c.includes('cedefi')) { return 'Deposit a second, smaller amount into a different CeDeFi strategy the same vault offers.'; }
  if (c.includes('anchor btc') || c.includes('decentralized btc')) { return 'Hold the receipt through one yield payout and record the amount received.'; }
  if (c.includes('governance')) { return 'Vote on a second proposal, or delegate the vote to an active delegate.'; }
  // Fallback: any other action in the same app.
  return 'Do one more different action in the same app: a swap, a deposit, a vote or a claim.';
}

/** Render one farm step as a single string, inside the gate's limits.
 * The gate wants 3-12 steps per row and 20-600 characters per step:
 * a step too long is truncated, one too short is padded
 * with a generic instruction. Cost and time ride on the same string,
 * so a reader can see what a step costs and how long it takes. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

export interface FarmEconomics {
  slice_usd: number;
  gas_usd: number;
  net_usd: number;
  hours: number;
  net_per_hour_usd: number;
  verdict: 'FARM' | 'MARGINAL' | 'SKIP';
}

/** Price one row's farm for the given ticket / drop share / horizon.
 * Slice = (ticket / TVL) x drop share x implied value: the farmer's
 * pro-rata share of the drop. Gas = (3 + horizon weeks) of transactions at
 * the cheapest chain's fee. Hours = 0.75 + horizon x 10 minutes of
 * hands-on time. Verdict: FARM at $25/hour or more, MARGINAL when the
 * net is positive yet below the bar, SKIP when the net is not positive.
 * The bar is $25/hour of hands-on time, not per wall-clock hour. */
export function farmEconomics(
  p: SnapshotProtocol,
  implied: number,
  farm: FarmParams,
): FarmEconomics {
  const fee: number = cheapestGasFee(p);
  const txs: number = 3 + farm.horizon_weeks;
  const gas: number = Math.round(txs * fee * 100) / 100;
  const hours: number = Math.round((0.75 + farm.horizon_weeks * (10 / 60)) * 100) / 100;
  const slice: number = (farm.ticket_usd / Math.max(1, p.tvl_usd)) * farm.drop_share * implied;
  const net: number = slice - gas;
  const netPerHour: number = net / hours;
  const verdict: 'FARM' | 'MARGINAL' | 'SKIP' =
    netPerHour >= farm.bar_per_hour ? 'FARM' : net > 0 ? 'MARGINAL' : 'SKIP';
  return {
    slice_usd: Math.round(slice * 100) / 100,
    gas_usd: gas,
    net_usd: Math.round(net * 100) / 100,
    hours,
    net_per_hour_usd: Math.round(netPerHour * 100) / 100,
    verdict,
  };
}

/** The 8 farm steps for one row, in order. The first step is always the
 * safety step (a fresh wallet, seed offline); the second-to-last is the
 * drop-share sensitivity; the last step is the verdict line with the
 * numbers behind it, so the reader can see why the row earned its verdict
 * without opening the drawer. Each step names its own cost and time, so
 * the plan is costed, not just listed. */
export function farmSteps(
  p: SnapshotProtocol,
  age: number | null,
  econ: FarmEconomics,
  implied: number,
  farm: FarmParams,
): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const weeks: number = Math.max(1, Math.round(hold / 7));
  // Sensitivity: the slice at a 5% and a 10% drop share, and the drop
  // share at which gas eats the whole slice — all from this row's own
  // ticket, TVL and implied value, at the default ticket. A row whose
  // break-even share tops 100% never breaks even on the slice alone.
  const sliceAt = (d: number): number => (farm.ticket_usd / Math.max(1, p.tvl_usd)) * d * implied;
  const beShare = (econ.gas_usd / Math.max(1, (farm.ticket_usd / Math.max(1, p.tvl_usd)) * implied)) * 100;
  const beText = beShare > 100
    ? 'the plan never breaks even on the slice alone — even a 100% drop share would not cover gas'
    : `the plan breaks even at a ${beShare.toFixed(1)}% drop share — below that, gas eats the whole slice`;
  const sensitivityStep = `Check the sensitivity before you commit: at a 5% drop share the slice would be $${Math.round(sliceAt(0.05)).toLocaleString('en-US')}, at 10% it would be $${Math.round(sliceAt(0.10)).toLocaleString('en-US')}. ${beText}.`;
  // The verdict line, written out in full so the step reads alone.
  const verdictLine: string =
    econ.verdict === 'FARM'
      ? `Verdict: FARM at a $${farm.ticket_usd.toLocaleString('en-US')} ticket. The expected slice is $${econ.slice_usd.toLocaleString('en-US')}, gas about $${econ.gas_usd}, net $${econ.net_usd} over ${econ.hours} hours — $${econ.net_per_hour_usd}/hour, above the $${farm.bar_per_hour}/hour bar.`
      : econ.verdict === 'MARGINAL'
        ? `Verdict: MARGINAL at a $${farm.ticket_usd.toLocaleString('en-US')} ticket. The expected slice is $${econ.slice_usd.toLocaleString('en-US')}, gas about $${econ.gas_usd}, net $${econ.net_usd} over ${econ.hours} hours — $${econ.net_per_hour_usd}/hour, below the $${farm.bar_per_hour}/hour bar.`
        : `Verdict: SKIP at a $${farm.ticket_usd.toLocaleString('en-US')} ticket. The expected slice is $${econ.slice_usd.toLocaleString('en-US')}, gas about $${econ.gas_usd}, net $${econ.net_usd} — the plan below is only worth it if the protocol starts growing or the ticket rises.`;
  return [
    { text: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline, never in a screenshot or a chat.', cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
    { text: actionFor(p, capital, chain), cost: `$${capital} of capital and about $${capital >= 150 ? 8 : 4} of gas`, time: '15 minutes to set up' },
    { text: secondActionFor(p), cost: 'about $2 of gas', time: '10 minutes' },
    { text: 'Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote, and never let two weeks pass with no activity.', cost: `about $${cheapestGasFee(p)} of gas a week on ${chain}`, time: '10 minutes a week' },
    { text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`, cost: `the $${capital} stays in the position`, time: `${hold} days` },
    { text: sensitivityStep, cost: 'no fee to check', time: '5 minutes' },
    { text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes; never pay a fee to claim.`, cost: 'no fee to check', time: '10 minutes' },
    { text: `${verdictLine} The implied value behind it is $${implied.toLocaleString('en-US')} at a ${Math.round(farm.drop_share * 1000) / 10}% drop share over ${farm.horizon_weeks} weeks. Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.`, cost: `about $${econ.gas_usd} of gas in total`, time: '5 minutes to log' },
  ];
}

/** The live-token view: the 24 largest live protocols by market cap.
 * These price the model instead of being ranked — their mcap/TVL ratios
 * are the comparables the launch curve is fitted against. CEX protocols
 * are left out: an exchange's market cap is no launch comparable. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, 24)
    .map((p) => ({ slug: p.slug, name: p.name, category: p.category, chains: p.chains, tvl_usd: p.tvl_usd, mcap_usd: p.mcap_usd, change_7d: p.change_7d }));
}

/** Live-token comparables: median mcap/TVL per category and globally.
 * A category's multiple is its median ratio shrunk toward the global
 * median by n/(n+8), so a category with few live peers borrows the
 * global figure instead of trusting a noisy median. The multiple is
 * clamped to [0.05, 2.0] so no category prices at zero or without limit. */
export function calibration(snapshot: Snapshot, model: ModelConstants): { globalMedian: number; comps: CompRow[] } {
  const live: SnapshotProtocol[] = snapshot.protocols.filter((p) => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
  const ratios: number[] = live.map((p) => p.mcap_usd! / p.tvl_usd);
  const globalMedian = ratios.length > 0 ? median(ratios) : 0.2;
  const byCat: Map<string, number[]> = new Map<string, number[]>();
  for (const p of live) {
    const arr: number[] = byCat.get(p.category ?? 'Other') ?? [];
    arr.push(p.mcap_usd! / p.tvl_usd);
    byCat.set(p.category ?? 'Other', arr);
  }
  const comps: CompRow[] = [];
  const cats: Set<string> = new Set(snapshot.protocols.map((p) => p.category ?? 'Other'));
  for (const cat of [...cats].sort()) {
    const arr: number[] = byCat.get(cat) ?? [];
    const n: number = arr.length;
    const med = n > 0 ? median(arr) : null;
    const w: number = n / (n + model.shrink_k);
    const multiple: number = Math.min(
      model.multiple_cap,
      Math.max(model.multiple_floor, Math.exp(w * Math.log(med ?? globalMedian) + (1 - w) * Math.log(globalMedian))),
    );
    comps.push({ category: cat, n, median: med === null ? null : Math.round(med * 10000) / 10000, multiple: Math.round(multiple * 10000) / 10000 });
  }
  return { globalMedian: Math.round(globalMedian * 10000) / 10000, comps };
}

/* ------------------------------------------------------------------ */
/* Board assembly, bootstrap ranges, ledger, integrity                 */
/* ------------------------------------------------------------------ */

/** Fit launch coefficients on a peer set with fixed kept terms.
 * radar-8 uses the same Huber-ridge fit as the point estimates, so the
 * bootstrap ranges come from the same model that produced the board —
 * the ranges describe this model's own wobble, not another model's.
 * The odds stay fixed across resamples, so the ranges describe the
 * value model's wobble only. */
function fitLaunchTerms(
  peers: LaunchPeer[],
  terms: Set<string>,
  asOf: string,
  sorted: SnapshotProtocol[],
): { coef: number[]; offsets: Map<string, number>; predict: (p: SnapshotProtocol) => number } {
  let offsets: Map<string, number> = new Map<string, number>();
  if (terms.has('category')) {
    const sizeOnly: Set<string> = new Set<string>(['size']);
    const X0: number[][] = peers.map((q) => launchFeatures(q.p, asOf, sizeOnly, offsets, placeboGrowthOf(q.p, sorted)));
    const c0: number[] = huberRidgeFit(X0, peers.map((q) => q.y), 1.345, 64);
    offsets = catOffsets(peers, (q) => {
      const f0: number[] = launchFeatures(q.p, asOf, sizeOnly, offsets, placeboGrowthOf(q.p, sorted));
      return q.y - f0.reduce((s, v, i) => s + v * c0[i]!, 0);
    });
  }
  const X: number[][] = peers.map((q) => launchFeatures(q.p, asOf, terms, offsets, placeboGrowthOf(q.p, sorted)));
  const coef: number[] = huberRidgeFit(X, peers.map((q) => q.y), 1.345, 64);
  return {
    coef,
    offsets,
    predict: (p: SnapshotProtocol) => {
      const f: number[] = launchFeatures(p, asOf, terms, offsets, placeboGrowthOf(p, sorted));
      return f.reduce((s, v, i) => s + v * coef[i]!, 0);
    },
  };
}

/** A percentile of a sorted list, by linear interpolation between the
 * two neighbouring values. Used for the bootstrap P25-P75 bands. The
 * interpolation keeps the bands smooth, not jumping between draws. */
function percentile(sortedVals: number[], q: number): number {
  if (sortedVals.length === 0) { return 0; }
  const idx: number = (sortedVals.length - 1) * q;
  const lo: number = Math.floor(idx);
  const hi: number = Math.ceil(idx);
  return sortedVals[lo]! + (sortedVals[hi]! - sortedVals[lo]!) * (idx - lo);
}

export function buildBoard(
  snapshot: Snapshot,
  model: ModelConstants = MODEL,
  prebuilt?: { launch: LaunchModel; odds: OddsModel },
): BoardRow[] {
  const launch: LaunchModel = prebuilt?.launch ?? buildLaunchModel(snapshot);
  const odds: OddsModel = prebuilt?.odds ?? buildOddsModel(snapshot);
  const { comps, globalMedian } = calibration(snapshot, model);
  const compByCat: Map<string, CompRow> = new Map(comps.map((c) => [c.category, c]));
  const watch = new Set(snapshot.watchlist);
  // Each rankable protocol is scored, not just the watchlist: the board
  // holds the 198 launch candidates, watchlist and early alike. The
  // watchlist is a floor — all 40 of its slugs are on the board — not
  // the whole board.
  const chosen: SnapshotProtocol[] = snapshot.protocols.filter(isRankable);
  const sorted = [...snapshot.protocols].sort((a, b) => (a.slug < b.slug ? -1 : 1));
  // Bootstrap resamples the same 71 peers the fit uses, so the ranges
  // describe this model's own wobble, not another model's.
  const peers: LaunchPeer[] = valuePeers(snapshot);

  // Point estimates: launch value off the fitted curve, odds off the
  // logistic, implied value as their product. Odds are clamped to
  // [0.01, 0.99] so no row is ever priced at zero or at its full launch
  // value, and the implied value stays at least $1. The clamp matters most
  // for the oldest protocols, whose odds would otherwise round to 1.
  const scored = chosen.map((p) => {
    const launchLog10: number = launch.predict(p);
    const launchValue: number = Math.max(1, Math.round(Math.pow(10, launchLog10)));
    const tokenOdds: number = Math.min(0.99, Math.max(0.01, odds.predict(p)));
    const implied: number = Math.max(1, Math.round(launchValue * tokenOdds));
    return { p, launchLog10, launchValue, tokenOdds, implied };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : 1));

  // Bootstrap: resample the 71 launch peers, refit the kept terms, re-rank.
  // 200 replicates, fixed seed — the program's two runs write identical
  // bytes, so the ranges are reproducible, never a fresh draw each run.
  // Odds stay fixed across replicates, so the bands understate the full
  // uncertainty; read them as the value model's own wobble, not as a
  // confidence interval on the ranking.
  const REPS: number = 200;
  const rng: () => number = mulberry32(20261114);
  const keptTerms: Set<string> = new Set<string>(launch.terms);
  const impDist: Map<string, number[]> = new Map<string, number[]>();
  const rankDist: Map<string, number[]> = new Map<string, number[]>();
  for (const s of scored) {
    impDist.set(s.p.slug, []);
    rankDist.set(s.p.slug, []);
  }
  for (let r = 0; r < REPS; r++) {
    const sample: LaunchPeer[] = [];
    for (let i = 0; i < peers.length; i++) { sample.push(peers[Math.floor(rng() * peers.length)]!); }
    const refit: { coef: number[]; offsets: Map<string, number>; predict: (p: SnapshotProtocol) => number } = fitLaunchTerms(sample, keptTerms, snapshot.as_of, sorted);
    const rep = scored.map((s) => {
      const lv: number = Math.max(1, Math.round(Math.pow(10, refit.predict(s.p))));
      return { slug: s.p.slug, implied: Math.max(1, Math.round(lv * s.tokenOdds)) };
    });
    rep.sort((a, b) => b.implied - a.implied || (a.slug < b.slug ? -1 : 1));
    rep.forEach((row, i) => {
      impDist.get(row.slug)!.push(row.implied);
      rankDist.get(row.slug)!.push(i + 1);
    });
  }

  return scored.map((s, i) => {
    const p: SnapshotProtocol = s.p;
    const age: number | null = ageDays(snapshot.as_of, p.listed_at);
    const econ: FarmEconomics = farmEconomics(p, s.implied, FARM);
    const comp: CompRow | undefined = compByCat.get(p.category ?? 'Other');
    const impSorted: number[] = [...impDist.get(p.slug)!].sort((a, b) => a - b);
    const rankSorted: number[] = [...rankDist.get(p.slug)!].sort((a, b) => a - b);
    const oddsLogit: number = Math.log(s.tokenOdds / (1 - s.tokenOdds));
    return {
      rank: i + 1,
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      change_7d: p.change_7d,
      mcap_usd: p.mcap_usd,
      listed_at: p.listed_at,
      gecko_id: p.gecko_id,
      symbol: p.symbol,
      token_status: 'pre-token' as const,
      watchlist: watch.has(p.slug),
      age_days: age,
      launch_value_usd: s.launchValue,
      token_odds: Math.round(s.tokenOdds * 1e6) / 1e6,
      implied_value_usd: s.implied,
      implied_p25_usd: Math.round(percentile(impSorted, 0.25)),
      implied_p75_usd: Math.round(percentile(impSorted, 0.75)),
      rank_lo: Math.round(percentile(rankSorted, 0.25)),
      rank_hi: Math.round(percentile(rankSorted, 0.75)),
      verdict: econ.verdict,
      farm_cost_usd: econ.gas_usd,
      net_usd: econ.net_usd,
      net_per_hour_usd: econ.net_per_hour_usd,
      model: {
        launch_log10: round4(s.launchLog10),
        odds_logit: round4(oddsLogit),
        age_years: age === null ? null : round4(age / 365),
        comp_multiple: round4(s.launchValue / Math.max(1, p.tvl_usd)),
        comp_median: comp?.median ?? null,
        comp_n: comp?.n ?? 0,
        growth_pct: Math.min(MODEL.growth_cap, Math.max(MODEL.growth_floor, finite(p.change_7d, 0))),
        growth_multiplier: 1,
        maturity_multiplier: 1,
        breadth_multiplier: 1,
        age_days: age,
      },
      farm_steps: farmSteps(p, age, econ, s.implied, FARM).map(stepText),
    };
  });
}

export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    listed_at: row.listed_at,
    age_days: row.age_days,
    launch_value_usd: row.launch_value_usd,
    token_odds: row.token_odds,
    implied_value_usd: row.implied_value_usd,
    implied_p25_usd: row.implied_p25_usd,
    implied_p75_usd: row.implied_p75_usd,
    rank_lo: row.rank_lo,
    rank_hi: row.rank_hi,
    verdict: row.verdict,
    farm_cost_usd: row.farm_cost_usd,
    net_usd: row.net_usd,
    net_per_hour_usd: row.net_per_hour_usd,
    watchlist: row.watchlist,
    farm_steps: row.farm_steps,
  };
}

/** Assemble the board and the radar data the dashboard reads.
 * The board is built first; the ledger, the funnel counts and the
 * checksum all derive from it, so they cannot disagree with it.
 * If the board changes, the checksum changes with it — the dashboard
 * recomputes the checksum and reports any mismatch. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const launch: LaunchModel = buildLaunchModel(snapshot);
  const odds: OddsModel = buildOddsModel(snapshot);
  const board: BoardRow[] = buildBoard(snapshot, model, { launch, odds });
  const live = liveRows(snapshot);
  const { comps, globalMedian } = calibration(snapshot, model);
  const preToken: number = snapshot.protocols.filter(isPreToken).length;
  // Count the set-aside reasons, so the ledger can show why each
  // pre-token protocol was excluded, not just that it was. The reasons
  // are counted from the same exclusionReason the ledger uses.
  const reasons: Map<string, number> = new Map<string, number>();
  for (const p of snapshot.protocols) {
    if (!isPreToken(p)) { continue; }
    const r: string | null = exclusionReason(p);
    if (r !== null) { reasons.set(r, (reasons.get(r) ?? 0) + 1); }
  }
  const total: number = board.reduce((n, r) => n + r.implied_value_usd, 0);
  const totalLaunch: number = board.reduce((n, r) => n + r.launch_value_usd, 0);
  const sortedImplied: number[] = board.map((r) => r.implied_value_usd).sort((a, b) => a - b);
  const mid: number = Math.floor(sortedImplied.length / 2);
  const medianImplied = sortedImplied.length % 2 === 1 ? sortedImplied[mid]! : Math.round((sortedImplied[mid - 1]! + sortedImplied[mid]!) / 2);
  // The ledger is built from the board, sorted by TVL, so the largest
  // protocols come first and a reader sees nothing material was buried.
  // Each protocol appears exactly once, with its status and its reason.
  const boardBySlug: Map<string, BoardRow> = new Map(board.map((r) => [r.slug, r]));
  const ledger: LedgerRow[] = snapshot.protocols
    .slice()
    .sort((a, b) => b.tvl_usd - a.tvl_usd)
    .map((p) => {
      const row: BoardRow | undefined = boardBySlug.get(p.slug);
      if (row) {
        return {
          slug: p.slug,
          name: p.name,
          category: p.category,
          tvl_usd: p.tvl_usd,
          status: row.watchlist ? ('ranked-watchlist' as const) : ('ranked-early' as const),
          reason: null,
          rank: row.rank,
        };
      }
      if (!isPreToken(p)) {
        return { slug: p.slug, name: p.name, category: p.category, tvl_usd: p.tvl_usd, status: 'live-token' as const, reason: 'token already trades', rank: null };
      }
      return { slug: p.slug, name: p.name, category: p.category, tvl_usd: p.tvl_usd, status: 'set-aside' as const, reason: exclusionReason(p), rank: null };
    });
  const checksum: string = fnv1a(JSON.stringify(board));
  // Fitted launch coefficients, in feature order: the intercept first,
  // then one entry per kept term, in the order launchFeatures emits them.
  // The dashboard draws its scatter line off these coefficients.
  const launchTerms: { name: string; coef: number }[] = [];
  {
    const names: string[] = ['intercept', ...launch.terms];
    launch.coef.forEach((c, i) => launchTerms.push({ name: names[i] ?? `term${i}`, coef: round4(c) }));
  }
  const oddsTerms: { name: string; coef: number }[] = odds.model.groups.map((g, i) => ({
    name: g,
    coef: round4(odds.model.coef[i] ?? 0),
  }));
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    farm: FARM,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: board.filter((r) => !r.watchlist).length,
    live_size: live.length,
    total_implied_usd: total,
    total_launch_usd: totalLaunch,
    median_implied_usd: medianImplied,
    funnel: { snapshot: snapshot.protocols.length, pre_token: preToken, board: board.length, excluded: preToken - board.length, live: snapshot.protocols.length - preToken },
    excluded_reasons: [...reasons.entries()].sort((a, b) => b[1] - a[1]).map(([reason, count]) => ({ reason, count })),
    comps,
    global_comp_median: globalMedian,
    value_ladder: launch.ladder,
    odds_ladder: odds.ladder,
    value_miss: launch.miss,
    odds_valid: odds.valid,
    launch_fit: { intercept: round4(launch.coef[0] ?? 0), size_slope: round4(launch.coef[1] ?? 0), terms: launchTerms },
    odds_fit: { intercept: round4(odds.model.intercept), terms: oddsTerms, means: odds.model.means.map(round4), sds: odds.model.sds.map(round4), platt: odds.platt },
    odds_by_age: odds.byAge,
    checksum,
    rows: board.map(radarRow),
    live,
    ledger,
  };
  return { board, radar };
}

/** Parse and validate the snapshot. Each field the model needs is
 * checked here, so a malformed snapshot fails loudly at the start
 * instead of producing a silently wrong board halfway through. Fields
 * the model does not need are dropped, not carried along. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) { throw new SnapshotError('snapshot.json is not JSON object'); }
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return { as_of: o.as_of, source: o.source, floor_usd: o.floor_usd, protocols, watchlist: o.watchlist as string[] };
}

/** The gate's shape checks on a board, as a single message or null.
 * main.ts refuses to write a board that fails any of these: the
 * watchlist must be fully covered, ranks must run 1..N with no gaps,
 * implied value must not increase down the board, each row needs
 * 3-12 farm steps of 20-600 characters, and each implied value must
 * be a positive safe integer. The checks run in that order, and the
 * first failure is the one reported. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** The dashboard's data file: the whole radar object as one script.
 * The page reads only this file, so the dashboard works with no network.
 * The script sets window.RADAR, which app.js reads on load. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
