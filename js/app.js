let state = store.load();

function saveState() {
  state.updatedAt = Date.now();
  if (!store.save(state)) showToast('לא הצלחנו לשמור במכשיר');
  sync.push();
}

// בתחילת כל שבוע הצ'קליסטים של "גשר לחמישי" ו"נחיתה רכה" מתאפסים
function rollWeek() {
  const week = currentWeekStart();
  if (state.weekStart === week) return;
  if (state.weekStart) {
    [...bridgeSteps, ...landingSteps, ...homeBridgeSteps, ...homeLandingSteps].forEach(i => delete state.checked[i.id]);
  }
  if (state.returnDate < week) { state.returnDate = nextThursday(); state.leaveDate = week; }
  state.weekStart = week;
  store.save(state);
}

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => t.classList.remove('show'), 2000);
}

function switchTab(name, btn) {
  document.querySelectorAll('.tab-section').forEach(s => s.classList.remove('active'));
  document.getElementById('tab-' + name).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b => { b.classList.remove('active'); b.removeAttribute('aria-current'); });
  if (btn) { btn.classList.add('active'); btn.setAttribute('aria-current', 'page'); }
  if (name === 'remote') renderBridge();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// --- REMOTE DATA ---



let voiceIdx = 0;

// --- הגשר: ראשון עד חמישי ---
const dayNames = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי'];
let pickedDay = null;
const todayIndex = () => {
  if (isHome()) return Math.min(new Date().getDay(), 4);
  return Math.max(0, Math.min(daysBetween(state.leaveDate, toDateStr(new Date())), tripLength() - 1));
};
const shownDay = () => Math.min(pickedDay ?? todayIndex(), bridgeNow().length - 1);
const houseIcon = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 11 8-7 8 7v9H4v-9Zm6 9v-5h4v5"/></svg>';

function renderBridge() {
  const steps = bridgeNow();
  const sel = shownDay();
  const path = document.getElementById('bridge-path');
  path.classList.toggle('short', steps.length < 5);
  path.classList.toggle('scroll', steps.length > 5);
  path.style.gridTemplateColumns = steps.length > 5 ? '' : `repeat(${steps.length}, 1fr)`;
  path.innerHTML = steps.map((s, i) => {
    const name = s.date ? weekdayName(s.date) : dayNames[i];
    const mark = state.checked[s.id] ? '✓' : s.date && i === steps.length - 1 ? houseIcon : i + 1;
    return `<button class="stop ${state.checked[s.id] ? 'done' : ''} ${i === sel ? 'selected' : ''}" onclick="pickDay(${i})" aria-pressed="${i === sel}" aria-label="${name}${state.checked[s.id] ? ', בוצע' : ''}"><b>${mark}</b>${name}${s.date ? `<small>${shortDate(s.date)}</small>` : ''}</button>`;
  }).join('');
  path.onscroll = steps.length > 5 ? () => bendArch(path) : null;
  if (steps.length > 5) { centerStop(path); bendArch(path); }
  else path.scrollLeft = 0;
  const step = steps[sel];
  document.getElementById('trip-info').textContent = `יום ${sel + 1} מתוך ${steps.length} · ${steps.filter(s => state.checked[s.id]).length} בוצעו`;
  document.getElementById('today-text').textContent = step.text.replace(/^[^:]+:\s*/, '');
  const btn = document.getElementById('today-btn');
  btn.textContent = state.checked[step.id] ? 'בוצע ✓ (ביטול)' : 'סימון כבוצע';
  btn.classList.toggle('done', !!state.checked[step.id]);
  renderFeatures();
}
// גוללים את רצועת הימים כך שהיום הנבחר באמצע, בלי להזיז את העמוד
function centerStop(path) {
  const stop = path.querySelector('.selected');
  if (!stop) return;
  const a = stop.getBoundingClientRect(), b = path.getBoundingClientRect();
  path.scrollLeft += a.left + a.width / 2 - (b.left + b.width / 2);
}
// כל יום יורד לפי המרחק שלו מאמצע המסך, כדי לשבת על הקשת
function bendArch(path) {
  const box = path.getBoundingClientRect();
  if (!box.width) return;
  for (const stop of path.children) {
    const r = stop.getBoundingClientRect();
    const x = (r.left + r.width / 2 - box.left) / box.width;
    stop.style.setProperty('--lift', `${30 * Math.min(((x - .5) / .4) ** 2, 1.6)}px`);
  }
}
function pickDay(i) { pickedDay = i; renderBridge(); }
function toggleToday() { toggleCheck(bridgeNow()[shownDay()].id); }

