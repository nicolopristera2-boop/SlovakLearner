import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  deleteDoc,
  query,
  where,
  limit,
  onSnapshot,
  writeBatch,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js';

const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
};

const VALID_POS = new Set(['noun', 'adj', 'adv', 'pron', 'prep', 'conj', 'num', 'phrase', 'other']);
const VALID_GENDER = new Set(['m_anim', 'm_inan', 'f', 'n', '']);
const BATCH_CHUNK = 350;

let app = null;
let auth = null;
let db = null;
let googleProvider = null;
let currentUser = null;
let authReady = false;
let cloudReady = false;
let unsubscribeVocab = null;
let unsubscribeVerbs = null;
let knownCloudVocabIds = new Set();
let knownCloudVerbIds = new Set();
let initPromise = null;
let configProjectId = '';
let configDatabaseId = '';

function handleFirestoreError(error, operationType, path) {
  const message = error instanceof Error ? error.message : String(error);
  const errInfo = {
    error: message,
    authInfo: {
      userId: auth?.currentUser?.uid ?? null,
      email: auth?.currentUser?.email ?? null,
      emailVerified: auth?.currentUser?.emailVerified ?? null,
      isAnonymous: auth?.currentUser?.isAnonymous ?? null,
      tenantId: auth?.currentUser?.tenantId ?? null,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  if (message.toLowerCase().includes('quota exceeded')) {
    const upgradeUrl =
      configProjectId && configDatabaseId
        ? ` https://console.firebase.google.com/project/${configProjectId}/firestore/databases/${configDatabaseId}/data?openUpgradeDialog=true`
        : '';
    setSyncMessage(
      `Quota giornaliera gratuita raggiunta (si resetta a mezzanotte PT).${upgradeUrl}`,
      'warn'
    );
  }
  throw new Error(JSON.stringify(errInfo));
}

function normalizeKey(str) {
  return String(str || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function fnv1aHex(str) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function makeSafeDocId(prefix, raw) {
  const normalized = normalizeKey(raw);
  const asciiSlug = normalized
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const hash = fnv1aHex(normalized);
  const id = asciiSlug ? `${prefix}_${asciiSlug}_${hash}` : `${prefix}_${hash}`;
  return id.slice(0, 128);
}

function sanitizeOptionalStr(val, maxLen = 120) {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : null;
}

function toVocabPayload(word, ownerId) {
  const sk = typeof word?.sk === 'string' ? word.sk.trim().slice(0, 120) : '';
  const it = typeof word?.it === 'string' ? word.it.trim().slice(0, 120) : '';
  if (!sk || !it) return null;

  const pos = VALID_POS.has(word?.pos) ? word.pos : 'other';
  const payload = {
    ownerId,
    sk,
    it,
    pos,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (typeof word?.gender === 'string' && VALID_GENDER.has(word.gender)) {
    payload.gender = word.gender;
  }
  for (const field of ['gen', 'acc', 'dat', 'loc', 'inst']) {
    const cleaned = sanitizeOptionalStr(word?.[field], 120);
    if (cleaned !== null) payload[field] = cleaned;
  }
  return payload;
}

function toVerbPayload(verb, ownerId) {
  const inf = typeof verb?.inf === 'string' ? verb.inf.trim().slice(0, 80) : '';
  const it = typeof verb?.it === 'string' ? verb.it.trim().slice(0, 120) : '';
  if (!inf || !it || !verb?.forms || typeof verb.forms !== 'object') return null;

  const keys = ['ja', 'ty', 'on', 'my', 'vy', 'oni'];
  const forms = {};
  for (const k of keys) {
    const v = typeof verb.forms[k] === 'string' ? verb.forms[k].trim().slice(0, 80) : '';
    if (!v) return null;
    forms[k] = v;
  }

  return {
    ownerId,
    inf,
    it,
    forms,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function fromVocabDoc(data) {
  const item = { sk: data.sk, it: data.it, pos: data.pos || 'other' };
  if (data.gender) item.gender = data.gender;
  for (const field of ['gen', 'acc', 'dat', 'loc', 'inst']) {
    if (data[field]) item[field] = data[field];
  }
  return item;
}

function fromVerbDoc(data) {
  return {
    inf: data.inf,
    it: data.it,
    forms: {
      ja: data.forms.ja,
      ty: data.forms.ty,
      on: data.forms.on,
      my: data.forms.my,
      vy: data.forms.vy,
      oni: data.forms.oni,
    },
  };
}

function setSyncMessage(text, tone = 'info') {
  const el = document.getElementById('sync-message');
  if (!el) return;
  if (!text) {
    el.classList.add('hidden');
    el.innerText = '';
    return;
  }
  const styles = {
    info: 'bg-sky-950/60 border-sky-500/40 text-sky-300',
    ok: 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300',
    warn: 'bg-amber-950/60 border-amber-500/40 text-amber-300',
    err: 'bg-rose-950/60 border-rose-500/40 text-rose-300',
  };
  el.className = `text-xs border px-3.5 py-2 rounded-xl ${styles[tone] || styles.info}`;
  el.innerText = text;
  el.classList.remove('hidden');
}

function updateAuthUI() {
  const signedOutBox = document.getElementById('auth-signed-out');
  const signedInBox = document.getElementById('auth-signed-in');
  const userLabel = document.getElementById('auth-user-label');
  const seedBanner = document.getElementById('cloud-seed-banner');
  const seedCount = document.getElementById('cloud-seed-count');
  if (!signedOutBox || !signedInBox) return;

  if (!authReady || !currentUser) {
    signedOutBox.classList.remove('hidden');
    signedInBox.classList.add('hidden');
    if (seedBanner) seedBanner.classList.add('hidden');
    return;
  }

  signedOutBox.classList.add('hidden');
  signedInBox.classList.remove('hidden');
  const name = currentUser.displayName
    ? currentUser.displayName.split(' ')[0]
    : currentUser.email || 'Account';
  if (userLabel) userLabel.innerText = name;

  if (seedBanner && seedCount) {
    if (cloudReady) {
      seedBanner.classList.add('hidden');
    } else {
      const localVocab = window.__slovakApp?.getVocab?.() || [];
      const localVerbs = window.__slovakApp?.getVerbs?.() || [];
      seedCount.innerText = `${localVocab.length} parole, ${localVerbs.length} verbi`;
    }
  }
}

function detachListeners() {
  if (unsubscribeVocab) {
    unsubscribeVocab();
    unsubscribeVocab = null;
  }
  if (unsubscribeVerbs) {
    unsubscribeVerbs();
    unsubscribeVerbs = null;
  }
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      setSyncMessage('Connessione al database offline. Controlla la rete.', 'warn');
    }
  }
}

function attachLiveListeners(uid) {
  detachListeners();
  const vocabPath = `users/${uid}/vocab`;
  const verbsPath = `users/${uid}/verbs`;

  const vocabQuery = query(
    collection(db, vocabPath),
    where('ownerId', '==', uid),
    limit(1000)
  );
  unsubscribeVocab = onSnapshot(
    vocabQuery,
    (snapshot) => {
      const nextIds = new Set();
      const nextList = [];
      snapshot.forEach((docSnap) => {
        nextIds.add(docSnap.id);
        nextList.push(fromVocabDoc(docSnap.data()));
      });
      nextList.sort((a, b) => a.it.localeCompare(b.it, 'it'));
      knownCloudVocabIds = nextIds;
      window.__slovakApp?.setCloudVocab?.(nextList);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, vocabPath);
    }
  );

  const verbsQuery = query(
    collection(db, verbsPath),
    where('ownerId', '==', uid),
    limit(200)
  );
  unsubscribeVerbs = onSnapshot(
    verbsQuery,
    (snapshot) => {
      const nextIds = new Set();
      const nextList = [];
      snapshot.forEach((docSnap) => {
        nextIds.add(docSnap.id);
        nextList.push(fromVerbDoc(docSnap.data()));
      });
      nextList.sort((a, b) => a.inf.localeCompare(b.inf, 'sk'));
      knownCloudVerbIds = nextIds;
      if (nextList.length > 0) {
        window.__slovakApp?.setCloudVerbs?.(nextList);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, verbsPath);
    }
  );
}

async function checkCloudSyncState(user) {
  const uid = user.uid;
  const metaPath = `users/${uid}/meta/syncState`;
  try {
    const metaRef = doc(db, 'users', uid, 'meta', 'syncState');
    const metaSnap = await getDoc(metaRef);
    if (metaSnap.exists()) {
      cloudReady = true;
      document.getElementById('cloud-seed-banner')?.classList.add('hidden');
      setSyncMessage(null);
      attachLiveListeners(uid);
      updateAuthUI();
    } else {
      cloudReady = false;
      updateAuthUI();
      document.getElementById('cloud-seed-banner')?.classList.remove('hidden');
    }
  } catch (error) {
    setSyncMessage('Errore nel controllo della sincronizzazione cloud.', 'err');
    handleFirestoreError(error, OperationType.GET, metaPath);
  }
}

async function commitBatches(ops, operationType, pathLabel) {
  for (let i = 0; i < ops.length; i += BATCH_CHUNK) {
    const batch = writeBatch(db);
    const slice = ops.slice(i, i + BATCH_CHUNK);
    for (const op of slice) {
      if (op.type === 'set') {
        batch.set(op.ref, op.data);
      } else if (op.type === 'delete') {
        batch.delete(op.ref);
      }
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, operationType, pathLabel);
    }
  }
}

async function initializeCloudFromLocal() {
  if (!authReady || !currentUser || cloudReady) return;
  const uid = currentUser.uid;
  const btn = document.getElementById('btn-cloud-seed');
  if (btn) {
    btn.disabled = true;
    btn.innerText = 'Caricamento…';
  }
  setSyncMessage('Caricamento parole e verbi nel cloud…', 'info');

  try {
    const localVocab = window.__slovakApp?.getVocab?.() || [];
    const localVerbs = window.__slovakApp?.getVerbs?.() || [];
    const seenVocabIds = new Set();
    const seenVerbIds = new Set();
    const ops = [];

    for (const word of localVocab) {
      const id = makeSafeDocId('w', word?.sk);
      if (seenVocabIds.has(id)) continue;
      const payload = toVocabPayload(word, uid);
      if (!payload) continue;
      seenVocabIds.add(id);
      ops.push({ type: 'set', ref: doc(db, 'users', uid, 'vocab', id), data: payload });
    }

    for (const verb of localVerbs) {
      const id = makeSafeDocId('v', verb?.inf);
      if (seenVerbIds.has(id)) continue;
      const payload = toVerbPayload(verb, uid);
      if (!payload) continue;
      seenVerbIds.add(id);
      ops.push({ type: 'set', ref: doc(db, 'users', uid, 'verbs', id), data: payload });
    }

    const metaRef = doc(db, 'users', uid, 'meta', 'syncState');
    ops.push({
      type: 'set',
      ref: metaRef,
      data: {
        ownerId: uid,
        vocabSeeded: true,
        verbsSeeded: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });

    await commitBatches(ops, OperationType.WRITE, `users/${uid}`);
    knownCloudVocabIds = seenVocabIds;
    knownCloudVerbIds = seenVerbIds;
    cloudReady = true;
    document.getElementById('cloud-seed-banner')?.classList.add('hidden');
    attachLiveListeners(uid);
    updateAuthUI();
    setSyncMessage('Cloud attivato! Ora PC e telefono sono sincronizzati.', 'ok');
    setTimeout(() => setSyncMessage(null), 4000);
  } catch (error) {
    setSyncMessage('Impossibile caricare i dati sul cloud. Riprova.', 'err');
    if (btn) {
      btn.disabled = false;
      btn.innerText = 'Carica nel cloud';
    }
    throw error;
  }
}

async function upsertVocabMany(words) {
  if (!authReady || !currentUser || !cloudReady || !Array.isArray(words) || !words.length) return;
  const uid = currentUser.uid;
  const ops = [];
  const addedIds = new Set();

  for (const w of words) {
    const id = makeSafeDocId('w', w?.sk);
    if (knownCloudVocabIds.has(id) || addedIds.has(id)) continue;
    const payload = toVocabPayload(w, uid);
    if (!payload) continue;
    addedIds.add(id);
    ops.push({ type: 'set', ref: doc(db, 'users', uid, 'vocab', id), data: payload });
  }
  if (!ops.length) return;

  try {
    await commitBatches(ops, OperationType.CREATE, `users/${uid}/vocab`);
    addedIds.forEach((id) => knownCloudVocabIds.add(id));
  } catch (error) {
    setSyncMessage('Errore nel salvataggio cloud di alcune parole.', 'err');
    console.error(error);
  }
}

async function deleteVocabOne(sk) {
  if (!authReady || !currentUser || !cloudReady || !sk) return;
  const uid = currentUser.uid;
  const id = makeSafeDocId('w', sk);
  const path = `users/${uid}/vocab/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'vocab', id));
    knownCloudVocabIds.delete(id);
  } catch (error) {
    setSyncMessage('Errore nella rimozione dal cloud.', 'err');
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

async function deleteAllVocab() {
  if (!authReady || !currentUser || !cloudReady) return;
  const uid = currentUser.uid;
  const vocabPath = `users/${uid}/vocab`;
  try {
    const snap = await getDocs(
      query(collection(db, vocabPath), where('ownerId', '==', uid), limit(1000))
    );
    const ops = snap.docs.map((d) => ({ type: 'delete', ref: d.ref }));
    if (ops.length > 0) {
      await commitBatches(ops, OperationType.DELETE, vocabPath);
    }
    knownCloudVocabIds.clear();
  } catch (error) {
    setSyncMessage('Errore nello svuotamento del cloud.', 'err');
    handleFirestoreError(error, OperationType.DELETE, vocabPath);
  }
}

async function upsertVerbOne(verb) {
  if (!authReady || !currentUser || !cloudReady || !verb) return;
  const uid = currentUser.uid;
  const id = makeSafeDocId('v', verb?.inf);
  if (knownCloudVerbIds.has(id)) return;
  const payload = toVerbPayload(verb, uid);
  if (!payload) return;
  try {
    await commitBatches(
      [{ type: 'set', ref: doc(db, 'users', uid, 'verbs', id), data: payload }],
      OperationType.CREATE,
      `users/${uid}/verbs/${id}`
    );
    knownCloudVerbIds.add(id);
  } catch (error) {
    setSyncMessage('Errore nel salvataggio del verbo nel cloud.', 'err');
    console.error(error);
  }
}

async function ensureInitialized() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    try {
      const cfg = await fetch('/firebase-applet-config.json').then((r) => {
        if (!r.ok) throw new Error('Configurazione Firebase non trovata.');
        return r.json();
      });
      configProjectId = cfg.projectId || '';
      configDatabaseId = cfg.firestoreDatabaseId || '';
      app = initializeApp(cfg);
      auth = getAuth(app);
      db = getFirestore(app, cfg.firestoreDatabaseId);
      googleProvider = new GoogleAuthProvider();

      if (typeof window !== 'undefined') {
        testConnection();
      }

      onAuthStateChanged(auth, async (user) => {
        authReady = true;
        currentUser = user;
        detachListeners();
        knownCloudVocabIds.clear();
        knownCloudVerbIds.clear();
        cloudReady = false;
        updateAuthUI();

        if (user) {
          await checkCloudSyncState(user);
        } else {
          setSyncMessage(null);
        }
      });
    } catch (err) {
      console.error('Firebase init failed:', err);
      setSyncMessage('Sincronizzazione cloud non disponibile al momento.', 'warn');
    }
  })();
  return initPromise;
}

async function signInWithGoogle() {
  await ensureInitialized();
  if (!auth || !googleProvider) return;
  try {
    setSyncMessage(null);
    await signInWithPopup(auth, googleProvider);
  } catch (err) {
    const code = err?.code || '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
    console.error('Sign-in error:', err);
    setSyncMessage('Accesso Google non riuscito. Riprova.', 'err');
  }
}

async function logOut() {
  if (!auth) return;
  detachListeners();
  cloudReady = false;
  await signOut(auth);
  setSyncMessage('Disconnesso. I dati restano salvati localmente.', 'info');
  setTimeout(() => setSyncMessage(null), 3500);
}

window.slovakSync = {
  signInWithGoogle,
  logOut,
  initializeCloudFromLocal,
  upsertVocabMany,
  deleteVocabOne,
  deleteAllVocab,
  upsertVerbOne,
};

ensureInitialized();
