# Sarne

A quiet, single-author blog by **Andy Sarne** built with **Astro 5**, **Svelte 5**, **SQLite**, and **Tailwind CSS v4** — featuring a hardened Admin Studio, paste-ready image uploads, date/time backdating, and downloadable 3D postcards.

## Stack

- **Astro 5 (`@astrojs/node`)** — Standalone Node server with live SQLite rendering
- **SQLite (`node:sqlite`)** — Zero-dependency storage for posts, sessions, media, settings, and audit logs
- **Svelte 5** — Interactive islands across the public blog and Admin Studio
- **Markdown (`marked` + `sanitize-html`)** — Plain Markdown posts with safe HTML rendering and `[postcard]` blocks
- **Tailwind CSS v4** — Clean typography tokens (`Newsreader` + `Inter`) and responsive CSS Grid layout

## Features

- **Featured story carousel** with keyboard arrow navigation and clickable slide indicators
- **Asymmetric blog feed** with topic filtering, progressive loading, and clickable topic links
- **Full-text search** (`/` or `⌘K`) across titles, topics, locations, and full article text (drafts stay hidden)
- **Sarne Postcards** — Custom SVG postage stamps and 3D-flippable airmail postcards with 2× PNG download
- **Hardened Admin Studio (`/admin`)** — Salted `scrypt` login, revocable SQLite sessions, CSRF & Origin checks, brute-force rate limiting, magic-byte image validation, paste-to-upload composer, **date + time backdating**, live preview, media library, site settings, and audit log

## Getting Started

```bash
npm install
npm run admin:setup   # creates your gitignored .env with hashed credentials
npm run dev           # starts local dev server at http://localhost:4321
```

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run admin:setup` | Generate salted `scrypt` admin password hash & session secret |
| `npm run check` | Run Astro and TypeScript diagnostics |
| `npm run build` | Build standalone server to `dist/` |
| `npm run start` | Run the built production server |
| `npm run test:security` | Run automated security, search, and backdating checks |

## Project Structure

```text
public/images/         Author avatar and real project screenshots
src/config/site.ts     Default site name, topics, and author profile
src/content/stories/   Initial project posts seeded into SQLite on first run
src/components/        Public journal UI and Admin Studio Svelte 5 islands
src/lib/server/        SQLite DB, repositories, auth, CSRF, uploads, Markdown sanitizer
src/pages/             Public routes, API endpoints, and Admin Studio pages
scripts/               Admin setup CLI and automated security test suite
```
