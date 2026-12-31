/* =========================================================================
   INI-CET Master Clinical Web v5.0 — fsrs.js
   Unified Pure-JS FSRS-6 Engine (Nodes + Algorithm Steps + StemLab),
   Active Recall Node Grading, SVG FSRS Ring Colors,
   Two-Stage Completion Decay Machine & Global Due FSRS Drill
   ========================================================================= */

(function (global) {
  'use strict';

  const FSRS_W = [
    0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194,
    0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629,
    1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542
  ];
  const INICET_EXAM_DATE_MS = Date.parse('2027-05-22T23:59:59+05:30');

  const ALGO_SUB_TYPES = ['decision', 'stem_decode', 'mimickers_bridges', 'labs', 'trajectory'];

  function algoCardId(pathwayId, stepId) {
    return `ALGO::${pathwayId}::${stepId}`;
  }

  function algoSubCardId(pathwayId, stepId, subType) {
    return `${pathwayId}::${stepId}::${subType}`;
  }

  function nodeCardId(sysKey, nodeId) {
    return `NODE::${sysKey}::${nodeId}`;
  }

  function createDefaultFSRSCard(cardId, now = Date.now()) {
    return {
      cardId,
      stability: 0,
      difficulty: 5,
      reps: 0,
      lapses: 0,
      missedCount: 0,
      lastMissedAt: null,
      lastWrongOptionId: null,
      activeMiss: false,
      lastReview: now,
      due: now,
      lastRating: 0,
      intervalDays: 0
    };
  }

  function scheduleFSRS(card, rating, now = Date.now()) {
    const c = { ...(card || createDefaultFSRSCard('temp', now)) };
    const r = Math.max(1, Math.min(4, Math.round(Number(rating) || 3)));
    const requestRetention = 0.90;
    const DECAY = -FSRS_W[20];
    const FACTOR = Math.pow(0.9, 1 / DECAY) - 1;
    let S = Number.isFinite(c.stability) ? Math.max(0, c.stability) : 0;
    let D = Number.isFinite(c.difficulty) ? Math.max(1, Math.min(10, c.difficulty)) : 5;
    let reps = Number.isFinite(c.reps) ? c.reps : 0;
    let lapses = Number.isFinite(c.lapses) ? c.lapses : 0;
    let intervalDays;

    const invInterval = (ret, stab) => (Math.max(0.1, stab) / FACTOR) * (Math.pow(ret, 1 / DECAY) - 1);

    if (reps === 0 || S <= 0) {
      S = Math.max(0.1, FSRS_W[r - 1]);
      D = Math.max(1, Math.min(10, FSRS_W[4] - Math.exp(FSRS_W[5] * (r - 1)) + 1));
      reps = 1;
      if (r === 1) { lapses++; intervalDays = 0.007; } // 10 min relearn
      else if (r === 2) intervalDays = Math.max(0.5, S * 0.6);
      else if (r === 3) intervalDays = Math.max(1, Math.round(S));
      else intervalDays = Math.max(4, Math.round(S));
    } else {
      const elapsedDays = Math.max(0, (now - (c.lastReview || now)) / 86400000);
      const R = Math.pow(1 + (FACTOR * elapsedDays) / Math.max(0.1, S), DECAY);
      D = Math.max(1, Math.min(10, D - FSRS_W[6] * (r - 3)));
      if (r === 1) {
        lapses++;
        S = Math.max(
          0.1,
          FSRS_W[11] * Math.pow(D, -FSRS_W[12]) * (Math.pow(S + 1, FSRS_W[13]) - 1) * Math.exp(FSRS_W[14] * (1 - R))
        );
        intervalDays = 0.007; // 10 min relearn
      } else if (elapsedDays < 1) {
        // FSRS-6 same-day / short-term stability update
        S = Math.max(
          0.1,
          S * Math.exp(FSRS_W[17] * (r - 3 + FSRS_W[18])) * Math.pow(Math.max(0.1, S), -FSRS_W[19])
        );
        intervalDays = Math.max(1, Math.round(invInterval(requestRetention, S)));
        if (r === 2) intervalDays = Math.max(1, Math.round(intervalDays * 0.8));
        if (r === 4) intervalDays = Math.max(intervalDays + 1, Math.round(intervalDays * 1.3));
      } else {
        const hardPen = r === 2 ? FSRS_W[15] : 1;
        const easyBon = r === 4 ? FSRS_W[16] : 1;
        S = Math.max(
          0.1,
          S * (
            1 + Math.exp(FSRS_W[8]) * (11 - D) *
            Math.pow(Math.max(0.1, S), -FSRS_W[9]) *
            (Math.exp((1 - R) * FSRS_W[10]) - 1) *
            hardPen * easyBon
          )
        );
        intervalDays = Math.max(1, Math.round(invInterval(requestRetention, S)));
        if (r === 2) intervalDays = Math.max(1, Math.round(intervalDays * 0.8));
        if (r === 4) intervalDays = Math.max(intervalDays + 1, Math.round(intervalDays * 1.3));
      }
      reps++;
    }

    if (!Number.isFinite(S) || S <= 0) S = 0.1;
    if (!Number.isFinite(D)) D = 5;
    if (!Number.isFinite(intervalDays) || intervalDays < 0.007) intervalDays = 0.007;

    let due = now + intervalDays * 86400000;
    // Cap max review interval so no card schedules past INI-CET exam date (2027-05-22)
    if (now < INICET_EXAM_DATE_MS && due > INICET_EXAM_DATE_MS) {
      due = INICET_EXAM_DATE_MS;
      intervalDays = Math.max(0.007, Number(((due - now) / 86400000).toFixed(3)));
    }

    return {
      ...c,
      stability: Number(S.toFixed(3)),
      difficulty: Number(D.toFixed(3)),
      reps,
      lapses,
      lastReview: now,
      lastRating: r,
      intervalDays,
      due
    };
  }

  function formatIntervalShort(days) {
    if (days < 0.04) return `${Math.max(1, Math.round(days * 1440))}m`;
    if (days < 1) return `${Math.max(1, Math.round(days * 24))}h`;
    return `${Math.round(days)}d`;
  }

  function getCardForAlgoStep(pathwayId, stepId, fsrsMap = V5State.fsrsCards) {
    return fsrsMap[algoCardId(pathwayId, stepId)] || fsrsMap[`${pathwayId}::${stepId}`] || null;
  }

  function getCardForNode(sysKey, nodeId, fsrsMap = V5State.fsrsCards) {
    return fsrsMap[nodeCardId(sysKey, nodeId)] || null;
  }

  function getNodeFSRSStatus(sysKey, nodeId, fsrsMap = V5State.fsrsCards, warnLeadHours = V5State.warnLeadHours, now = Date.now()) {
    const c = getCardForNode(sysKey, nodeId, fsrsMap);
    if (!c || !c.reps) return 'unreviewed'; // Slate
    if (c.activeMiss || now > c.due || c.lastRating === 1) return 'overdue'; // Rose
    if (now >= c.due - warnLeadHours * 3600000) return 'warning'; // Amber
    return 'mastered'; // Emerald
  }

  function getNodeRingColor(status) {
    if (status === 'mastered') return '#10b981';
    if (status === 'warning') return '#f59e0b';
    if (status === 'overdue') return '#fb7185';
    return '#64748b';
  }

  function evaluateAlgorithmCompletion(pw, fsrsMap = V5State.fsrsCards, metaMap = V5State.algoMeta, warnLeadHours = V5State.warnLeadHours, now = Date.now()) {
    const meta = metaMap[pw.pathwayId] || { firstCompleted: false, degraded: false, cutModules: [] };
    if (!meta.firstCompleted) return { status: 'incomplete', label: '', hoursLeft: null };
    if (meta.degraded) return { status: 'needs_revision', label: 'Revise Again', hoursLeft: 0 };

    const activeSteps = (pw.steps || []).filter(s => !(meta.cutModules || []).includes(s.module || 'Core Pathway'));
    const cards = activeSteps.map(s => getCardForAlgoStep(pw.pathwayId, s.id, fsrsMap)).filter(Boolean);
    if (cards.some(c => c.activeMiss)) return { status: 'needs_revision', label: '⚠️ Missed — Revise', hoursLeft: 0 };
    const dues = cards.map(c => c.due).filter(d => typeof d === 'number');
    if (!dues.length) return { status: 'completed', label: '✓ Completed', hoursLeft: null };

    const earliestDue = Math.min(...dues);
    const warnMs = warnLeadHours * 3600000;
    if (now > earliestDue) return { status: 'overdue', label: '⏰ Overdue', hoursLeft: 0 };
    if (now >= earliestDue - warnMs) {
      const hrs = Math.max(1, Math.ceil((earliestDue - now) / 3600000));
      return { status: 'expiring', label: `⚠️ Expiring in ${hrs}h — Revise Now`, hoursLeft: hrs };
    }
    return { status: 'completed', label: '✓ Completed', hoursLeft: Math.ceil((earliestDue - now) / 3600000) };
  }

  async function gradeStepFSRS(pathwayId, stepId, rating) {
    const cardId = algoCardId(pathwayId, stepId);
    const now = Date.now();
    const existing = getCardForAlgoStep(pathwayId, stepId);
    let updated = scheduleFSRS({ ...(existing || createDefaultFSRSCard(cardId, now)), cardId }, rating, now);
    if (rating === 1 || rating === 2) {
      updated.missedCount = (existing?.missedCount || 0) + 1;
      updated.lastMissedAt = now;
      updated.activeMiss = true;
    } else {
      updated.activeMiss = false;
    }
    await AppStorage.saveFSRS(updated);

    const pw = (typeof getSysPathways === 'function' ? getSysPathways() : []).find(p => p.pathwayId === pathwayId);
    if (pw) {
      const meta = V5State.algoMeta[pathwayId] || { firstCompleted: false, degraded: false, cutModules: [] };
      const activeSteps = (pw.steps || []).filter(s => !(meta.cutModules || []).includes(s.module || 'Core Pathway'));
      const allGraded = activeSteps.every(s => !!getCardForAlgoStep(pathwayId, s.id)?.reps);
      if (!meta.firstCompleted && allGraded) {
        meta.firstCompleted = true;
        meta.degraded = false;
      } else if (meta.firstCompleted) {
        if (rating === 1 || rating === 2) meta.degraded = true;
        else {
          const anyWeak = activeSteps.some(s => {
            const c = getCardForAlgoStep(pathwayId, s.id);
            return c && (c.activeMiss || c.lastRating === 1 || c.lastRating === 2);
          });
          if (!anyWeak) meta.degraded = false;
        }
      }
      V5State.algoMeta[pathwayId] = meta;
      saveAlgoMeta();
    }
    updateDueBadge();
    if (typeof renderPathwayDirectory === 'function') renderPathwayDirectory();
    if (typeof workspaceMode !== 'undefined' && workspaceMode === 'algo' && typeof renderActivePathway === 'function') renderActivePathway();
    if (typeof workspaceMode !== 'undefined' && workspaceMode === 'director' && typeof renderDirectorDashboard === 'function') renderDirectorDashboard();
    const labels = { 1: 'Again', 2: 'Hard', 3: 'Good', 4: 'Easy' };
    if (typeof showToast === 'function') showToast(`FSRS Step: ${labels[rating]} → next in ${formatIntervalShort(updated.intervalDays)}`);
  }

  async function gradeNodeFSRS(sysKey, nodeId, rating) {
    const cardId = nodeCardId(sysKey, nodeId);
    const now = Date.now();
    const existing = getCardForNode(sysKey, nodeId);
    let updated = scheduleFSRS({ ...(existing || createDefaultFSRSCard(cardId, now)), cardId }, rating, now);
    if (rating === 1 || rating === 2) {
      updated.missedCount = (existing?.missedCount || 0) + 1;
      updated.lastMissedAt = now;
      updated.activeMiss = true;
    } else {
      updated.activeMiss = false;
    }
    await AppStorage.saveFSRS(updated);
    V5State.nodeRecallRevealed.delete(cardId);
    updateDueBadge();
    applyFSRSRingsToSVG();
    if (typeof nodeDomMap !== 'undefined' && nodeDomMap.has(nodeId) && typeof renderNodeInfoCard === 'function') {
      renderNodeInfoCard(nodeDomMap.get(nodeId).node);
    }
    if (typeof workspaceMode !== 'undefined' && workspaceMode === 'director' && typeof renderDirectorDashboard === 'function') renderDirectorDashboard();
    const labels = { 1: 'Again', 2: 'Hard', 3: 'Good', 4: 'Easy' };
    if (typeof showToast === 'function') showToast(`FSRS Node: ${labels[rating]} → next in ${formatIntervalShort(updated.intervalDays)}`);
  }

  function revealNodeForGrading(sysKey, nodeId) {
    const key = nodeCardId(sysKey, nodeId);
    V5State.nodeRecallRevealed.add(key);
    if (typeof revealedIds !== 'undefined') revealedIds.add(nodeId);
    if (typeof refreshNodeLabels === 'function') refreshNodeLabels();
    if (typeof nodeDomMap !== 'undefined' && nodeDomMap.has(nodeId) && typeof renderNodeInfoCard === 'function') {
      renderNodeInfoCard(nodeDomMap.get(nodeId).node);
    }
  }

  function applyFSRSRingsToSVG() {
    if (typeof nodeDomMap === 'undefined') return;
    const sysKey = typeof currentSys !== 'undefined' ? currentSys : 'CVS';
    nodeDomMap.forEach((entry, nodeId) => {
      const shape = entry.shape || entry.g?.querySelector('circle, rect');
      if (!shape) return;
      const status = getNodeFSRSStatus(sysKey, nodeId);
      if (status !== 'unreviewed') {
        shape.setAttribute('stroke', getNodeRingColor(status));
        shape.setAttribute('stroke-width', '3');
      }
    });
  }

  function renderNodeFSRSBox(node, sysKey = currentSys) {
    const host = document.getElementById('ni-fsrs-host');
    if (!host || !node) return;
    const cardId = nodeCardId(sysKey, node.id);
    const card = getCardForNode(sysKey, node.id) || createDefaultFSRSCard(cardId);
    const status = getNodeFSRSStatus(sysKey, node.id);
    const isRecall = typeof recallMode !== 'undefined' && recallMode;
    const isRevealed = V5State.nodeRecallRevealed.has(cardId);

    const statusBadgeMap = {
      mastered: '<span class="comp-badge completed">Mastered</span>',
      warning: '<span class="comp-badge expiring">Pre-Expiry</span>',
      overdue: '<span class="comp-badge overdue">Overdue / Lapsed</span>',
      unreviewed: '<span class="comp-badge" style="border:1px solid #64748b;color:#cbd5e1;">Unreviewed</span>'
    };

    const missedBadge = (card.activeMiss && card.missedCount > 0)
      ? `<span class="comp-badge overdue">⚠️ Missed (${card.missedCount}x)</span>`
      : statusBadgeMap[status];

    // Hide/show connector, chain, pearl, and triad during Active Recall until revealed
    const marginEl = document.getElementById('ni-margin');
    const chainEl = document.getElementById('ni-chain');
    const pearlEl = document.getElementById('ni-pearl');
    const triadEl = document.getElementById('ni-triad-box');
    const shouldHide = isRecall && !isRevealed;
    if (marginEl) marginEl.style.filter = shouldHide ? 'blur(6px)' : 'none';
    if (chainEl) chainEl.style.filter = shouldHide ? 'blur(6px)' : 'none';
    if (pearlEl) pearlEl.style.filter = shouldHide ? 'blur(6px)' : 'none';
    if (triadEl) triadEl.style.filter = shouldHide ? 'blur(6px)' : 'none';

    const p1 = scheduleFSRS(card, 1), p2 = scheduleFSRS(card, 2), p3 = scheduleFSRS(card, 3), p4 = scheduleFSRS(card, 4);
    host.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;flex-wrap:wrap;">
        <span style="font-size:10.5px;font-weight:900;color:#c7d2fe;text-transform:uppercase;letter-spacing:0.04em;">🧠 FSRS-6 Node Recall</span>
        ${missedBadge}
      </div>
      ${shouldHide
        ? `<button type="button" class="btn btn-primary" style="width:100%;min-height:42px;" onclick="revealNodeForGrading('${escapeHTML(sysKey)}','${escapeHTML(node.id)}')">👁️ Reveal &amp; Grade Node</button>`
        : `<div class="fsrs-grade-bar">
            <button type="button" class="fsrs-btn again" onclick="gradeNodeFSRS('${escapeHTML(sysKey)}','${escapeHTML(node.id)}',1)">Again<span class="ivl">${formatIntervalShort(p1.intervalDays)}</span></button>
            <button type="button" class="fsrs-btn hard" onclick="gradeNodeFSRS('${escapeHTML(sysKey)}','${escapeHTML(node.id)}',2)">Hard<span class="ivl">${formatIntervalShort(p2.intervalDays)}</span></button>
            <button type="button" class="fsrs-btn good" onclick="gradeNodeFSRS('${escapeHTML(sysKey)}','${escapeHTML(node.id)}',3)">Good<span class="ivl">${formatIntervalShort(p3.intervalDays)}</span></button>
            <button type="button" class="fsrs-btn easy" onclick="gradeNodeFSRS('${escapeHTML(sysKey)}','${escapeHTML(node.id)}',4)">Easy<span class="ivl">${formatIntervalShort(p4.intervalDays)}</span></button>
          </div>`
      }
    `;
  }

  function setWarnLeadHours(val) {
    const h = parseInt(val, 10) || 12;
    V5State.warnLeadHours = h;
    try { localStorage.setItem(UI_PREF_KEYS.warnLead, String(h)); } catch (e) {}
    updateDueBadge();
    if (typeof workspaceMode !== 'undefined' && workspaceMode === 'algo' && typeof renderActivePathway === 'function') renderActivePathway();
  }

  function getDueQueue() {
    const now = Date.now();
    const warnMs = V5State.warnLeadHours * 3600000;
    const queue = [];
    const sysList = typeof ALL_SYS_KEYS !== 'undefined' ? ALL_SYS_KEYS : ['CVS', 'RS', 'CNS', 'GI', 'RENAL'];

    sysList.forEach(sk => {
      // Algorithm steps
      (typeof getSysPathways === 'function' ? getSysPathways(sk) : []).forEach(pw => {
        const meta = V5State.algoMeta[pw.pathwayId] || { cutModules: [] };
        (pw.steps || []).forEach(st => {
          if ((meta.cutModules || []).includes(st.module || 'Core Pathway')) return;
          const resolvedSt = typeof resolvePathwayStep === 'function' ? resolvePathwayStep(pw.pathwayId, st) : st;
          const c = getCardForAlgoStep(pw.pathwayId, st.id);
          if (c && (c.activeMiss || c.due <= now + warnMs)) {
            queue.push({
              kind: 'algo',
              sysKey: sk,
              pw,
              step: resolvedSt,
              card: c,
              overdue: now > c.due,
              activeMiss: !!c.activeMiss
            });
          }
          ALGO_SUB_TYPES.forEach(subType => {
            const scId = algoSubCardId(pw.pathwayId, st.id, subType);
            const sc = V5State.fsrsCards[scId];
            if (sc && (sc.activeMiss || (sc.reps > 0 && sc.due <= now + warnMs))) {
              queue.push({
                kind: 'algo_sub',
                subType,
                sysKey: sk,
                pw,
                step: resolvedSt,
                card: sc,
                overdue: now > sc.due,
                activeMiss: !!sc.activeMiss
              });
            }
          });
        });
      });

      // Concept Map nodes
      (typeof getSysNodes === 'function' ? getSysNodes(sk) : []).forEach(n => {
        const c = getCardForNode(sk, n.id);
        if (c && (c.activeMiss || c.due <= now + warnMs)) {
          queue.push({
            kind: 'node',
            sysKey: sk,
            node: n,
            card: c,
            overdue: now > c.due,
            activeMiss: !!c.activeMiss
          });
        }
      });
    });

    // StemLab atomic cards (keyed by flat id)
    (Array.isArray(V5State?.stemlabItems) ? V5State.stemlabItems : []).forEach(it => {
      const c = V5State.fsrsCards?.[it.id];
      if (!c || !c.reps || c.activeMiss || c.due <= now + warnMs) {
        queue.push({
          kind: 'stemlab',
          sysKey: it.subject || 'StemLab',
          item: it,
          card: c || createDefaultFSRSCard(it.id, 0),
          overdue: !!(c && c.reps && now > c.due),
          activeMiss: !!(c && c.activeMiss)
        });
      }
    });

    // Elevate active missed items straight to the top of Due FSRS (N)
    return queue.sort((a, b) => {
      if (a.activeMiss !== b.activeMiss) return a.activeMiss ? -1 : 1;
      return a.card.due - b.card.due;
    });
  }

  function updateDueBadge() {
    const q = getDueQueue();
    const btn = document.getElementById('due-fsrs-btn');
    if (!btn) return;
    btn.textContent = `🔥 Due FSRS (${q.length})`;
    btn.classList.toggle('has-due', q.length > 0);
  }

  function openDueFSRSDrillModal() {
    const q = getDueQueue();
    if (typeof startCaseTimer === 'function') startCaseTimer(V5State.drillLimitSec);
    if (!q.length) {
      AppModal.open({
        title: '🔥 Due FSRS Rapid Drill',
        size: 'sm',
        body: `<p style="margin:0;color:#6ee7b7;font-weight:700;">All caught up! Zero steps or nodes due/expiring within ${V5State.warnLeadHours}h.</p>`,
        actions: [{ label: 'Close', cls: 'btn-primary', onClick: () => AppModal.close() }]
      });
      return;
    }

    const item = q[0];
    const p1 = scheduleFSRS(item.card, 1), p2 = scheduleFSRS(item.card, 2), p3 = scheduleFSRS(item.card, 3), p4 = scheduleFSRS(item.card, 4);

    if (item.kind === 'node') {
      const n = item.node;
      AppModal.open({
        title: `🔥 Due FSRS Drill (${q.length} remaining • Node)`,
        size: 'lg',
        body: `
          <div class="quick-drill-card">
            <div class="qd-header-2line">
              <div><strong style="color:#7dd3fc;">${escapeHTML(item.sysKey)} • NODE: ${escapeHTML(n.label)}</strong> (${item.overdue ? '<span style="color:#fda4af;">Overdue</span>' : '<span style="color:#fde68a;">Expiring Soon</span>'})</div>
              <div style="color:var(--text-secondary);">Cluster: ${escapeHTML(n.cluster || 'Core')} • Stability: ${item.card.stability.toFixed(1)}d • Reps: ${item.card.reps}</div>
            </div>
            <div style="font-size:13.5px;font-weight:800;color:#fff;">${escapeHTML(n.connector || n.label)}</div>
            <div style="font-size:12px;color:var(--text-secondary);"><strong>Chain:</strong> ${escapeHTML(n.chain || '—')}</div>
            <div class="step-doc"><strong>Pearl:</strong> ${escapeHTML(n.pearl || '—')}</div>
            <div class="fsrs-grade-bar">
              <button type="button" class="fsrs-btn again" onclick="gradeNodeFSRS('${escapeHTML(item.sysKey)}','${escapeHTML(n.id)}',1).then(openDueFSRSDrillModal)">Again<span class="ivl">${formatIntervalShort(p1.intervalDays)}</span></button>
              <button type="button" class="fsrs-btn hard" onclick="gradeNodeFSRS('${escapeHTML(item.sysKey)}','${escapeHTML(n.id)}',2).then(openDueFSRSDrillModal)">Hard<span class="ivl">${formatIntervalShort(p2.intervalDays)}</span></button>
              <button type="button" class="fsrs-btn good" onclick="gradeNodeFSRS('${escapeHTML(item.sysKey)}','${escapeHTML(n.id)}',3).then(openDueFSRSDrillModal)">Good<span class="ivl">${formatIntervalShort(p3.intervalDays)}</span></button>
              <button type="button" class="fsrs-btn easy" onclick="gradeNodeFSRS('${escapeHTML(item.sysKey)}','${escapeHTML(n.id)}',4).then(openDueFSRSDrillModal)">Easy<span class="ivl">${formatIntervalShort(p4.intervalDays)}</span></button>
            </div>
          </div>
        `,
        actions: [{ label: 'Close Queue', onClick: () => AppModal.close() }]
      });
      return;
    }

    const st = item.step;
    AppModal.open({
      title: `🔥 Due FSRS Drill (${q.length} remaining • Algorithm)`,
      size: 'lg',
      body: `
        <div class="quick-drill-card">
          <div class="qd-header-2line">
            <div><strong style="color:#7dd3fc;">${escapeHTML(item.sysKey)} • ${escapeHTML(item.pw.title)}</strong> (${item.overdue ? '<span style="color:#fda4af;">Overdue</span>' : '<span style="color:#fde68a;">Expiring Soon</span>'})</div>
            <div style="color:var(--text-secondary);">Stage: ${escapeHTML(st.stage)} • Stability: ${item.card.stability.toFixed(1)}d • Reps: ${item.card.reps}</div>
          </div>
          <div style="font-size:14px;font-weight:800;color:#fff;">${escapeHTML(st.question || st.prompt)}</div>
          ${st.docPearl ? `<div class="step-doc"><strong>DOC / Pearl:</strong> ${escapeHTML(st.docPearl)}</div>` : ''}
          <div class="fsrs-grade-bar">
            <button type="button" class="fsrs-btn again" onclick="gradeStepFSRS('${escapeHTML(item.pw.pathwayId)}','${escapeHTML(st.id)}',1).then(openDueFSRSDrillModal)">Again<span class="ivl">${formatIntervalShort(p1.intervalDays)}</span></button>
            <button type="button" class="fsrs-btn hard" onclick="gradeStepFSRS('${escapeHTML(item.pw.pathwayId)}','${escapeHTML(st.id)}',2).then(openDueFSRSDrillModal)">Hard<span class="ivl">${formatIntervalShort(p2.intervalDays)}</span></button>
            <button type="button" class="fsrs-btn good" onclick="gradeStepFSRS('${escapeHTML(item.pw.pathwayId)}','${escapeHTML(st.id)}',3).then(openDueFSRSDrillModal)">Good<span class="ivl">${formatIntervalShort(p3.intervalDays)}</span></button>
            <button type="button" class="fsrs-btn easy" onclick="gradeStepFSRS('${escapeHTML(item.pw.pathwayId)}','${escapeHTML(st.id)}',4).then(openDueFSRSDrillModal)">Easy<span class="ivl">${formatIntervalShort(p4.intervalDays)}</span></button>
          </div>
        </div>
      `,
      actions: [{ label: 'Close Queue', onClick: () => AppModal.close() }]
    });
  }

  async function registerAlgorithmSubCards(algo) {
    if (!algo || !algo.pathwayId || !Array.isArray(algo.steps)) return 0;
    const now = Date.now();
    const hasLabs = Array.isArray(algo.labTests) && algo.labTests.length > 0;
    let count = 0;
    for (const st of algo.steps) {
      if (!st || !st.id) continue;
      const toRegister = ['decision'];
      if ((Array.isArray(st.stemDecode) && st.stemDecode.length) || st.feynmanEvolution) toRegister.push('stem_decode');
      if ((Array.isArray(st.mimickers) && st.mimickers.length) || st.verticalIntegration || st.horizontalIntegration) toRegister.push('mimickers_bridges');
      if (hasLabs) toRegister.push('labs');
      if (st.revisionTrajectoryGate && st.revisionTrajectoryGate.prompt) toRegister.push('trajectory');

      for (const subType of toRegister) {
        const cid = algoSubCardId(algo.pathwayId, st.id, subType);
        if (!V5State.fsrsCards[cid]) {
          const card = { ...createDefaultFSRSCard(cid, now), subType, pathwayId: algo.pathwayId, stepId: st.id };
          await AppStorage.saveFSRS(card);
          count++;
        }
      }
    }
    updateDueBadge();
    return count;
  }

  async function gradeSubCardFSRS(pathwayId, stepId, subType, rating) {
    const cid = algoSubCardId(pathwayId, stepId, subType);
    const now = Date.now();
    const existing = V5State.fsrsCards[cid];
    let updated = scheduleFSRS({ ...(existing || createDefaultFSRSCard(cid, now)), cardId: cid, subType, pathwayId, stepId }, rating, now);
    if (rating === 1 || rating === 2) {
      updated.missedCount = (existing?.missedCount || 0) + 1;
      updated.lastMissedAt = now;
      updated.activeMiss = true;
      updated.intervalDays = 0.007;
      updated.due = now + 600000;
    } else {
      updated.activeMiss = false;
    }
    await AppStorage.saveFSRS(updated);
    updateDueBadge();
    if (typeof workspaceMode !== 'undefined' && workspaceMode === 'algo' && typeof renderActivePathway === 'function') renderActivePathway();
    const labels = { 1: 'Again', 2: 'Hard', 3: 'Good', 4: 'Easy' };
    if (typeof showToast === 'function') showToast(`FSRS [${subType}]: ${labels[rating]} → ${formatIntervalShort(updated.intervalDays)}`);
    return updated;
  }

  // Expose globally
  global.FSRS_W = FSRS_W;
  global.INICET_EXAM_DATE_MS = INICET_EXAM_DATE_MS;
  global.ALGO_SUB_TYPES = ALGO_SUB_TYPES;
  global.algoCardId = algoCardId;
  global.algoSubCardId = algoSubCardId;
  global.nodeCardId = nodeCardId;
  global.createDefaultFSRSCard = createDefaultFSRSCard;
  global.scheduleFSRS = scheduleFSRS;
  global.formatIntervalShort = formatIntervalShort;
  global.getCardForAlgoStep = getCardForAlgoStep;
  global.getCardForNode = getCardForNode;
  global.getNodeFSRSStatus = getNodeFSRSStatus;
  global.getNodeRingColor = getNodeRingColor;
  global.evaluateAlgorithmCompletion = evaluateAlgorithmCompletion;
  global.registerAlgorithmSubCards = registerAlgorithmSubCards;
  global.gradeSubCardFSRS = gradeSubCardFSRS;
  global.gradeStepFSRS = gradeStepFSRS;
  global.gradeNodeFSRS = gradeNodeFSRS;
  global.revealNodeForGrading = revealNodeForGrading;
  global.applyFSRSRingsToSVG = applyFSRSRingsToSVG;
  global.renderNodeFSRSBox = renderNodeFSRSBox;
  global.setWarnLeadHours = setWarnLeadHours;
  global.getDueQueue = getDueQueue;
  global.updateDueBadge = updateDueBadge;
  global.openDueFSRSDrillModal = openDueFSRSDrillModal;
})(window);
