# Sarne

A quiet, single-author editorial blog built with **Astro 5**, **Svelte 5**, **MDX**, and **Tailwind CSS v4** — featuring illustrated postage stamps and downloadable 3D postcards.

## Stack

- **Astro 5** — Static HTML output and Content Layer MDX collections
- **Svelte 5** — Focused interactive islands (runes) hydrated only where needed
- **MDX** — Long-form essays with embedded interactive Svelte callouts
- **Tailwind CSS v4** — Design tokens and responsive editorial grid styling
- **TypeScript** — Strict type checking via `astro check`

## Highlights

- **Featured story carousel** with keyboard arrow navigation and slide progress indicator
- **Asymmetric editorial feed** (`60/40` split, full-width feature, `50/50` split) with hairline dividers, topic filtering, and progressive loading
- **Sarne Postcards** — Every story carries an illustrated SVG postage stamp and wavy postmark that opens a 3D-flippable airmail postcard modal with **1600×1066 (2×) PNG export**
- **Reading list & Search** — LocalStorage-backed slide-over reading list drawer and instant search palette (`⌘K` / `Ctrl+K`)
- **Long-form reading experience** — Sticky circular reading-progress rail, copy-link control, bookmark toggle, single-author bio footer, and related stories grid
- **Typography & aesthetic** — `Newsreader` + `Inter` on a warm paper canvas (`#FDFDFC`) with charcoal ink (`#18181B`) and `1px` editorial rules (`#E7E5E4`)

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:4321` in your browser.

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run check` | Run Astro and TypeScript diagnostics |
| `npm run build` | Build the static production site to `dist/` |
| `npm run preview` | Preview the production build locally |

## Writing a New Story

Add an `.mdx` file under `src/content/stories/`:

```mdx
---
title: "Your Headline"
titleItalic: "Optional Italic Line"
topic: "Travel"
publishedAt: 2026-10-12
readTime: "4 min read"
excerpt: "A short summary shown on the homepage feed."
coverImage: "/images/placeholder-travel.svg"
coverAlt: "Descriptive alt text."
featured: false
postcard:
  location: "Kyoto, Japan"
  stampLabel: "KYOTO"
  stampPalette: "botanical"
  greeting: "Dear reader,"
  note: "A short keepsake note printed on the back of the postcard."
  signature: "— Sarne"
---

Write your essay in Markdown or embed interactive Svelte components directly.
```

Placeholder SVGs and Lorem Ipsum copy are included so you can preview the full layout immediately and swap in your own photography and essays when ready.

## Project Structure

```text
public/images/         Editorial placeholder SVGs (swap with your own photography)
src/config/site.ts     Single-author profile, topics, and site metadata
src/content/stories/   MDX essays with frontmatter and postcard metadata
src/components/        Astro chrome and interactive Svelte 5 islands
src/lib/               Content helpers, reading list state, stamps, PNG exporter
src/layouts/           Base editorial document shell
src/pages/             Home, story, topic archive, and About routes
src/styles/            Tailwind v4 theme tokens and editorial prose styles
```
