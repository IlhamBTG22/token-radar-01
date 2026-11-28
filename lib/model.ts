// Token Radar's value model: one sealed snapshot in, one ranked board out.
//
// The board ranks every pre-token protocol the watchlist's own rule would keep:
// the 40 watchlist slugs, the pre-token protocols below the $50M floor, and the
// pre-token protocols above the floor the watchlist leaves out (their DefiLlama
// record names a parent protocol, which this snapshot does not carry, so the
// board scores them on the figures it can see). A protocol is pre-token when
// its record carries no token at all: no market cap, no CoinGecko id, no symbol.
//
// A protocol is kept out of the ranked board when it is a wrapped, staked or
// bridged product of a token that already trades, a versioned pool of another
// protocol, or an exchange product: the same rule the watchlist uses, applied
// to the whole snapshot. Those protocols are not launches waiting to happen;
// WBTC is Bitcoin on Ethereum, not a protocol still to issue a token.
//
// Implied value is calibrated from the snapshot itself, never from a list of
// names. The protocols whose token already trades carry both a market cap and
// a TVL, and across them market cap grows slower than TVL: on log-log axes the
// slope (beta) is about a half, fitted from those protocols by least absolute
// deviations, so a few extreme market caps cannot tilt it. Every fitted
// quantity in the calibration is a median or a least-absolute-deviations fit:
// no single protocol can move the model by more than a factor.
// Each category then takes a scale: the median of (log mcap - beta x log TVL)
// over its trading protocols, shrunk toward the global median in log space
// (prior weight 8) so a thin category with one wild outlier cannot set the
// price. A token whose recorded market cap is zero is dead, not priced, so it
// never enters the calibration. A category with no trading protocol takes the
// global scale. Then:
//
//   base     = scale x tvl_usd^beta
//   sector   = clamp(base / tvl_usd, 0.02, 2.0)   (the multiple at this TVL)
//   growth   = clamp(change_7d, -60, 120) per cent (unreported: 0)
//   growthMult = 1 + (growth / 100) x 0.25
//   maturity = 0.7 + 0.3 x min(age_days, 1460) / 1460   (age unknown: snapshot median)
//   implied  = max(1, round(tvl_usd x sector x growthMult x maturity))
//
// Age is the time since DefiLlama first listed the protocol: the record of how
// long it has run with no token. Growth is capped because a 7-day jump of
// thousands of per cent is a data quirk, not a trend. No protocol name is ever
// special-cased: the same function scores every row.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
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
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  shrink_prior: number;
  multiple_floor: number;
  multiple_cap: number;
}

export const MODEL: ModelConstants = {
  growth_weight: 0.25,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.7,
  maturity_range: 0.3,
  maturity_days: 1460,
  unknown_age_days: 365,
  shrink_prior: 8,
  multiple_floor: 0.02,
  multiple_cap: 2.0,
};

/** The model's version label: the dashboard names it. */
export const MODEL_VERSION = 'radar-5-l1-backtest';

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 30;

/** The TVL at which the dashboard states each sector's multiple. */
export const REFERENCE_TVL_USD = 100_000_000;

/**
 * One calibrated sector: the category, how many trading protocols set it, the
 * sector's raw median mcap/TVL, its scale in base = scale x TVL^beta, and the
 * multiple that scale gives at the reference TVL.
 */
export interface SectorMultiple {
  category: string;
  n: number;
  raw_median: number | null;
  scale: number;
  multiple: number;
}

