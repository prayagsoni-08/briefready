<div align="center">

# BriefReady

### From vague requests to clear, evidence-backed project briefs.

**CodePulse 48 — Round 2 Working Prototype**  
Built by **realAi · Prayag Soni · IIIT Delhi**

[**Open the live prototype →**](https://briefready-indol-ten.vercel.app/)

![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?style=flat-square&logo=vercel)
![Tests](https://img.shields.io/badge/Unit_tests-9%2F9_passing-15803D?style=flat-square)

</div>

---

## The problem

"Build a modern website quickly."

That sounds like a project request, but it leaves the pages, features, content owner, deadline, and acceptance criteria unsettled. Freelancers and small teams should not have to guess what the client means before committing to the work.

BriefReady turns **one pasted website request** into a practical review process. Instead of generating a polished but potentially misleading brief, it separates evidence from unanswered questions and keeps the human reviewer in control.

## Try it in under a minute

1. Open [BriefReady](https://briefready-indol-ten.vercel.app/) — no sign-in required.
2. Select **Try an example** to load a synthetic medical-shop request, then **Create brief**.
3. Review the **Confirmed**, **Unclear**, and **Missing** requirements alongside their original wording.
4. Edit and copy the project brief, deliverables checklist, and priority client questions.
5. Paste a synthetic follow-up such as:

   > Actually, pickup only, no delivery. The budget is INR 10,000.

   In the successful live test, the fulfilment item became **Unclear** and the budget became **Confirmed**. Choose which fulfilment answer to keep, then see the revised outputs.

The exact extracted items and counts may vary with the model's response.

## What makes it different?

| Status | How BriefReady treats it |
| :--- | :--- |
| 🟢 **Confirmed** | A stated requirement with supporting source evidence, subject to the review checks and user approval. |
| 🟡 **Unclear** | Ambiguous, hedged, negated, unsupported or contradictory wording that needs clarification. |
| 🔴 **Missing** | An important decision that has not been established. |

| Improvement | What is already implemented |
| :--- | :--- |
| **Adaptive discovery** | Prioritises up to five open questions using unresolved status, blockers and conflicts. |
| **Dependency mapping** | Five deterministic rules flag decisions that block related work: prescriptions, delivery area, payments, roles and stock data. |
| **Client reply check** | Merges a follow-up into the same ledger, shows status changes, and keeps conflicting answers visible until the user chooses. |

The model proposes requirements. Code checks quotation presence, wording and numerical support. **Matching a quote does not prove that the model understood the intent** — the user can edit, reclassify or remove a point.

## Complete workflow

```mermaid
flowchart LR
    A["1 · Request"] --> B["2 · Review"]
    B --> C["3 · Edit & copy"]
    C --> D["4 · Client reply"]
    D -->|"New evidence or conflict"| B
```

### Working features

- Paste a request or load the medical-shop example.
- Evidence-linked requirement ledger with three statuses, source labels and blocker indicators.
- Original request and client-reply reference panel; editable answers and manual status review.
- Editable **project brief**, **deliverables checklist**, and **top client questions**.
- Individual copy buttons and **Copy everything**.
- Independent manual-edit tracking so later ledger updates do not silently overwrite custom text.
- Reply-change log with interactive contradiction resolution.
- Responsive layout, input limits, server-only credentials and API error handling.

## Architecture

```mermaid
flowchart TD
    UI["React + Vite + Tailwind CSS"] --> API["POST /api/extract · Node.js on Vercel"]
    API --> AI["Gemini API · Structured JSON"]
    AI --> SC["Response validation"]
    SC --> L["Requirement ledger · lib/core.js"]
    L --> EQ["Quote, hedge, vague-word, negation and number checks"]
    EQ --> V["Editable brief · checklist · questions"]
    V --> R["Client reply / human review"]
    R --> L
```

| Layer | Implementation |
| :--- | :--- |
| Frontend | React 19, Vite, Tailwind CSS v4 |
| API | Node.js serverless endpoint on Vercel |
| AI extraction | Google Gemini API; default model `gemini-3.5-flash-lite` (configurable) |
| Evidence & rules | Pure JavaScript functions in `lib/core.js` |
| Testing | Node's built-in test runner |

<details>
<summary><strong>Repository structure</strong></summary>

```text
briefready/
├── api/extract.js       # Serverless extraction endpoint
├── lib/
│   ├── core.js          # Evidence checks, ledger, merging and outputs
│   └── gemini.js        # Model schema, requests and error handling
├── src/
│   ├── App.jsx          # Four-step interface
│   ├── index.css        # Styling
│   └── main.jsx
├── test/core.test.js    # Deterministic logic and API tests
├── .env.example
├── vite.config.js       # Local API middleware
└── package.json
```

</details>

## Run locally

Prerequisites: a supported Node.js 22+ installation, npm, and a [Google AI Studio API key](https://aistudio.google.com/apikey).

```bash
git clone https://github.com/prayagsoni-08/briefready.git
cd briefready
npm ci
```

Copy `.env.example` to `.env` and set:

```dotenv
GEMINI_API_KEY=your_key_here
# Optional: GEMINI_MODEL=gemini-3.5-flash-lite
```

Never commit your real API key. The Vite development server includes the local API middleware.

```bash
npm run dev      # Open the URL printed in the terminal
npm test         # Run the logic tests
npm run build   # Build the production frontend
```

<details>
<summary><strong>Deploy on Vercel</strong></summary>

Import the GitHub repository into Vercel using the Vite framework preset. Set `GEMINI_API_KEY` in the project's server-side environment variables (and optionally `GEMINI_MODEL`), then deploy.

For abuse protection, configure a Vercel Firewall rate-limit rule for `/api/extract` (suggested: five requests per minute per IP, response 429). Verify the rule in the deployed project; it is not implemented by the repository itself.

The app handles provider quota errors, a 25-second model timeout and one retry for invalid model JSON. If an upstream service error occurs, the input remains available for retry.

</details>

## Validation & scope

- **9/9 existing tests passed** when the repository's logic and test files were run locally during the Round 2 submission check.
- Live end-to-end smoke test passed: extract → review → edit/copy → reply → resolve conflict.
- The full 30+ labelled-request evaluation and 3–5 user tests are **Round 3 targets**, not completed results.

BriefReady currently supports English website requests, with an 8,000-character input cap. It is a review assistant, not a legal, medical or project-approval authority. Model topic classification may miss related open decisions; vague terms and cross-field contradictions still need human review.

> **Privacy:** No login or persistent app-side project storage. Requests are sent to Gemini. Google's free-tier terms allow submitted text to be used to improve products and reviewed by humans; use synthetic test data only. [Read Google's policy](https://ai.google.dev/gemini-api/terms).

## Round 3 roadmap

| Planned improvement | Functional outcome |
| :--- | :--- |
| **Multi-turn reply audit & stricter quote checks** | Version history, source-span highlighting, improved normalized matching and review of fuzzy suggestions. |
| **Dynamic dependency graph & adaptive question ranking** | Connected rules that re-rank open questions and recalculate readiness as decisions change. |
| **Structured export & validation benchmark** | Markdown/PDF brief export, client question packs, and a documented 30+ synthetic-case evaluation. |

These are future improvements, not current features.

## Team & disclosure

**realAi** · Prayag Soni (solo participant), IIIT Delhi  
CodePulse 48 Hackathon · We Code Coders

AI assistance: ChatGPT for brainstorming, proposal writing/layout and documentation; Claude (Anthropic) for application code, tests and initial submission notes; Gemini for runtime extraction. The participant is responsible for implementation decisions, deployment and final review.
