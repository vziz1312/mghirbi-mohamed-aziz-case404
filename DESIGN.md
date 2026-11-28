---
name: CASE/404
description: A noir case-file manager styled as a detective's archive.
colors:
  stamp: "#d4552f"
  brass: "#b8964f"
  moss: "#7f9a6c"
  ink: "#11100e"
  ink-2: "#181613"
  ink-3: "#211e19"
  line: "#36312a"
  line-strong: "#4a443a"
  paper-faint: "#8a8270"
  paper-dim: "#a79e8a"
  paper: "#e9e1cf"
typography:
  display:
    fontFamily: "'Newsreader Variable', Georgia, 'Times New Roman', serif"
    fontSize: "3.2rem"
    fontWeight: 400
    lineHeight: 1
  headline:
    fontFamily: "'Newsreader Variable', Georgia, 'Times New Roman', serif"
    fontSize: "clamp(2rem, 4vw, 2.9rem)"
    fontWeight: 500
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  title:
    fontFamily: "'Newsreader Variable', Georgia, 'Times New Roman', serif"
    fontSize: "1.55rem"
    fontWeight: 500
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  title-sm:
    fontFamily: "'Newsreader Variable', Georgia, 'Times New Roman', serif"
    fontSize: "1.2rem"
    fontWeight: 500
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  body:
    fontFamily: "'Newsreader Variable', Georgia, 'Times New Roman', serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "'IBM Plex Mono', ui-monospace, 'Cascadia Mono', Consolas, monospace"
    fontSize: "0.7rem"
    fontWeight: 500
    letterSpacing: "0.1em"
  button:
    fontFamily: "'IBM Plex Mono', ui-monospace, 'Cascadia Mono', Consolas, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
    letterSpacing: "0.08em"
rounded:
  sm: "2px"
spacing:
  xs: "0.5rem"
  sm: "1rem"
  md: "1.5rem"
  lg: "2rem"
  xl: "2.5rem"
  2xl: "3rem"
components:
  button:
    textColor: "{colors.paper}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: "0.55rem 1rem"
  button-hover:
    backgroundColor: "{colors.ink-3}"
  button-primary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: "0.55rem 1rem"
  button-primary-hover:
    backgroundColor: "{colors.brass}"
    textColor: "{colors.ink}"
  button-danger:
    textColor: "{colors.stamp}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: "0.55rem 1rem"
  button-small:
    padding: "0.35rem 0.65rem"
  input:
    backgroundColor: "{colors.ink-2}"
    textColor: "{colors.paper}"
    rounded: "{rounded.sm}"
    padding: "0.6rem 0.75rem"
    height: "3rem"
  notice:
    backgroundColor: "{colors.ink-2}"
    textColor: "{colors.paper}"
    padding: "0.9rem 1.1rem"
  status-stamp-open:
    textColor: "{colors.stamp}"
    rounded: "{rounded.sm}"
    padding: "0.15rem 0.5rem"
  status-stamp-in-progress:
    textColor: "{colors.brass}"
    rounded: "{rounded.sm}"
    padding: "0.15rem 0.5rem"
  status-stamp-closed:
    textColor: "{colors.moss}"
    rounded: "{rounded.sm}"
    padding: "0.15rem 0.5rem"
  nav-link:
    textColor: "{colors.paper-dim}"
    typography: "{typography.label}"
  nav-link-active:
    textColor: "{colors.paper}"
  header-bar:
    backgroundColor: "{colors.ink}"
    height: "3.5rem"
---

# Design System: CASE/404

## Overview

**Creative North Star: "The Detective's Archive"**

CASE/404 looks like a case-file drawer opened under a desk lamp. The background is dark paper, almost black (Ink). Text is the warm, aged cream of an old file folder (Paper). Structure comes from thin ruled lines, the way an archive ledger is ruled, and never from boxes, cards or shadows. Two typefaces share the work. A literary serif (Newsreader) carries the story: case titles, summaries, suspect names. A typewriter-style monospace (IBM Plex Mono) carries the filing system: labels, codes, buttons, numbers.

This is a working tool, so the screens stay calm and easy to scan. The noir mood comes from small, precise details: an uppercase typed label above every value, a rubber-stamp border around each status, a red slash in the logo. It never comes from decoration. Color stays scarce on purpose. Almost every pixel is Ink, Paper or a neutral between them, so when Rubber-Stamp Red appears it reads as a mark someone made on the file.

