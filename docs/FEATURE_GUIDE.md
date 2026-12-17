# CineHub Feature Guide

This guide summarizes the current user-facing and admin-facing behavior for CineHub v3.4.0.

## CineHub Mobile

- Open `/mobile` for the dedicated phone interface. Home, Explore, Search, Library, and Account are available from the bottom navigation.
- Home shares the web catalog categories, recommendations, and Vietnamese film spotlight. Catalog shelves swipe horizontally across the same size of cards.
- The mobile layout hides scrollbar indicators while keeping vertical and horizontal scrolling available, including in dialogs.
- The library uses the same account, watchlist, and history as the web. Staff accounts can open Admin or Moderation from Account.
- The app can be added to the phone's home screen from the HTTPS deployment.

## Home

- Continue Watching links signed-in users to recently opened films and episodes.
- Movie and TV shelves use distinct full-width parallax backdrops. Recent viewing takes priority, with daily picks from each shelf filling the remaining slots.
- The Vietnamese film banner rotates at midnight in Vietnam. Automatic picks use the full enabled pool before repeating. A manual date takes precedence over a manual week, then the automatic pick applies.
- Hero section renders with a stable fallback-backed item so the first screen does not wait for every below-fold request.
- Recommended section uses user watchlist/history signals when available and trending fallbacks when needed.
- Recommendations also use high ratings, favorite actors, and genre taste signals when available.
- Header includes navigation, profile access, and the notification bell.
- Footer presents the project as a portfolio product and links to owner information.

## Explore

- Users can switch between Movies and TV Shows.
- Filters include sort, genre, year, runtime, and date range.
- Mobile and tablet layouts use larger touch targets and cleaner spacing.
- Vietnamese genre support is included as a practical discovery option.
- Reset clears filters back to the default browse state.

## Search

- Search supports movies, TV shows, and people, including original titles, Vietnamese titles with or without accents, and close spellings when matching results are available.
- Results use shared Movie, TV Show, and Actor cards. The search query, filters, sort order, page, and scroll position are restored when returning from a result.

## Movie And TV Detail

- Released titles show `Available to watch` on the detail page. The player resolves sources when opened, so the label does not confirm a working stream.
- Future titles with a known release or premiere date show `Coming soon`.
- Upcoming titles use trailer mode when a TMDB trailer exists.
- **Overview** keeps the full synopsis, four quick facts, and production information. On mobile, the four cards use two rows of two. Movie details can show directors, collections, budget and revenue. TV details can show creators, first and last air dates, and episode runtime.
- **Cast & Crew** shows cast in a responsive portrait grid. On movie pages, Key Crew cards also link to person profiles.
- **Reviews** shows CineHub and TMDB entries in a single list with three reviews per page. **Write a review** and **Edit your review** focus the **Your rating** editor under the playback actions. The editor saves CineHub ratings on a five-star scale. TMDB review scores are displayed on the same scale in this list.
- **Trailers & Clips** highlights the best available video and filters other videos by type. The shared 16:9 trailer dialog fits portrait, landscape, and desktop viewports.
- TV detail includes season and episode navigation.

## Actor Detail

- Actor pages show a redesigned profile layout.
- Users can favorite actors.
- Users can share actor pages.
- Known-for movie and TV cards use consistent card behavior.
- The page avoids floating action buttons that overlap the actor portrait.

## Watch Experience

- Movie watch pages resolve sources from `/api/stream/[type]/[id]`.
- TV watch pages resolve episode sources from `/api/stream/tv/[id]/season/[seasonNumber]/episode/[episodeNumber]`.
- Source ranking prefers TMDB-aware and explicit providers.
- Active source reports can annotate or deprioritize sources.
- Users can report wrong, broken, slow, or low-quality playback.
- Unreleased content can fall back to trailer playback when available.
- Player controls are designed for desktop, tablet, portrait mobile, and landscape mobile.
- In the mobile player, tap a source name to select it or tap **Open** beside that source to follow its link. External providers appear as **Watch on** links.
- If provider resolution fails or returns only part of the source list, available fallback links remain accessible for released media.

## Watchlist

- Users can save movies and TV shows.
- Watchlist uses the shared Movie and TV Show cards. Signed-in users can also update watch status or remove several saved items together.
- Saved items use real metadata where possible.
- Removing an item updates the list without requiring a full app restart.

## Smart History

The History page is backed by `/api/history` and local Zustand state.