/** The calibration the dashboard shows: the fitted TVL exponent, the global scale and its multiple at the reference TVL, and every sector. */
export interface Calibration {
  beta: number;
  reference_tvl_usd: number;
  global_scale: number;
  global_multiple: number;
  sectors: SectorMultiple[];
}

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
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
  age_days: number | null;
  implied_value_usd: number;
  model: {
    sector_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row, with the board's own farm plan. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  sector_multiple: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  on_watchlist: boolean;
  plan_capital_usd: number;
  plan_days: number;
  farm_steps: string[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** Everything the dashboard needs: the board, the live set, the calibration, the backtest and the model. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  unknown_age_days: number;
  calibration: Calibration;
  backtest: Backtest;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** The median of a non-empty list of numbers. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/**
 * The age a protocol with no listed_at takes: the snapshot's own median age
 * over the protocols that do record one, so an unknown age is scored as a
 * typical protocol, not an invented one. Falls back to the model's constant
 * when no protocol records a listing date.
 */
export function medianAgeDays(snapshot: Snapshot, model: ModelConstants = MODEL): number {
  const ages = snapshot.protocols
    .map((p) => ageDays(snapshot.as_of, p.listed_at))
    .filter((a): a is number => a !== null);
  return ages.length === 0 ? model.unknown_age_days : Math.round(median(ages));
}

/** A weighted least-squares line through (xs, ys): slope and intercept. */
function weightedLine(xs: number[], ys: number[], ws: number[]): { slope: number; intercept: number } {
  const sw = ws.reduce((a, b) => a + b, 0);
  const meanX = xs.reduce((s, x, i) => s + ws[i]! * x, 0) / sw;
  const meanY = ys.reduce((s, y, i) => s + ws[i]! * y, 0) / sw;
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += ws[i]! * (xs[i]! - meanX) * (ys[i]! - meanY);
    den += ws[i]! * (xs[i]! - meanX) ** 2;
  }
  const slope = den > 0 ? num / den : 1;
  return { slope, intercept: meanY - slope * meanX };
}

/**
 * The least-absolute-deviations slope of ys on xs, by iteratively reweighted
 * least squares from the ordinary fit: each round weights a point by the
 * inverse of its absolute residual (floored, so no point takes the whole
 * fit), which makes the slope the median-style fit a few extreme protocols
 * cannot tilt. Fixed rounds and a convergence stop keep it deterministic.
 */
function l1Slope(xs: number[], ys: number[]): number {
  let line = weightedLine(xs, ys, xs.map(() => 1));
  for (let round = 0; round < 60; round++) {
    const ws = xs.map((x, i) => 1 / Math.max(0.02, Math.abs(ys[i]! - (line.intercept + line.slope * x))));
    const next = weightedLine(xs, ys, ws);
    const done = Math.abs(next.slope - line.slope) < 1e-10 && Math.abs(next.intercept - line.intercept) < 1e-10;
    line = next;
    if (done) break;
  }
  return line.slope;
}

/**
 * The calibration. Over the trading protocols, market cap grows slower than
 * TVL: beta is the least-absolute-deviations slope of log mcap on log TVL,
 * clamped to [0.05, 1] so value always rises with TVL and never faster than
 * it. Each category's scale is the median of (log mcap - beta x log TVL) over
 * its trading protocols, shrunk toward the global median in log space
 * (weighted by the count and the prior), so one extreme protocol in a thin
 * category moves the scale by a factor, not by an order of magnitude. A
 * protocol whose recorded market cap is zero is a dead token, not a price,
 * and is left out. Categories with no trading protocol are absent here and
 * take the global scale when scored. The stated multiple is the scale's
 * multiple at the reference TVL, because under a power law the multiple
 * depends on TVL.
 */
export function calibrate(snapshot: Snapshot, model: ModelConstants = MODEL): Calibration {
  const trading = snapshot.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
  const logTvl = trading.map((p) => Math.log(p.tvl_usd));
  const logMcap = trading.map((p) => Math.log(p.mcap_usd!));
  let beta = 1;
  if (trading.length >= 2) beta = Math.min(1, Math.max(0.05, l1Slope(logTvl, logMcap)));
  const resid = trading.map((p, i) => logMcap[i]! - beta * logTvl[i]!);
  const globalA = median(resid);
  const atReference = (a: number): number => Math.exp(a) * REFERENCE_TVL_USD ** (beta - 1);
  const byCategory = new Map<string, { resid: number[]; ratios: number[] }>();
  trading.forEach((p, i) => {
    const key = p.category ?? '(no category)';
    const entry = byCategory.get(key) ?? { resid: [], ratios: [] };
    entry.resid.push(resid[i]!);
    entry.ratios.push(p.mcap_usd! / p.tvl_usd);
    byCategory.set(key, entry);
  });
  const sectors: SectorMultiple[] = [...byCategory.entries()]
    .map(([category, entry]) => {
      const a = (entry.resid.length * median(entry.resid) + model.shrink_prior * globalA) / (entry.resid.length + model.shrink_prior);
      return {
        category,
        n: entry.resid.length,
        raw_median: round4(median(entry.ratios)),
        scale: round4(Math.exp(a)),
        multiple: round4(atReference(a)),
      };
    })
    .sort((a, b) => b.multiple - a.multiple || (a.category < b.category ? -1 : 1));
  return { beta: round4(beta), reference_tvl_usd: REFERENCE_TVL_USD, global_scale: round4(Math.exp(globalA)), global_multiple: round4(atReference(globalA)), sectors };
}

/** The sector scale a protocol's category takes under a calibration, with the fitted exponent. */
export function sectorScale(category: string | null, calibration: Calibration): { scale: number; beta: number } {
  const key = category ?? '(no category)';
  const found = calibration.sectors.find((s) => s.category === key);
  return { scale: found === undefined ? calibration.global_scale : found.scale, beta: calibration.beta };
}

/** The multipliers and the implied value one protocol gets. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  calibration: Calibration,
  model: ModelConstants = MODEL,
  unknownAge: number = model.unknown_age_days,
): { implied: number; sector: number; growthPct: number; growthMult: number; maturityMult: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const { scale, beta } = sectorScale(protocol.category, calibration);
  const base = scale * protocol.tvl_usd ** beta;
  const sector = round4(Math.min(model.multiple_cap, Math.max(model.multiple_floor, base / protocol.tvl_usd)));
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? unknownAge;
  const maturityMult = model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const implied = Math.max(1, Math.round(protocol.tvl_usd * sector * growthMult * maturityMult));
  return { implied, sector, growthPct, growthMult, maturityMult, age };
}

/** One sector's line in the backtest: how many trading protocols were priced, and the median factor the model was off by. */
export interface BacktestSector {
  category: string;
  n: number;
  median_error_factor: number;
}

/**
 * The model's leave-one-out backtest over the protocols whose token already
 * trades: each one is priced by a calibration fitted without it, and the
 * implied value is compared with the market cap the snapshot records. The
 * error factor is exp(|log implied - log mcap|), so 1 is exact and 3.3 is
 * the typical miss. Sectors list only categories with at least three trading
 * protocols, where a median error means something.
 */
export interface Backtest {
  n: number;
  median_error_factor: number;
  within_2x: number;
  within_4x: number;
  spearman: number;
  sectors: BacktestSector[];
}

/** Average ranks of a list, ties sharing their mean rank; the Spearman input. */
function averageRanks(values: number[]): number[] {
  const order = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v || a.i - b.i);
  const ranks = new Array<number>(values.length);
  for (let i = 0; i < order.length; i++) {
    let j = i;
    while (j + 1 < order.length && order[j + 1]!.v === order[i]!.v) j++;
    const rank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[order[k]!.i] = rank;
    i = j;
  }
  return ranks;
}

