// מצב (מרחוק / יחד), מסך היכרות, נעילה בקוד, תזכורת ביומן ומחיקת נתונים
const isHome = () => state.mode === 'home';
const bridgeNow = () => (isHome() ? homeBridgeSteps : tripSteps());

// ---- יציאה וחזרה ----
const dayDate = s => new Date(s + 'T00:00:00');
const daysBetween = (a, b) => Math.round((dayDate(b) - dayDate(a)) / 86400000);
const weekdayName = s => ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'][dayDate(s).getDay()];
const shortDate = s => `${dayDate(s).getDate()}.${dayDate(s).getMonth() + 1}`;
const addDays = (s, n) => { const d = dayDate(s); d.setDate(d.getDate() + n); return toDateStr(d); };
const tripLength = () => daysBetween(state.leaveDate, state.returnDate) + 1;

function tripSteps() {
  const n = tripLength();
  let middle = 0, week = 0;
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(state.leaveDate, i);
    let text;
    if (n === 1) text = tripSingle;
    else if (i === n - 1) text = tripBack;
    else if (i === 0) text = tripOpen;
    else if (i === n - 2) text = tripBefore;
    else if (i % 7 === 0) text = tripWeekly[week++ % tripWeekly.length];
    else text = tripMiddle[middle++ % tripMiddle.length];
    if (state.noPhone[date]) text = noPhoneText;
    return { id: 't:' + date, date, text: `${weekdayName(date)} ${shortDate(date)}: ${text}` };
  });
}

// "חמישי" בהודעות מוחלף לפי יום החזרה בפועל
function tripText(text) {
  if (isHome()) return text;
  const far = daysBetween(toDateStr(new Date()), state.returnDate) > 6;
  const day = weekdayName(state.returnDate);
  const span = tripLength() > 8 ? 'התקופה הזאת' : tripLength() <= 2 ? 'היום הזה' : 'השבוע הזה';
  return text
    .replace('כשאני חוזר בחמישי', far ? 'כשאני חוזר' : `כשאני חוזר ביום ${day}`)
    .replace('לחמישי', far ? 'לרגע שאחזור' : `ליום ${day}`)
    .replace('בחמישי בערב', far ? 'בערב שאחזור' : `ביום ${day} בערב`)
    .replace('בחמישי בלילה', far ? 'בלילה שאחזור' : `ביום ${day} בלילה`)
    .replace('בחמישי', far ? 'כשאחזור' : `ביום ${day}`)
    .replace('השבוע הזה', span);
}

function updateTrip(changed) {
  const leaveInput = document.getElementById('leave-date');
  const returnInput = document.getElementById('return-date');
  let leave = leaveInput.value, back = returnInput.value;
  if (!leave || !back) return renderCountdown();
  if (back < leave) changed === 'leave' ? back = leave : leave = back;
  if (daysBetween(leave, back) > 180) { showToast('אפשר לתכנן עד חצי שנה'); return renderCountdown(); }
  state.leaveDate = leave;
  state.returnDate = back;
  [...landingSteps].forEach(i => delete state.checked[i.id]);
  pickedDay = null;
  saveState();
  renderAll();
}
const landingNow = () => (isHome() ? homeLandingSteps : landingSteps);
const msgsNow = () => (isHome() ? remoteMsgs.filter(m => !m.away && m.cat !== 'thursday') : remoteMsgs);

const voiceNow = () => (isHome() ? voiceIdeas.filter(v => !v.includes('בשטח')) : voiceIdeas);

function applyMode() {
  const home = isHome();
  const set = (id, text) => { document.getElementById(id).textContent = text; };
  set('landing-title', home ? 'נחיתה רכה בסוף היום' : 'נחיתה רכה בחזרה');
  set('landing-sub', home ? '4 צעדים קטנים לעבור מ"מוד עבודה" ל"מוד זוגי":' : '4 צעדים פשוטים בכניסה הביתה כדי לעבור חלק מ"מוד שטח" ל"מוד זוגי":');
  set('bridge-summary', home ? 'כל הצעדים של השבוע' : 'כל התוכנית ליציאה הזאת');
  set('msgs-title', home ? 'הודעות לוואטסאפ' : 'הודעות לוואטסאפ מרחוק');
  set('tab1-label', home ? 'היום' : 'מרחוק');
  set('hero-label', home ? 'השבוע שלכם' : 'החזרה הביתה');
  set('hero-note', home ? 'בלי לחץ ובלי הפחדות — צעד אחד קטן ביום בונה קרבה.' : 'בלי לחץ ובלי הפחדות — צעד אחד קטן ביום מהשטח כבר בונה קרבה.');
  document.getElementById('trip-dates').hidden = home;
  document.getElementById('trip-info').hidden = home;
  set('voice-idea-text', voiceNow()[voiceIdx % voiceNow().length]);
  document.querySelector('[data-thursday]').hidden = home;
  if (home && currentRemoteFilter === 'thursday') currentRemoteFilter = 'all';
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('active', b.dataset.mode === (state.mode || 'away')));
}

