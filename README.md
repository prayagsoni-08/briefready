# BriefReady

Turns a vague website request into a reviewed, editable brief. The model proposes; code checks every quote.

## Run locally
1. Install Node 22 or newer.
2. `npm install`
3. Get a free key at https://aistudio.google.com/apikey
4. Copy `.env.example` to `.env` and put the key in it. Never commit `.env`.
5. `npm run dev`, then open the printed address.

`npm test` runs the logic tests.

## Deploy on Vercel
1. Push this folder to a public GitHub repository.
2. In Vercel: Add New > Project > import the repository (framework: Vite).
3. Add the environment variable `GEMINI_API_KEY`, then Deploy.
4. Rate limit: in the project's Firewall, add a rule for path `/api/extract`, 5 requests per 60 s per IP, action 429.
5. Open the link in a private window and create a brief.

## How checks work (`lib/core.js`)
- A quote must appear word for word in the client's text.
- Hedged or negated wording, or a number not in the quote, stays Unclear.
- Five dependency rules add blocking questions: prescriptions, delivery area, payment, user roles, stock data.
- A contradicting reply keeps both quotes until the user chooses.

## Limits
English website requests only, 8,000 characters. The checks confirm that words exist, not that they were understood correctly. Gemini free-tier input may be used by Google: use test data only.
