# SiWi board hub

The web page for the SiWi AZA high board hub. The data lives in a Google Sheet behind a Google Apps Script web app; this page talks to it.

## Publishing a change

Phones keep a saved copy of the page for up to 10 minutes. The page checks `version.txt` each time it opens and reloads when it differs from `BUILD` in `index.html`. When you change the page, raise the number in both places together.

## Hosting

boardhub.siwi2524.com is deployed by Vercel from the `main` branch of this repo. Each push to `main` publishes automatically.