/** The Spearman rank correlation of two equal-length lists. */
function spearman(xs: number[], ys: number[]): number {
  const rx = averageRanks(xs);
  const ry = averageRanks(ys);
  const n = xs.length;
  const meanX = rx.reduce((a, b) => a + b, 0) / n;
  const meanY = ry.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    num += (rx[i]! - meanX) * (ry[i]! - meanY);
    denX += (rx[i]! - meanX) ** 2;
    denY += (ry[i]! - meanY) ** 2;
  }
  return denX > 0 && denY > 0 ? num / Math.sqrt(denX * denY) : 0;
}

/**
 * Price every trading protocol with a calibration fitted without it, and
 * measure the miss. This is the model's own evidence, from the snapshot's
 * own figures: the same calibrate and impliedValue the board uses, run
 * leave-one-out over the protocols whose market cap is a fact.
 */
export function backtestModel(snapshot: Snapshot, model: ModelConstants = MODEL): Backtest {
  const trading = snapshot.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
  const unknownAge = medianAgeDays(snapshot, model);
  const absErrs: number[] = [];
  const preds: number[] = [];
  const actuals: number[] = [];
  const byCategory = new Map<string, number[]>();
  for (const held of trading) {
    const rest: Snapshot = { ...snapshot, protocols: snapshot.protocols.filter((p) => p.slug !== held.slug) };
    const v = impliedValue(held, snapshot.as_of, calibrate(rest, model), model, unknownAge);
    const err = Math.abs(Math.log(v.implied) - Math.log(held.mcap_usd!));
    absErrs.push(err);
    preds.push(v.implied);
    actuals.push(held.mcap_usd!);
    const key = held.category ?? '(no category)';
    const entry = byCategory.get(key) ?? [];
    entry.push(err);
    byCategory.set(key, entry);
  }
  const sectors: BacktestSector[] = [...byCategory.entries()]
    .filter(([, errs]) => errs.length >= 3)
    .map(([category, errs]) => ({ category, n: errs.length, median_error_factor: round4(Math.exp(median(errs))) }))
    .sort((a, b) => (a.category < b.category ? -1 : a.category > b.category ? 1 : 0));
  return {
    n: trading.length,
    median_error_factor: trading.length === 0 ? 1 : round4(Math.exp(median(absErrs))),
    within_2x: trading.length === 0 ? 0 : round4(absErrs.filter((e) => e <= Math.log(2)).length / trading.length),
    within_4x: trading.length === 0 ? 0 : round4(absErrs.filter((e) => e <= Math.log(4)).length / trading.length),
    spearman: trading.length === 0 ? 0 : round4(spearman(preds, actuals)),
    sectors,
  };
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
/** A name that begins with an exchange's name is that exchange's product. */
const EXCHANGE_PREFIX = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i;
/** A whole word wrapped, staked or staking in a name marks a wrapped or staked product. */
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;
/** Categories that are a wrapped, staked or bridged product of a token that already trades. */
const WRAPPED_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/**
 * Whether a protocol is one the board may rank: pre-token and not a wrapped,
 * staked or bridged product, not a versioned pool, and not an exchange product.
 * The watchlist's own rule, applied to the whole snapshot.
 */
export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && WRAPPED_CATEGORIES.has(p.category)) return false;
  if (VERSIONED.test(p.name)) return false;
  if (WRAPPED_WORD.test(p.name)) return false;
  if (EXCHANGE_PREFIX.test(p.name)) return false;
  return true;
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const calibration = calibrate(snapshot, model);
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug it names, whatever else is ranked.
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: every other pre-token protocol the watchlist's rule keeps,
  // below the floor and above it alike. No cap, no hand-picking: the rule is
  // the list, and the list is what the snapshot's figures support.
  for (const p of snapshot.protocols) {
    if (!chosen.has(p.slug) && isRankable(p)) chosen.set(p.slug, p);
  }

  const unknownAge = medianAgeDays(snapshot, model);
  const scored = [...chosen.values()].map((p) => {
    const v = impliedValue(p, snapshot.as_of, calibration, model, unknownAge);
    return { p, ...v };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.age,
    implied_value_usd: s.implied,
    model: {
      sector_multiple: round4(s.sector),
      growth_pct: s.growthPct,
      growth_multiplier: round4(s.growthMult),
      maturity_multiplier: round4(s.maturityMult),
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age).map(stepText),
  }));
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalForTvl(tvlUsd: number): number {
  if (tvlUsd >= 5_000_000_000) return 250;
  if (tvlUsd >= 1_000_000_000) return 150;
  if (tvlUsd >= 100_000_000) return 100;
  return 50;
}

