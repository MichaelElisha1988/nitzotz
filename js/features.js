// עשרה פיצ'רים: ימים בלי טלפון, מה היא אוהבת, תאריכים, מועדפים והודעות משלי,
// כרטיס תמונה, שמי כוכבים, גרף חיבור, הפתעה, טיימר ושוברים
const el = id => document.getElementById(id);
const today = () => toDateStr(new Date());

// ---- 1. ימים בלי טלפון (טיסה, שטח) ----
const noPhoneText = 'יום בלי טלפון. תשאיר לה מראש פתק או הודעה, ותגיד מתי תהיה זמין שוב.';
function toggleNoPhone() {
  const step = bridgeNow()[shownDay()];
  if (!step.date) return;
  state.noPhone[step.date] = !state.noPhone[step.date];
  saveState();
  renderAll();
}

// ---- 2-4. רשימות אישיות ----
function addItem(key, item) { state[key].push(item); saveState(); renderAll(); }
function removeItem(key, i) { state[key].splice(i, 1); saveState(); renderAll(); }
const removeBtn = (key, i) => `<button class="backup-btn" aria-label="מחיקה" onclick="removeItem('${key}', ${i})">✕</button>`;
function addFrom(inputId, key) {
  const v = el(inputId).value.trim();
  if (!v) return;
  el(inputId).value = '';
  addItem(key, v);
}
function addDate() {
  const name = el('date-name').value.trim(), date = el('date-value').value;
  if (!name || !date) return showToast('צריך שם ותאריך');
  el('date-name').value = el('date-value').value = '';
  addItem('dates', { name, date });
}
function daysToNext(date) {
  const now = dayDate(today()), d = dayDate(date);
  d.setFullYear(now.getFullYear());
  if (d < now) d.setFullYear(now.getFullYear() + 1);
  return Math.round((d - now) / 86400000);
}
function toggleFav(text) {
  const i = state.favs.indexOf(text);
  i < 0 ? state.favs.push(text) : state.favs.splice(i, 1);
  saveState();
  renderRemoteMsgs();
}

// ---- 5. כרטיס תמונה לשיתוף ----
async function shareCard(text) {
  const c = document.createElement('canvas');
  c.width = c.height = 1080;
  const x = c.getContext('2d');
  const sky = x.createLinearGradient(0, 0, 0, 1080);
  sky.addColorStop(0, '#241A3F'); sky.addColorStop(.55, '#4B2A5C'); sky.addColorStop(1, '#A8486A');
  x.fillStyle = sky; x.fillRect(0, 0, 1080, 1080);
  x.fillStyle = '#FFC9A3';
  [[90, 120], [250, 70], [880, 150], [990, 330], [140, 380], [760, 60]].forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 4, 0, 7); x.fill(); });
  x.fillStyle = '#281738';
  x.beginPath(); x.moveTo(0, 930); x.bezierCurveTo(300, 850, 640, 1010, 1080, 890); x.lineTo(1080, 1080); x.lineTo(0, 1080); x.fill();
  await document.fonts.ready;
  x.direction = 'rtl'; x.textAlign = 'center'; x.fillStyle = '#FFF8F5';
  x.font = "700 62px 'Frank Ruhl Libre', serif";
  const lines = [''];
  text.split(' ').forEach(w => {
    const i = lines.length - 1, next = lines[i] ? lines[i] + ' ' + w : w;
    x.measureText(next).width > 880 && lines[i] ? lines.push(w) : (lines[i] = next);
  });
  lines.forEach((l, i) => x.fillText(l, 540, 520 - (lines.length - 1) * 45 + i * 90));
  c.toBlob(async b => {
    const file = new File([b], 'nitzotz.png', { type: 'image/png' });
    // בטלפון פותחים את תפריט השיתוף, ובמחשב מורידים
    if (navigator.canShare?.({ files: [file] })) {
      try { return await navigator.share({ files: [file] }); }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    downloadFile(file);
  });
}

// ---- 6. שמי כוכבים: כוכב לכל צעד שבוצע ----
function renderSky() {
  const n = Object.values(state.checked).filter(Boolean).length + state.customTasks.filter(t => t.done).length;
  const stars = Array.from({ length: Math.min(n, 150) }, (_, i) => {
    const px = (i * 61.8 + 7) % 96 + 2, py = (i * 38.2 + 13) % 86 + 7;
    return `<circle cx="${px * 3}" cy="${py * 1.4}" r="${1.6 + (i % 3) * .7}"/>`;
  }).join('');
  el('sky').innerHTML = `<svg viewBox="0 0 300 140" role="img" aria-label="${n} כוכבים">${stars}</svg>`;
  el('sky-text').textContent = n === 1 ? 'צעד ראשון, כוכב ראשון בשמיים שלכם.' : n ? `${n} צעדים, ${n} כוכבים בשמיים שלכם.` : 'כל צעד שתסמן ידליק כאן כוכב.';
}

