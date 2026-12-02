# Allusion Web Clipper

`web-extension/` holds the source of the [Chrome extension](https://chrome.google.com/webstore/detail/allusion-web-clipper/gjceheijjnmdfcolopodbopfoaicobna) and the [Firefox add-on](https://addons.mozilla.org/nl/firefox/addon/allusion-web-clipper/). Right-click an image to download it into a Location that Allusion watches; you can then tag the last downloaded image.

## Publishing

Zip the files in `web-extension/` and upload the zip to the [Chrome dev console](https://chrome.google.com/webstore/devconsole) and the [Firefox dev hub](https://addons.mozilla.org/nl/developers/addon/allusion-web-clipper/edit).

## How it works

`server.ts` runs an HTTP server on port `5454` for the extension. It runs only when browser extension support is on in settings: the OS asks the user to allow network access, and asking on startup without explanation looks malicious.

Any web page can send requests to `localhost`, so the server rejects requests with a non-extension `Origin` or a `Host` other than localhost, files without an image extension (`IMG_EXTENSIONS`) and bodies over 100 MB. The published extension names files after the MIME subtype, so `svg+xml` and `x-icon` are mapped to `svg` and `ico`.

The download folder must be inside a watched Location (settings enforce this), so a sent image is imported automatically. Tags set in the extension go to the renderer process, which saves them to the database.

When the window is closed, the database is unreachable (IndexedDB only works in a browser window). Tags then go to a queue file on disk and are saved when the window opens again.