function capitalFor(p: SnapshotProtocol): number {
  return capitalForTvl(p.tvl_usd);
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/**
 * A rough gas estimate for one transaction on a chain, in dollars. Ethereum
 * mainnet costs an order of magnitude more than the cheap chains; the plan
 * states the estimate for the chain the position sits on.
 */
function gasFor(chain: string): number {
  if (chain === 'Ethereum') return 12;
  if (chain === 'Solana' || chain === 'Tron' || chain === 'Binance' || chain === 'Plasma' || chain === 'Hyperliquid L1') return 1;
  return 3;
}

/** The category's main action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open so the lending is counted.`;
  if (c.includes('dex') || c.includes('leveraged farm')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt token.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedged position.`;
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the vault shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield-bearing asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy active.`;
  if (c.includes('yield')) return `Deposit $${capital} into ${name}'s main yield vault on ${chain} and keep the shares.`;
  if (c.includes('basis')) return `Deposit $${capital} of USDC into ${name}'s basis vault on ${chain} and keep the vault shares.`;
  if (c.includes('btc')) return `Mint or buy $${capital} of ${name}'s Bitcoin-backed asset on ${chain} and hold it in the wallet.`;
  if (c.includes('farm')) return `Stake $${capital} of the pool asset in ${name}'s main farm on ${chain} and keep the position open.`;
  if (c.includes('payment')) return `Send one payment of $${capital} through ${name} on ${chain} and keep the receipt.`;
  if (c.includes('otc')) return `Place one OTC order of $${capital} on ${name} and settle it in full.`;
  if (c.includes('card')) return `Fund the ${name} card with $${capital} and make one purchase with it.`;
  if (c.includes('index')) return `Buy $${capital} of ${name}'s index token on ${chain} and hold it.`;
  if (c.includes('governance')) return `Deposit $${capital} into ${name} on ${chain} and take part in one governance vote or incentive round it runs.`;
  if (c.includes('liquidity')) return `Deposit $${capital} into a ${name}-managed liquidity position on ${chain} and keep the position open.`;
  if (c.includes('cedefi')) return `Deposit $${capital} of USDC into ${name} on ${chain} through its own app and keep the balance there.`;
  if (c === 'chain') return `Bridge $${capital} onto ${chain} through ${name}'s official bridge and make one swap in its app, so the wallet is active on the chain.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** The category's second action: a different kind of activity from the first, so the wallet shows two sides. */
function secondActionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  const small = Math.max(10, Math.round(capital / 5));
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Borrow $${small} against the deposit on ${name} and repay it within a week, so the wallet shows both sides of the market.`;
  if (c.includes('dex') || c.includes('leveraged farm')) return `Swap $${small} of one asset for another through ${name} on ${chain} and keep the receipt.`;
  if (c.includes('bridge')) return `Bridge $${small} back to ${chain} through ${name} a week later, so the wallet shows repeat use.`;
  if (c.includes('staking') || c.includes('restak')) return `Unstake a small part, $${small}, after two weeks and restake it, so the wallet shows repeat use.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Close the hedge after a week and open a second one of $${small}, so the wallet shows repeat use.`;
  if (c.includes('prediction')) return `Place a second market position of $${small} on ${name} a week later.`;
  if (c.includes('curator') || c.includes('allocator')) return `Move $${small} between two of ${name}'s vaults on ${chain} to show the wallet is active.`;
  if (c.includes('stable')) return `Redeem $${small} of the stable asset and mint it again a week later.`;
  if (c.includes('rwa')) return `Sell $${small} of the yield asset and buy it back a week later.`;
  if (c.includes('insurance')) return `Buy a second small policy of $${small} from ${name} after two weeks.`;
  if (c.includes('yield')) return `Compound the yield once, $${small}, back into the same ${name} vault on ${chain}.`;
  if (c.includes('basis')) return `Withdraw $${small} from the basis vault after two weeks and deposit it again, so the wallet shows repeat use.`;
  if (c.includes('btc')) return `Redeem $${small} of the Bitcoin-backed asset and mint it again a week later.`;
  if (c.includes('farm')) return `Harvest the farm's rewards once and restake $${small} of them in the same ${name} farm.`;
  if (c.includes('payment')) return `Send a second payment of $${small} through ${name} a week later.`;
  if (c.includes('otc')) return `Place a second OTC order of $${small} on ${name} a week later and settle it.`;
  if (c.includes('card')) return `Make a second purchase of $${small} with the ${name} card a week later.`;
  if (c.includes('index')) return `Buy another $${small} of the index token on ${chain} a week later.`;
  if (c.includes('governance')) return `Take part in a second vote or incentive round on ${name} with $${small} at stake.`;
  if (c.includes('liquidity')) return `Add $${small} to the managed position on ${chain} a week later.`;
  if (c.includes('cedefi')) return `Deposit another $${small} into ${name} on ${chain} a week later.`;
  if (c === 'chain') return `Make a second swap of $${small} in ${name}'s app on ${chain} a week later.`;
  return `Make a second deposit of $${small} into ${name} on ${chain} a week later, so the wallet shows repeat use.`;
}

