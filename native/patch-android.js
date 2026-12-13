// Passt das von Capacitor erzeugte Android-Projekt an: Symbole, Startbild, Farben, Statusleiste,
// Bildschirm-anlassen, Rechte für pünktliche Timer, Version, Signatur.
const fs = require("fs"), path = require("path");
const app = path.join(__dirname, "..", "android", "app"), res = path.join(app, "src", "main", "res");
const rd = f => fs.readFileSync(f, "utf8"), wr = (f, s) => fs.writeFileSync(f, s);
const BG = "#1f2b2d";

// Symbole (mit einfarbiger Variante für Android-Designs), Mitteilungs-Symbol, Eieruhr-Ton
fs.cpSync(path.join(__dirname, "res"), res, { recursive: true });
fs.rmSync(path.join(res, "drawable-v24", "ic_launcher_foreground.xml"), { force: true });
fs.rmSync(path.join(res, "drawable", "ic_launcher_background.xml"), { force: true });
wr(path.join(res, "values", "ic_launcher_background.xml"), `<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="ic_launcher_background">#FFFFFF</color></resources>\n`);
const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>
</adaptive-icon>
`;
fs.mkdirSync(path.join(res, "mipmap-anydpi-v26"), { recursive: true });
wr(path.join(res, "mipmap-anydpi-v26", "ic_launcher.xml"), adaptive);
wr(path.join(res, "mipmap-anydpi-v26", "ic_launcher_round.xml"), adaptive);

// Startbild: Anthrazit mit dem App-Symbol
for (const d of fs.readdirSync(res)) fs.rmSync(path.join(res, d, "splash.png"), { force: true });
wr(path.join(res, "drawable", "splash.xml"), `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
  <item><color android:color="${BG}"/></item>
  <item android:gravity="center" android:width="120dp" android:height="120dp" android:drawable="@drawable/splash_icon"/>
</layer-list>
`);
let st = rd(path.join(res, "values", "styles.xml"));
if (!st.includes('@drawable/splash</item>') || !st.includes('<item name="android:background">@null</item>')) throw new Error("styles.xml hat sich geändert");
st = st.replace('<item name="android:background">@drawable/splash</item>',
  `<item name="android:background">@drawable/splash</item>\n        <item name="windowSplashScreenBackground">${BG}</item>\n        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>`);
st = st.replace('<item name="android:background">@null</item>',
  `<item name="android:background">@null</item>\n        <item name="android:statusBarColor">@android:color/transparent</item>\n        <item name="android:navigationBarColor">${BG}</item>\n        <item name="android:windowBackground">@color/rb_bg</item>`);
wr(path.join(res, "values", "styles.xml"), st);
wr(path.join(res, "values", "rb_colors.xml"), `<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="rb_bg">${BG}</color></resources>\n`);

// Rechte: pünktliche Timer-Mitteilungen, Vibration
const mf = path.join(app, "src", "main", "AndroidManifest.xml");
let m = rd(mf);
if (!m.includes("USE_EXACT_ALARM")) m = m.replace('<uses-permission android:name="android.permission.INTERNET" />',
  `<uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.USE_EXACT_ALARM" />
    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" android:maxSdkVersion="32" />
    <uses-permission android:name="android.permission.VIBRATE" />`);
if (!m.includes("USE_EXACT_ALARM")) throw new Error("AndroidManifest.xml: Rechte nicht eingefügt");
wr(mf, m);

// Für die Web-App: Höhe der Statusleiste (RBNative.top() in CSS-Pixeln) und Bildschirm anlassen (RBNative.keepOn)
// Ton (Eieruhr) darf ohne erneutes Tippen spielen, z. B. nach dem Zurückkehren in die App
const pkg = path.join(app, "src", "main", "java", "de", "lianeh", "rezeptbuch");
wr(path.join(pkg, "MainActivity.java"), `package de.lianeh.rezeptbuch;

import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        final float dens = getResources().getDisplayMetrics().density;
        int id = getResources().getIdentifier("status_bar_height", "dimen", "android");
        final int px = id > 0 ? getResources().getDimensionPixelSize(id) : 0;
        getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
        getBridge().getWebView().addJavascriptInterface(new Object() {
            @JavascriptInterface
            public int top() { return Math.round(px / dens); }
            @JavascriptInterface
            public void keepOn(final boolean on) {
                runOnUiThread(() -> {
                    if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                });
            }
        }, "RBNative");
    }
}
`);

// Version und Signatur
const bg = path.join(app, "build.gradle");
let g = rd(bg);
const run = parseInt(process.env.BUILD_NUMBER || "1", 10);
g = g.replace(/versionCode \d+/, "versionCode " + run).replace(/versionName "[^"]*"/, `versionName "1.${run}"`);
g = g.replace("    buildTypes {", `    signingConfigs {
        release {
            storeFile file("rezeptbuch.jks")
            storePassword System.getenv("RB_KEY_PASS")
            keyAlias "rezeptbuch"
            keyPassword System.getenv("RB_KEY_PASS")
        }
    }
    buildTypes {`).replace("            minifyEnabled false", "            minifyEnabled false\n            signingConfig signingConfigs.release");
wr(bg, g);
console.log("Android-Projekt angepasst, Version 1." + run);
