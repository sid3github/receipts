---
name: Receipts
description: Every claim in an AI answer needs a receipt.
colors:
  canvas: "#f3f2ed"
  surface: "#ffffff"
  subtle: "#f8f9f6"
  ink: "#24382f"
  muted: "#5e6b60"
  line: "#e4e8e1"
  forest: "#18392c"
  mint: "#cbefaa"
  accent: "#366b4c"
  selected: "#e9f2e3"
  green: "#327044"
  red: "#b04938"
  amber: "#8a641b"
  report: "#eaf0e5"
  ticket: "#fffdf6"
  ticket-ink: "#4a4d3d"
rounded:
  workspace: "16px"
  field: "9px"
  control: "7px"
---

# Design System: Receipts

## Overview

**Creative North Star: "Review ledger"**

A centered operating tool. Editable source material and a live claim report share one workspace. The verdict and its receipt occupy the same reading path. This records the implemented code-led direction (seed `fc860027`); product truth remains in PRODUCT.md.

**Key Characteristics:** quiet editing surfaces, forest navigation, clear semantic labels, inline evidence, and progressive disclosure.

## Colors

Forest anchors navigation; mint marks the brand and selected controls. Warm stone surrounds white editing surfaces. Green, terracotta, and amber mean Supported, No receipt, and Contradicts policy, always with words and icons. Ticket colors belong to the light paper receipt.

System dark mode replaces canvas, surface, and text colors with deep green surfaces and lighter semantic text. The receipt remains light. Exact contextual overrides remain in style.css.

## Typography

System sans serves interface and source text; monospace is exclusive to receipt fields. The page heading is 36px (29px mobile); review summary is 22px. Desktop fields and claims are 15px; mobile fields are 16px and claims 14px. Metadata is quieter at 10–13px. Receipt text is 12px (11px mobile).

## Layout

A compact introduction and examples precede one workspace, capped at 1144px with 32px side gutters. Inputs stack on the left; summary, claims, and evidence sit on the right. Below 1000px the columns become equal. At 719px and below they stack with 16px gutters, and a fixed review link bridges the longer reading path. The evaluation table becomes labelled rows.

## Elevation & Depth

One soft shadow lifts the workspace. The examples menu and mobile review link have separate elevated shadows. Internal regions use tone and fine rules, not nested floating cards. The sidecar records exact shadows and motion.

## Shapes

Gently rounded workspace corners, smaller field and control curves, rectangular receipts with dashed separators. Authored SVG icons use consistent rounded strokes. The small verdict stamp rotates slightly, preserving the original page requirement.

## Components

- **Navigation and examples:** segmented tabs, three example chips, and an All examples disclosure. Start fresh clears inputs and focuses the policy. GitHub remains available in the footer on mobile.
- **Fields:** subtly filled textareas with visible focus borders. Required facts use an optional disclosure. Results update after the input debounce.
- **Claims:** explicit status, claim text, and receipt cue. Hover or focus previews evidence; activation pins it. The first issue is selected after checking. Escape unpins; Close receipt closes it.
- **Receipts:** policy, coverage, numbers, and reason appear first; Full receipt reveals claim and verdict. Unsupported text identifies a closest sentence without presenting it as proof. Source context expands below, highlighting the relevant sentence.
- **Feedback:** empty state guidance, explicit missing-fact labels, and a separate Accuracy & limits view. Reduced motion disables transitions and the brief clipped receipt reveal.

## Do's and Don'ts

- **Do** keep claims and evidence together, with keyboard focus and safe text rendering.
- **Do** keep optional facts, examples, and limitations findable through progressive disclosure.
- **Don't** imply that No receipt means false or that word coverage is an accuracy estimate.
- **Don't** add external requests, fonts, dependencies, or a build step.
- **Don't** turn the operating workspace into a tall marketing page.
