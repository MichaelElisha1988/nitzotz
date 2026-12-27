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
    [...bridgeSteps, ...landingSteps].forEach(i => delete state.checked[i.id]);
  }
  if (state.returnDate < week) state.returnDate = nextThursday();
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
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// --- REMOTE DATA ---



let voiceIdx = 0;

function updateReturnDate() {
  const value = document.getElementById('return-date').value;
  if (!value) return renderCountdown();
  state.returnDate = value;
  saveState();
  renderCountdown();
}

function renderCountdown() {
  document.getElementById('return-date').value = state.returnDate;
  const now = new Date(); now.setHours(0,0,0,0);
  const target = new Date(state.returnDate + 'T00:00:00');
  const diff = Math.round((target - now) / (1000 * 60 * 60 * 24));
  const el = document.getElementById('countdown-text');
  if (diff > 1) el.textContent = `עוד ${diff} ימים`;
  else if (diff === 1) el.textContent = 'מחר בבית!';
  else if (diff === 0) el.textContent = 'היום חוזרים הביתה!';
  else el.textContent = 'ברוך שובך הביתה 🏡';
}

function toggleCheck(id) {
  state.checked[id] = !state.checked[id];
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

let currentRemoteFilter = 'all';
function filterRemoteMsgs(cat, btn) {
  currentRemoteFilter = cat;
  document.querySelectorAll('#remote-msg-filters .pill').forEach(p => p.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderRemoteMsgs();
}

function renderRemoteMsgs() {
  const list = currentRemoteFilter === 'all' ? remoteMsgs : remoteMsgs.filter(m => m.cat === currentRemoteFilter);
  document.getElementById('remote-msgs-container').innerHTML = list.map(m => `
    <div class="msg-box">
      <div class="msg-text">${m.text}</div>
      <div class="msg-actions">
        <button class="btn btn-soft btn-sm" onclick="copyText('${m.text.replace(/'/g, "\\'")}')">העתק</button>
        <a class="btn btn-sage btn-sm" style="text-decoration:none" target="_blank" href="https://wa.me/?text=${encodeURIComponent(m.text)}">שלח בוואטסאפ</a>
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
  voiceIdx = (voiceIdx + 1) % voiceIdeas.length;
  document.getElementById('voice-idea-text').textContent = voiceIdeas[voiceIdx];
}

// --- 4-WEEK PLAN ---

function renderWeeks() {
  let total = 0, done = 0;
  const open = new Set([...document.querySelectorAll('#weeks-container details[open]')].map(d => d.dataset.id));
  document.getElementById('weeks-container').innerHTML = weeksData.map(w => {
    const isRec = state.quizResult === w.week;
    const wDone = w.tasks.filter(t => state.checked[t.id]).length;
    total += w.tasks.length; done += wDone;
    return `
      <div class="card" style="${isRec ? 'border-color:var(--primary); border-width:2px;' : ''}">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <h3 style="margin:0">${w.title} ${isRec ? '⭐' : ''}</h3>
          <span style="font-size:0.8rem; color:var(--sage); font-weight:700;">${wDone}/${w.tasks.length}</span>
        </div>
        ${w.tasks.map(t => `
          <details data-id="${t.id}" ${open.has(t.id) ? 'open' : ''}>
            <summary>
              <input type="checkbox" ${state.checked[t.id] ? 'checked' : ''} onclick="event.stopPropagation(); toggleCheck('${t.id}')" />
              <span class="${state.checked[t.id] ? 'done-text' : ''}">${t.title}</span>
            </summary>
            <div class="task-meta">
              <div><strong>איך:</strong> ${t.how}</div>
              <div><strong>למה זה עובד:</strong> ${t.why}</div>
              <div><strong>טיפ קטן:</strong> ${t.tip}</div>
            </div>
          </details>
        `).join('')}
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
      <button class="backup-btn" onclick="deleteCustom(${idx})">✕</button>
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
}

function renderQuizResult() {
  const n = state.quizResult;
  document.getElementById('quiz-area').innerHTML = `
    <div class="msg-box">
      <h3>הסיכום שלך מוכן 🌿</h3>
      <p>הנקודה שתיתן לכם את ההשפעה הכי טובה עכשיו היא <strong>שבוע ${n}: ${pillarNames[n]}</strong>.</p>
      <p>סימנו לך אותו בכוכבית בלשונית התוכנית. אפשר להתחיל משם בצעד אחד קטן.</p>
      <button class="btn" onclick="switchTab('plan', document.querySelectorAll('.nav-btn')[1])">עבור לתוכנית</button>
      <button class="btn btn-soft" onclick="restartQuiz()">מלא שוב</button>
    </div>
  `;
}

function renderQuiz() {
  const area = document.getElementById('quiz-area');
  const step = quizAnswers.length;
  if (step >= quizQuestions.length) {
    state.quizResult = weakestPillar(quizAnswers);
    saveState();
    renderWeeks();
    return renderQuizResult();
  }
  const cur = quizQuestions[step];
  area.innerHTML = `
    <div style="font-size:0.8rem; color:var(--muted); margin-bottom:6px;">שאלה ${step + 1} מתוך ${quizQuestions.length}</div>
    <div class="progress-bar"><div class="progress-fill" style="width:${(step / quizQuestions.length) * 100}%"></div></div>
    <div style="font-weight:600; font-size:1rem; margin:14px 0;">${cur.q}</div>
    <div style="display:flex; flex-direction:column; gap:8px;">
      <button class="btn btn-soft" onclick="answerQuiz(1)">כמעט ולא (1)</button>
      <button class="btn btn-soft" onclick="answerQuiz(2)">לפעמים (2)</button>
      <button class="btn btn-soft" onclick="answerQuiz(3)">בדרך כלל (3)</button>
      <button class="btn btn-soft" onclick="answerQuiz(4)">לגמרי כן (4)</button>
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
}

// --- BACKUP / RESTORE ---
function openBackupModal() { document.getElementById('backup-modal').classList.add('open'); }
function closeBackupModal() { document.getElementById('backup-modal').classList.remove('open'); }
function downloadBackup(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  showToast('קובץ גיבוי ירד!');
}
function exportData() {
  const file = new File([JSON.stringify(state, null, 2)], 'spark-backup.json', { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file] }).catch(err => { if (err.name !== 'AbortError') downloadBackup(file); });
  } else {
    downloadBackup(file);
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
  renderCountdown();
  renderCheckList('bridge-list', bridgeSteps);
  renderCheckList('landing-list', landingSteps);
  renderRemoteMsgs();
  renderWeeks();
  renderJournal();
}

// INIT
document.getElementById('voice-idea-text').textContent = voiceIdeas[0];
document.getElementById('card-text').textContent = cards.light[0];
renderRoutine('home');
selectRating(3);
rollWeek();
state.quizResult ? renderQuizResult() : renderQuiz();
renderAll();

// כשחוזרים לאפליקציה אחרי יום או שבוע, הספירה והצ'קליסטים מתעדכנים
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { rollWeek(); renderAll(); }
});

sync.init();

// עבודה בלי אינטרנט (באתר בלבד; באפליקציה המקורית הקבצים כבר בתוכה)
if ('serviceWorker' in navigator && !window.Capacitor) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
