#!/bin/bash

# Launch Chrome with development-friendly flags for frequent server restarts
# Make this file executable with: chmod +x launch-dev-browser.sh

echo "Launching Chrome with development flags..."
echo "This will disable cache and enable optimal settings for development"

# Try different Chrome locations on macOS
CHROME_LOCATIONS=(
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    "/Applications/Chromium.app/Contents/MacOS/Chromium"
    "/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary"
    "google-chrome"
    "chromium"
)

CHROME_PATH=""
for path in "${CHROME_LOCATIONS[@]}"; do
    if command -v "$path" &> /dev/null || [ -f "$path" ]; then
        CHROME_PATH="$path"
        break
    fi
done

if [ -z "$CHROME_PATH" ]; then
    echo "Chrome not found. Please install Google Chrome or update the path in this script."
    exit 1
fi

# Development flags for optimal experience with frequent server restarts
"$CHROME_PATH" \
    --disable-web-security \
    --disable-features=VizDisplayCompositor \
    --disable-background-timer-throttling \
    --disable-renderer-backgrounding \
    --disable-backgrounding-occluded-windows \
    --disable-background-networking \
    --disable-cache \
    --aggressive-cache-discard \
    --disable-application-cache \
    --disable-offline-load-stale-cache \
    --disk-cache-size=0 \
    --media-cache-size=0 \
    --use-fake-ui-for-media-stream \
    --allow-running-insecure-content \
    --ignore-certificate-errors \
    --autoplay-policy=no-user-gesture-required \
    --user-data-dir="/tmp/chrome-dev-$(date +%s)" \
    --new-window \
    --incognito \
    "http://localhost:5001" &

echo "Chrome launched with development flags"
echo ""
echo "Additional tips for development:"
echo "1. Open DevTools (F12) and go to Network tab"
echo "2. Check 'Disable cache' in DevTools Network tab"
echo "3. Use Cmd+Shift+R for hard refresh after server restarts"
echo "4. Keep DevTools open while developing"
echo ""
echo "If camera access issues occur, allow camera permissions when prompted"
