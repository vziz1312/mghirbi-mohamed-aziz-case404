---
name: case404-design-rules
description: Design rules for every CASE/404 screen so the UI never looks AI-generated. Use for any HTML, SCSS or component styling work.
---

CASE/404 looks like paper case files on a dark desk.

## Tokens (use only these, as CSS variables)
- Colours: see the :root block in frontend/src/styles.scss, the single source of truth. Never copy hex values into docs or components. Red text and invalid borders use --stamp-text (#e1524a); --stamp is only for decorative uses (wordmark slash, board strings, heatmap fills); the top heatmap level is --stamp-text.
- Neutrals and lines (surfaces, rules, muted text): see the :root block in styles.scss.
- --paper-faint is the lowest text colour allowed.
- Fonts: Anton for page titles (h1/h2) and the wordmark, Inter for everything else, with tabular figures for codes, dates and numbers. No mono font.

## Do
- Look like real case files: file numbers, stamps, tape labels, tabular data
- Use few, intentional elements, with strong spacing and clear hierarchy
- Write real, specific copy: case names, dates, evidence codes
- Keep visible focus states, AA contrast and keyboard-friendly forms

## Never (AI-slop checklist)
- Purple or blue gradients, glassmorphism, neon glows
- Generic cards in a symmetric 3-column grid with emoji icons
- Lorem ipsum, "Welcome to our platform", "Unlock the power of"
- The same rounded corners and shadows on everything
- A centered hero with a big gradient button and a stock illustration
- Colours or fonts outside the tokens

Before finishing, compare the result with this checklist and list any violations.