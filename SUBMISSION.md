# BriefReady: Round 2 submission notes
Check every line against the deployed app before you send it.

- Working project link: [add]
- Source repository: [add]
- Your role and the part you built (in your own words): [add]

## Completed features
- Paste a request and get Confirmed, Unclear and Missing points
- Original wording quoted and checked by code
- Editable points, brief, deliverables checklist and client questions, with copy
- Questions ordered by priority
- Client reply check with visible changes and contradiction handling
- Five dependency rules

## Technology and implementation
React, Tailwind CSS, Vite. One Node.js serverless function on Vercel. Gemini 3.5 Flash-Lite with a JSON response schema, one retry on invalid output, 25 s timeout. Quote, hedge, negation and number checks and the dependency rules are plain JavaScript with automated tests. The app stores no prompts.

## Changes from the Round 1 plan
- All three planned improvements were started in Round 2 in basic form.
- Added a check that rejects numbers absent from the quoted text.
- Added manual status changes so the user has the final say.
- Not yet done: the 30-request accuracy test and user tests. No results are claimed.

## Three major improvements for Round 3
1. Export and resume: save a project as a file, reopen it for the next client reply, and keep a version history of what changed.
2. Scope-change tracker: after approval, compare a new message with the approved brief and produce a change request listing added, removed and altered items.
3. Client review mode: a shareable link where the client answers the open questions directly and the answers flow into the ledger.

## AI disclosure
ChatGPT: brainstorming, writing and layout of the proposal. Claude (Anthropic): wrote the application code, tests and first draft of these notes. Google Gemini: extraction inside the product.
