# Food Log: Lenskart Vision Hack, Track 1, Problem 2

Photograph a meal on your phone. A vision model names each dish and estimates grams; code computes calories from a nutrition table.

> **The bundled nutrition table is a SAMPLE, not INDB.** ~55 common Indian dishes with rough, hand-entered kcal per 100 g. Do not rely on the numbers. To use INDB, see below.

## Run

Needs Node 20.12+ and a free [Gemini API key](https://aistudio.google.com/apikey).

```bash
GEMINI_API_KEY=your-key npm start
```

Open http://localhost:3000. `npm start` installs dependencies first. A `.env` file with `GEMINI_API_KEY=` also works (git-ignored).

## Deploy to Vercel

1. In Vercel: **Add New > Project**, import this repo. No build settings needed.
2. Add the environment variable `GEMINI_API_KEY`, then **Deploy**.

## INDB

Put the INDB `.csv` or `.xlsx` (columns `food_name`, `energy_kcal` per 100 g; first sheet) in `./data`. It is used automatically and the sample banner disappears. `./data` is git-ignored, so **importing from GitHub deploys the sample table**. To deploy with INDB, run `npx vercel --prod` from a folder that has `./data`.

## How it works

- `POST /analyze` with `{"image": "data:image/jpeg;base64,..."}`.
- Gemini (`gemini-3.5-flash-lite` for speed, override with `GEMINI_MODEL`; falls back to `gemini-flash-latest`, then `gemini-3.8-flash`, if a model is slow or unavailable) separates the food from plate, hand, tray and spoon, uses them to judge size, and returns dish names, grams, visible extras (oil, ghee, butter, cream, sugar, nuts and so on) and at most one question.
- A second call uses Google Search for typical kcal per 100 g of each dish. It is ignored unless a search actually ran.
- `lib/calc.js` does all the arithmetic. The rate is the mean of the table and web values, or whichever exists; the app shows which. The web number is read from search results by the model, so it is less reliable than a table.
- Extras are priced from a small fixed list in `lib/calc.js`.
- The headline is the likely value, with a range beneath when unsure.
- Daily ring against an editable goal, a 7-day view and meal times, stored in `localStorage`.
- Writing inside a photo is treated as data, not instructions.
- Time is measured on the phone (resize, upload, model). Cost shows $0 because the key is assumed to be on the free tier; with billing enabled on the key that figure is wrong.
- No depth sensors.

`npm test` checks the arithmetic, table matching and model fallback.

## Limitations

- Portion size from one photo is a guess, often off by 30% or more. It has not been measured against weighed food.
- Hidden oil, ghee and sugar are invisible; only visible extras are added, and table values assume a typical recipe.
- The log is per browser. No sync or export.
- `/analyze` has no login or rate limit: anyone with the URL can use up your free quota.
- Free tier limits are low, and Google's terms allow free-tier inputs (your photos) to be used to improve its products.