function renderCountdown() {
  document.getElementById('leave-date').value = state.leaveDate;
  document.getElementById('return-date').value = state.returnDate;
  const now = new Date(); now.setHours(0,0,0,0);
  const target = new Date(state.returnDate + 'T00:00:00');
  const diff = Math.round((target - now) / (1000 * 60 * 60 * 24));
  const el = document.getElementById('countdown-text');
  if (isHome()) { el.textContent = 'צעד קטן להיום'; return; }
  if (diff > 1) el.textContent = `עוד ${diff} ימים`;
  else if (diff === 1) el.textContent = 'מחר בבית!';
  else if (diff === 0) el.textContent = 'היום חוזרים הביתה!';
  else el.textContent = 'ברוך שובך הביתה';
}

function toggleCheck(id) {
  state.checked[id] = !state.checked[id];
  if (state.checked[id]) sparkBurst();
  saveState();
  renderAll();
}

function renderCheckList(containerId, items) {
  document.getElementById(containerId).innerHTML = items.map(i => `
    <label class="check-item">
      <input type="checkbox" ${state.checked[i.id] ? 'checked' : ''} onchange="toggleCheck('${i.id}')" />
      <span class="${state.checked[i.id] ? 'done-text' : ''}">${i.text}</span>
    </label>
  `).join('');
}

let showAllMsgs = false;
function toggleMoreMsgs() { showAllMsgs = !showAllMsgs; renderRemoteMsgs(); }