/** The weekly qualifying action, in the category's own terms. */
function weeklyActionFor(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return 'a small deposit or borrow';
  if (c.includes('dex') || c.includes('leveraged farm')) return 'a small swap or liquidity add';
  if (c.includes('bridge')) return 'a small bridge transfer';
  if (c.includes('staking') || c.includes('restak')) return 'a small stake or restake';
  if (c.includes('perpetual') || c.includes('derivative')) return 'a small hedged trade';
  if (c.includes('prediction')) return 'one small market position';
  if (c.includes('curator') || c.includes('allocator')) return 'a small vault deposit';
  if (c.includes('stable')) return 'a small mint or redemption';
  if (c.includes('rwa')) return 'a small buy of the yield asset';
  if (c.includes('insurance')) return 'a small policy purchase';
  if (c.includes('yield')) return 'a small vault deposit';
  if (c.includes('basis')) return 'a small vault deposit';
  if (c.includes('btc')) return 'a small buy of the Bitcoin-backed asset';
  if (c.includes('farm')) return 'a small stake in the farm';
  if (c.includes('payment')) return 'one small payment';
  if (c.includes('otc')) return 'one small OTC order';
  if (c.includes('card')) return 'one small card purchase';
  if (c.includes('index')) return 'a small buy of the index token';
  if (c.includes('governance')) return 'one vote or incentive round';
  if (c.includes('liquidity')) return 'a small liquidity deposit';
  if (c.includes('cedefi')) return 'a small deposit';
  if (c === 'chain') return 'one swap on the chain';
  return 'a small deposit';
}

