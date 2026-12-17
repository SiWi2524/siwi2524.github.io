#!/bin/sh
# Waits (up to 3 minutes) for a Gemini API key to appear on the clipboard, then saves it
# to the Vercel project as the secret GEMINI_KEY and clears the clipboard.
# Start this first, then copy the key. The key is never printed.
cd "$(dirname "$0")/.." || exit 1
echo "Waiting for a Gemini key on the clipboard. Copy it now (up to 3 minutes)..."
i=0
while [ $i -lt 180 ]; do
  k=$(pbpaste | tr -d ' \n\r\t')
  if printf '%s' "$k" | grep -Eq '^(AIza[0-9A-Za-z_-]{35}|AQ\.[0-9A-Za-z_.-]{20,200})$'; then
    printf '%s' "$k" | vercel env add GEMINI_KEY --environment production --sensitive --force >/dev/null 2>&1 \
      && echo "Saved GEMINI_KEY to Vercel (production)." || echo "Found the key, but Vercel didn't save it."
    printf '' | pbcopy
    echo "Clipboard cleared."
    exit 0
  fi
  i=$((i + 1)); sleep 1
done
echo "No Gemini key showed up on the clipboard. Nothing was changed."
exit 1