- Keeps watched movies and TV episodes.
- Supports type filters for all, movies, and TV.
- Supports search by title or episode label.
- Supports sorting by recently watched, oldest first, and title.
- Shows activity buckets for Today, This week, and Earlier.
- Shows progress hints so cards feel closer to a real streaming history view.
- Provides resume actions for previously watched content.

## Recommendations

- Personalization uses watchlist, history, 4-5 star ratings, favorite actors, and genre taste.
- Already saved or recently watched items are excluded from the visible recommendation list.
- The refresh button randomizes the current recommendation pool immediately.
- The automatic refresh cadence keeps recommendations from feeling stale during longer sessions.
- Trending movies and TV shows fill the list when personal signals are still sparse.

## Profile

The Profile page reads real profile stats from `/api/profile/stats`.

- Watched count from `watch_history`.
- Watchlist count from `watchlists`.
- Rating count from `ratings`.
- Favorite actor count from `favorite_actors`.
- Recent activity timeline from watched, saved, and favorite actor records.
- Viewing insights show average rating, movie/TV mix, favorite actor preview, and activity score.
- Account security panel shows provider and password availability.
- Avatar picker remains connected to the existing avatar API and profile update flow.

## Notification Bell

The header notification bell uses Firestore-backed notifications from `/api/notifications`.

- Shows unread counts in the header.
- Refreshes when opened and polls periodically.
- Gives followed series separate preferences for episode releases and matching streaming sources. CineHub checks for updates while the site is open.
- Lets users mark one notification as read.
- Lets users mark all notifications as read.
- Lets users remove read items.
- Opens the linked page when a notification has an `href`.

Typical notification sources:

- Watchlist: item saved updates.
- Source report: report status and source quality updates.
- Contact: message and reply activity.
- Series: grouped release and source alerts that link to the corresponding episode.
- Admin: important account or admin workflow activity.
- System: general app notices.

## Contact

- Contact page stores submissions in Firestore.
- Server sends email automatically with Nodemailer and SMTP.
- Contact emails use a styled HTML template.
- Admin can read contact messages in the dashboard.
- Admin can reply through the app without opening Gmail manually.

## Admin

Admin starts at Dashboard for the most practical operational view.

| Area | Purpose |
| --- | --- |
| Dashboard | Fast overview of users, activity, reports, messages, and system state. |
| Operations | Work queues and a summary of activity and source reports. |
| Analytics | Product and usage signals with paginated data sections. |
| User Management | User list, detail dialog, status/role actions, and pagination. |
| Vietnamese Films | Preview the daily rotation, set daily or weekly overrides, and manage the automatic film pool. |
| Source Reports | Review reported playback issues and update status. |
| Contact Messages | Read messages and reply by email. |
| Notifications | See password reset request counts by hour and when the latest request was made. |
| Activity Logs | Review admin actions and audit context. |
| User Avatar | Manage built-in and uploaded avatars. |
| Settings | Review app, Firebase, TMDB, SMTP, and deployment configuration status. |

Admin UI rules:

- Paginate lists when data grows beyond 5 items.
- Avoid horizontal scrolling in normal dashboard cards.
- Use card-style rows on smaller screens.
- Keep sidebar navigation readable and easy to scan.
- Source Health Monitor summarizes provider reliability, active reports, affected titles, and high-risk sources.
- Users, source reports, and contact messages can be exported as CSV.

## Reliability

- TMDB requests use a short timeout and lightweight in-memory cache.
- Repeated detail, search, discovery, genre, and trending requests reuse cached data for a few minutes.
- TMDB failures still fall back to empty or partial data where possible so pages can render.

## News Studio

- The public News & Reviews page is available on both web and mobile.
- Moderators can save and edit their own unpublished drafts from Moderation.
- Admins manage and publish articles from the Admin workspace.

## SEO And Portfolio Polish

- App metadata describes CineHub as a portfolio-grade movie and TV app.
- Sitemap and robots are generated from the configured app URL.
- Footer links back to the owner portfolio.
- README and docs explain the project for recruiters, reviewers, and future maintainers.

## Maintenance Notes

- Keep notification sources aligned with `src/lib/notifications.ts`.
- Keep profile stats collection names aligned with `/api/profile/stats`.
- Keep API docs aligned with exported route handlers in `src/app/api`.
- When changing detail-page availability logic, keep movie release dates and TV first-air dates timezone-stable.
- For major user-facing updates, bump `package.json`, `package-lock.json`, and `src/lib/app-info.ts`.
- Do not document real environment secrets.
