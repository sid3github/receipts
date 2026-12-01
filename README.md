# Receipts

Every claim in an AI answer needs a receipt. Receipts checks each claim against a reference policy and returns a verdict, reason, and matching policy sentence.

**Live demo:** [sid3github.github.io/receipts](https://sid3github.github.io/receipts/)

![Receipts: reference policy, live verdicts, and an inline claim receipt](docs/screenshot.png)

## Run it

Node 20+, no install. Run these from the repository folder:

```sh
node --test
node cli.js examples/policy.txt examples/answer-mixed.txt
node cli.js examples/policy.txt examples/answer-mixed.txt --json
python3 -m http.server 8000   # then open http://localhost:8000
```

The browser needs a local server for ES modules. The mixed example loads first; choose **Start fresh** to paste your own text. Results update automatically. Select a claim to see its receipt; **Must mention** adds required facts. Repeat `--require "fact"` on the CLI to flag omitted required facts.
CLI exits: `0` when every claim is supported and nothing is missing; `1` otherwise; `2` for usage or file errors.

## Publish on GitHub Pages

- Run `node --test` before publishing. `.github/workflows/test.yml` repeats the checks on Node 20 for pushes to `main` and pull requests, with no install or build step.
- For a project-path preview, serve the parent folder and open `http://localhost:8000/receipts/`. `site.test.js` also checks the published URLs, relative asset paths, module imports, and README image.
- In [Settings → Pages](https://github.com/sid3github/receipts/settings/pages), use **Deploy from a branch → main → / (root)** with **Enforce HTTPS** enabled. The address is **https://sid3github.github.io/receipts/**. Leave **Custom domain** blank; no `CNAME` file is needed.
- Push the tested changes to `main`, wait for **pages-build-deployment** in [Actions](https://github.com/sid3github/receipts/actions), then open the live demo and its **Accuracy & limits** tab. Branch publishing runs separately from the Tests workflow; it does not wait for that check.

## How it decides

- Split on sentence punctuation and newlines, protecting known abbreviations and decimals. Answer claims also split on semicolons and comma-and/comma-but; policy conditions stay together. Keep character offsets for highlighting.
- Lowercase, expand contractions, remove stopwords for scoring, and stem common endings. Pick the policy sentence with the highest IDF-weighted claim-word coverage. Below **0.5**, return `NOT_SUPPORTED`; the score is coverage, not confidence.
- Check numbers against that sentence: extra values mean `CONTRADICTED`. If the policy gives no numbers, return `NOT_SUPPORTED`. Parse range endpoints, currency amounts, decimals, and percentages; do not convert units.
- Check negation separately: differing `no`, `not`, `never`, `cannot`, or `without` signals mean `CONTRADICTED`. Otherwise, a match above the threshold is `SUPPORTED`.
- Abstain with `NOT_SUPPORTED` when policy sentences with the same content-word set disagree on numbers or negation. This detects some conflicts, not every logically inconsistent policy.

NOT_SUPPORTED means 'not established', not 'false'.

Optional required facts are missing when no answer claim reaches the coverage threshold against them.

## Results

Actual results from `node --test`, with verdicts in claim order:

| Case | Expected | Got | Result |
| --- | --- | --- | --- |
| 1. Supported | SUPPORTED, SUPPORTED | SUPPORTED, SUPPORTED | PASS |
| 2. Not supported | NOT_SUPPORTED, NOT_SUPPORTED | NOT_SUPPORTED, NOT_SUPPORTED | PASS |
| 3. In between | SUPPORTED, NOT_SUPPORTED | SUPPORTED, NOT_SUPPORTED | PASS |
| 4. Wrong number | CONTRADICTED | CONTRADICTED | PASS |
| 5. Flipped not | CONTRADICTED | CONTRADICTED | PASS |
| 6. Wrong time limit | CONTRADICTED | CONTRADICTED | PASS |
| 7. Off topic | NOT_SUPPORTED | NOT_SUPPORTED | PASS |
| 8. Left a fact out | SUPPORTED | SUPPORTED | PASS |
| 9. Fee rule | SUPPORTED | SUPPORTED | PASS |
| 10. Two claims in one sentence | SUPPORTED, CONTRADICTED | SUPPORTED, CONTRADICTED | PASS |
| 11. Paraphrase | SUPPORTED | NOT_SUPPORTED | KNOWN FAILURE |
| 12. Units | SUPPORTED | CONTRADICTED | KNOWN FAILURE |
| 13. Flipped comparison | CONTRADICTED | SUPPORTED | KNOWN FAILURE |
| 14. Without is not a negation | NOT_SUPPORTED | CONTRADICTED | KNOWN FAILURE |

**10/10 regular cases pass, 4 known failures documented.** Case 8 also checks the missing packaging requirement.
Three checker tests cover paragraph policies, evidence offsets, and empty answers. Three site tests cover publishing URLs, asset paths, and the README image: **20 tests total, 16 pass, 0 fail, 4 TODO**. The run exits `0`.
Known failures execute the original assertions with TODO reasons; their expected values are unchanged.

## Where it gets it wrong

- **11 — Paraphrase:** word matching can't see that 'a month' and 'money back' mean the 30-day refund.
- **12 — Units:** no unit conversion, so 2 days vs 48 hours looks like a contradiction.
- **13 — Flipped comparison:** over/under are ignored as stopwords, so a reversed condition looks supported — a false SUPPORTED, the most dangerous failure.
- **14 — Without is not a negation:** 'without' is counted as negation, so an extra condition looks like a contradiction.

Other limits:

- The abbreviation list is incomplete: `U.S.` splits incorrectly into separate segments.
- Word coverage does not reliably distinguish “all items” from “most items.” A stronger promise can pass.
- Evidence comes from a single policy sentence. Facts requiring several sentences or their context can be missed.

## Design choices

Plain JavaScript ES modules let the CLI, Node tests, and browser import the same `checker.js`. Zero dependencies means no install or build step. GitHub Pages can serve the page as static files.

A deterministic checker gives repeatable results without an API, cost, or an LLM judge's varying answers. Its word-matching rules are inspectable, and the labelled cases expose their limits.

The page uses `textContent` and `createTextNode` for pasted text, so it cannot become executable HTML. Icons and words accompany verdict colours. Keyboard focus and receipt pinning connect claims to policy evidence; a separate tab shows all case results.

## What I'd change next

Replace word overlap with a small local natural language inference (NLI) model, then compare it against this baseline on around 50 labelled cases. Include paraphrases, units, reversed conditions, and extra requirements, with particular attention to false SUPPORTED verdicts. Switch only after the expanded cases show it actually beats this checker.

## How I used Codex

I asked Codex for a plan before any code and pushed back on it. Its first design used exact sentence-structure matching, which marked obviously correct answers as unsupported and missed negations inside lists ("Personalised items **and** gift cards cannot…"). I kept its safety ideas (abstaining when unsure, character offsets, safe text rendering) and moved it to weighted word matching plus number and negation checks.

I wrote the labelled cases first and had Codex tune the checker against them, with one rule: fix the checker, never the expected answers. Testing beyond those cases exposed a real bug: a policy pasted as one paragraph made true claims look contradicted. I had Codex match against sentences instead, and added the failures I couldn't fix in an hour as documented known failures.

## Files

- `checker.js` — shared pure checking logic, segmentation, scores, verdicts, and missing facts.
- `cases.js` — reference policy and 14 labelled cases shared by tests and the page.
- `checker.test.js` — case assertions, four TODOs, three extra checks, and the results table.
- `site.test.js` — pre-publish checks for site URLs, relative assets, and the README screenshot.
- `.github/workflows/test.yml` — Node 20 checks on pushes and pull requests; no install step.
- `cli.js` — file input, human or JSON output, required facts, and exit codes.
- `package.json` — ES module configuration, Node requirement, and test/check scripts; no dependencies.
- `index.html` — static page structure and accessible controls.
- `app.js` — live checks, example loading, highlighting, receipt interaction, and browser case results.
- `style.css` — responsive layout, receipt styling, and system light/dark mode.
- `PRODUCT.md` — product purpose, constraints, and accessibility requirements.
- `DESIGN.md` — visual system and review workflow for the page.
- `examples/policy.txt` — seven-sentence reference policy.
- `examples/answer-supported.txt` — supported CLI example.
- `examples/answer-unsupported.txt` — unsupported CLI example.
- `examples/answer-mixed.txt` — mixed CLI example.
- `docs/screenshot.png` — current interface captured from the GitHub Pages project-path preview.
- `README.md` — setup, method, observed results, and limitations.
