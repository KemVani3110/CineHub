# CineHub Documentation Index

This folder contains the main technical documentation for CineHub.

## Read First

| Document | Purpose |
| --- | --- |
| [Setup Guide](./setup.md) | Run the project locally, configure Firebase, TMDB, SMTP, and verify flows. |
| [Deployment Guide](./deployment.md) | Deploy to Vercel and configure production environment variables. |
| [Architecture](./architecture.md) | Understand the app layers, data flow, auth, admin, watch, contact, and SEO architecture. |
| [API Documentation](./api.md) | Review all current route handlers under `src/app/api`. |
| [Feature Guide](../docs/FEATURE_GUIDE.md) | Understand current user-facing features and maintenance notes. |
| [3.7.0 release notes](../docs/releases/3.7.0.md) | Review profile, search, and homepage updates. |
| [3.6.2 release notes](../docs/releases/3.6.2.md) | Review the recommendation carousel, mobile detail layout, and Admin loading updates. |
| [3.6.1 release notes](../docs/releases/3.6.1.md) | Review the desktop Hero parallax update. |
| [3.6.0 release notes](../docs/releases/3.6.0.md) | Review the hero, detail, Watchlist, and Admin updates. |
| [3.4.0 release notes](../docs/releases/3.4.0.md) | Review the mobile app, playback fixes, and News Studio changes. |

## Current App Version

```text
3.7.0
```

## Main Product Areas

- Home discovery and recommendations.
- Installable CineHub Mobile interface at `/mobile`.
- Explore and Search for movies, TV shows, and people.
- Movie detail and TV detail pages.
- Actor detail and favorite actor flows.
- Watch movie and watch TV episode pages.
- Watchlist, history, ratings, reviews, and profile.
- Notification bell.
- Contact page and email workflow.
- Admin dashboard, analytics, users, source reports, contact messages, logs, avatars, and settings.
- Source health monitoring, recommendation signals, profile insights, CSV exports, and TMDB request caching.

## Environment Groups

| Group | Examples | Required For |
| --- | --- | --- |
| Firebase client | `NEXT_PUBLIC_FIREBASE_API_KEY` | Browser auth and Firebase client SDK. |
| Firebase Admin | `FIREBASE_PRIVATE_KEY` | Server auth checks and Firestore admin reads/writes. |
| TMDB | `NEXT_PUBLIC_TMDB_API_KEY` | Media discovery, detail, images, trailers, and search. |
| App | `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_APP_NAME` | Public base URL and display configuration. |
| SMTP | `SMTP_HOST`, `SMTP_PASS` | Contact form and admin replies. |

## Maintenance Rules

- Keep `README.md` useful for GitHub visitors.
- Keep `doc/` focused on setup, deploy, architecture, and API.
- Keep `docs/FEATURE_GUIDE.md` focused on feature behavior.
- Keep `package.json`, `package-lock.json`, `src/lib/app-info.ts`, and the documented version in sync for releases.
- Check the current branch, local changes, and upstream before editing on either development machine. If the branch is behind, pull with `git pull --ff-only` when the working tree allows it. Fetch again before pushing.
- Do not put real secrets in documentation.
