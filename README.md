# מחזירים את הניצוץ

אתר: https://michaelelisha1988.github.io/nitzotz/ (מתעדכן אוטומטית מ-`main`)

## מבנה
- `index.html`, `css/style.css` - מסכים ועיצוב
- `js/content.js` - כל התוכן
- `js/storage.js` - שמירה (כאן ייכנס Firebase)
- `js/app.js` - לוגיקה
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
2. Firebase: פרויקט, התחברות, Firestore עם הרשאות שכל משתמש רואה רק את שלו, והעברת הנתונים הקיימים.
3. לבדוק באפליקציה המקורית: גיבוי/שחזור וכפתורי וואטסאפ.
