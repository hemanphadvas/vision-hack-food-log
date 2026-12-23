// All calorie arithmetic lives here.
import { findFood } from './foods.js';

const MIN_SPREAD = { high: 0.05, medium: 0.15, low: 0.3 };
const round = (n) => Math.round(n / 5) * 5;

// kcal per 100 g for calorie-dense things added on top of a dish. Rough sample values.
export const EXTRAS = {
  oil: 900, ghee: 900, butter: 720, cream: 345, cheese: 400, mayonnaise: 680,
  sugar: 400, syrup: 300, nuts: 600, 'fried onions': 450,
};

function weigh(item, extraSpread = 0) {
  const likely = Math.max(0, Number(item.grams_likely) || 0);
  const spread = Math.max(MIN_SPREAD[item.confidence] ?? 0.3, extraSpread);
  return {
    grams: Math.round(likely),
    gramsLow: Math.round(Math.min(Number(item.grams_low) || likely, likely * (1 - spread))),
    gramsHigh: Math.round(Math.max(Number(item.grams_high) || likely, likely * (1 + spread))),
  };
}

const energy = (w, per100) => ({ low: round((w.gramsLow * per100) / 100), likely: round((w.grams * per100) / 100), high: round((w.gramsHigh * per100) / 100) });

export const webKey = (name) => String(name).trim().toLowerCase();

// The rate used is the mean of the table value and the web value, or whichever one exists.
export function priceDish(dish, foods, web = {}) {
  const match = findFood(foods, [dish.name, ...(dish.aliases || [])]);
  const webPer = web[webKey(dish.name)] ?? null;
  const w = weigh(dish, match && !match.exact ? 0.2 : 0);
  const rates = [match?.food.kcal_per_100g, webPer].filter((r) => r > 0);
  const out = { name: dish.name, confidence: dish.confidence, ...w, matched: match?.food.name ?? null, exact: match?.exact ?? false, tablePer100g: match?.food.kcal_per_100g ?? null, webPer100g: webPer, kcalPer100g: null, kcal: null };
  if (!rates.length) return out;
  out.kcalPer100g = Math.round(rates.reduce((a, b) => a + b, 0) / rates.length);
  out.kcal = energy(w, out.kcalPer100g);
  return out;
}

export function priceExtra(extra) {
  const per100 = EXTRAS[extra.type];
  const w = weigh(extra);
  if (!per100 || !w.grams) return null;
  return { type: extra.type, level: extra.level, on: extra.on, ...w, kcalPer100g: per100, kcal: energy(w, per100) };
}

export function buildMeal(seen, foods, web = {}) {
  if (!seen.is_food || !seen.dishes?.length) return { isFood: false };
  const dishes = seen.dishes.map((d) => priceDish(d, foods, web));
  const extras = (seen.extras || []).map(priceExtra).filter(Boolean);
  let question = null;
  const q = seen.question;
  if (q && dishes[q.dish_index] && q.options?.length >= 2) {
    question = {
      text: q.text,
      dishIndex: q.dish_index,
      // An answer fixes the portion, so it is treated as high confidence.
      options: q.options.slice(0, 4).map((o) => ({
        label: o.label,
        dish: priceDish({ name: o.name, aliases: o.aliases, grams_low: o.grams, grams_likely: o.grams, grams_high: o.grams, confidence: 'high' }, foods, web),
      })),
    };
  }
  return { isFood: true, dishes, extras, scale: seen.scale_reference || '', question };
}
