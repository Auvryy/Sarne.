# Sarne

A quiet, single-author blog by **Andy Sarne** built with **Astro 5**, **Svelte 5**, **SQLite**, and **Tailwind CSS v4** — featuring a private Admin Studio, multi-file image/GIF/video uploads, date/time backdating, and downloadable 3D postcards.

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
- **Admin Studio (`/admin`)** — Single-owner workspace with authenticated sessions, CSRF protection, rate limiting, multi-file image, GIF, and MP4/WebM uploads (with HTTP Range streaming), **date + time backdating**, live preview, media library, and site settings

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
| `npm run test:security` | Run automated security, media, search, and backdating checks |

## Docker

1. Copy `.env.example` to `.env` (or generate hashed admin credentials with `npm run admin:setup -- --production --trust-proxy`). If Node 22+ is not installed on the host, build the image first and run the setup script inside the container:

   ```bash
   docker build -t sarne-blog:local .
   docker run --rm -it -v "$PWD:/work" -w /work sarne-blog:local node /app/scripts/admin-setup.mjs --production --trust-proxy
   ```

2. Set `PUBLIC_ORIGIN` (for example `https://blog.yourdomain.com`) and, if using Cloudflare Tunnel, set `CLOUDFLARE_TUNNEL_TOKEN` in `.env`.
3. Start the stack:

   ```bash
   docker compose up -d --build
   ```

   To run only the blog container without the tunnel service:

   ```bash
   docker compose up -d --build sarne
   ```

When using Cloudflare Tunnel, route your public hostname to `http://sarne:4321`. SQLite data and uploaded media persist under `./data`.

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
