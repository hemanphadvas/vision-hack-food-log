import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildMeal, priceDish } from '../lib/calc.js';
import { findFood, fromRows, parseCsv } from '../lib/foods.js';

const foods = JSON.parse(readFileSync('lib/sample-foods.json', 'utf8'));
const dish = (name, grams, confidence = 'high') => ({ name, aliases: [], grams_low: grams, grams_likely: grams, grams_high: grams, confidence });

test('calories come from the table', () => {
  assert.equal(priceDish(dish('steamed white rice', 200), foods).kcal.likely, 260);
});
test('rate is the mean of table and web', () => {
  const d = priceDish(dish('steamed white rice', 200), foods, { 'steamed white rice': 150 });
  assert.equal(d.kcalPer100g, 140);
  assert.equal(d.kcal.likely, 280);
});
test('visible extras are priced in code', () => {
  const meal = buildMeal({ is_food: true, dishes: [dish('roti', 40)], extras: [{ type: 'butter', on: 'roti', level: 'light', grams_low: 10, grams_likely: 10, grams_high: 10, confidence: 'high' }] }, foods);
  assert.equal(meal.extras[0].kcal.likely, 70);
});
test('unsure portions give a range', () => {
  const k = priceDish(dish('dal', 200, 'low'), foods).kcal;
  assert.ok(k.low < k.likely && k.likely < k.high);
});
test('unknown dishes are not guessed', () => {
  assert.equal(priceDish(dish('sushi platter', 200), foods).kcal, null);
});
test('not food', () => {
  assert.deepEqual(buildMeal({ is_food: false, dishes: [], question: null }, foods), { isFood: false });
});
test('reads INDB-style CSV and names', () => {
  const indb = fromRows(parseCsv('food_code,food_name,energy_kcal\n1,"Chapati/Roti",202.4\n2,Hot tea (Garam Chai),16\n'));
  assert.equal(findFood(indb, ['roti']).food.kcal_per_100g, 202.4);
  assert.equal(findFood(indb, ['garam chai']).food.kcal_per_100g, 16);
});