// ---- 7. גרף חיבור מהיומן ----
function renderChart() {
  const last = state.journal.filter(j => Number(j.rating)).slice(0, 14).reverse();
  el('chart').innerHTML = last.map(j => `<i style="height:${Number(j.rating) * 20}%" title="${esc(j.date)}: ${Number(j.rating)}"></i>`).join('');
  el('chart-text').textContent = last.length === 1 ? 'רשומה אחת עד עכשיו.' : last.length ? `${last.length} הרשומות האחרונות, מהישנה (מימין) לחדשה.` : 'אחרי הרשומה הראשונה ביומן יופיע כאן גרף.';
}

// ---- 8. תפתיע אותי ----
const surprises = [
  'תזמין לה קפה ומאפה עד הבית.', 'תשלח לה תמונה ישנה שלכם עם משפט אחד.', 'תחביא לה פתק בתיק או על המראה.',
  'תשלח לה שיר, ותכתוב למה דווקא אותו.', 'תקבע לה זמן לעצמה, ותדאג לילדים או לסידורים.', 'תשאל מה בא לה לאכול, ותדאג שזה יקרה.',
  'תקליט לה 20 שניות של "למה אני שמח שבחרתי בך".', 'תקנה את החטיף שהיא אוהבת, בלי סיבה.'
];
let lastSurprise = -1;
function surprise() {
  let i;
  do i = Math.floor(Math.random() * surprises.length); while (i === lastSurprise);
  lastSurprise = i;
  el('surprise-text').textContent = surprises[i];
}

// ---- 9. טיימר לחיבוק ולהקשבה ----
let timer;
function startTimer(seconds) {
  clearInterval(timer);
  const end = Date.now() + seconds * 1000;
  const tick = () => {
    const left = Math.max(0, Math.round((end - Date.now()) / 1000));
    el('timer-text').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if (left) return;
    clearInterval(timer);
    navigator.vibrate?.([200, 100, 200]);
    sparkBurst();
    showToast('איזה יופי ❤️');
  };
  tick();
  timer = setInterval(tick, 250);
}

// ---- 10. שוברים לאשתך ----
const coupons = ['ארוחת בוקר במיטה', 'עיסוי של 20 דקות', 'ערב שלם בלי כלים', 'שנת צהריים, אני על הבית', 'דייט שאת בוחרת'];
const couponText = i => `שובר אישי ממני: ${coupons[i]}. בתוקף מתי שתרצי ❤️`;
const waLink = t => `https://wa.me/?text=${encodeURIComponent(t)}`;

function renderFeatures() {
  const away = !isHome(), step = bridgeNow()[shownDay()];
  el('nophone-btn').hidden = !away;
  el('nophone-btn').textContent = step.date && state.noPhone[step.date] ? 'ביטול "בלי טלפון"' : 'ביום הזה אין לי טלפון';
  el('likes-list').innerHTML = state.likes.map((t, i) => `<div class="row-between item"><span>${esc(t)}</span>${removeBtn('likes', i)}</div>`).join('');
  el('dates-list').innerHTML = state.dates.map((d, i) => ({ d, i, n: daysToNext(d.date) })).sort((a, b) => a.n - b.n)
    .map(({ d, i, n }) => `<div class="row-between item"><span>${esc(d.name)}<small>${n ? `בעוד ${n} ימים` : 'היום!'}</small></span>${removeBtn('dates', i)}</div>`).join('');
  const mine = [...state.myMsgs.map((t, i) => ({ t, i })), ...state.favs.filter(t => !state.myMsgs.includes(t)).map(t => ({ t }))];
  el('mine-list').innerHTML = mine.map(({ t, i }) => `<div class="msg-box bubble"><div class="msg-text">${esc(t)}</div><div class="msg-actions">
      <a class="btn btn-sage btn-sm" target="_blank" href="${waLink(t)}">שלח בוואטסאפ</a>
      <button class="btn btn-soft btn-sm" data-text="${esc(t)}" onclick="shareCard(this.dataset.text)">כתמונה</button>
      ${i === undefined ? `<button class="btn btn-soft btn-sm" data-text="${esc(t)}" onclick="toggleFav(this.dataset.text)">הסרה</button>` : removeBtn('myMsgs', i)}
    </div></div>`).join('');
  el('coupon-list').innerHTML = coupons.map((c, i) => `<div class="row-between item"><span>${c}</span><a class="btn btn-sage btn-sm" target="_blank" href="${waLink(couponText(i))}">שליחה</a></div>`).join('');
  renderSky();
  renderChart();
}