The look rejects the generic "AI look" outright: no gradients, no glassmorphism, no emoji icons, no lorem ipsum, no drop shadows.

**Key Characteristics:**
- Dark, warm, flat surfaces. Depth comes from tone and ruled lines, not from shadows.
- Serif for content, uppercase monospace for metadata and controls.
- One loud accent (Rubber-Stamp Red), one warm accent for interaction (Lamp Brass), one quiet accent for resolution (Ledger Moss).
- Nearly square corners (2px) everywhere.
- Motion is limited to short color fades. It is removed entirely when the user asks for reduced motion.

## Colors

A warm near-black and an aged cream, a graded scale of browns between them, and three accents taken from the objects on a detective's desk.

### Primary
- **Rubber-Stamp Red** (`stamp`): the mark of attention. It is used for the slash in the CASE/404 logo, the underline of the active nav link, the "Open" status stamp, the required-field asterisk, field error text and the red border of an invalid field, the left bar of an error notice, danger (delete) buttons, and text selection.

### Secondary
- **Lamp Brass** (`brass`): the color of interaction and of evidence. It is used for the focus outline on every control, the hover fill of the primary button, link underlines on hover, the "In progress" status stamp, the evidence code tag, and the left bar of a standard notice.

### Tertiary
- **Ledger Moss** (`moss`): resolution. It is used only for the "Closed" status stamp. Keep it rare so that "closed" still feels earned.

### Neutral
- **Archive Ink** (`ink`): the page background, the sticky header, and the text on the primary button.
- **Drawer Shadow** (`ink-2`): the first raised tone. It is used for input and select backgrounds, notices, and table-row hover.
- **Worn Folder** (`ink-3`): the hover fill of the default (outlined) button.
- **Ruled Line** (`line`): thin 1px dividers under page heads and section heads, between table rows and case entries, and above form actions.
- **Strong Rule** (`line-strong`): borders of buttons, inputs and notices, the table header underline, dashboard figure dividers, and blockquote rules.
- **Faded Carbon** (`paper-faint`): the lowest text tone. It is used for typed labels, placeholders, hints, sub-lines and meta text. It is the minimum readable tone (4.99:1 on Ink, 4.74:1 on Drawer Shadow).
- **Dim Paper** (`paper-dim`): muted body text. It is used for case summaries, connection notes, reference codes and inactive nav links (7.15:1 on Ink).
- **Aged Paper** (`paper`): primary text, the primary button fill, and active nav text.

### Named Rules
**The Stamp Rule.** Rubber-Stamp Red marks something that needs attention: an open case, an error, a destructive action, the current location. Never use it as decoration or as a large fill.

**The Brass Hand Rule.** Brass is the color of the user's hand: focus, hover and highlight. If an element reacts to the pointer or the keyboard with color, that color is Brass. The one exception is the danger button, which stays red.

**The Faded Carbon Floor.** No text is ever lighter on the page than Faded Carbon. Nothing goes dimmer than `paper-faint`.

## Typography

**Display Font:** Newsreader Variable (with Georgia, Times New Roman, serif)
**Body Font:** Newsreader Variable (with Georgia, Times New Roman, serif)
**Label/Mono Font:** IBM Plex Mono (with ui-monospace, Cascadia Mono, Consolas, monospace)

**Character:** A bookish serif tells the case. A typewriter mono files it. The serif carries everything a person reads as story, and the mono carries everything a clerk would stamp or type onto the folder. Both are self-hosted through Fontsource (Newsreader upright and italic, Plex Mono 400, 500 and 600).

### Hierarchy
- **Display** (400, 3.2rem, line-height 1, lining numerals): dashboard figures only, the large case, suspect and evidence counts.
- **Headline** (500, clamp(2rem, 4vw, 2.9rem), 1.15, -0.01em): the page title (`h1`) in each page head.
- **Title** (500, 1.55rem, 1.15): section headings (`h2`) such as "Suspects" and "Evidence".
- **Title Small** (500, 1.2rem, 1.15): a suspect or evidence entry name (`h3`).
- **Body** (400, 17px root, 1.6): running text. Case summaries are set at 1.1rem in Dim Paper with a 68ch measure. Connections, findings and quotes are capped at 64ch. Table text is 0.95rem.
- **Label** (Plex Mono 500, 0.7rem, 0.1em tracking, UPPERCASE, Faded Carbon): the typed label above every value, field name and page kicker. Table headers use the same treatment at 0.68rem.
- **Button** (Plex Mono 500, 0.75rem, 0.08em tracking, UPPERCASE): every button and button-styled link. The small size is 0.68rem.