function setMode(mode) {
  state.mode = mode;
  saveState();
  renderAll();
}

// מסך היכרות: נשמר בלי לעדכן את זמן השינוי, כדי לא לדרוס את הענן
function finishOnboarding(mode) {
  state.mode = mode;
  store.save(state);
  document.getElementById('welcome').classList.remove('open');
  renderAll();
}

// ---- נעילה בקוד (נשמרת במכשיר בלבד) ----
const PIN_KEY = 'spark_pin';
const getPin = () => { try { return localStorage.getItem(PIN_KEY); } catch { return null; } };
async function hashPin(pin) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('nitzotz:' + pin));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function renderLockSetting() {
  document.getElementById('pin-btn').textContent = getPin() ? 'ביטול הנעילה' : 'הפעלת נעילה';
  document.getElementById('pin-new').hidden = !!getPin();
}
async function togglePin() {
  if (getPin()) {
    localStorage.removeItem(PIN_KEY);
    showToast('הנעילה בוטלה');
  } else {
    const input = document.getElementById('pin-new');
    if (!/^\d{4}$/.test(input.value)) return showToast('צריך 4 ספרות');
    localStorage.setItem(PIN_KEY, await hashPin(input.value));
    input.value = '';
    showToast('הנעילה הופעלה');
  }
  renderLockSetting();
}
function lockIfNeeded() {
  if (!getPin()) return;
  closeBackupModal();
  document.body.classList.add('locked');
  document.getElementById('lock-input').value = '';
}
async function tryUnlock() {
  const input = document.getElementById('lock-input');
  if (input.value.length < 4) return;
  if (await hashPin(input.value) === getPin()) {
    document.body.classList.remove('locked');
    input.blur();
  } else {
    showToast('קוד שגוי');
  }
  input.value = '';
}
async function forgotPin() {
  if (!confirm('הנתונים במכשיר יימחקו והנעילה תבוטל. מה שסונכרן לענן יחזור אחרי התחברות. להמשיך?')) return;
  await sync.signOut();
  wipeDevice();
}

// ---- מחיקה ----
function wipeDevice() {
  [STORAGE_KEY, STORAGE_KEY + '_corrupt', SYNC_UID_KEY, PIN_KEY].forEach(k => localStorage.removeItem(k));
  location.reload();
}
async function deleteAllData() {
  if (sync.needsSignIn()) return showToast('קודם צריך להתחבר, כדי למחוק גם מהענן');
  if (!confirm('למחוק את כל הנתונים, מהמכשיר ומהענן? אי אפשר לשחזר.')) return;
  if (!(await sync.deleteCloud())) return showToast('המחיקה בענן נכשלה. שום דבר לא נמחק מהמכשיר.');
  wipeDevice();
}

// ---- תזכורת יומית דרך היומן של הטלפון ----
function addCalendarReminder() {
  const time = document.getElementById('reminder-time').value;
  if (!time) return showToast('בחר שעה');
  const day = toDateStr(new Date()).replace(/-/g, '');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//nitzotz//HE', 'BEGIN:VEVENT',
    'UID:nitzotz-daily@nitzotz', 'DTSTAMP:' + stamp, `DTSTART:${day}T${time.replace(':', '')}00`, 'DURATION:PT5M',
    'RRULE:FREQ=DAILY', 'SUMMARY:רגע קטן להיום', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:רגע קטן להיום',
    'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  downloadFile(new File([ics], 'reminder.ics', { type: 'text/calendar' }));
}

let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt > 60000) lockIfNeeded();
});

function startExtras() {
  lockIfNeeded();
  renderLockSetting();
  if (!state.mode) document.getElementById('welcome').classList.add('open');
}

// ניצוץ קטן כשמסמנים שמשהו בוצע
let lastTap = null;
addEventListener('pointerdown', e => { lastTap = { x: e.clientX, y: e.clientY }; }, true);
function sparkBurst() {
  if (!lastTap || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < 14; i++) {
    const s = document.createElement('i');
    s.className = 'spark';
    s.style.left = lastTap.x + 'px';
    s.style.top = lastTap.y + 'px';
    document.body.appendChild(s);
    const a = (i / 14) * Math.PI * 2, d = 40 + Math.random() * 46;
    s.animate([{ transform: 'scale(1.6)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px) scale(.2) rotate(120deg)`, opacity: 0 }],
      { duration: 650, easing: 'cubic-bezier(.15,.7,.3,1)' }).onfinish = () => s.remove();
  }
}