let currentRemoteFilter = 'all';
function filterRemoteMsgs(cat, btn) {
  currentRemoteFilter = cat;
  document.querySelectorAll('#remote-msg-filters .pill').forEach(p => p.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderRemoteMsgs();
}

function renderRemoteMsgs() {
  const list = currentRemoteFilter === 'all' ? msgsNow() : msgsNow().filter(m => m.cat === currentRemoteFilter);
  const more = document.getElementById('more-msgs');
  more.hidden = list.length <= 3;
  more.textContent = showAllMsgs ? 'להציג פחות' : `להציג את כל ${list.length} ההודעות`;
  document.getElementById('remote-msgs-container').innerHTML = (showAllMsgs ? list : list.slice(0, 3)).map(m => `
    <div class="msg-box bubble">
      <div class="msg-text">${tripText(m.text)}</div>
      <div class="msg-actions">
        <button class="btn btn-soft btn-sm" onclick="copyText('${tripText(m.text).replace(/'/g, "\\'")}')">העתק</button>
        <a class="btn btn-sage btn-sm" target="_blank" href="https://wa.me/?text=${encodeURIComponent(tripText(m.text))}">שלח בוואטסאפ</a>
        <button class="btn btn-soft btn-sm" data-text="${esc(tripText(m.text))}" onclick="shareCard(this.dataset.text)">כתמונה</button>
        <button class="btn btn-soft btn-sm fav" data-text="${esc(tripText(m.text))}" aria-pressed="${state.favs.includes(tripText(m.text))}" aria-label="מועדפת" onclick="toggleFav(this.dataset.text)">${state.favs.includes(tripText(m.text)) ? '♥' : '♡'}</button>
      </div>
    </div>
  `).join('');
}

function copyText(txt) {
  const fail = () => showToast('לא הצלחנו להעתיק');
  if (!navigator.clipboard) return fail();
  navigator.clipboard.writeText(txt).then(() => showToast('הועתק ללוח!'), fail);
}

function nextVoiceIdea() {
  voiceIdx = (voiceIdx + 1) % voiceNow().length;
  document.getElementById('voice-idea-text').textContent = voiceNow()[voiceIdx];
}

// --- 4-WEEK PLAN ---

const openWeeks = {};
function renderWeeks() {
  let total = 0, done = 0;
  const open = new Set([...document.querySelectorAll('#weeks-container details[data-id][open]')].map(d => d.dataset.id));
  const current = state.quizResult
    || (weeksData.find(w => w.tasks.some(t => !state.checked[t.id])) || weeksData[0]).week;
  document.getElementById('weeks-container').innerHTML = weeksData.map(w => {
    const isRec = state.quizResult === w.week;
    const wDone = w.tasks.filter(t => state.checked[t.id]).length;
    total += w.tasks.length; done += wDone;
    return `
      <div class="card week ${isRec ? 'recommended' : ''}">
        <details ${(openWeeks[w.week] ?? w.week === current) ? 'open' : ''}>
          <summary onclick="openWeeks[${w.week}] = !this.parentElement.open">
            <span class="week-head">${w.title}<small>${wDone} מתוך ${w.tasks.length} הושלמו${isRec ? ' · <b>מומלץ להתחיל כאן</b>' : ''}</small></span>
          </summary>
          ${w.tasks.map(t => `
            <details data-id="${t.id}" ${open.has(t.id) ? 'open' : ''}>
              <summary>
                <input type="checkbox" aria-label="בוצע" ${state.checked[t.id] ? 'checked' : ''} onclick="event.stopPropagation(); toggleCheck('${t.id}')" />
                <span class="${state.checked[t.id] ? 'done-text' : ''}">${t.title}</span>
              </summary>
              <div class="task-meta">
                <div><strong>איך:</strong> ${t.how}</div>
                <div><strong>למה זה עובד:</strong> ${t.why}</div>
                <div><strong>טיפ קטן:</strong> ${t.tip}</div>
              </div>
            </details>
          `).join('')}
        </details>
      </div>
    `;
  }).join('');
  const pct = total ? Math.round((done / total) * 100) : 0;
  document.getElementById('overall-progress-text').textContent = pct + '%';
  document.getElementById('overall-progress-fill').style.width = pct + '%';

  document.getElementById('custom-tasks-list').innerHTML = state.customTasks.map((t, idx) => `
    <div class="check-item" style="justify-content:space-between;">
      <label style="display:flex; gap:10px; align-items:center;">
        <input type="checkbox" ${t.done ? 'checked' : ''} onchange="toggleCustom(${idx})" />
        <span class="${t.done ? 'done-text' : ''}">${esc(t.text)}</span>
      </label>
      <button class="backup-btn" aria-label="מחיקה" onclick="deleteCustom(${idx})">✕</button>
    </div>
  `).join('');
}

function addCustomTask() {
  const inp = document.getElementById('custom-task-input');
  if (!inp.value.trim()) return;
  state.customTasks.push({ text: inp.value.trim(), done: false });
  inp.value = '';
  saveState();
  renderWeeks();
}
function toggleCustom(i) { state.customTasks[i].done = !state.customTasks[i].done; saveState(); renderWeeks(); }
function deleteCustom(i) { if (!confirm('למחוק את המשימה?')) return; state.customTasks.splice(i, 1); saveState(); renderWeeks(); }

// --- QUIZ (10 QUESTIONS) ---
let quizAnswers = [];
const pillarNames = { 1: 'הורדת מתח וביטחון', 2: 'קרבה רגשית ושיחה', 3: 'מגע והחזרת הניצוץ', 4: 'שבירת שגרה וזמן זוגי' };

// ממוצע לכל עמוד, כי לא לכל עמוד יש אותו מספר שאלות
function weakestPillar(answers) {
  const avg = p => {
    const vals = answers.filter((_, i) => quizQuestions[i].pillar === p);
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  };
  return [1, 2, 3, 4].reduce((min, p) => (avg(p) < avg(min) ? p : min), 1);
  renderFeatures();
  renderFeatures();
}

function renderQuizResult() {
  const n = state.quizResult;
  const answers = state.quizAnswers;
  let personal = '';
  if (Array.isArray(answers) && answers.length === quizQuestions.length) {
    const rows = quizQuestions.map((q, i) => ({ ...q, v: answers[i] }));
    const best = rows.reduce((x, y) => (y.v > x.v ? y : x));
    // קודם מהתחום המומלץ, מהתשובה הנמוכה ביותר
    const focus = rows.filter(q => q.pillar === n).reduce((x, y) => (y.v < x.v ? y : x));
    personal = `
      ${best.v >= 3 ? `<p><strong>מה שכבר עובד אצלכם:</strong> ${best.good}. על זה אפשר לבנות.</p>` : '<p>נראה שזו תקופה לא פשוטה. עצם זה שעצרת לענות בכנות הוא כבר צעד.</p>'}
      ${focus.v < 4 ? `<p><strong>ענית:</strong> "${focus.a[focus.v - 1]}"</p>
      <p><strong>צעד קטן להשבוע:</strong> ${focus.step}</p>` : ''}
      ${answers.filter(v => v === 1).length >= 4 ? '<p>כשהרבה דברים כבדים יחד, ייעוץ זוגי יכול לעזור מאוד. זה צעד טוב, לא כישלון.</p>' : ''}`;
  }
  document.getElementById('quiz-area').innerHTML = `
    <div class="msg-box">
      <h3>הסיכום שלך מוכן</h3>
      ${personal}
      <p>כדאי להתחיל מ<strong>שבוע ${n}: ${pillarNames[n]}</strong>. הוא מסומן בלשונית התוכנית.</p>
      <button class="btn btn-block" onclick="switchTab('plan', document.querySelectorAll('.nav-btn')[1])">עבור לתוכנית</button>
      <button class="btn btn-soft btn-block" style="margin-top:8px" onclick="restartQuiz()">מלא שוב</button>
    </div>
  `;
}

function renderQuiz() {
  const area = document.getElementById('quiz-area');
  const step = quizAnswers.length;
  if (step >= quizQuestions.length) {
    state.quizResult = weakestPillar(quizAnswers);
    state.quizAnswers = [...quizAnswers];
    saveState();
    renderWeeks();
    return renderQuizResult();
  }
  const cur = quizQuestions[step];
  area.innerHTML = `
    <div style="font-size:0.9rem; color:var(--muted);">שאלה ${step + 1} מתוך ${quizQuestions.length}</div>
    <div class="progress-bar"><div class="progress-fill" style="width:${(step / quizQuestions.length) * 100}%"></div></div>
    <div class="question">${cur.q}</div>
    <div class="answers">
      ${cur.a.map((text, i) => `<button class="answer" onclick="answerQuiz(${i + 1})">${text}</button>`).join('')}
      ${step ? '<button class="backup-btn" onclick="quizBack()">לשאלה הקודמת</button>' : ''}
    </div>
  `;
}

function answerQuiz(val) {
  quizAnswers.push(val);
  renderQuiz();
}
function quizBack() { quizAnswers.pop(); renderQuiz(); }
function restartQuiz() { quizAnswers = []; renderQuiz(); }

// --- TOOLS ---
let cardCat = 'light', cardIdx = 0;

function setCardCat(cat, btn) {
  cardCat = cat; cardIdx = 0;
  btn.parentElement.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('card-text').textContent = cards[cardCat][cardIdx];
}
function nextCard() {
  cardIdx = (cardIdx + 1) % cards[cardCat].length;
  document.getElementById('card-text').textContent = cards[cardCat][cardIdx];
}

function renderRoutine(cat, btn) {
  if (btn) {
    btn.parentElement.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
  }
  document.getElementById('routine-list').innerHTML = routines[cat].map(r => `<div class="msg-box">${r}</div>`).join('');
}

// --- JOURNAL ---
let selectedRating = 3;
function selectRating(r) {
  selectedRating = r;
  document.querySelectorAll('.rate-btn').forEach((b, i) => b.classList.toggle('active', i + 1 === r));
}
function saveJournal() {
  const good = document.getElementById('journal-good').value.trim();
  const next = document.getElementById('journal-next').value.trim();
  if (!good && !next) return showToast('כתוב לפחות שורה אחת');
  state.journal.unshift({
    date: new Date().toLocaleDateString('he-IL'),
    rating: selectedRating,
    good, next
  });
  document.getElementById('journal-good').value = '';
  document.getElementById('journal-next').value = '';
  saveState();
  renderJournal();
  showToast('נשמר ביומן!');
  renderFeatures();
}
function renderJournal() {
  const el = document.getElementById('journal-entries');
  if (!state.journal.length) { el.innerHTML = '<p>עדיין אין רשומות.</p>'; return; }
  el.innerHTML = state.journal.slice(0, 15).map((e, idx) => `
    <div class="msg-box">
      <div style="display:flex; justify-content:space-between; font-size:0.8rem; color:var(--muted); margin-bottom:4px;">
        <span>${esc(e.date)}</span>
        <strong>חיבור: ${esc(e.rating)}/5</strong>
      </div>
      ${e.good ? `<div><strong>רגע טוב:</strong> ${esc(e.good)}</div>` : ''}
      ${e.next ? `<div><strong>צעד למחר:</strong> ${esc(e.next)}</div>` : ''}
      <button class="backup-btn" style="margin-top:6px" onclick="deleteJournal(${idx})">מחק</button>
    </div>
  `).join('');
}

function deleteJournal(i) {
  if (!confirm('למחוק את הרשומה?')) return;
  state.journal.splice(i, 1);
  saveState();
  renderJournal();
  renderFeatures();
}

// --- BACKUP / RESTORE ---
function openBackupModal() { document.getElementById('backup-modal').classList.add('open'); }
function closeBackupModal() { document.getElementById('backup-modal').classList.remove('open'); }
function downloadFile(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function exportData() {
  const file = new File([JSON.stringify(state, null, 2)], 'spark-backup.json', { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file] }).catch(err => { if (err.name !== 'AbortError') downloadFile(file); });
  } else {
    downloadFile(file);
  }
}
function importData(e) {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const data = JSON.parse(ev.target.result);
      if (!isObject(data) || !['returnDate', 'checked', 'journal', 'customTasks'].some(k => k in data)) throw new Error();
      if (!confirm('לשחזר? הנתונים הנוכחיים במכשיר יוחלפו.')) return;
      state = normalizeState(data);
      saveState();
      rollWeek();
      renderAll();
      state.quizResult ? renderQuizResult() : restartQuiz();
      closeBackupModal();
      showToast('הנתונים שוחזרו בהצלחה!');
    } catch { showToast('קובץ לא תקין'); }
  };
  reader.readAsText(file);
}

function renderAll() {
  applyMode();
  renderCountdown();
  renderBridge();
  renderCheckList('bridge-list', bridgeNow());
  renderCheckList('landing-list', landingNow());
  renderRemoteMsgs();
  renderWeeks();
  renderJournal();
  renderFeatures();
}

// INIT
document.getElementById('card-text').textContent = cards.light[0];
renderRoutine('home');
selectRating(3);
rollWeek();
state.quizResult ? renderQuizResult() : renderQuiz();
renderAll();

// כשחוזרים לאפליקציה אחרי יום או שבוע, הספירה והצ'קליסטים מתעדכנים
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { pickedDay = null; rollWeek(); renderAll(); }
});

sync.init();
startExtras();

// עבודה בלי אינטרנט (באתר בלבד; באפליקציה המקורית הקבצים כבר בתוכה)
if ('serviceWorker' in navigator && !window.Capacitor) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
