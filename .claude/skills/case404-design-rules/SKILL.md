---
name: case404-design-rules
description: Design rules for every CASE/404 screen so the UI never looks AI-generated. Use for any HTML, SCSS or component styling work.
---

CASE/404 looks like paper case files on a dark desk.

## Tokens (use only these, as CSS variables in the global SCSS)
- Core: --ink #11100e, --paper #e9e1cf, --stamp #d4552f, --brass #b8964f, --moss #7f9a6c
- Neutral scale (surfaces, rules, muted text), darkest to lightest: --ink-2 #181613, --ink-3 #211e19, --line #36312a, --line-strong #4a443a, --paper-faint #8a8270, --paper-dim #a79e8a
- --paper-faint is the lowest text color allowed (4.99:1 on --ink)
- Fonts: Newsreader for titles and text, IBM Plex Mono for codes, labels and data

## Do
- Look like real case files: file numbers, stamps, tape labels, typewriter data
- Use few, intentional elements, with strong spacing and clear hierarchy
- Write real, specific copy: case names, dates, evidence codes
- Keep visible focus states, AA contrast and keyboard-friendly forms

## Never (AI-slop checklist)
- Purple or blue gradients, glassmorphism, neon glows
- Generic cards in a symmetric 3-column grid with emoji icons
- Lorem ipsum, "Welcome to our platform", "Unlock the power of"
- The same rounded corners and shadows on everything
- A centered hero with a big gradient button and a stock illustration
- Colors or fonts outside the tokens

Before finishing, compare the result with this checklist and list any violations.
