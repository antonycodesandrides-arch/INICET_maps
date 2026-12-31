/* =========================================================================
   INI-CET Master Clinical Web v5.0 — storage.js
   IndexedDB Storage Port (AppStorage), v4/v3 -> v5 Auto-Migration,
   study_logs Time Tracker, Granular Clear Manager & 7-Day Recycle Bin
   (Standard non-module script for 100% offline file:// & GitHub Pages)
   ========================================================================= */

(function (global) {
  'use strict';

  const IDB_NAME = 'inicet_master_db_v5';
  const IDB_VERSION = 2;
  const V5_STORES = [
    'batches',
    'nodes',
    'algorithms',
    'fsrs_cards',
    'overrides',
    'node_notes',
    'study_logs',
    'trash_bin',
    'stemlab_items'
  ];

  const INICET_SUBJECTS = [
    'Anatomy', 'Physiology', 'Biochemistry', 'Pathology', 'Microbiology', 'Pharmacology',
    'Forensic Medicine', 'PSM / Community Med', 'ENT', 'Ophthalmology', 'Medicine',
    'Surgery', 'OBG', 'Pediatrics', 'Orthopedics', 'Psychiatry', 'Dermatology',
    'Radiology', 'Anesthesia'
  ];

  const DEFAULT_SUBJECT_PRIORITY = {
    Medicine: 1.0,
    Surgery: 0.96,
    Pathology: 0.95,
    Pharmacology: 0.95,
    Microbiology: 0.92,
    OBG: 0.92,
    'PSM / Community Med': 0.90,
    Anatomy: 0.80,
    Physiology: 0.82,
    Biochemistry: 0.80,
    Pediatrics: 0.86,
    Radiology: 0.84,
    Orthopedics: 0.78,
    ENT: 0.78,
    Ophthalmology: 0.78,
    Psychiatry: 0.76,
    Dermatology: 0.76,
    'Forensic Medicine': 0.74,
    Anesthesia: 0.74
  };

  const UI_PREF_KEYS = {
    sys: 'inicet_v5_currentSys',
    mode: 'inicet_v5_workspaceMode',
    warnLead: 'inicet_v5_warnLeadHours',
    eyeGuard: 'inicet_v5_eyeGuardEnabled',
    audioMuted: 'inicet_v5_audioMuted',
    caseLimit: 'inicet_v5_caseLimitSec',
    drillLimit: 'inicet_v5_drillLimitSec',
    migrated: 'inicet_v5_migrated_flag',
    meta: 'inicet_v5_algoMeta',
    circadian: 'inicet_v5_circadianBlocks',
    subjectWeights: 'inicet_v5_subjectWeights'
  };

  const SEVEN_DAYS_MS = 7 * 86400000;

  function todayDateKey(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  const V5State = {
    batches: [],
    nodes: [],
    algorithms: [],
    stemlabItems: [],
    fsrsCards: {},        // key: ALGO::algId::stepId OR NODE::sys::nodeId OR StemLab flat id
    studyLogs: [],        // { logId, dateKey, block, subject, mode, targetId, secondsSpent }
    trashBin: [],
    algoMeta: {},         // key: pathwayId -> { firstCompleted, degraded, cutModules: [] }
    collapsedModules: {}, // runtime UI
    socraticSelected: {}, // runtime UI
    diffExpanded: {},     // runtime UI for Next-Step 4-Way Diff expand
    nodeRecallRevealed: new Set(),
    warnLeadHours: parseInt(localStorage.getItem(UI_PREF_KEYS.warnLead) || '12', 10) || 12,
    eyeGuardEnabled: localStorage.getItem(UI_PREF_KEYS.eyeGuard) !== 'false',
    audioMuted: localStorage.getItem(UI_PREF_KEYS.audioMuted) === 'true',
    caseLimitSec: parseInt(localStorage.getItem(UI_PREF_KEYS.caseLimit) || '300', 10) || 300,
    drillLimitSec: parseInt(localStorage.getItem(UI_PREF_KEYS.drillLimit) || '120', 10) || 120,
    dbReady: false,
    usingFallback: false
  };

  try {
    const savedMeta = localStorage.getItem(UI_PREF_KEYS.meta);
    if (savedMeta) V5State.algoMeta = JSON.parse(savedMeta) || {};
  } catch (e) {}

  function saveAlgoMeta() {
    try { localStorage.setItem(UI_PREF_KEYS.meta, JSON.stringify(V5State.algoMeta)); } catch (e) {}
  }

  const AppStorage = (() => {
    let db = null;
    const memFallback = Object.fromEntries(V5_STORES.map(s => [s, new Map()]));

    function getKeyPath(store) {
      switch (store) {
        case 'batches': return 'batchId';
        case 'nodes': return 'id';
        case 'algorithms': return 'pathwayId';
        case 'fsrs_cards': return 'cardId';
        case 'overrides': return 'key';
        case 'node_notes': return 'key';
        case 'study_logs': return 'logId';
        case 'trash_bin': return 'trashId';
        default: return 'id';
      }
    }

    async function init() {
      if (db) return db;
      if (typeof indexedDB === 'undefined') {
        V5State.dbReady = true;
        V5State.usingFallback = true;
        return null;
      }
      return new Promise((resolve) => {
        try {
          const req = indexedDB.open(IDB_NAME, IDB_VERSION);
          req.onupgradeneeded = (ev) => {
            const idb = ev.target.result;
            V5_STORES.forEach(s => {
              if (!idb.objectStoreNames.contains(s)) {
                idb.createObjectStore(s, { keyPath: getKeyPath(s) });
              }
            });
          };
          req.onsuccess = (ev) => {
            db = ev.target.result;
            V5State.dbReady = true;
            resolve(db);
          };
          req.onerror = () => {
            V5State.dbReady = true;
            V5State.usingFallback = true;
            resolve(null);
          };
        } catch (e) {
          V5State.dbReady = true;
          V5State.usingFallback = true;
          resolve(null);
        }
      });
    }

    async function put(store, record) {
      const kp = getKeyPath(store);
      if (!record || record[kp] === undefined) return record;
      memFallback[store].set(record[kp], record);
      if (!db) return record;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(store, 'readwrite');
          tx.objectStore(store).put(record);
          tx.oncomplete = () => resolve(record);
          tx.onerror = () => resolve(record);
        } catch (e) { resolve(record); }
      });
    }

    async function del(store, key) {
      memFallback[store].delete(key);
      if (!db) return true;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(store, 'readwrite');
          tx.objectStore(store).delete(key);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch (e) { resolve(false); }
      });
    }

    async function getAll(store) {
      if (!db) return Array.from(memFallback[store].values());
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(store, 'readonly');
          const req = tx.objectStore(store).getAll();
          req.onsuccess = () => resolve(req.result || []);
          req.onerror = () => resolve(Array.from(memFallback[store].values()));
        } catch (e) { resolve(Array.from(memFallback[store].values())); }
      });
    }

    async function clearStore(store) {
      memFallback[store].clear();
      if (!db) return true;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(store, 'readwrite');
          tx.objectStore(store).clear();
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch (e) { resolve(false); }
      });
    }

    // Domain-specific public methods
    async function saveBatch(batch) {
      const idx = V5State.batches.findIndex(b => b.batchId === batch.batchId);
      if (idx >= 0) V5State.batches[idx] = batch;
      else V5State.batches.unshift(batch);
      return put('batches', batch);
    }

    async function saveNode(node) {
      const idx = V5State.nodes.findIndex(n => n.id === node.id);
      if (idx >= 0) V5State.nodes[idx] = node;
      else V5State.nodes.push(node);
      return put('nodes', node);
    }

    function normalizeAlgorithmV5(algo) {
      if (!algo || typeof algo !== 'object') return algo;
      const modules = Array.isArray(algo.modules) ? algo.modules : [];
      const labTests = Array.isArray(algo.labTests) ? algo.labTests : [];
      const modMap = {};
      modules.forEach(m => {
        if (!m) return;
        const label = m.title || m.name || m.moduleId || m.id || '';
        if (m.moduleId) modMap[m.moduleId] = label;
        if (m.id) modMap[m.id] = label;
        if (Array.isArray(m.stepIds)) {
          m.stepIds.forEach(sid => { modMap[`step::${sid}`] = label; });
        }
      });

      const steps = (Array.isArray(algo.steps) ? algo.steps : []).map((st, idx) => {
        if (!st || typeof st !== 'object') return st;
        const sid = st.id || `s${idx + 1}`;
        const inferredMod = st.module
          || (st.moduleId && modMap[st.moduleId])
          || modMap[`step::${sid}`]
          || (modules.length ? (modules[Math.min(modules.length - 1, Math.floor(idx / Math.max(1, Math.ceil((algo.steps?.length || 1) / modules.length))))]?.title || 'Core Pathway') : 'Core Pathway');
        const sb = st.seniorBreakdown && typeof st.seniorBreakdown === 'object'
          ? {
              whyBest: st.seniorBreakdown.whyBest || st.whyBest || '',
              principle: st.seniorBreakdown.principle || st.principle || '',
              docPearl: st.seniorBreakdown.docPearl || st.docPearl || '',
              trapNodeRef: st.seniorBreakdown.trapNodeRef || null,
              interventionToComponent: Array.isArray(st.seniorBreakdown.interventionToComponent) ? st.seniorBreakdown.interventionToComponent : [],
              interventionFeynman: st.seniorBreakdown.interventionFeynman || null
            }
          : null;
        return {
          ...st,
          id: sid,
          module: inferredMod,
          stemDecode: Array.isArray(st.stemDecode) ? st.stemDecode : [],
          feynmanEvolution: st.feynmanEvolution && typeof st.feynmanEvolution === 'object' ? st.feynmanEvolution : null,
          mimickers: Array.isArray(st.mimickers) ? st.mimickers : [],
          verticalIntegration: st.verticalIntegration && typeof st.verticalIntegration === 'object' ? st.verticalIntegration : null,
          horizontalIntegration: st.horizontalIntegration && typeof st.horizontalIntegration === 'object' ? st.horizontalIntegration : null,
          seniorBreakdown: sb,
          revisionTrajectoryGate: st.revisionTrajectoryGate && typeof st.revisionTrajectoryGate === 'object' ? st.revisionTrajectoryGate : null
        };
      });

      return {
        ...algo,
        modules,
        labTests,
        steps
      };
    }

    function computeAlgorithmSchemaCounts(algorithms = []) {
      let steps = 0;
      let stemDecodes = 0;
      let mimickerTables = 0;
      let bridges = 0;
      let labTests = 0;
      let trajectoryGates = 0;
      (Array.isArray(algorithms) ? algorithms : []).forEach(a => {
        if (!a || typeof a !== 'object') return;
        if (Array.isArray(a.labTests)) labTests += a.labTests.length;
        (Array.isArray(a.steps) ? a.steps : []).forEach(s => {
          steps++;
          if (Array.isArray(s.stemDecode) && s.stemDecode.length) stemDecodes++;
          if (Array.isArray(s.mimickers) && s.mimickers.length) mimickerTables++;
          if (s.verticalIntegration) bridges++;
          if (s.horizontalIntegration) bridges++;
          if (s.revisionTrajectoryGate && s.revisionTrajectoryGate.prompt) trajectoryGates++;
        });
      });
      return { steps, stemDecodes, mimickerTables, bridges, labTests, trajectoryGates };
    }

    async function saveAlgorithm(algo) {
      const normalized = normalizeAlgorithmV5(algo);
      const idx = V5State.algorithms.findIndex(a => a.pathwayId === normalized.pathwayId);
      if (idx >= 0) V5State.algorithms[idx] = normalized;
      else V5State.algorithms.push(normalized);
      return put('algorithms', normalized);
    }

    async function saveFSRS(card) {
      if (!card || !card.cardId) return card;
      V5State.fsrsCards[card.cardId] = card;
      return put('fsrs_cards', card);
    }

    async function recordMiss(cardId, wrongOptionId = null, pathwayId = null) {
      const now = Date.now();
      const prev = V5State.fsrsCards[cardId] || (typeof createDefaultFSRSCard === 'function'
        ? createDefaultFSRSCard(cardId, now)
        : { cardId, stability: 0, difficulty: 5, reps: 0, lapses: 0, lastReview: now, due: now, lastRating: 0, intervalDays: 0 });
      const droppedStability = Math.max(0.25, Number(((prev.stability || 0.8) * 0.4).toFixed(3)));
      const updated = {
        ...prev,
        cardId,
        stability: droppedStability,
        lapses: (prev.lapses || 0) + 1,
        missedCount: (prev.missedCount || 0) + 1,
        lastMissedAt: now,
        lastWrongOptionId: wrongOptionId || prev.lastWrongOptionId || null,
        activeMiss: true,
        lastRating: 1,
        intervalDays: 0.007, // <10m recovery queue
        due: now + 600000,   // +10 min
        reps: Math.max(1, prev.reps || 0)
      };
      await saveFSRS(updated);

      // Immediately strip Completed sign on subsequent revision if linked to an algorithm
      const inferredPwId = pathwayId || (cardId.startsWith('ALGO::') ? cardId.split('::')[1] : null);
      if (inferredPwId) {
        const meta = V5State.algoMeta[inferredPwId] || { firstCompleted: false, degraded: false, cutModules: [] };
        if (meta.firstCompleted) {
          meta.degraded = true;
          V5State.algoMeta[inferredPwId] = meta;
          saveAlgoMeta();
        }
      }
      if (typeof updateDueBadge === 'function') updateDueBadge();
      if (typeof applyFSRSRingsToSVG === 'function') applyFSRSRingsToSVG();
      return updated;
    }

    async function logStudyTime({ block, subject, mode, targetId, secondsSpent }) {
      const secs = Math.max(1, Math.round(secondsSpent || 0));
      const dk = todayDateKey();
      const logId = `${dk}::${block || 'day'}::${subject || 'ALL'}::${mode || 'map'}::${targetId || 'general'}`;
      const existing = V5State.studyLogs.find(l => l.logId === logId);
      const rec = existing
        ? { ...existing, secondsSpent: (existing.secondsSpent || 0) + secs, updatedAt: Date.now() }
        : { logId, dateKey: dk, block: block || 'Morning', subject: subject || 'CVS', mode: mode || 'map', targetId: targetId || 'general', secondsSpent: secs, updatedAt: Date.now() };
      if (existing) Object.assign(existing, rec);
      else V5State.studyLogs.push(rec);
      return put('study_logs', rec);
    }

    async function softDelete(itemType, title, subject, payload) {
      const deletedAt = Date.now();
      const rec = {
        trashId: `tr_${deletedAt}_${Math.random().toString(36).slice(2, 7)}`,
        itemType,
        title,
        subject: subject || (typeof currentSys !== 'undefined' ? currentSys : 'CVS'),
        deletedAt,
        expiresAt: deletedAt + SEVEN_DAYS_MS,
        payload
      };
      V5State.trashBin.unshift(rec);
      await put('trash_bin', rec);
      if (typeof updateTrashBadge === 'function') updateTrashBadge();
      return rec;
    }

    async function restoreTrash(trashId) {
      const idx = V5State.trashBin.findIndex(t => t.trashId === trashId);
      if (idx === -1) return null;
      const item = V5State.trashBin[idx];
      const pl = item.payload || {};
      if (Array.isArray(pl.nodes)) {
        for (const n of pl.nodes) {
          const sk = n.sysKey || (typeof currentSys !== 'undefined' ? currentSys : 'CVS');
          if (typeof userState !== 'undefined') {
            if (!userState.customNodes[sk]) userState.customNodes[sk] = [];
            if (!userState.customNodes[sk].some(x => x.id === n.id)) userState.customNodes[sk].push(n);
          }
          await saveNode(n);
        }
      }
      if (Array.isArray(pl.algorithms)) {
        for (const pw of pl.algorithms) {
          const sk = pw.sysKey || (typeof currentSys !== 'undefined' ? currentSys : 'CVS');
          if (typeof userState !== 'undefined') {
            if (!userState.customPathways[sk]) userState.customPathways[sk] = [];
            if (!userState.customPathways[sk].some(x => x.pathwayId === pw.pathwayId)) userState.customPathways[sk].push(pw);
          }
          await saveAlgorithm(pw);
        }
      }
      if (Array.isArray(pl.batches)) {
        for (const b of pl.batches) await saveBatch(b);
      }
      if (Array.isArray(pl.fsrsCards)) {
        for (const c of pl.fsrsCards) await saveFSRS(c);
      }
      if (pl.cutModule && pl.cutModule.pathwayId) {
        const meta = V5State.algoMeta[pl.cutModule.pathwayId] || { firstCompleted: false, degraded: false, cutModules: [] };
        meta.cutModules = (meta.cutModules || []).filter(m => m !== pl.cutModule.modName);
        V5State.algoMeta[pl.cutModule.pathwayId] = meta;
        saveAlgoMeta();
      }
      V5State.trashBin.splice(idx, 1);
      await del('trash_bin', trashId);
      if (typeof persistState === 'function') persistState();
      if (typeof updateTrashBadge === 'function') updateTrashBadge();
      if (typeof updateDueBadge === 'function') updateDueBadge();
      return item;
    }

    async function purgeExpiredTrash(now = Date.now()) {
      const expired = V5State.trashBin.filter(it => isTrashExpired(it, now));
      for (const ex of expired) await del('trash_bin', ex.trashId);
      V5State.trashBin = V5State.trashBin.filter(it => !isTrashExpired(it, now));
      if (typeof updateTrashBadge === 'function') updateTrashBadge();
      return expired.length;
    }

    async function exportAll() {
      return {
        schemaVersion: 5,
        exportedAt: new Date().toISOString(),
        userState: typeof userState !== 'undefined' ? userState : null,
        v5: {
          batches: V5State.batches,
          nodes: V5State.nodes,
          algorithms: V5State.algorithms,
          fsrsCards: V5State.fsrsCards,
          studyLogs: V5State.studyLogs,
          algoMeta: V5State.algoMeta,
          trashBin: V5State.trashBin
        }
      };
    }

    async function importAll(bundle) {
      if (!bundle || typeof bundle !== 'object') throw new Error('Invalid backup object');
      const v5 = bundle.v5 || bundle;
      if (Array.isArray(v5.batches)) for (const b of v5.batches) await saveBatch(b);
      if (Array.isArray(v5.nodes)) {
        for (const n of v5.nodes) {
          await saveNode(n);
          const sk = n.sysKey || 'CVS';
          if (typeof userState !== 'undefined' && userState.customNodes[sk]) {
            if (!userState.customNodes[sk].some(x => x.id === n.id)) userState.customNodes[sk].push(n);
          }
        }
      }
      if (Array.isArray(v5.algorithms)) {
        for (const a of v5.algorithms) {
          await saveAlgorithm(a);
          const sk = a.sysKey || 'CVS';
          if (typeof userState !== 'undefined' && userState.customPathways[sk]) {
            if (!userState.customPathways[sk].some(x => x.pathwayId === a.pathwayId)) userState.customPathways[sk].push(a);
          }
        }
      }
      if (v5.fsrsCards && typeof v5.fsrsCards === 'object') {
        for (const c of Object.values(v5.fsrsCards)) await saveFSRS(c);
      }
      if (Array.isArray(v5.studyLogs)) {
        for (const l of v5.studyLogs) {
          if (!V5State.studyLogs.some(x => x.logId === l.logId)) V5State.studyLogs.push(l);
          await put('study_logs', l);
        }
      }
      if (v5.algoMeta && typeof v5.algoMeta === 'object') {
        V5State.algoMeta = { ...V5State.algoMeta, ...v5.algoMeta };
        saveAlgoMeta();
      }
      if (typeof persistState === 'function') persistState();
      return true;
    }

    async function saveStemLabItem(item) {
      if (!item || !item.id) return item;
      const idx = V5State.stemlabItems.findIndex(x => x.id === item.id);
      if (idx >= 0) V5State.stemlabItems[idx] = item;
      else V5State.stemlabItems.push(item);
      return put('stemlab_items', item);
    }

    return {
      init, put, del, getAll, clearStore, getKeyPath,
      normalizeAlgorithmV5, computeAlgorithmSchemaCounts,
      saveBatch, saveNode, saveAlgorithm, saveStemLabItem, saveFSRS, recordMiss,
      logStudyTime, softDelete, restoreTrash, purgeExpiredTrash,
      exportAll, importAll
    };
  })();
  global.normalizeAlgorithmV5 = AppStorage.normalizeAlgorithmV5;
  global.computeAlgorithmSchemaCounts = AppStorage.computeAlgorithmSchemaCounts;

  function validateAlgorithmJSONText(rawText, fileName = 'algorithm.json') {
    if (!rawText || !String(rawText).trim()) {
      return { ok: false, fileName, error: 'File is empty.' };
    }
    const cleaned = String(rawText).trim().replace(/^```json\s*/i, '').replace(/```$/, '');
    let parsed;
    try {
      parsed = JSON.parse(cleaned);
    } catch (err) {
      return { ok: false, fileName, error: `Malformed JSON: ${err.message}` };
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, fileName, error: 'Root JSON must be an object containing algorithms[].' };
    }
    const schemaTag = parsed.schemaType || parsed.schema || '';
    if (schemaTag && schemaTag !== 'INICET_ALGORITHMS_V5' && schemaTag !== 'INICET_NODES_V5') {
      return { ok: false, fileName, error: `Invalid schemaType "${schemaTag}". Expected "INICET_ALGORITHMS_V5".` };
    }
    const rawAlgos = Array.isArray(parsed.algorithms) ? parsed.algorithms : [];
    const nodes = Array.isArray(parsed.nodes) ? parsed.nodes : [];
    if (!rawAlgos.length && !nodes.length) {
      return { ok: false, fileName, error: 'No algorithms[] or nodes[] found in file.' };
    }
    const algorithms = rawAlgos.map(a => normalizeAlgorithmV5(a));
    const counts = computeAlgorithmSchemaCounts(algorithms);
    return {
      ok: true,
      fileName,
      schemaType: schemaTag || (algorithms.length ? 'INICET_ALGORITHMS_V5' : 'INICET_NODES_V5'),
      data: parsed,
      nodes,
      algorithms,
      counts
    };
  }

  function downloadJSONBlob(payload, filename = 'inicet_export.json') {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadAlgorithmJSON(pathwayId) {
    const list = typeof getSysPathways === 'function' ? getSysPathways() : (V5State.algorithms || []);
    const pw = list.find(p => p.pathwayId === pathwayId);
    if (!pw) {
      if (typeof showToast === 'function') showToast('Algorithm not found.');
      return;
    }
    const safeName = String(pw.title || pathwayId).replace(/[^a-z0-9_-]+/gi, '_').slice(0, 48);
    const payload = {
      schemaType: 'INICET_ALGORITHMS_V5',
      batchId: pw.batchId || `export_${Date.now()}`,
      fileName: `${safeName}.json`,
      subject: pw.subject || (typeof currentSys !== 'undefined' ? currentSys : 'Medicine'),
      exportedAt: new Date().toISOString(),
      algorithms: [normalizeAlgorithmV5(pw)]
    };
    downloadJSONBlob(payload, `${safeName}.json`);
    if (typeof showToast === 'function') showToast(`Downloaded ${safeName}.json`);
  }

  function downloadAllAlgorithmsJSON() {
    const sysList = typeof ALL_SYS_KEYS !== 'undefined' ? ALL_SYS_KEYS : ['CVS', 'RS', 'CNS', 'GI', 'RENAL'];
    const allAlgos = [];
    const seen = new Set();
    sysList.forEach(sk => {
      const list = typeof getSysPathways === 'function' ? getSysPathways(sk) : [];
      list.forEach(pw => {
        if (pw && pw.pathwayId && !seen.has(pw.pathwayId)) {
          seen.add(pw.pathwayId);
          allAlgos.push({ ...normalizeAlgorithmV5(pw), sysKey: pw.sysKey || sk });
        }
      });
    });
    const payload = {
      schemaType: 'INICET_ALGORITHMS_V5',
      batchId: `all_algorithms_${Date.now()}`,
      fileName: 'inicet_all_algorithms_v5.json',
      exportedAt: new Date().toISOString(),
      totalAlgorithms: allAlgos.length,
      algorithms: allAlgos
    };
    downloadJSONBlob(payload, 'inicet_all_algorithms_v5.json');
    if (typeof showToast === 'function') showToast(`Downloaded ${allAlgos.length} algorithms (.json)`);
  }

  global.validateAlgorithmJSONText = validateAlgorithmJSONText;
  global.downloadJSONBlob = downloadJSONBlob;
  global.downloadAlgorithmJSON = downloadAlgorithmJSON;
  global.downloadAllAlgorithmsJSON = downloadAllAlgorithmsJSON;

  function isTrashExpired(item, now = Date.now()) {
    return !item || now >= (item.expiresAt || 0);
  }

  function formatRemainingTime(expiresAt, now = Date.now()) {
    const diff = Math.max(0, expiresAt - now);
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    if (d > 0) return `Expires in ${d}d ${h}h`;
    if (h > 0) return `Expires in ${h}h ${m}m`;
    return `Expires in ${m}m`;
  }

  function updateTrashBadge() {
    const btn = document.getElementById('trash-bin-btn');
    if (btn) btn.textContent = `🗑️ Bin (${V5State.trashBin.length})`;
  }

  async function migrateLegacyToIDB() {
    if (localStorage.getItem(UI_PREF_KEYS.migrated) === '1') return;
    try {
      const k4 = typeof LS_KEY !== 'undefined' ? LS_KEY : 'inicet_master_web_v4';
      const k3 = typeof LS_KEY_V3 !== 'undefined' ? LS_KEY_V3 : 'inicet_master_web_v3';
      const raw = localStorage.getItem(k4) || localStorage.getItem(k3);
      if (raw) {
        const p = JSON.parse(raw);
        const now = Date.now();
        let migratedCount = 0;
        const sysList = typeof ALL_SYS_KEYS !== 'undefined' ? ALL_SYS_KEYS : ['CVS', 'RS', 'CNS', 'GI', 'RENAL'];
        sysList.forEach(sys => {
          (p.customNodes?.[sys] || []).forEach(n => {
            if (n && n.id && n.label) {
              AppStorage.put('nodes', { ...n, sysKey: sys, subject: n.subject || sys, importedAt: now });
              migratedCount++;
            }
          });
          (p.customPathways?.[sys] || []).forEach(pw => {
            if (pw && pw.pathwayId && Array.isArray(pw.steps)) {
              AppStorage.put('algorithms', { ...pw, sysKey: sys, subject: pw.subject || sys, importedAt: now });
              migratedCount++;
            }
          });
          Object.entries(p.nodeNotes?.[sys] || {}).forEach(([nid, txt]) => {
            if (typeof txt === 'string' && txt.trim()) {
              AppStorage.put('node_notes', { key: `${sys}::${nid}`, sysKey: sys, nodeId: nid, text: txt, updatedAt: now });
            }
          });
          Object.entries(p.nodeOverrides?.[sys] || {}).forEach(([nid, ov]) => {
            AppStorage.put('overrides', { key: `node::${sys}::${nid}`, sysKey: sys, nodeId: nid, data: ov });
          });
        });
        Object.entries(p.pathwayStepOverrides || {}).forEach(([pwId, steps]) => {
          AppStorage.put('overrides', { key: `pwstep::${pwId}`, pathwayId: pwId, data: steps });
        });
        Object.entries(p.pathwayProgress || {}).forEach(([pwId, prog]) => {
          if (Array.isArray(prog?.missedStepIds)) {
            prog.missedStepIds.forEach(stepId => {
              const cardId = `ALGO::${pwId}::${stepId}`;
              AppStorage.put('fsrs_cards', {
                cardId,
                stability: 0.4,
                difficulty: 5,
                reps: 1,
                lapses: 1,
                missedCount: 1,
                lastMissedAt: now,
                lastWrongOptionId: null,
                activeMiss: true,
                lastReview: now,
                due: now + 600000,
                lastRating: 1,
                intervalDays: 0.007
              });
              migratedCount++;
            });
          }
        });
        if (migratedCount > 0) {
          await AppStorage.saveBatch({
            batchId: 'legacy_migration_v4',
            fileName: 'Legacy v3/v4 LocalStorage Migration',
            subject: 'Multi-Subject',
            importedAt: now
          });
        }
      }
      localStorage.setItem(UI_PREF_KEYS.migrated, '1');
    } catch (e) { console.warn('Migration notice:', e); }
  }

  async function syncCodeBanksToState() {
    const trashIds = new Set();
    V5State.trashBin.forEach(it => {
      (it.payload?.nodes || []).forEach(n => n?.id && trashIds.add(`N::${n.id}`));
      (it.payload?.algorithms || []).forEach(a => a?.pathwayId && trashIds.add(`A::${a.pathwayId}`));
    });
    const sysList = typeof ALL_SYS_KEYS !== 'undefined' ? ALL_SYS_KEYS : ['CVS', 'RS', 'CNS', 'GI', 'RENAL'];
    const bankNodes = Array.isArray(global.BUILTIN_NODES_V5) ? global.BUILTIN_NODES_V5 : [];
    const bankAlgos = Array.isArray(global.BUILTIN_ALGORITHMS_V5) ? global.BUILTIN_ALGORITHMS_V5 : [];
    const addedNodesBySys = {};
    let changed = false;

    for (const rawNode of bankNodes) {
      if (!rawNode || !rawNode.id || !rawNode.label) continue;
      if (trashIds.has(`N::${rawNode.id}`)) continue;
      const sk = sysList.includes(rawNode.sysKey) ? rawNode.sysKey : (typeof currentSys !== 'undefined' ? currentSys : 'CVS');
      const nodeRec = { ...rawNode, sysKey: sk, isBuiltinBank: true, isCustom: rawNode.isCustom !== false };
      if (!V5State.nodes.some(x => x.id === nodeRec.id)) {
        await AppStorage.saveNode(nodeRec);
        changed = true;
      }
      if (typeof userState !== 'undefined') {
        if (!userState.customNodes[sk]) userState.customNodes[sk] = [];
        if (!userState.customNodes[sk].some(x => x.id === nodeRec.id)) {
          userState.customNodes[sk].push(nodeRec);
          (addedNodesBySys[sk] = addedNodesBySys[sk] || []).push(nodeRec);
          changed = true;
        }
      }
    }

    if (typeof global.autoWireImportedLinks === 'function') {
      Object.entries(addedNodesBySys).forEach(([sk, nodes]) => {
        global.autoWireImportedLinks(nodes, [], sk);
      });
    }

    for (const rawAlgo of bankAlgos) {
      if (!rawAlgo || !rawAlgo.pathwayId) continue;
      if (trashIds.has(`A::${rawAlgo.pathwayId}`)) continue;
      const sk = sysList.includes(rawAlgo.sysKey) ? rawAlgo.sysKey : (typeof currentSys !== 'undefined' ? currentSys : 'CVS');
      const algoRec = normalizeAlgorithmV5({
        ...rawAlgo,
        sysKey: sk,
        kind: rawAlgo.kind || 'algorithm',
        isBuiltinBank: true,
        isCustom: rawAlgo.isCustom !== false
      });
      if (!V5State.algorithms.some(x => x.pathwayId === algoRec.pathwayId)) {
        await AppStorage.saveAlgorithm(algoRec);
        changed = true;
      }
      if (typeof userState !== 'undefined') {
        if (!userState.customPathways[sk]) userState.customPathways[sk] = [];
        if (!userState.customPathways[sk].some(x => x.pathwayId === algoRec.pathwayId)) {
          userState.customPathways[sk].push(algoRec);
          changed = true;
        }
      }
      if (typeof global.registerAlgorithmSubCards === 'function') {
        await global.registerAlgorithmSubCards(algoRec);
      }
    }

    // Non-destructive hydration of window.BUILTIN_STEMLAB_V1 (batch objects or flat question objects)
    const rawStemLab = Array.isArray(global.BUILTIN_STEMLAB_V1) ? global.BUILTIN_STEMLAB_V1 : [];
    for (const entry of rawStemLab) {
      if (!entry || typeof entry !== 'object') continue;
      const list = Array.isArray(entry.questions)
        ? entry.questions.map(q => ({
            ...q,
            subject: q.subject || entry.subject || '',
            topic: q.topic || entry.topic || '',
            sourceTag: q.sourceTag || entry.sourceTag || '',
            schema: q.schema || entry.schema || 'INICET_QBANK_DECODER_V1'
          }))
        : [entry];
      for (const q of list) {
        if (!q || !q.id) continue;
        if (!V5State.stemlabItems.some(x => x.id === q.id)) {
          await AppStorage.saveStemLabItem(q);
          changed = true;
        }
      }
    }

    if (changed && typeof persistState === 'function') persistState();
    return changed;
  }
  global.syncCodeBanksToState = syncCodeBanksToState;

  async function hydrateV5FromIDB() {
    await AppStorage.init();
    await migrateLegacyToIDB();
    V5State.batches = await AppStorage.getAll('batches');
    V5State.nodes = await AppStorage.getAll('nodes');
    V5State.algorithms = await AppStorage.getAll('algorithms');
    V5State.stemlabItems = await AppStorage.getAll('stemlab_items');
    V5State.studyLogs = await AppStorage.getAll('study_logs');
    const cards = await AppStorage.getAll('fsrs_cards');
    V5State.fsrsCards = {};
    cards.forEach(c => { if (c && c.cardId) V5State.fsrsCards[c.cardId] = c; });
    V5State.trashBin = await AppStorage.getAll('trash_bin');
    await AppStorage.purgeExpiredTrash();
    await syncCodeBanksToState();
    updateTrashBadge();
    if (typeof updateDueBadge === 'function') updateDueBadge();
  }

  async function restoreTrashItem(trashId) {
    const item = await AppStorage.restoreTrash(trashId);
    if (!item) return;
    if (typeof buildGraph === 'function') buildGraph();
    if (typeof renderChecklistAndAccordions === 'function') renderChecklistAndAccordions();
    if (typeof renderPathwayDirectory === 'function') renderPathwayDirectory();
    if (typeof workspaceMode !== 'undefined' && workspaceMode === 'algo' && typeof renderActivePathway === 'function') renderActivePathway();
    if (typeof showToast === 'function') showToast(`♻️ Restored "${item.title}"`);
    openTrashBinModal();
  }

  async function deleteTrashForever(trashId) {
    V5State.trashBin = V5State.trashBin.filter(t => t.trashId !== trashId);
    await AppStorage.del('trash_bin', trashId);
    updateTrashBadge();
    openTrashBinModal();
  }

  function openTrashBinModal() {
    const itemsHtml = V5State.trashBin.length === 0
      ? `<div style="padding:18px;text-align:center;color:var(--text-muted);background:var(--bg-canvas);border-radius:10px;">Your 7-day Recycle Bin is empty.</div>`
      : V5State.trashBin.map(it => `
          <div class="storage-item-row">
            <div style="min-width:0;flex:1;">
              <div style="font-size:12.5px;font-weight:800;color:#fff;">${escapeHTML(it.title)}</div>
              <div style="font-size:10.5px;color:var(--text-muted);">${escapeHTML(it.itemType)} • ${escapeHTML(it.subject)} • <span style="color:#fcd34d;">${formatRemainingTime(it.expiresAt)}</span></div>
            </div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn btn-emerald" style="min-height:38px;font-size:11px;" onclick="restoreTrashItem('${escapeHTML(it.trashId)}')">♻️ Restore</button>
              <button type="button" class="btn btn-rose" style="min-height:38px;font-size:11px;" onclick="deleteTrashForever('${escapeHTML(it.trashId)}')">Delete Forever</button>
            </div>
          </div>`).join('');

    AppModal.open({
      title: `🗑️ 7-Day Recycle Bin (${V5State.trashBin.length})`,
      size: 'lg',
      body: `<p style="margin:0;font-size:12px;color:var(--text-muted);">Soft-deleted Nodes, Algorithms, Modules, Subjects, and Batches stay here for 7 days with their FSRS states intact.</p><div style="display:flex;flex-direction:column;gap:8px;">${itemsHtml}</div>`,
      actions: [
        ...(V5State.trashBin.length ? [{
          label: 'Empty Bin',
          cls: 'btn-rose',
          onClick: () => AppModal.confirm('Empty Recycle Bin?', 'All items in the bin will be permanently deleted.', async () => {
            for (const t of V5State.trashBin) await AppStorage.del('trash_bin', t.trashId);
            V5State.trashBin = [];
            updateTrashBadge();
            openTrashBinModal();
          }, 'Empty Forever')
        }] : []),
        { label: 'Close', cls: 'btn-primary', onClick: () => AppModal.close() }
      ]
    });
  }

  async function openStorageManagerModal() {
    let estText = V5State.usingFallback ? 'In-memory fallback active' : 'Unavailable in this browser';
    try {
      if (navigator.storage && navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        const usedMB = ((est.usage || 0) / (1024 * 1024)).toFixed(2);
        const quotaMB = ((est.quota || 0) / (1024 * 1024)).toFixed(0);
        estText = `${usedMB} MB used of ~${quotaMB} MB`;
      }
    } catch (e) {}

    const batchRows = V5State.batches.length
      ? V5State.batches.map(b => `
          <div class="storage-item-row">
            <div><strong style="color:#fff;font-size:12px;">${escapeHTML(b.fileName || b.batchId)}</strong><div style="font-size:10.5px;color:var(--text-muted);">${escapeHTML(b.subject || 'Multi')} • ${new Date(b.importedAt || Date.now()).toLocaleDateString()}</div></div>
            <button type="button" class="btn btn-rose" style="min-height:36px;font-size:11px;" onclick="clearByBatchId('${escapeHTML(b.batchId)}')">Clear File</button>
          </div>`).join('')
      : `<div style="font-size:11.5px;color:var(--text-muted);">No imported JSON batches yet.</div>`;

    const subjectOpts = INICET_SUBJECTS.map(s => `<option value="${escapeHTML(s)}">${escapeHTML(s)}</option>`).join('');
    const singleAlgos = (typeof getSysPathways === 'function' ? getSysPathways() : []).map(pw => `<option value="algo::${escapeHTML(pw.pathwayId)}">[Algo] ${escapeHTML(pw.title)}</option>`).join('');
    const singleNodes = (typeof userState !== 'undefined' && userState.customNodes[currentSys] || []).map(n => `<option value="node::${escapeHTML(n.id)}">[Node] ${escapeHTML(n.label)}</option>`).join('');

    AppModal.open({
      title: '💾 Storage, Granular Clear & Backup Manager',
      size: 'lg',
      body: `
        <div style="padding:10px 12px;border-radius:10px;background:var(--bg-canvas);border:1px solid var(--border-subtle);display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
          <div><strong style="color:#fff;">IndexedDB (${IDB_NAME})</strong><div style="font-size:11px;color:var(--text-muted);">${estText} • ${V5State.studyLogs.length} study log entries</div></div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn" style="min-height:36px;font-size:11px;" onclick="AppModal.close(); openCleanDuplicatesModal()">🧹 Clean Duplicates</button>
            <button type="button" class="btn btn-primary" style="min-height:36px;font-size:11px;" onclick="exportFullV5JSON()">Export Full JSON</button>
            <button type="button" class="btn" style="min-height:36px;font-size:11px;" onclick="document.getElementById('import-json-file').click()">Import / Merge JSON</button>
          </div>
        </div>
        <div><div class="ni-subhead">1. Clear by Imported File (batchId)</div><div style="display:flex;flex-direction:column;gap:6px;">${batchRows}</div></div>
        <div>
          <div class="ni-subhead">2. Clear by Subject (19 INI-CET Subjects)</div>
          <div style="display:flex;gap:8px;">
            <select id="clr-subj-sel" class="form-control" style="flex:1;">${subjectOpts}</select>
            <button type="button" class="btn btn-rose" onclick="clearBySubject(document.getElementById('clr-subj-sel').value)">Clear Subject</button>
          </div>
        </div>
        <div>
          <div class="ni-subhead">3. Clear Single Node or Algorithm (${currentSys})</div>
          <div style="display:flex;gap:8px;">
            <select id="clr-single-sel" class="form-control" style="flex:1;">${singleAlgos}${singleNodes}</select>
            <button type="button" class="btn btn-rose" onclick="clearSingleItem(document.getElementById('clr-single-sel').value)">Move to Bin</button>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;padding-top:6px;border-top:1px solid var(--border-subtle);flex-wrap:wrap;gap:8px;">
          <button type="button" class="btn btn-emerald" onclick="runClinicalWebSelfTests()">🧪 Run v5.0 Self-Tests</button>
          <button type="button" class="btn btn-rose" onclick="AppModal.confirm('Full Factory Reset?', 'This clears all custom imports, FSRS cards, study logs, and overrides, restoring the built-in 112-node defaults.', factoryResetV5, 'Reset Everything')">4. Full Factory Reset</button>
        </div>
      `,
      actions: [{ label: 'Done', cls: 'btn-primary', onClick: () => AppModal.close() }]
    });
  }

  async function clearByBatchId(batchId) {
    const batch = V5State.batches.find(b => b.batchId === batchId);
    const bNodes = V5State.nodes.filter(n => n.batchId === batchId);
    const bAlgos = V5State.algorithms.filter(a => a.batchId === batchId);
    const bCards = Object.values(V5State.fsrsCards).filter(c =>
      bAlgos.some(a => c.cardId.startsWith(`ALGO::${a.pathwayId}::`) || c.cardId.startsWith(`${a.pathwayId}::`)) ||
      bNodes.some(n => c.cardId.endsWith(`::${n.id}`))
    );
    await AppStorage.softDelete('batch', batch?.fileName || batchId, batch?.subject || 'Multi-Subject', {
      batches: batch ? [batch] : [], nodes: bNodes, algorithms: bAlgos, fsrsCards: bCards
    });
    V5State.batches = V5State.batches.filter(b => b.batchId !== batchId);
    await AppStorage.del('batches', batchId);
    for (const n of bNodes) {
      const sk = n.sysKey || currentSys;
      userState.customNodes[sk] = (userState.customNodes[sk] || []).filter(x => x.id !== n.id);
      await AppStorage.del('nodes', n.id);
    }
    V5State.nodes = V5State.nodes.filter(n => n.batchId !== batchId);
    for (const a of bAlgos) {
      const sk = a.sysKey || currentSys;
      userState.customPathways[sk] = (userState.customPathways[sk] || []).filter(x => x.pathwayId !== a.pathwayId);
      await AppStorage.del('algorithms', a.pathwayId);
    }
    V5State.algorithms = V5State.algorithms.filter(a => a.batchId !== batchId);
    for (const c of bCards) { delete V5State.fsrsCards[c.cardId]; await AppStorage.del('fsrs_cards', c.cardId); }
    persistState();
    if (typeof updateDueBadge === 'function') updateDueBadge();
    if (typeof buildGraph === 'function') buildGraph();
    if (typeof renderPathwayDirectory === 'function') renderPathwayDirectory();
    showToast(`Moved batch "${batch?.fileName || batchId}" to Bin`);
    openStorageManagerModal();
  }

  async function clearBySubject(subject) {
    const sNodes = V5State.nodes.filter(n => (n.subject || '').toLowerCase() === subject.toLowerCase());
    const sAlgos = V5State.algorithms.filter(a => (a.subject || '').toLowerCase() === subject.toLowerCase());
    if (!sNodes.length && !sAlgos.length) { showToast(`No custom items found for ${subject}.`); return; }
    const sCards = Object.values(V5State.fsrsCards).filter(c =>
      sAlgos.some(a => c.cardId.startsWith(`ALGO::${a.pathwayId}::`) || c.cardId.startsWith(`${a.pathwayId}::`)) ||
      sNodes.some(n => c.cardId.endsWith(`::${n.id}`))
    );
    await AppStorage.softDelete('subject', `Subject: ${subject}`, subject, { nodes: sNodes, algorithms: sAlgos, fsrsCards: sCards });
    for (const n of sNodes) { ALL_SYS_KEYS.forEach(sk => userState.customNodes[sk] = (userState.customNodes[sk] || []).filter(x => x.id !== n.id)); await AppStorage.del('nodes', n.id); }
    for (const a of sAlgos) { ALL_SYS_KEYS.forEach(sk => userState.customPathways[sk] = (userState.customPathways[sk] || []).filter(x => x.pathwayId !== a.pathwayId)); await AppStorage.del('algorithms', a.pathwayId); }
    for (const c of sCards) { delete V5State.fsrsCards[c.cardId]; await AppStorage.del('fsrs_cards', c.cardId); }
    V5State.nodes = V5State.nodes.filter(n => (n.subject || '').toLowerCase() !== subject.toLowerCase());
    V5State.algorithms = V5State.algorithms.filter(a => (a.subject || '').toLowerCase() !== subject.toLowerCase());
    persistState();
    if (typeof updateDueBadge === 'function') updateDueBadge();
    if (typeof buildGraph === 'function') buildGraph();
    if (typeof renderPathwayDirectory === 'function') renderPathwayDirectory();
    showToast(`Moved ${sNodes.length} nodes & ${sAlgos.length} algos (${subject}) to Bin`);
    openStorageManagerModal();
  }

  async function clearSingleItem(val) {
    if (!val) return;
    const [kind, id] = val.split('::');
    if (kind === 'algo' && typeof deleteCustomPathway === 'function') await deleteCustomPathway(id);
    else if (kind === 'node' && typeof deleteSelectedCustomNode === 'function') {
      const n = (userState.customNodes[currentSys] || []).find(x => x.id === id);
      if (n) { selectedNodeId = n.id; await deleteSelectedCustomNode(); }
    }
    openStorageManagerModal();
  }

  async function factoryResetV5() {
    for (const s of V5_STORES) await AppStorage.clearStore(s);
    V5State.batches = []; V5State.nodes = []; V5State.algorithms = [];
    V5State.fsrsCards = {}; V5State.studyLogs = []; V5State.trashBin = []; V5State.algoMeta = {};
    saveAlgoMeta();
    localStorage.removeItem(UI_PREF_KEYS.migrated);
    if (typeof resetToDefaults === 'function') resetToDefaults();
    updateTrashBadge();
    if (typeof updateDueBadge === 'function') updateDueBadge();
    showToast('Factory reset complete — 112 built-in nodes restored.');
  }

  async function exportFullV5JSON() {
    const bundle = await AppStorage.exportAll();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'inicet_master_web_v5_backup.json';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Full v5.0 JSON backup exported!');
  }

  function getTodayStudySummary() {
    const dk = todayDateKey();
    const todayLogs = V5State.studyLogs.filter(l => l.dateKey === dk);
    let algoSecs = 0;
    let nodeSecs = 0;
    const bySubject = {};
    todayLogs.forEach(l => {
      const s = l.secondsSpent || 0;
      if (l.mode === 'algo' || l.mode === 'nextstep') algoSecs += s;
      else nodeSecs += s;
      bySubject[l.subject] = (bySubject[l.subject] || 0) + s;
    });
    return { dateKey: dk, algoSecs, nodeSecs, totalSecs: algoSecs + nodeSecs, bySubject };
  }

  // Expose globally
  global.IDB_NAME = IDB_NAME;
  global.V5_STORES = V5_STORES;
  global.INICET_SUBJECTS = INICET_SUBJECTS;
  global.DEFAULT_SUBJECT_PRIORITY = DEFAULT_SUBJECT_PRIORITY;
  global.UI_PREF_KEYS = UI_PREF_KEYS;
  global.SEVEN_DAYS_MS = SEVEN_DAYS_MS;
  global.V5State = V5State;
  global.saveAlgoMeta = saveAlgoMeta;
  global.AppStorage = AppStorage;
  global.isTrashExpired = isTrashExpired;
  global.formatRemainingTime = formatRemainingTime;
  global.updateTrashBadge = updateTrashBadge;
  global.migrateLegacyToIDB = migrateLegacyToIDB;
  global.hydrateV5FromIDB = hydrateV5FromIDB;
  global.restoreTrashItem = restoreTrashItem;
  global.deleteTrashForever = deleteTrashForever;
  global.openTrashBinModal = openTrashBinModal;
  global.openStorageManagerModal = openStorageManagerModal;
  global.clearByBatchId = clearByBatchId;
  global.clearBySubject = clearBySubject;
  global.clearSingleItem = clearSingleItem;
  global.factoryResetV5 = factoryResetV5;
  global.exportFullV5JSON = exportFullV5JSON;
  global.getTodayStudySummary = getTodayStudySummary;
  global.todayDateKey = todayDateKey;
})(window);
