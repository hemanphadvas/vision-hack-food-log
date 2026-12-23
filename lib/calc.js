// All calorie arithmetic lives here. The model never supplies a calorie number.
import { findFood } from './foods.js';

const MIN_SPREAD = { high: 0.05, medium: 0.15, low: 0.3 };
const round = (n) => Math.round(n / 5) * 5;

export function priceDish(dish, foods) {
  const match = findFood(foods, [dish.name, ...(dish.aliases || [])]);
  const likely = Math.max(0, Number(dish.grams_likely) || 0);
  let spread = MIN_SPREAD[dish.confidence] ?? 0.3;
  if (match && !match.exact) spread = Math.max(spread, 0.2);
  const gramsLow = Math.round(Math.min(Number(dish.grams_low) || likely, likely * (1 - spread)));
  const gramsHigh = Math.round(Math.max(Number(dish.grams_high) || likely, likely * (1 + spread)));
  const out = { name: dish.name, grams: Math.round(likely), gramsLow, gramsHigh, matched: null, kcal: null };
  if (!match) return out;
  const per = match.food.kcal_per_100g / 100;
  out.matched = match.food.name;
  out.exact = match.exact;
  out.kcalPer100g = match.food.kcal_per_100g;
  out.kcal = { low: round(gramsLow * per), likely: round(likely * per), high: round(gramsHigh * per) };
  return out;
}

export function buildMeal(seen, foods) {
  if (!seen.is_food || !seen.dishes?.length) return { isFood: false };
  const dishes = seen.dishes.map((d) => priceDish(d, foods));
  let question = null;
  const q = seen.question;
  if (q && dishes[q.dish_index] && q.options?.length >= 2) {
    question = {
      text: q.text,
      dishIndex: q.dish_index,
      // An answer fixes the portion, so it is treated as high confidence.
      options: q.options.slice(0, 4).map((o) => ({
        label: o.label,
        dish: priceDish({ name: o.name, aliases: o.aliases, grams_low: o.grams, grams_likely: o.grams, grams_high: o.grams, confidence: 'high' }, foods),
      })),
    };
  }
  return { isFood: true, dishes, question };
}