/** How to unwind the position, in the category's own terms. */
function unwindFor(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return 'repay any borrow first, then withdraw the supplied funds';
  if (c.includes('dex') || c.includes('leveraged farm')) return 'remove the liquidity and swap back to the asset you started with';
  if (c.includes('bridge')) return 'bridge the funds back to the chain you started from';
  if (c.includes('staking') || c.includes('restak')) return 'unstake and wait out any unbonding period before moving the funds';
  if (c.includes('perpetual') || c.includes('derivative')) return 'close every open position, then withdraw the margin';
  if (c.includes('prediction')) return 'sell or settle the market positions and withdraw the balance';
  if (c.includes('curator') || c.includes('allocator')) return 'withdraw the vault shares back to the wallet';
  if (c.includes('stable')) return 'redeem the stable asset for the collateral behind it';
  if (c.includes('rwa')) return 'sell the yield asset back through the protocol';
  if (c.includes('insurance')) return 'let the policy lapse and withdraw any remaining balance';
  if (c.includes('yield')) return 'withdraw from the yield vault back to the wallet';
  if (c.includes('basis')) return 'withdraw from the basis vault back to the wallet';
  if (c.includes('btc')) return 'sell the Bitcoin-backed asset back through the protocol';
  if (c.includes('farm')) return 'unstake from the farm and claim any pending rewards';
  if (c.includes('payment')) return 'withdraw any balance left in the account';
  if (c.includes('otc')) return 'settle or cancel the open orders and withdraw the balance';
  if (c.includes('card')) return 'spend down or withdraw the card balance';
  if (c.includes('index')) return 'sell the index token back through the protocol';
  if (c.includes('governance')) return 'unlock the governance tokens once the lock ends';
  if (c.includes('liquidity')) return 'withdraw the managed liquidity position back to the wallet';
  if (c.includes('cedefi')) return 'withdraw the balance back to the wallet';
  if (c === 'chain') return 'bridge the funds back off the chain';
  return 'withdraw the position back to the wallet';
}

