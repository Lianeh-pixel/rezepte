#!/bin/bash
# Firefox im Feder-Design (Fedora): installiert das Theme "Linie", aktiviert es,
# macht den Feinschliff, stellt die Größe auf 1.3 und startet Firefox neu.
# Alles rückgängig machen: bash firefox-linie.sh --zurueck
GROESSE=1.3
main() {
set -e
F=/usr/lib64/firefox; Z=$F/browser/extensions; ID=linie@lia-themes
[ "$(id -u)" != 0 ] || { echo "Bitte ohne sudo starten."; exit 1; }
if [ ! -x "$F/firefox" ]; then
  echo "Firefox liegt hier nicht als normales Fedora-Paket (vielleicht als Flatpak). Es wurde nichts verändert."; exit 1
fi
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT

profile() {  # alle Firefox-Profile, alter und neuer Speicherort
  local d p
  for d in "$HOME/.mozilla/firefox" "${XDG_CONFIG_HOME:-$HOME/.config}/mozilla/firefox"; do
    [ -f "$d/profiles.ini" ] || continue
    sed -n 's/\r$//; s/^Path=//p' "$d/profiles.ini" | while IFS= read -r p; do
      case "$p" in /*) ;; *) p="$d/$p";; esac
      [ ! -f "$p/prefs.js" ] || printf '%s\n' "$p"
    done
  done | sort -u
}
schliessen() {
  pgrep -u "$(id -u)" -x firefox >/dev/null || return 0
  echo "Firefox wird geschlossen ..."
  pkill -TERM -u "$(id -u)" -x firefox || true
  for _ in $(seq 60); do pgrep -u "$(id -u)" -x firefox >/dev/null || return 0; sleep .5; done
  echo "Firefox lässt sich nicht schließen. Bitte von Hand schließen und den Befehl nochmal starten."; exit 1
}
block_weg() {  # nur die eigenen Abschnitte entfernen (auch die der älteren Dateien)
  [ -f "$1" ] || return 0
  awk '/^(\/\*|\/\/) >>> (Feinschliff|Tab-Linie) \(Firefox-Themes\)/{w=1} !w{print} /^(\/\*|\/\/) <<< (Feinschliff|Tab-Linie) \(Firefox-Themes\)/{w=0}' "$1" > "$T/neu"
  if [ -s "$T/neu" ]; then cat "$T/neu" > "$1"; else rm -f "$1"; fi
}
zeilenende() { [ ! -s "$1" ] || [ -z "$(tail -c1 "$1")" ] || echo >> "$1"; }
theme_an() {  # theme_an <profil> <id>: Theme auswählen, Firefox muss geschlossen sein
  python3 - "$1" "$2" <<'PY'
import json,os,sys,time,uuid
p,ziel=sys.argv[1:]; j=os.path.join(p,'extensions.json')
try: d=json.load(open(j,encoding='utf-8'))
except (OSError,ValueError): sys.exit(3)
t=[a for a in d['addons'] if a.get('type')=='theme']
z=[a for a in t if a['id']==ziel]
if not z and ziel=='linie@lia-themes' and d.get('schemaVersion')==37:  # für dieses Profil neu: eintragen
    n=int(time.time()*1000); f='/usr/lib64/firefox/browser/extensions/'+ziel+'.xpi'
    z=[dict(id=ziel,syncGUID='{%s}'%uuid.uuid4(),version='1.0',type='theme',loader=None,updateURL=None,installOrigins=None,
        manifestVersion=2,optionsURL=None,optionsType=None,optionsBrowserStyle=True,aboutURL=None,
        defaultLocale=dict(name='Linie',description='Ruhiges Anthrazit mit feiner Farblinie',creator=None,developers=None,translators=None,contributors=None),
        visible=True,active=False,userDisabled=True,appDisabled=False,embedderDisabled=False,installDate=n,updateDate=n,applyBackgroundUpdates=1,
        path=f,skinnable=False,sourceURI=None,releaseNotesURI=None,softDisabled=False,foreignInstall=True,strictCompatibility=True,locales=[],
        targetApplications=[dict(id='toolkit@mozilla.org',minVersion='140.0',maxVersion=None)],targetPlatforms=[],signedDate=None,seen=True,
        dependencies=[],userPermissions=None,optionalPermissions=None,requestedPermissions=None,icons={},iconURL=None,
        blocklistAttentionDismissed=False,blocklistState=0,blocklistURL=None,startupData=None,hidden=False,
        installTelemetryInfo=dict(source='app-global',method='sideload'),recommendationState=None,
        rootURI='jar:file://'+f+'!/',location='app-global')]
    d['addons']+=z; t+=z
if not z: sys.exit(3)
if all(a.get('active') for a in z): sys.exit(0)
for a in t:
    an=a['id']==ziel; a['userDisabled']=not an; a['active']=an
    if an: a['seen']=True
with open(j+'.neu','w',encoding='utf-8') as f: json.dump(d,f)
os.replace(j+'.neu',j)
c=os.path.join(p,'addonStartup.json.lz4')
if os.path.exists(c): os.remove(c)
q=os.path.join(p,'prefs.js'); l=[x for x in open(q,encoding='utf-8') if '"extensions.activeThemeID"' not in x]
l.append('user_pref("extensions.activeThemeID", "%s");\n'%ziel)
open(q,'w',encoding='utf-8').writelines(l)
PY
}

if [ -z "$(profile)" ]; then echo "Kein Firefox-Profil gefunden. Bitte Firefox einmal starten und den Befehl nochmal ausführen."; exit 1; fi

if [ "$1" = "--zurueck" ]; then
  sudo -v; schliessen
  profile | while IFS= read -r p; do
    theme_an "$p" default-theme@mozilla.org || true
    block_weg "$p/chrome/userChrome.css"; block_weg "$p/user.js"
    sed -i '/"layout.css.devPixelsPerPx"/d; /"toolkit.legacyUserProfileCustomizations.stylesheets"/d' "$p/prefs.js"
  done
  sudo rm -f "$Z/$ID.xpi"; echo "Alles zurückgestellt."
else
  base64 -d > "$T/$ID.xpi" <<'ENDE'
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
AFBLBQYAAAAAAwADAPEAAAD3BQAAAAA=
ENDE
  if [ ! -r "$Z/$ID.xpi" ] || [ "$(sha256sum < "$T/$ID.xpi")" != "$(sha256sum < "$Z/$ID.xpi")" ]; then
    echo "Das Theme wird installiert (dafür braucht es dein Passwort)."
    sudo mkdir -p "$Z"; sudo install -m 644 "$T/$ID.xpi" "$Z/$ID.xpi"
  fi
  schliessen
  profile | while IFS= read -r p; do
    c="$p/chrome/userChrome.css"; u="$p/user.js"; mkdir -p "$p/chrome"
    block_weg "$c"; block_weg "$u"; zeilenende "$c"; zeilenende "$u"
    [ ! -f "$u" ] || sed -i '/"layout.css.devPixelsPerPx"/d' "$u"
    cat >> "$c" <<'CSS'
/* >>> Feinschliff (Firefox-Themes) */
/* Aktiver Tab nur unterstrichen */
.tabbrowser-tab > .tab-stack > .tab-background[selected]:not([multiselected]) {
  background: linear-gradient(#5CC3C7, #5CC3C7) center bottom / calc(100% - 16px) 2px no-repeat !important;
  outline-color: transparent !important;
  border-radius: 0 !important;
  box-shadow: none !important;
}
/* Platz unter der Lesezeichenleiste */
#PersonalToolbar:not([collapsed="true"]) {
  padding-bottom: 8px !important;
  max-height: none !important;
}
/* Konto-Symbol ausblenden (Anmeldung bleibt) */
#fxa-toolbar-menu-button { display: none !important; }
/* <<< Feinschliff (Firefox-Themes) */
CSS
    cat >> "$u" <<JS
// >>> Feinschliff (Firefox-Themes)
user_pref("toolkit.legacyUserProfileCustomizations.stylesheets", true);
user_pref("layout.css.devPixelsPerPx", "$GROESSE");
// <<< Feinschliff (Firefox-Themes)
JS
    theme_an "$p" "$ID" || echo "Bitte das Theme \"Linie\" einmal von Hand aktivieren: Menü > Erweiterungen und Themes > Themes."
  done
  echo "Fertig: Theme Linie, Feinschliff und Größe $GROESSE."
fi
profile | while IFS= read -r p; do  # offene Tabs beim nächsten Start einmalig wiederherstellen
  echo 'user_pref("browser.sessionstore.resume_session_once", true);' >> "$p/prefs.js"
done
echo "Firefox wird geöffnet."
setsid -f firefox >/dev/null 2>&1 </dev/null
}
main "$@"
