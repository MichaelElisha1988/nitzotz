// מעתיק את קבצי האתר ל-www, התיקייה ש-Capacitor אורז לאפליקציה
import { cpSync, rmSync, mkdirSync } from 'node:fs';
rmSync('www', { recursive: true, force: true });
mkdirSync('www');
for (const f of ['index.html', 'privacy.html', 'css', 'js', 'icons', 'manifest.webmanifest']) {
  cpSync(f, `www/${f}`, { recursive: true });
}
