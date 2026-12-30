// סנכרון לענן (לא חובה). הנתונים במכשיר נשארים העיקריים, והענן הוא עותק שלהם.
const SYNC_UID_KEY = 'spark_sync_uid';
const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';

const sync = (() => {
  let fb = null, loading = false, user = null, unsubscribe = null, ready = false, timer = null;

  const status = text => { document.getElementById('sync-status').textContent = text; };
  const button = (label, show = true) => {
    const b = document.getElementById('sync-btn');
    b.textContent = label;
    b.hidden = !show;
  };
  const linkedUid = () => { try { return localStorage.getItem(SYNC_UID_KEY); } catch { return null; } };
  const setLinkedUid = id => { try { localStorage.setItem(SYNC_UID_KEY, id); } catch {} };

  async function init() {
    // התחברות עם Google בחלון קופץ לא עובדת בתוך אפליקציית Capacitor
    if (window.Capacitor) { document.getElementById('sync-box').hidden = true; return; }
    if (fb || loading) return;
    loading = true;
    try {
      const [app, auth, db] = await Promise.all(
        ['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js'].map(f => import(SDK + f)));
      const instance = app.initializeApp(firebaseConfig);
      fb = { auth, db, a: auth.getAuth(instance), d: db.getFirestore(instance) };
      auth.onAuthStateChanged(fb.a, onUser);
    } catch {
      status('הסנכרון לא זמין כרגע (אין חיבור?). הנתונים נשמרים במכשיר.');
    }
    loading = false;
  }

  function onUser(u) {
    if (unsubscribe) unsubscribe();
    unsubscribe = null;
    clearTimeout(timer);
    ready = false;
    user = u;
    if (!u) {
      status('לא מחובר. הנתונים נשמרים במכשיר בלבד.');
      button('התחברות עם Google');
      return;
    }
    status('מתחבר לענן...');
    button('התנתקות');
    const ref = fb.db.doc(fb.d, 'users', u.uid);
    unsubscribe = fb.db.onSnapshot(ref, { includeMetadataChanges: true }, onSnapshot,
      () => status('אין הרשאה לענן. צריך לבדוק את כללי Firestore.'));
  }

  function onSnapshot(snap) {
    // מחליטים רק לפי תשובה מהשרת, לא לפי מטמון או כתיבה שעוד לא אושרה
    if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
    let remote = null;
    try { if (snap.exists()) remote = normalizeState(JSON.parse(snap.data().data)); } catch {}

    if (!ready) {
      const previous = linkedUid();
      let next = state;
      let changed = false;
      if (previous !== user.uid) {
        // חיבור ראשון: ממזגים כדי לא לאבד כלום
        const merge = !previous || confirm('במכשיר יש נתונים מחשבון אחר. לצרף אותם לחשבון הזה?');
        if (merge) next = remote ? mergeStates(state, remote) : state;
        else next = remote || normalizeState({});
        next.updatedAt = Date.now();
        changed = true;
        setLinkedUid(user.uid);
      } else if (remote && (remote.updatedAt || 0) > (state.updatedAt || 0)) {
        next = remote;
      } else if (!remote || (state.updatedAt || 0) > (remote.updatedAt || 0)) {
        changed = true;
      }
      ready = true;
      apply(next);
      if (changed) push();
    } else if (remote && (remote.updatedAt || 0) > (state.updatedAt || 0)) {
      apply(remote);
    }
    status('מסונכרן: ' + (user.email || 'מחובר'));
  }

  function apply(next) {
    if (!next.mode && state.mode) next.mode = state.mode;
    state = next;
    store.save(state);
    rollWeek();
    renderAll();
    state.quizResult ? renderQuizResult() : renderQuiz();
  }

  function push() {
    if (!user || !ready) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      fb.db.setDoc(fb.db.doc(fb.d, 'users', user.uid), { data: JSON.stringify(state), updatedAt: state.updatedAt || 0 })
        .catch(() => status('השמירה לענן נכשלה. הנתונים שמורים במכשיר.'));
    }, 800);
  }

  async function toggle() {
    if (!fb) { showToast('מתחבר... נסה שוב בעוד רגע'); return init(); }
    if (user) return fb.auth.signOut(fb.a);
    try {
      await fb.auth.signInWithPopup(fb.a, new fb.auth.GoogleAuthProvider());
    } catch (err) {
      if (err.code !== 'auth/popup-closed-by-user') status('ההתחברות נכשלה (' + err.code + ')');
    }
  }

  const signOut = async () => { if (fb && user) await fb.auth.signOut(fb.a); };
  // יש עותק בענן אבל אין כרגע חיבור לחשבון
  const needsSignIn = () => !!linkedUid() && !user;

  async function deleteCloud() {
    if (!user) return true;
    if (!navigator.onLine) return false;
    const current = user;
    if (unsubscribe) unsubscribe();
    unsubscribe = null;
    ready = false;
    clearTimeout(timer);
    try { await fb.db.deleteDoc(fb.db.doc(fb.d, 'users', current.uid)); }
    catch { onUser(current); return false; }
    // מחיקת החשבון עצמו דורשת התחברות טרייה; אם לא, מתנתקים
    try { await fb.auth.deleteUser(current); } catch { await fb.auth.signOut(fb.a); }
    return true;
  }

  window.addEventListener('online', init);
  return { init, push, toggle, signOut, needsSignIn, deleteCloud };
})();

// מיזוג חד-פעמי בין המכשיר לענן
function mergeStates(local, remote) {
  const union = (a, b, key) => {
    const seen = new Set(a.map(key));
    return [...a, ...b.filter(x => !seen.has(key(x)))];
  };
  const checked = { ...remote.checked };
  Object.keys(local.checked).forEach(k => { if (local.checked[k]) checked[k] = true; });
  const time = e => String(e.date).split('.').reverse().map(n => n.padStart(2, '0')).join('');
  return normalizeState({
    ...remote,
    checked,
    noPhone: { ...remote.noPhone, ...local.noPhone },
    likes: union(local.likes, remote.likes, t => t),
    favs: union(local.favs, remote.favs, t => t),
    myMsgs: union(local.myMsgs, remote.myMsgs, t => t),
    dates: union(local.dates, remote.dates, d => d.name + d.date),
    journal: union(local.journal, remote.journal, e => JSON.stringify(e)).sort((a, b) => time(b).localeCompare(time(a))),
    customTasks: union(local.customTasks, remote.customTasks, t => t.text),
    mode: remote.mode || local.mode,
    quizResult: local.quizResult || remote.quizResult,
    quizAnswers: local.quizResult ? local.quizAnswers : remote.quizAnswers
  });
}
