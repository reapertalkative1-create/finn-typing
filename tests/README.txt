Run: pip install -r tests/requirements.txt
Set CHROMIUM_PATH to the installed Chromium executable (default /usr/bin/chromium).
Run: python tests/test_browser.py
The harness loads the actual source and embeds local assets in Chromium; it does not test a deployed Cloudflare server.
