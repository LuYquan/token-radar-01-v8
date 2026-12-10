# Token Radar — radar-8

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/LuYquan/token-radar-01-v8/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/LuYquan/token-radar-01-v8/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

198 protocols with no token yet, ranked by **expected value**: what a token
would be worth if it launches, times the chance it launches. Built from the
sealed snapshot only (758 protocols, 2026-11-14). Nothing here names a
protocol the model was told to favour: the same fitted functions score each
row, and every number on the dashboard comes from the snapshot.

## The model

**Launch value** — a fitted model, never a hardcoded list.
`log10(market cap) = 6.29 + 0.067 × log10(TVL) − 0.159 × ln(1+age)
+ 0.0074 × (log10(TVL))²`, fitted on the **71 clean+dated peers** —
live-token protocols with a listing date, excluding bridges, staking
products and exchanges, whose market caps are no launch comparables —
with Huber IRLS (c=1.345) then ridge (k=64) on standardised features.
The Huber step down-weights the outlying mcap/TVL ratios so a few
extreme peers cannot drag the curve; the ridge step shrinks the extra
terms so they cannot overfit the 71 peers. Those same terms on all 128
live peers give LOO ×3.83 / walk-forward ×3.02 (radar-5's fit); both
fits sit in the dashboard's ladder, so the peer-set choice is shown,
not hidden. Walk-forward median ×2.85 (flat ×4.16), leave-one-out
median ×3.55 (flat ×3.87); walk-forward RMSE 1.06 (flat 1.26). The
walk-forward median is a median of 19 late listings (listed after
2025-06-01), so the gain is indicative, not certain — and the median
shifts with the cut (×2.77 at 2024-01-01, n=51; ×2.87 at 2025-01-01,
n=31; ×4.18 at 2025-09-01, n=18), which the dashboard states outright.
The greedy ladder kept size, category, age and growth-pos, but the
category term collapses on other peer sets (walk-forward ×6.71 on the
95 dated peers), so the final model drops it and ships size, age, size2.

**Token odds** — a logistic regression on the peers' own record: 1 if the
protocol has a token today, 0 if not. Features: age, size, category
token share (shrunk toward the global rate), 7-day TVL change, chain
count, plus three interaction groups kept after testing (category-age,
size×growth, age×size). A group stays only if it improves the 5-fold
out-of-fold Brier and AUC **and** the walk-forward AUC on later listings.
Eight groups kept; the placebo (a hash of the slug) rejected. Out-of-fold
AUC 0.746, Brier 0.202 after Platt calibration vs base 0.248;
walk-forward AUC 0.68. The record behind the odds: 0–1y 32.5%, 1–2y 38.3%,
2–3y 54.7%, 3+y 79.1% — the chance of having a token climbs steeply with age.
Two candidates were tested and rejected: an off-list indicator (1 for the
20 ranked protocols off the watchlist but above the $50M floor)
improves the CV numbers on paper (AUC 0.764, Brier 0.195) but the gain
is a leakage artefact — the indicator reads 1 only for pre-token rows — and
adopting it buries those 20 rows at the bottom of the board, so the 20
are badged OFF-LIST on the dashboard instead, with no invented discount;
fitting the odds on dated protocols only improves the fair CV AUC by
0.001 and worsens the walk-forward AUC by 0.008.

**Implied value** = launch value × token odds. **Rank ranges** come from
200 bootstrap resamples of the 71 value peers, refitting the launch model
each time; the odds stay fixed across resamples, so the ranges describe
the value model's own wobble, not a confidence interval on the ranking.
**Farm verdicts** are costed: slice = (ticket ÷ TVL) × drop share
× implied value, minus gas (3 + horizon weeks of transactions at the
cheapest chain's fee); net/hour ≥ $25 is FARM. Default ticket $5,000,
drop share 7.5%, horizon 12 weeks — the dashboard lets you change all three
and re-prices the whole board, so a verdict is always tied to the settings
that produced it. Each row's farm plan runs 8 steps, the new step showing
the drop-share sensitivity and the break-even share.

## Results (default farm settings)

198 rows (40 watchlist + 158 early), 85 FARM / 86 MARGINAL / 27 SKIP.
Total implied value $1,078.6M, median $5.2M. Top: Bittensor dTAO $16.0M,
USDD $13.7M, CIAN Yield Layer $12.6M. The full ledger accounts for all
758 protocols: 198 ranked, 144 set aside (bridge 43, liquid staking 43,
exchange 42, versioned 11, wrapped/staked 5), 416 live-token (they price
the model rather than being ranked). The verdict split moves with the farm
settings: at a $1,000 ticket the board has 2 FARM / 97 MARGINAL / 99 SKIP
rows, because the slice shrinks below the gas cost for almost every row —
the What-if panel on the dashboard shows the split at any settings.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

Reads the snapshot, writes `board.json`, `data.js`, `dashboard/`,
`screenshots/` and `dossier.json` to the output directory. Deterministic:
two runs write byte-identical outputs — the bootstrap uses a fixed seed,
the folds are assigned by a hash of the slug, and nothing depends on the
clock or on dictionary order. The dashboard (`dashboard/`) reads
only `data.js` — zero network requests — and recomputes each row's
implied value, the watchlist coverage, the ledger total and the checksum
in the browser; the footer shows PASS/FAIL.

## Files

- `lib/model.ts` — the whole model in one file: snapshot parsing, launch-value ladder,
  token-odds logistic, bootstrap ranges, farm economics, ledger, checksum.
  The value model is radar-8: Huber IRLS then ridge on [size, age, size2],
  fitted on the 71 clean+dated peers; the odds model is unchanged
  from radar-5.
- `main.ts` — entrypoint: reads the snapshot, writes the board, the
  dashboard data, copies `dashboard/` and `screenshots/`, builds the dossier.
  It refuses to write a board that fails any of the gate's shape checks.
- `dashboard/` — the page: the ranked board first (sortable/filterable,
  with OFF-LIST badges and a detail drawer that works out each row's value
  step by step), then KPI strip, integrity strip, protocol accounting,
  three evidence panels, a What-If panel that re-runs every verdict,
  a scatter of TVL against implied value, full ledger, live-token
  comparables, model & validation, and a note on what the board claims
  and what it doesn't. Every number is recomputed in the browser from
  data.js.
- `screenshots/` — board, detail view, filtered view (the first is the cover).
- `vendor/makefun-board.ts` — the kit's dossier builder, unchanged.

## Notes

- `change_7d` in the snapshot is in **percent** units (-8.22 means -8.22%);
  609 of 754 non-null values sit below -1, which no fraction can be.
  The model clamps it to [-50, 100] then divides by 100; the
  dashboard prints the percent as-is, without rescaling — multiplying by
  100 again would print -822% for a -8.22% move.
- The walk-forward odds test is AUC, not Brier: the late set's base rate is
  0.336 against the early set's 0.611, so a model fit on the early set is
  miscalibrated on the late set by construction and its Brier is worse than
  the late base rate no matter how well it ranks. AUC asks only whether
  the model ranks the later listings right, which is the honest test here.
- The walk-forward value test is a median of 19 late listings. A median
  of 19 jumps between near-identical models, so the walk-forward median
  is always reported next to the RMSE and the leave-one-out median, never alone.