### Named Rules
**The Typewriter Rule.** Codes, counts, dates, statuses, labels and controls are set in uppercase Plex Mono. Names, titles and prose are set in Newsreader. Never mix the two roles.

**The Italic Testimony Rule.** Italic is reserved for quoted words (a suspect's blockquote statement). Do not use it for emphasis elsewhere.

## Layout

Everything sits in one centered column, at most 1120px wide (`--page-width`). Pages are padded 2.5rem on top, 1.5rem at the sides and 5rem at the bottom. The header uses the same width and side padding, so the logo lines up with the page title.

Each page opens with a **page head**: a typed label, the headline and the actions on the right, aligned to the bottom edge and wrapping on narrow screens. A 1px Ruled Line sits under it, with 2rem of space after. Sections inside a page open with a **section head**: a title with its count or action on the right, 3rem above it and a Ruled Line below.

Spacing uses a small set of steps: 0.5rem between grouped controls, 1rem between table cells and filters, 1.5rem for entry padding and grid gaps, 2rem and 2.5rem for breaks between blocks, and 3rem before a new section.

**Forms** use a 6-column grid (max 52rem, gaps of 1.5rem by 2rem). Fields span half the row by default, a third (`.third`) or the full width (`.wide`). Below 640px every field takes the full row. Form actions sit 2.5rem below the fields, above a Ruled Line.

**Dashboard figures** and **case facts** use auto-fit grids with minimum column widths of 10rem and 12rem. **Tables** scroll sideways inside `.table-wrap` instead of squeezing. Numeric columns are right-aligned in mono.

Responsive changes: below 720px, case entries wrap so the tag sits above the text and the actions go last. Below 560px, the header tightens its gap and hides the date.

## Elevation & Depth

The system is flat. No element casts a shadow. Depth is shown in two ways. The first is **tonal steps**: Ink for the page, Drawer Shadow for anything raised or interactive (inputs, notices, hovered rows), Worn Folder for a hovered button. The second is **ruled lines**: Ruled Line for dividers, Strong Rule for edges. The sticky header stays on top through stacking order (z-index 10) and its bottom rule, not through a shadow.

### Named Rules
**The Ledger Rule.** Separate content with a 1px line, never a shadow, a card or a background block. Where a box is needed (a notice or an input), it is a flat tonal step with a 1px Strong Rule border.

## Shapes

Corners are nearly square: a 2px radius (`--radius`) on buttons, inputs, selects, textareas, status stamps and evidence tags. Notices keep square corners. Nothing is pill-shaped or circular.

Borders are thin: 1px. Thicker strokes carry meaning. A 2px bottom border marks the active nav link (red). A 3px left bar on a notice gives its tone (brass for information, red for an error). A 2px left rule marks a blockquote.

A status stamp is a bordered outline that takes its stroke from its own text color (`currentColor`), like ink pressed on paper.

## Components

### Buttons
Typed, outlined and quiet. They read as labels on a folder tab rather than glossy controls.
- **Shape:** nearly square (2px), with a 1px Strong Rule border on a transparent background.
- **Default:** Aged Paper text, uppercase Plex Mono, padding 0.55rem 1rem. On hover, the border lifts to Dim Paper and the fill goes to Worn Folder.
- **Primary:** an Aged Paper fill with Ink text. On hover, both fill and border turn Lamp Brass. Use one per view, for the main action ("New case", "Save").
- **Danger:** red text and a half-strength red border. On hover, a 12% red tint appears and the border goes full red. Used for delete.
- **Small:** padding 0.35rem 0.65rem, 0.68rem text. Used for row-level actions.
- **Disabled:** 45% opacity and a not-allowed cursor. Hover makes no change.
- **Focus:** the global 2px Lamp Brass outline, offset by 2px.
- **Motion:** background, border and color fade over 0.15s.

### Confirm Delete
A two-step delete. A small danger "Delete" button swaps in place for a typed question ("Delete this suspect?"), followed by "Yes, delete" (small danger) and "Cancel" (small default). Nothing is deleted until the second click.

### Inputs / Fields
- **Style:** a Drawer Shadow fill, Aged Paper text, a 1px Strong Rule border and a 2px radius. Inputs and selects are 3rem tall. Textareas are at least 9rem tall and resize vertically. Placeholders use Faded Carbon. The native dark color scheme is applied.
- **Form field wrapper:** a typed Label above the control (with a red asterisk when the field is required), and one line below it: either a hint (0.82rem, Faded Carbon) or an error (0.82rem, Rubber-Stamp Red, `role="alert"`).
- **Focus:** the global Lamp Brass outline. The border does not change, so a red invalid border stays visible under the focus ring.
- **Error:** a field that is invalid and touched gets a Rubber-Stamp Red border, and the first error message appears.

### Status Stamp
The signature component, a small rubber stamp on the file. It uses uppercase Plex Mono (0.66rem, weight 600, 0.1em tracking), a 1px border in the text's own color and a 2px radius, with no fill. **Open** is Rubber-Stamp Red, **In progress** is Lamp Brass and **Closed** is Ledger Moss.

### Evidence Tag
A fixed-width (3.2rem) mono code such as "E01", in Lamp Brass with a 1px Brass border and a 2px radius. It sits to the left of each evidence entry, like an exhibit label.

### Index Table
The case register. It spans the full width with no outer border. Headers are typed Labels (0.68rem) over a Strong Rule. Rows are separated by Ruled Lines, and cells are padded 1rem. Hovering a row fills it with Drawer Shadow (0.12s). The case title links in 1.1rem serif with a Brass underline on hover. Sub-lines and reference codes are set smaller in Faded Carbon or Dim Paper.

### Notices
Flat strips for loading, empty and error messages. They use a Drawer Shadow fill, a 1px Strong Rule border, a 3px Brass left bar (red for `.error`), padding 0.9rem 1.1rem and 0.95rem text.

### Navigation
A sticky header bar, 3.5rem tall, on Ink with a bottom Ruled Line. On the left is the CASE/404 mark in Plex Mono 600, with its slash in Rubber-Stamp Red. Nav links are uppercase mono (0.72rem, 0.1em tracking) in Dim Paper and take the full height of the bar. On hover they turn Aged Paper. The active link turns Aged Paper with a 2px Rubber-Stamp Red underline sitting on the bar's bottom rule. The current date is pushed to the right and hidden below 560px.

### Dashboard Figures
Large Display numerals (3.2rem, line-height 1), each with a typed Label above and a 1px Strong Rule on its left, set in an auto-fit grid.

### Case Entry
A suspect or evidence row on the case detail page. It is a horizontal flex row with 1.5rem of padding and a bottom Ruled Line. It holds an optional tag on the left, then the main text (a Title Small name, mono meta text, a Dim Paper connection note, an optional italic blockquote, and labelled findings), with the actions on the right.

## Do's and Don'ts

### Do:
- **Do** use the CSS custom properties in `styles.scss` (`var(--ink)`, `var(--stamp)`, …) instead of raw hex values in component styles.
- **Do** put a typed uppercase mono Label above every value, field and page title.
- **Do** separate content with 1px lines (Ruled Line or Strong Rule) and flat tonal steps (Drawer Shadow, Worn Folder).
- **Do** keep every corner at 2px (`--radius`).
- **Do** use Lamp Brass for focus and hover, and leave the global 2px brass `:focus-visible` outline in place.
- **Do** keep Rubber-Stamp Red for attention only: open cases, errors, destructive actions, and the active location.
- **Do** cap reading text at 64–68ch.
- **Do** limit motion to color, background and border fades of 0.12–0.15s, and keep the `prefers-reduced-motion` override that removes them.

### Don't:
- **Don't** use gradients, in backgrounds, text or borders.
- **Don't** use glassmorphism: no blur or frosted, translucent panels.
- **Don't** add drop shadows or glows. The system is flat.
- **Don't** use emoji as icons.
- **Don't** ship lorem ipsum or other placeholder text. Write real case-file copy.
- **Don't** use pill shapes, circles or radii above 2px.
- **Don't** set text lighter than Faded Carbon (`paper-faint`).
- **Don't** fill large areas with Rubber-Stamp Red, Lamp Brass or Ledger Moss. Accents are lines, text and small marks.
- **Don't** set names, titles or prose in Plex Mono, or codes and labels in Newsreader.
