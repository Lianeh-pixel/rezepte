// Die Android-App lädt die Web-App direkt von GitHub Pages (server.url in capacitor.config.json),
// so kommen neue Versionen automatisch an. www/ enthält nur eine Ersatzseite, falls die Adresse nicht erreichbar ist.
const fs = require("fs"), path = require("path");
const www = path.join(__dirname, "..", "www");
fs.rmSync(www, { recursive: true, force: true }); fs.mkdirSync(www);
fs.writeFileSync(path.join(www, "index.html"), `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Rezeptbuch</title></head>
<body style="margin:0;background:#1f2b2d;color:#fff;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;text-align:center">
<div><p>Keine Verbindung.</p><button onclick="location.href='https://lianeh-pixel.github.io/rezepte/'" style="font:inherit;padding:10px 18px;border-radius:999px;border:0;background:#1B8C91;color:#0d1f21">Nochmal versuchen</button></div></body></html>`);
console.log("www fertig");
