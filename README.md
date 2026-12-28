<div align="center">

# Sarne

**A quiet, single-author blog by Andy Sarne for project notes, demos, and things learned along the way.**

[![Live](https://img.shields.io/badge/Live-blogs.auvry.me-18181B)](https://blogs.auvry.me)
[![CI & Deploy](https://github.com/Auvryy/Sarne./actions/workflows/deploy.yml/badge.svg)](https://github.com/Auvryy/Sarne./actions/workflows/deploy.yml)
![Astro](https://img.shields.io/badge/Astro-5-18181B)
![Svelte](https://img.shields.io/badge/Svelte-5-18181B)
![SQLite](https://img.shields.io/badge/SQLite-node%3Asqlite-18181B)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-18181B)

<a href="https://blogs.auvry.me"><img src="assets/preview-home.webp" alt="Sarne homepage featuring the hero carousel and topic-filterable story feed" width="100%" /></a>

</div>

<br />

<table>
  <tr>
    <td><img src="assets/preview-story.webp" alt="Story page with sticky reading progress rail and a link callout button" /></td>
    <td><img src="assets/preview-search.webp" alt="Full-text search modal matching article titles and body snippets" /></td>
  </tr>
</table>

## Features

- **Featured story carousel** with keyboard arrow navigation and slide indicators
- **Asymmetric blog feed** with topic filtering (`Design`, `Tooling`, `Security`, `Systems`, `Notes`) and progressive loading
- **Full-text search** (`/` or `⌘K`) across titles, topics, excerpts, and full article text (drafts stay hidden)
- **Reading list** saved locally in the browser with a slide-out drawer and bookmark toggles
- **Link callout buttons** via `[button label="..." url="..." eyebrow="..." text="..."]` in Markdown, with a live builder inside the editor and strict URL validation
- **Private Admin Studio (`/admin`)** with single-owner `scrypt` authentication, revocable SQLite sessions, CSRF protection, login rate limiting, multi-file image/GIF/MP4/WebM uploads (HTTP Range streaming), **date + time backdating**, live sanitized preview, media library, and site settings
- **SEO & feeds** with `PUBLIC_ORIGIN`-aware canonical/Open Graph/Twitter meta tags, `/rss.xml`, `/sitemap.xml`, `/robots.txt`, and `/api/health`

## Getting Started

```bash
git clone https://github.com/Auvryy/Sarne..git
cd Sarne.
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
| `npm run test:security` | Run automated security, media, range, XSS, SEO, and recovery checks |

## Deployment

Live at **[blogs.auvry.me](https://blogs.auvry.me)**.

Every push to `main` runs diagnostics, builds the app, executes the 27-check security suite, and automatically deploys the Docker stack to the Azure VM via [CI & Deploy](.github/workflows/deploy.yml) while preserving `.env` and `./data`.

To self-host with Docker (optionally behind a Cloudflare Tunnel):

1. Build the image and generate your hashed admin credentials into `.env`:

   ```bash
   docker build -t sarne-blog:local .
   docker run --rm -it -v "$PWD:/work" -w /work sarne-blog:local node /app/scripts/admin-setup.mjs --production --trust-proxy
   ```

   *(The setup script wraps `ADMIN_PASSWORD_HASH` in single quotes so Docker Compose preserves `$` segments literally.)*

2. Add `PUBLIC_ORIGIN` (for example `https://blog.yourdomain.com`) and, if using Cloudflare Tunnel, `CLOUDFLARE_TUNNEL_TOKEN` to `.env`.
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
assets/                README preview screenshots (excluded from Docker builds)
public/images/         Author avatar and project screenshots/videos
src/config/site.ts     Default site name, topics, and author profile
src/content/stories/   Initial project posts seeded into SQLite on first run
src/components/        Public blog UI and Admin Studio Svelte 5 islands
src/lib/server/        SQLite DB, repositories, auth, CSRF, uploads, Markdown sanitizer
src/pages/             Public routes, RSS/sitemap/robots, API endpoints, and Admin Studio
scripts/               Admin setup CLI and automated security test suite
```
