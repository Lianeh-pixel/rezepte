// Erzeugt die Android-Symbole, das Startbild, das Mitteilungs-Symbol und den Eieruhr-Ton.
// Einmalig lokal ausführen: node native/make-res.js  (braucht Playwright/Chromium)
const fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const root = path.join(__dirname, ".."), out = path.join(__dirname, "res");
const mask = fs.readFileSync(path.join(root, "icons", "maskable.svg"), "utf8");
const WHITE = '<rect width="512" height="512" fill="#ffffff"/>';
const fg = mask.replace(WHITE, "");
const mono = fg.replace(/(fill|stroke)="#[0-9A-Fa-f]{6}"/g, (m, a) => `${a}="#ffffff"`);
const round = mask.replace(WHITE, '<circle cx="256" cy="256" r="256" fill="#ffffff"/>');
const sq = mask.replace(WHITE, '<rect width="512" height="512" rx="96" fill="#ffffff"/>');
// Mitteilungs-Symbol: weißer Zweig, größer (Android zeigt nur die Form)
const stat = mono.replace(/scale\(0\.86\)/, "scale(1.25)");
const D = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  async function png(src, size, file, pad = 0) {
    await p.setViewportSize({ width: size, height: size });
    const inner = size - 2 * pad;
    await p.setContent(`<html><body style="margin:0;background:transparent"><div style="padding:${pad}px">${src.replace("<svg ", `<svg width="${inner}" height="${inner}" style="display:block" `)}</div></body></html>`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await p.screenshot({ path: file, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  }
  for (const [d, f] of Object.entries(D)) {
    await png(sq, 48 * f, `${out}/mipmap-${d}/ic_launcher.png`);
    await png(round, 48 * f, `${out}/mipmap-${d}/ic_launcher_round.png`);
    // Vordergrund für adaptive Symbole: 108dp, sichtbar sind die mittleren 72dp
    await png(fg, 108 * f, `${out}/mipmap-${d}/ic_launcher_foreground.png`, 18 * f);
    await png(mono, 108 * f, `${out}/mipmap-${d}/ic_launcher_monochrome.png`, 18 * f);
    await png(stat, 24 * f, `${out}/drawable-${d}/ic_stat_timer.png`);
  }
  await png(round, 288, `${out}/drawable-nodpi/splash_icon.png`);
  await b.close();

  // Eieruhr-Klingeln wie in der App (ring() in app.js), dreimal mit Pause, als WAV
  const R = 44100, parts = [[2380, 1], [3460, .55], [5150, .3], [7020, .14]], hits = [];
  for (let rep = 0; rep < 3; rep++) for (let k = 0; k < 42; k++) hits.push({ t: rep * 3.4 + .02 + k * .058, jit: 1 + (Math.random() - .5) * .006, vel: .75 + Math.random() * .25 });
  const len = Math.ceil(R * (2 * 3.4 + .02 + 41 * .058 + .35)), buf = new Float32Array(len);
  for (const hh of hits) for (const [f, a] of parts) {
    const s0 = Math.floor(hh.t * R), n = Math.floor(.3 * R);
    for (let i = 0; i < n && s0 + i < len; i++) { const tt = i / R;
      const env = tt < .002 ? tt / .002 : Math.exp(Math.log(.0008) * (tt - .002) / .278);
      buf[s0 + i] += .22 * a * hh.vel * env * Math.sin(2 * Math.PI * f * hh.jit * tt); }
  }
  const wav = Buffer.alloc(44 + len * 2);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + len * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(R, 24); wav.writeUInt32LE(R * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(len * 2, 40);
  for (let i = 0; i < len; i++) wav.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(buf[i] * 32767))), 44 + i * 2);
  fs.mkdirSync(`${out}/raw`, { recursive: true }); fs.writeFileSync(`${out}/raw/eieruhr.wav`, wav);
  console.log("fertig");
})();
