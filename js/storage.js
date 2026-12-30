// שכבת האחסון. בהמשך הסנכרון ל-Firebase ייכנס כאן.
const STORAGE_KEY = 'spark_app_v1';

function toDateStr(d) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function nextThursday() {
  const d = new Date();
  d.setDate(d.getDate() + (4 - d.getDay() + 7) % 7);
  return toDateStr(d);
}
function currentWeekStart() {
  const d = new Date();
  d.setDate(d.getDate() - d.getDay()); // יום ראשון
  return toDateStr(d);
}

const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);

function normalizeState(raw) {
  const s = isObject(raw) ? { ...raw } : {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.returnDate)) s.returnDate = nextThursday();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.leaveDate) || s.leaveDate > s.returnDate) {
    const start = currentWeekStart();
    s.leaveDate = start < s.returnDate ? start : s.returnDate;
  }
  if (!isObject(s.checked)) s.checked = {};
  s.customTasks = Array.isArray(s.customTasks) ? s.customTasks.filter(t => isObject(t) && typeof t.text === 'string') : [];
  s.journal = Array.isArray(s.journal) ? s.journal.filter(isObject) : [];
  if (!isObject(s.noPhone)) s.noPhone = {};
  for (const k of ['likes', 'favs', 'myMsgs']) s[k] = Array.isArray(s[k]) ? s[k].filter(t => typeof t === 'string') : [];
  s.dates = Array.isArray(s.dates) ? s.dates.filter(d => isObject(d) && typeof d.name === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.date)) : [];
  if (![1, 2, 3, 4].includes(s.quizResult)) s.quizResult = null;
  if (s.mode !== 'away' && s.mode !== 'home') delete s.mode;
  return s;
}

const store = {
  load() {
    let text = null;
    try {
      text = localStorage.getItem(STORAGE_KEY);
      return normalizeState(JSON.parse(text || '{}'));
    } catch {
      // נתון פגום: שומרים עותק בצד ומתחילים נקי
      try { if (text) localStorage.setItem(STORAGE_KEY + '_corrupt', text); } catch {}
      return normalizeState({});
    }
  },
  save(s) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); return true; }
    catch { return false; }
  }
};
