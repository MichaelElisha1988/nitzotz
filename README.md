# מחזירים את הניצוץ

אתר: https://michaelelisha1988.github.io/nitzotz/ (מתעדכן אוטומטית מ-`main`)

## מבנה
- `index.html`, `css/style.css` - מסכים ועיצוב
- `js/content.js` - כל התוכן
- `js/storage.js` - שמירה (כאן ייכנס Firebase)
- `js/app.js` - לוגיקה
- `js/sync.js`, `js/firebase-config.js`, `firestore.rules` - סנכרון
- `sw.js`, `manifest.webmanifest`, `icons/` - מסך הבית ועבודה בלי אינטרנט

## בניית אפליקציה (על מחשב, Node 22+)
```
npm install
npm run build
npx cap add android   # דורש Android Studio
npx cap add ios       # דורש Mac עם Xcode
npm run sync
npx cap open android
```
`appId` ב-`capacitor.config.json` אי אפשר לשנות אחרי פרסום בחנות.

## הצעדים הבאים
1. תזכורות מקומיות עדינות (`@capacitor/local-notifications`), כבויות כברירת מחדל.
2. להתחברות Google בתוך Capacitor צריך תוסף נייטיב (כרגע הסנכרון מוסתר שם).
3. לבדוק באפליקציה המקורית: גיבוי/שחזור וכפתורי וואטסאפ.
