# SiWi board hub

The web page for the SiWi AZA high board hub, and its server.

- `index.html`: the page. It calls the server at `/api/rpc`.
- `api/`: Vercel functions. `rpc.js` answers the page; `feed.js` is the live calendar feed;
  `ics.js` makes "Add to calendar" files; `cron.js` runs once a day (due-soon emails,
  Instagram tasks, the reminder before each board meeting); `migrate.js` imports the old Google Sheet.
- `lib/`: the server's logic (`hub.js`), database access (`db.js`), emails (`mail.js`, `templates.js`).

Data lives in Postgres on Neon (connected through the Vercel Marketplace, which sets `DATABASE_URL`).
Emails go through Resend.

## Settings (Vercel environment variables)

| Name | What it is |
| --- | --- |
| `DATABASE_URL` | Neon connection string (set by the Neon integration) |
| `BOARD_CODE` | The board code new members type to set up a PIN |
| `RESEND_API_KEY` | Resend key for sending emails |
| `MAIL_FROM` | Sender, e.g. `SiWi board hub <hub@boardhub.siwi2524.com>` |
| `GEMINI_KEY` | Google Gemini key for the AI search (optional) |
| `AI_GATEWAY` | Set to `1` to run AI search through Vercel AI Gateway instead of `GEMINI_KEY` (needs a card on the Vercel account); `AI_GATEWAY_MODEL` picks the model |
| `CRON_SECRET` | Vercel sends it to `/api/cron`; any long random string |
| `DAILY_JOB` | `on` turns on the daily emails and Instagram tasks. Leave unset until the old site's daily trigger is off |
| `TASK_SHEET_URL` | Web app address of the private task sheet's script (optional; set for Production only) |
| `TASK_SHEET_SECRET` | `SECRET` from that script's Script Properties, made by its `setup`. Both must be set, or no tasks are copied |
| `MIGRATE_SECRET` | Only while importing from the Sheet; delete afterwards |

## Task sheet for the phone widget

After a task is added, changed or deleted, and once a day, `lib/tasksheet.js` copies the open tasks
(title, owner, due date, priority, status; no notes) to a private Google Sheet. The script in that sheet
is `google/task-sheet.gs`, with its setup steps at the top. The copy is one way. Keep the sheet unshared.

## Testing

    brew install postgresql@17          # once
    DATABASE_URL=postgres://... npm test   # uses (and empties) that database
    DATABASE_URL=postgres://... node scripts/dev.mjs   # the page on http://localhost:3000

## Publishing a change

Phones keep a saved copy of the page for up to 10 minutes. The page checks `version.txt` each time it opens and reloads when it differs from `BUILD` in `index.html`. When you change the page, raise the number in both places together.

boardhub.siwi2524.com is deployed by Vercel from the `main` branch. Each push to `main` publishes automatically; other branches get preview links.