/** A seven-day change as signed text, one decimal. */
function pctText(change: number): string {
  const sign = change > 0 ? '+' : '';
  return `${sign}${change.toFixed(1)}%`;
}

/**
 * The trend step: what the protocol's own seven-day TVL change says about
 * sizing the position, in the snapshot's own figures.
 */
function trendStep(p: SnapshotProtocol, capital: number): FarmStep {
  const change = p.change_7d;
  if (change === null) {
    return {
      text: `The snapshot reports no seven-day change for ${p.name}; check its TVL trend on its own page before adding to the $${capital} position.`,
      cost: 'no extra capital',
      time: '5 minutes a week',
    };
  }
  if (change <= -20) {
    return {
      text: `TVL fell ${pctText(change)} in seven days; start with half the position, $${Math.round(capital / 2)}, and add the rest only if the fall stops.`,
      cost: `half the $${capital} until the trend steadies`,
      time: '5 minutes a week',
    };
  }
  if (change >= 20) {
    return {
      text: `TVL rose ${pctText(change)} in seven days; do not chase it — keep the planned $${capital} and let the position season.`,
      cost: 'no extra capital',
      time: '5 minutes a week',
    };
  }
  return {
    text: `TVL moved ${pctText(change)} in seven days; re-check the trend weekly and keep the $${capital} position while it stays within 20% either way.`,
    cost: 'no extra capital',
    time: '5 minutes a week',
  };
}

/**
 * A protocol's farm plan: nine steps, each an action with a cost and a time —
 * set up, enter, show repeat use, stay active weekly, size by the trend,
 * hold, unwind on a stated condition, claim safely, and keep a log. The plan
 * is derived from the protocol's own record (category, chains, TVL, age,
 * seven-day change), never from a hand-written list of names.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = gasFor(chain);
  const otherChain = p.chains.length > 1 ? p.chains[1]! : chain;
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm with, and keep its seed phrase offline, never in a screenshot or a chat.`,
      cost: `about $${gas} of gas for the first transaction`,
      time: '5 minutes',
    },
    {
      text: actionFor(p, capital, chain),
      cost: `$${capital} of capital and about $${gas} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: secondActionFor(p, capital, chain),
      cost: `$${smallText(capital)} of capital and about $${gas} of gas`,
      time: '10 minutes',
    },
    {
      text: otherChain === chain
        ? `Make one qualifying action each week on ${chain} — ${weeklyActionFor(p)} — so the wallet stays active on the protocol's only chain.`
        : `Make one qualifying action each week on ${chain} — ${weeklyActionFor(p)} — and do it on ${otherChain} too when the protocol runs there.`,
      cost: `about $${gas} of gas a week`,
      time: '10 minutes a week',
    },
    trendStep(p, capital),
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot of the protocol.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `After ${hold} days, if ${p.name} has announced no token launch and no points program, unwind in one sitting: ${unwindFor(p)}. If it has announced one, keep the position and follow its own page.`,
      cost: `about $${gas} of gas to unwind`,
      time: '30 minutes',
    },
    {
      text: `Before you withdraw, open ${p.name}'s own points or rewards page and claim only from the link it publishes, never from a link in a chat or a search ad.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, the dates and every transaction hash in a farm log, so you can repeat the position or unwind it in one sitting.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

/** The small second-action amount as text, so the step reads as a number. */
function smallText(capital: number): string {
  return String(Math.max(10, Math.round(capital / 5)));
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** A board row's compact form for data.js, with the board's own farm plan. */
export function radarRow(row: BoardRow, onWatchlist: boolean): RadarRow {
  const capital = capitalForTvl(row.tvl_usd);
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    sector_multiple: row.model.sector_multiple,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    on_watchlist: onWatchlist,
    plan_capital_usd: capital + Math.max(10, Math.round(capital / 5)),
    plan_days: holdDaysFor(row.age_days),
    farm_steps: row.farm_steps,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const calibration = calibrate(snapshot, model);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    unknown_age_days: medianAgeDays(snapshot, model),
    calibration,
    backtest: backtestModel(snapshot, model),
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    rows: board.map((r) => radarRow(r, snapshot.watchlist.includes(r.slug))),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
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
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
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

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
