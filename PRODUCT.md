# Receipts

<!-- impeccable:product-schema 1 -->

## Platform

web

## Product Purpose

Check each claim in an AI answer against a reference policy. Return a verdict, reason, match score, and the source sentence. NOT_SUPPORTED means not established, not false.

## Capabilities and Constraints

Plain JavaScript ES modules, no dependencies, no build step, no external requests. The same deterministic checker serves the CLI, Node tests, and static GitHub Pages site. Policy and answer inputs update results automatically. Claims and evidence retain source offsets. Required facts are optional. Four known limitations remain visible in the 14 labelled cases.

## Brand Commitments

Name: Receipts. Tagline: Every claim in an AI answer needs a receipt. The user requests a centered, minimal, modern interface that makes the core task easy to understand.

## Operating Context

Paste a policy and answer, or load an example. Inspect individual claims and their evidence. Review the case results in a separate tab.

## Accessibility & Inclusion

Keyboard claim selection and receipt pinning. Words and icons accompany status colors. Responsive at 375px. System light/dark mode. Render pasted text as text, never HTML.

## Evidence on Hand

cases.js contains the policy and 14 labelled examples: 10 regular passing cases and 4 known failures. No claims of general accuracy beyond these cases.
