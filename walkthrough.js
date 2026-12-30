/* =========================================================================
   INI-CET Master Clinical Web v5.0 — walkthrough.js
   "What To Do Next" Director Dashboard, Top "Next Step" Quick-Drill Table,
   6-Stage Socratic Walkthrough, 4-Row INI-CET Option Differentiator Matrix,
   Full Inline Editors & Modular Cut / Disable Controls
   ========================================================================= */

(function (global) {
  'use strict';

  // --- SUBJECT / PYT PRIORITY WEIGHTS ---
  const SYS_PRIORITY_WEIGHT = { CVS: 1.0, RS: 0.92, CNS: 0.96, GI: 0.88, RENAL: 0.90 };

  function computeDirectorQueue() {
    const now = Date.now();
    const warnMs = V5State.warnLeadHours * 3600000;
    const summary = typeof getTodayStudySummary === 'function' ? getTodayStudySummary() : { algoSecs: 0, nodeSecs: 0, totalSecs: 0 };
    const block = typeof getCurrentCircadianBlock === 'function'
      ? getCurrentCircadianBlock()
      : { name: 'Morning', algoRatio: 0.65, nodeRatio: 0.35 };
    const actualAlgoRatio = summary.totalSecs > 0 ? summary.algoSecs / summary.totalSecs : block.algoRatio;
    const needMoreAlgo = actualAlgoRatio < block.algoRatio;

    const candidates = [];
    const sysList = typeof ALL_SYS_KEYS !== 'undefined' ? ALL_SYS_KEYS : ['CVS', 'RS', 'CNS', 'GI', 'RENAL'];

    sysList.forEach(sk => {
      const pytBase = SYS_PRIORITY_WEIGHT[sk] || 0.85;

      // Algorithms
      (typeof getSysPathways === 'function' ? getSysPathways(sk) : []).forEach(pw => {
        const comp = evaluateAlgorithmCompletion(pw, V5State.fsrsCards, V5State.algoMeta, V5State.warnLeadHours, now);
        const subjW = (pw.subject && typeof DEFAULT_SUBJECT_PRIORITY !== 'undefined' && DEFAULT_SUBJECT_PRIORITY[pw.subject]) || pytBase;
        const hasActiveMiss = (pw.steps || []).some(s => !!getCardForAlgoStep(pw.pathwayId, s.id)?.activeMiss);
        let fsrsUrg = 0.25;
        let unfinishedScore = comp.status === 'incomplete' ? 0.9 : (comp.status === 'needs_revision' || comp.status === 'overdue' ? 1.0 : 0.15);
        let badge = '🔥 High-Yield PYT Unfinished';
        if (hasActiveMiss) { fsrsUrg = 1.15; unfinishedScore = 1.0; badge = '🚨 Missed Step — Re-Verify'; }
        else if (comp.status === 'overdue') { fsrsUrg = 1.0; badge = '⏰ Overdue Algorithm'; }
        else if (comp.status === 'expiring') { fsrsUrg = 0.92; badge = `⏰ Expiring in ${comp.hoursLeft || 1}h`; }
        else if (comp.status === 'needs_revision') { fsrsUrg = 0.88; badge = '⚡ Revise Again (Weak Step)'; }

        const ratioScore = needMoreAlgo ? 1.0 : 0.35;
        if (fsrsUrg < 0.8 && needMoreAlgo && comp.status === 'incomplete') badge = `⚖️ Balance ${block.name} Ratio`;
        const total = (fsrsUrg * 0.40) + (subjW * 0.30) + (unfinishedScore * 0.20) + (ratioScore * 0.10);

        candidates.push({
          kind: 'algo',
          sysKey: sk,
          id: pw.pathwayId,
          title: pw.title,
          badge,
          activeMiss: hasActiveMiss,
          score: Number((total * 100).toFixed(1)),
          meta: `${sk} • ${pw.steps?.length || 0} steps`
        });
      });

      // Nodes
      (typeof getSysNodes === 'function' ? getSysNodes(sk) : []).forEach(n => {
        const c = getCardForNode(sk, n.id);
        const subjW = (n.subject && typeof DEFAULT_SUBJECT_PRIORITY !== 'undefined' && DEFAULT_SUBJECT_PRIORITY[n.subject]) || pytBase;
        let fsrsUrg = 0.18;
        let unfinishedScore = !c || !c.reps ? 0.7 : 0.1;
        let badge = `⚖️ Balance ${block.name} Ratio`;
        if (c && c.activeMiss) { fsrsUrg = 1.12; unfinishedScore = 1.0; badge = '🚨 Missed Step — Re-Verify'; }
        else if (c && now > c.due) { fsrsUrg = 1.0; unfinishedScore = 1.0; badge = '⚡ Lapsed Node'; }
        else if (c && c.lastRating === 1) { fsrsUrg = 0.92; unfinishedScore = 1.0; badge = '⚡ Lapsed Node'; }
        else if (c && now >= c.due - warnMs) { fsrsUrg = 0.85; badge = '⏰ Node Expiring Soon'; }
        const ratioScore = !needMoreAlgo ? 1.0 : 0.3;
        const total = (fsrsUrg * 0.40) + (subjW * 0.30) + (unfinishedScore * 0.20) + (ratioScore * 0.10);

        if (fsrsUrg >= 0.8 || !c || !c.reps) {
          candidates.push({
            kind: 'node',
            sysKey: sk,
            id: n.id,
            title: n.label,
            badge,
            activeMiss: !!(c && c.activeMiss),
            score: Number((total * 100).toFixed(1)),
            meta: `${sk} • ${n.cluster || 'Core'}`
          });
        }
      });
    });

    return candidates.sort((a, b) => {
      if (a.activeMiss !== b.activeMiss) return a.activeMiss ? -1 : 1;
      return b.score - a.score;
    }).slice(0, 5);
  }

  function openDirectorItem(kind, sysKey, id) {
    if (typeof switchSystem === 'function' && sysKey !== currentSys) switchSystem(sysKey);
    if (kind === 'algo') {
      if (typeof selectPathway === 'function') selectPathway(id, true);
    } else {
      if (typeof setWorkspaceMode === 'function') setWorkspaceMode('map');
      if (typeof jumpToNodeAnyCluster === 'function') jumpToNodeAnyCluster(id);
    }
  }

  function startSmartMixedSession() {
    const top = computeDirectorQueue();
    if (!top.length) { showToast('All systems caught up! Add more cases or review Map.'); return; }
    const first = top[0];
    if (first.kind === 'algo') {
      if (typeof switchSystem === 'function') switchSystem(first.sysKey);
      if (typeof selectPathway === 'function') selectPathway(first.id, true);
      showToast(`Smart Session started → ${first.title}`);
    } else {
      if (typeof recallMode !== 'undefined' && !recallMode && typeof toggleRecallMode === 'function') toggleRecallMode();
      openDirectorItem('node', first.sysKey, first.id);
      showToast(`Smart Active Recall Node → ${first.title}`);
    }
  }

  function renderDirectorDashboard() {
    const wrap = document.getElementById('director-canvas-scroll');
    if (!wrap) return;
    const summary = typeof getTodayStudySummary === 'function' ? getTodayStudySummary() : { algoSecs: 0, nodeSecs: 0, totalSecs: 0, bySubject: {} };
    const block = typeof getCurrentCircadianBlock === 'function'
      ? getCurrentCircadianBlock()
      : { icon: '🌅', name: 'Morning', algoRatio: 0.65, nodeRatio: 0.35 };

    const algoMin = Math.round(summary.algoSecs / 60);
    const nodeMin = Math.round(summary.nodeSecs / 60);
    const algoPct = summary.totalSecs > 0 ? Math.round((summary.algoSecs / summary.totalSecs) * 100) : Math.round(block.algoRatio * 100);
    const nodePct = 100 - algoPct;
    const queue = computeDirectorQueue();

    const subjBars = Object.entries(summary.bySubject || {})
      .sort((a, b) => b[1] - a[1])
      .map(([sk, sec]) => `<span class="fsrs-int-chip r4">${escapeHTML(sk)}: ${Math.max(1, Math.round(sec / 60))}m</span>`)
      .join('') || `<span style="font-size:11.5px;color:var(--text-muted);">No logged study minutes yet today — start any Algorithm or Map review to log automatically.</span>`;

    const queueHtml = queue.map((item, idx) => `
      <div class="director-q-row" onclick="openDirectorItem('${item.kind}','${escapeHTML(item.sysKey)}','${escapeHTML(item.id)}')">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
          <div class="dir-rank">#${idx + 1}</div>
          <div style="min-width:0;">
            <div style="font-size:13.5px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${item.kind === 'algo' ? '🔀' : '🕸️'} ${escapeHTML(item.title)}</div>
            <div style="font-size:11px;color:var(--text-muted);margin-top:2px;">${escapeHTML(item.meta)} • Priority Score: <strong style="color:#7dd3fc;">${item.score}</strong></div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="comp-badge expiring">${escapeHTML(item.badge)}</span>
          <button type="button" class="btn btn-primary" style="min-height:36px;font-size:11px;">Launch →</button>
        </div>
      </div>`).join('');

    wrap.innerHTML = `
      <div class="algo-flow-col" style="max-width:920px;">
        <div class="fsrs-timeline-card" style="padding:16px;">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
            <div>
              <h2 style="font-size:18px;font-weight:900;color:#fff;">🧭 What To Do Next — Command Director</h2>
              <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">${block.icon} Active Block: <strong>${block.name}</strong> • Target Split: <strong>${Math.round(block.algoRatio * 100)}% Algo : ${Math.round(block.nodeRatio * 100)}% Node</strong></div>
            </div>
            <button type="button" class="btn btn-emerald" style="min-height:44px;padding:0 18px;font-size:12.5px;" onclick="startSmartMixedSession()">🚀 Start Smart Mixed Session</button>
          </div>
          <div class="circadian-meter-track">
            <div class="circadian-meter-algo" style="width:${algoPct}%;">Algo ${algoMin}m (${algoPct}%)</div>
            <div class="circadian-meter-node" style="width:${nodePct}%;">Node ${nodeMin}m (${nodePct}%)</div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
            <span style="font-size:10.5px;font-weight:800;color:var(--text-muted);text-transform:uppercase;">Today by Subject:</span>
            ${subjBars}
          </div>
        </div>

        <div id="director-top5-queue" class="fsrs-timeline-card" style="padding:16px;">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;">
            <strong style="font-size:13.5px;color:#fcd34d;">Top-5 Ranked Action Queue</strong>
            <span style="font-size:10.5px;color:var(--text-muted);">FSRS 40% • PYT 30% • Unfinished/Lapse 20% • Ratio 10%</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">${queueHtml}</div>
        </div>
      </div>
    `;
  }

  function openWhatToDoNextTab() {
    if (typeof setWorkspaceMode === 'function') setWorkspaceMode('director');
    else renderDirectorDashboard();
    setTimeout(() => {
      const q = document.getElementById('director-top5-queue');
      if (q && typeof q.scrollIntoView === 'function') {
        q.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
  }

  // --- 4-ROW INI-CET OPTION DIFFERENTIATOR MATRIX ---
  function renderFourWayMatrix(opts) {
    if (!Array.isArray(opts) || !opts.length) return '';
    const rows = opts.map(o => {
      const verdict = o.verdict || (o.isOptimal ? 'RULED IN' : 'RULED OUT');
      const vCls = verdict === 'RULED IN' ? 'color:#6ee7b7;font-weight:900;' : 'color:#fda4af;font-weight:800;';
      return `
        <tr>
          <td><strong>${escapeHTML(o.id)}</strong></td>
          <td style="${vCls}">${escapeHTML(verdict)}</td>
          <td>${escapeHTML(o.inicetBuzzwords || '—')}</td>
          <td>${escapeHTML(o.decisiveLabAlgorithm || '—')}</td>
          <td>${escapeHTML(o.ruleOutReason || o.consequence || (o.isOptimal ? 'Optimal next step' : 'Suboptimal alternative'))}</td>
        </tr>`;
    }).join('');
    return `
      <div style="overflow-x:auto;margin-top:6px;">
        <table class="diff-matrix-table">
          <thead>
            <tr><th>Option</th><th>Verdict</th><th>INI-CET Buzzwords</th><th>Decisive Lab / Algorithm</th><th>Why Ruled In / Out</th></tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
  }

  async function selectSocraticOption(pathwayId, stepId, optId) {
    V5State.socraticSelected[`${pathwayId}::${stepId}`] = optId;
    const pw = (typeof getSysPathways === 'function' ? getSysPathways() : []).find(p => p.pathwayId === pathwayId);
    const st = pw ? resolvePathwayStep(pathwayId, (pw.steps || []).find(s => s.id === stepId) || {}) : null;
    const chosen = Array.isArray(st?.options) ? st.options.find(o => o.id === optId) : null;
    if (chosen && !chosen.isOptimal && typeof AppStorage?.recordMiss === 'function') {
      await AppStorage.recordMiss(algoCardId(pathwayId, stepId), optId, pathwayId);
      if (typeof renderPathwayDirectory === 'function') renderPathwayDirectory();
      if (typeof showToast === 'function') showToast(`⚠️ Missed step logged → queued for <10m recovery`);
    }
    if (typeof renderActivePathway === 'function') renderActivePathway();
  }

  function toggleNextStepDiff(pathwayId, stepId) {
    const k = `${pathwayId}::${stepId}`;
    V5State.diffExpanded[k] = !V5State.diffExpanded[k];
    if (typeof renderActivePathway === 'function') renderActivePathway();
  }

  function toggleModuleCollapse(pathwayId, modName) {
    const k = `${pathwayId}::${modName}`;
    V5State.collapsedModules[k] = !V5State.collapsedModules[k];
    if (typeof renderActivePathway === 'function') renderActivePathway();
  }

  async function toggleCutModule(pathwayId, modName) {
    const meta = V5State.algoMeta[pathwayId] || { firstCompleted: false, degraded: false, cutModules: [] };
    meta.cutModules = meta.cutModules || [];
    if (meta.cutModules.includes(modName)) {
      meta.cutModules = meta.cutModules.filter(m => m !== modName);
      showToast(`Restored module "${modName}"`);
    } else {
      meta.cutModules.push(modName);
      await AppStorage.softDelete('module', `Cut Module: ${modName}`, currentSys, { cutModule: { pathwayId, modName } });
      showToast(`Cut "${modName}" (saved in 7-day Bin)`);
    }
    V5State.algoMeta[pathwayId] = meta;
    saveAlgoMeta();
    updateDueBadge();
    if (typeof renderActivePathway === 'function') renderActivePathway();
  }

  function renderActivePathwayV5() {
    const list = getSysPathways();
    const strip = document.getElementById('algo-pill-strip');
    if (strip) {
      strip.innerHTML = list.map(pw => {
        const stInfo = evaluateAlgorithmCompletion(pw);
        const bHtml = stInfo.status === 'completed' ? ' ✓' : stInfo.status === 'expiring' ? ' ⚠️' : stInfo.status === 'overdue' ? ' ⏰' : '';
        return `<button type="button" class="algo-sel-pill ${pw.kind === 'classification' ? 'is-class' : ''} ${pw.pathwayId === (getActivePathway()?.pathwayId) ? 'active' : ''}" onclick="selectPathway('${escapeHTML(pw.pathwayId)}', false)">
          ${pw.kind === 'classification' ? '🗂️' : '🔀'} ${escapeHTML(pw.title)}${bHtml}
        </button>`;
      }).join('');
    }

    const pw = getActivePathway();
    const canvas = document.getElementById('algo-canvas-scroll');
    if (!pw || !canvas) return;

    const rfEl = document.getElementById('algo-redflags');
    if (pw.redFlags && pw.redFlags.length) {
      rfEl.style.display = 'flex';
      rfEl.innerHTML = `<span>🚨 Red Flags:</span>` + pw.redFlags.map(r => `<span class="type-badge" style="background:rgba(15,23,42,0.75);color:#ffe4e6;border:1px solid var(--c-trap-border);">${escapeHTML(r)}</span>`).join('');
    } else { rfEl.style.display = 'none'; }

    const steps = (pw.steps || []).map(s => resolvePathwayStep(pw.pathwayId, s));
    const meta = V5State.algoMeta[pw.pathwayId] || { firstCompleted: false, degraded: false, cutModules: [] };
    const compInfo = evaluateAlgorithmCompletion(pw);

    // FSRS Repetition Pattern Timeline
    const sampleCard = steps.map(s => getCardForAlgoStep(pw.pathwayId, s.id)).filter(Boolean).sort((a, b) => a.due - b.due)[0] || createDefaultFSRSCard(algoCardId(pw.pathwayId, steps[0]?.id || 's1'));
    const p1 = scheduleFSRS(sampleCard, 1), p2 = scheduleFSRS(sampleCard, 2), p3 = scheduleFSRS(sampleCard, 3), p4 = scheduleFSRS(sampleCard, 4);

    let html = `<div class="algo-flow-col">`;
    if (compInfo.status === 'expiring') {
      html += `<div class="warn-alert-box"><span>${compInfo.label}</span><button type="button" class="btn btn-emerald" style="min-height:36px;font-size:11px;" onclick="setAlgoRecallMode('nextstep')">Save Completion</button></div>`;
    }
    html += `
      <div class="fsrs-timeline-card">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;">
          <strong style="font-size:11.5px;color:#c7d2fe;">📈 FSRS-5 Repetition Pattern Timeline (90% Retention)</strong>
          ${compInfo.label ? `<span class="comp-badge ${compInfo.status === 'needs_revision' ? 'overdue' : compInfo.status}">${escapeHTML(compInfo.label)}</span>` : `<span class="comp-badge" style="border:1px solid var(--border-strong);color:var(--text-muted);">Uncompleted</span>`}
        </div>
        <div class="fsrs-tl-row">
          <span class="fsrs-int-chip r1">Again: ${formatIntervalShort(p1.intervalDays)}</span>
          <span class="fsrs-int-chip r2">Hard: ${formatIntervalShort(p2.intervalDays)}</span>
          <span class="fsrs-int-chip r3">Good: ${formatIntervalShort(p3.intervalDays)}</span>
          <span class="fsrs-int-chip r4">Easy: ${formatIntervalShort(p4.intervalDays)}</span>
          ${sampleCard.reps ? `<span style="font-size:10.5px;color:var(--text-muted);margin-left:auto;">Next Due: ${new Date(sampleCard.due).toLocaleDateString()}</span>` : ''}
        </div>
      </div>`;

    // TOP "⚡ Next Step" Quick-Quiz Table (with 🔍 4-Way Diff inline expand)
    if (algoRecallMode === 'nextstep') {
      const rows = steps.map((st, idx) => {
        const opts = Array.isArray(st.options) ? st.options : [];
        const selOpt = V5State.socraticSelected[`${pw.pathwayId}::${st.id}`];
        const diffOpen = !!V5State.diffExpanded[`${pw.pathwayId}::${st.id}`];
        const optHtml = opts.length
          ? opts.map(o => {
              const cls = selOpt === o.id ? (o.isOptimal ? 'correct' : 'wrong') : '';
              return `<button type="button" class="ns-opt-btn ${cls}" onclick="selectSocraticOption('${escapeHTML(pw.pathwayId)}','${escapeHTML(st.id)}','${escapeHTML(o.id)}')"><strong>${escapeHTML(o.id)}:</strong> ${escapeHTML(o.text)}</button>`;
            }).join('')
          : `<span style="font-size:11px;color:var(--text-muted);">Tap ✎ Edit to add A–D options</span>`;
        return `
          <tr>
            <td style="width:26%;"><strong style="color:#fff;">#${idx + 1} ${escapeHTML(st.stage)}</strong><div style="margin-top:3px;">${escapeHTML(st.prompt)}</div>${st.isKeyStep ? `<div style="margin-top:4px;"><span class="key-step-badge">★ Key Step</span></div>` : ''}</td>
            <td style="width:24%;">${escapeHTML(st.question || 'What is the next best clinical step?')}</td>
            <td style="width:38%;">${optHtml}</td>
            <td style="width:12%;">${opts.length ? `<button type="button" class="btn" style="min-height:34px;font-size:10px;width:100%;" onclick="toggleNextStepDiff('${escapeHTML(pw.pathwayId)}','${escapeHTML(st.id)}')">${diffOpen ? 'Hide' : '🔍 4-Way Diff'}</button>` : '—'}</td>
          </tr>
          ${diffOpen && opts.length ? `<tr><td colspan="4" style="background:rgba(15,23,42,0.85);">${renderFourWayMatrix(opts)}</td></tr>` : ''}`;
      }).join('');
      html += `
        <div class="next-step-panel">
          <div style="font-size:12px;font-weight:900;color:#fcd34d;margin-bottom:8px;">⚡ Next Step Quick-Drill Table — ${escapeHTML(pw.title)}</div>
          <table class="next-step-table">
            <thead><tr><th>Current Clinical State</th><th>What is the Next Best Step?</th><th>Options (A–D)</th><th>4-Way Diff</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div></div>`;
      canvas.innerHTML = html;
      return;
    }

    // Group steps into collapsible Modules
    const modules = new Map();
    steps.forEach((st, idx) => {
      const modName = st.module || 'Core Pathway';
      if (!modules.has(modName)) modules.set(modName, []);
      modules.get(modName).push({ st, idx });
    });

    const savedMissed = getPathwayMissedSet(pw.pathwayId);
    const progPill = document.getElementById('algo-progress-pill');
    if (progPill) progPill.textContent = `${steps.length} steps · ${modules.size} module${modules.size === 1 ? '' : 's'}${savedMissed.size ? ` · ${savedMissed.size} missed` : ''}`;

    if (pw.contrastStrip) {
      html += `<div class="contrast-strip"><strong>⚡ Sibling Contrast Strip:</strong> ${escapeHTML(pw.contrastStrip)}</div>`;
    }

    modules.forEach((entries, modName) => {
      const isCut = (meta.cutModules || []).includes(modName);
      const isCollapsed = !!V5State.collapsedModules[`${pw.pathwayId}::${modName}`];
      html += `
        <div class="algo-module-wrap ${isCut ? 'module-cut' : ''}">
          <div class="algo-module-head" onclick="toggleModuleCollapse('${escapeHTML(pw.pathwayId)}','${escapeHTML(modName)}')">
            <span class="algo-module-title">${isCollapsed ? '▸' : '▾'} ${escapeHTML(modName)} (${entries.length}) ${isCut ? '<span class="comp-badge overdue">CUT</span>' : ''}</span>
            <button type="button" class="btn ${isCut ? 'btn-emerald' : 'btn-rose'}" style="min-height:30px;font-size:10.5px;" onclick="event.stopPropagation(); toggleCutModule('${escapeHTML(pw.pathwayId)}','${escapeHTML(modName)}')">${isCut ? '♻️ Restore Module' : '✂️ Cut / Disable Module'}</button>
          </div>`;

      if (!isCollapsed) {
        entries.forEach(({ st, idx }) => {
          const isMissed = savedMissed.has(st.id);
          const isEditing = editingStepKey === `${pw.pathwayId}::${st.id}`;
          const opts = Array.isArray(st.options) ? st.options : [];
          const selOptId = V5State.socraticSelected[`${pw.pathwayId}::${st.id}`];
          const selOpt = opts.find(o => o.id === selOptId);
          const unlockBreakdown = !opts.length || (selOpt && selOpt.isOptimal);

          const card = getCardForAlgoStep(pw.pathwayId, st.id) || createDefaultFSRSCard(algoCardId(pw.pathwayId, st.id));
          const cp1 = scheduleFSRS(card, 1), cp2 = scheduleFSRS(card, 2), cp3 = scheduleFSRS(card, 3), cp4 = scheduleFSRS(card, 4);

          const optionsHtml = opts.length ? `
            <div class="socratic-options">
              ${opts.map(o => {
                const cls = selOptId === o.id ? (o.isOptimal ? 'opt-correct' : 'opt-wrong') : '';
                return `<button type="button" class="socratic-opt ${cls}" onclick="selectSocraticOption('${escapeHTML(pw.pathwayId)}','${escapeHTML(st.id)}','${escapeHTML(o.id)}')"><strong>${escapeHTML(o.id)}.</strong><span>${escapeHTML(o.text)}</span></button>`;
              }).join('')}
            </div>
            ${selOpt && !selOpt.isOptimal ? `<div class="consequence-banner">⚠️ ${escapeHTML(selOpt.consequence || 'Suboptimal clinical decision — review and retry.')}</div>` : ''}
          ` : '';

          const breakdownHtml = unlockBreakdown ? `
            <details class="breakdown-drawer" ${opts.length ? 'open' : ''}>
              <summary><span>🧠 Senior Doctor's Breakdown &amp; 4-Way Option Matrix</span><span>▾</span></summary>
              <div class="breakdown-body">
                ${st.whyBest ? `<div class="bd-item"><strong>1. Why This Next Decision Is Best</strong>${escapeHTML(st.whyBest)}</div>` : ''}
                ${st.principle ? `<div class="bd-item"><strong>2. Principle &amp; Mechanism</strong>${escapeHTML(st.principle)}</div>` : ''}
                ${opts.length ? `<div class="bd-item"><strong>3. 4-Row INI-CET Option Differentiator Matrix</strong>${renderFourWayMatrix(opts)}</div>` : ''}
                ${st.docPearl ? `<div class="bd-item"><strong>4. DOC / INI-CET Pearl</strong>${escapeHTML(st.docPearl)}</div>` : ''}
                ${st.trapPair ? `<button type="button" class="trap-jump-pill" onclick="setWorkspaceMode('map'); highlightTrapPair('${st.trapPair[0]}','${st.trapPair[1]}')">⚡ View 50/50 Trap on Map</button>` : ''}
              </div>
            </details>
            <div class="fsrs-grade-bar">
              <button type="button" class="fsrs-btn again" onclick="gradeStepFSRS('${escapeHTML(pw.pathwayId)}','${escapeHTML(st.id)}',1)">Again<span class="ivl">${formatIntervalShort(cp1.intervalDays)}</span></button>
              <button type="button" class="fsrs-btn hard" onclick="gradeStepFSRS('${escapeHTML(pw.pathwayId)}','${escapeHTML(st.id)}',2)">Hard<span class="ivl">${formatIntervalShort(cp2.intervalDays)}</span></button>
              <button type="button" class="fsrs-btn good" onclick="gradeStepFSRS('${escapeHTML(pw.pathwayId)}','${escapeHTML(st.id)}',3)">Good<span class="ivl">${formatIntervalShort(cp3.intervalDays)}</span></button>
              <button type="button" class="fsrs-btn easy" onclick="gradeStepFSRS('${escapeHTML(pw.pathwayId)}','${escapeHTML(st.id)}',4)">Easy<span class="ivl">${formatIntervalShort(cp4.intervalDays)}</span></button>
            </div>
          ` : '';

          const editOptsHtml = opts.length ? opts.map((o, oi) => `
            <div style="padding:7px;border-radius:8px;border:1px solid var(--border-subtle);background:rgba(15,23,42,0.7);display:flex;flex-direction:column;gap:4px;">
              <label style="font-size:10.5px;color:#7dd3fc;">Option ${escapeHTML(o.id)} (${escapeHTML(o.verdict || (o.isOptimal ? 'RULED IN' : 'RULED OUT'))})</label>
              <input id="ed-opt-txt-${escapeHTML(st.id)}-${oi}" class="form-control" placeholder="Option text" value="${escapeHTML(o.text || '')}" />
              <input id="ed-opt-bz-${escapeHTML(st.id)}-${oi}" class="form-control" placeholder="INI-CET Buzzwords" value="${escapeHTML(o.inicetBuzzwords || '')}" />
              <input id="ed-opt-lab-${escapeHTML(st.id)}-${oi}" class="form-control" placeholder="Decisive Lab / Algorithm" value="${escapeHTML(o.decisiveLabAlgorithm || '')}" />
              <input id="ed-opt-ro-${escapeHTML(st.id)}-${oi}" class="form-control" placeholder="Why Ruled In / Out (ruleOutReason)" value="${escapeHTML(o.ruleOutReason || '')}" />
            </div>`).join('') : '';

          const editFormHtml = isEditing ? `
            <div class="inline-edit-form">
              <div><label>Bedside Question (Senior Doctor)</label><input id="ed-st-q-${escapeHTML(st.id)}" class="form-control" value="${escapeHTML(st.question || '')}" /></div>
              <div><label>Step Prompt / Title</label><textarea id="ed-st-prompt-${escapeHTML(st.id)}" class="form-control" rows="2">${escapeHTML(st.prompt)}</textarea></div>
              <div><label>1. Why Best</label><textarea id="ed-st-why-${escapeHTML(st.id)}" class="form-control" rows="2">${escapeHTML(st.whyBest || '')}</textarea></div>
              <div><label>2. Principle &amp; Mechanism</label><textarea id="ed-st-prin-${escapeHTML(st.id)}" class="form-control" rows="2">${escapeHTML(st.principle || '')}</textarea></div>
              <div><label>DOC / Pearl</label><textarea id="ed-st-doc-${escapeHTML(st.id)}" class="form-control" rows="2">${escapeHTML(st.docPearl || '')}</textarea></div>
              ${editOptsHtml ? `<div style="display:flex;flex-direction:column;gap:6px;"><label style="font-size:11px;color:#fcd34d;">Options (A–D) Differentiator Fields</label>${editOptsHtml}</div>` : ''}
              <label style="display:flex;align-items:center;gap:6px;font-size:11px;color:#fde68a;"><input id="ed-st-key-${escapeHTML(st.id)}" type="checkbox" ${st.isKeyStep ? 'checked' : ''} /> ★ Key Step</label>
              <div style="display:flex;justify-content:flex-end;gap:6px;">
                <button type="button" class="btn" style="min-height:30px;font-size:10.5px;" onclick="toggleAlgoStepEdit('${escapeHTML(pw.pathwayId)}','${escapeHTML(st.id)}')">Cancel</button>
                <button type="button" class="btn btn-emerald" style="min-height:30px;font-size:10.5px;" onclick="saveAlgoStepEditV5('${escapeHTML(pw.pathwayId)}','${escapeHTML(st.id)}')">Save</button>
              </div>
            </div>` : '';

          const isActiveMiss = !!(card.activeMiss && card.missedCount > 0);
          html += `
            <div class="algo-step-card stage-${escapeHTML(st.stage)} ${(isMissed || isActiveMiss) ? 'slip-card' : ''}">
              <div class="step-top">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <span class="stage-badge ${escapeHTML(st.stage)}">#${idx + 1} · ${escapeHTML(st.stage)}</span>
                  ${st.isKeyStep ? `<span class="key-step-badge">★ Key Step</span>` : ''}
                  ${isActiveMiss ? `<span class="comp-badge overdue">⚠️ Missed (${card.missedCount}x)</span>` : ''}
                </div>
                <div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap;">
                  <button type="button" class="btn" style="min-height:30px;padding:0 8px;font-size:10.5px;" onclick="toggleAlgoStepEdit('${escapeHTML(pw.pathwayId)}','${escapeHTML(st.id)}')">✎ Edit</button>
                  <button type="button" class="btn ${(isMissed || isActiveMiss) ? 'btn-miss-active' : 'btn-rose'}" style="min-height:30px;padding:0 8px;font-size:10.5px;" onclick="toggleAlgoStepMissed('${escapeHTML(st.id)}','${st.trapPair ? st.trapPair[0] : ''}','${st.trapPair ? st.trapPair[1] : ''}')">${(isMissed || isActiveMiss) ? '✓ Clear Miss' : '✕ Missed'}</button>
                </div>
              </div>
              ${isEditing ? editFormHtml : `
                ${st.question ? `<div style="font-size:12.5px;font-weight:800;color:#7dd3fc;margin-bottom:4px;">${escapeHTML(st.question)}</div>` : ''}
                <div class="step-prompt">${escapeHTML(st.prompt)}</div>
                ${Array.isArray(st.branches) && st.branches.length > 1 ? `<div class="class-tree-chip">${st.branches.map((b, bi) => `${bi > 0 ? '<span class="class-sep">▸</span>' : ''}<span>${escapeHTML(b)}</span>`).join('')}</div>` : ''}
                ${optionsHtml}
                ${breakdownHtml}`}
            </div>`;
        });
      }
      html += `</div>`;
    });

    html += `</div>`;
    canvas.innerHTML = html;
  }

  function saveAlgoStepEditV5(pathwayId, stepId) {
    const promptVal = (document.getElementById(`ed-st-prompt-${stepId}`)?.value || '').trim();
    const qVal = (document.getElementById(`ed-st-q-${stepId}`)?.value || '').trim();
    const whyVal = (document.getElementById(`ed-st-why-${stepId}`)?.value || '').trim();
    const prinVal = (document.getElementById(`ed-st-prin-${stepId}`)?.value || '').trim();
    const docVal = (document.getElementById(`ed-st-doc-${stepId}`)?.value || '').trim();
    const isKey = !!document.getElementById(`ed-st-key-${stepId}`)?.checked;
    if (!promptVal) { showToast('Step prompt cannot be empty.'); return; }

    const pw = (typeof getSysPathways === 'function' ? getSysPathways() : []).find(p => p.pathwayId === pathwayId);
    const origStep = pw ? (pw.steps || []).find(s => s.id === stepId) : null;
    const resolved = origStep ? resolvePathwayStep(pathwayId, origStep) : null;
    let updatedOptions;
    if (Array.isArray(resolved?.options) && resolved.options.length) {
      updatedOptions = resolved.options.map((o, oi) => {
        const txtEl = document.getElementById(`ed-opt-txt-${stepId}-${oi}`);
        const bzEl = document.getElementById(`ed-opt-bz-${stepId}-${oi}`);
        const labEl = document.getElementById(`ed-opt-lab-${stepId}-${oi}`);
        const roEl = document.getElementById(`ed-opt-ro-${stepId}-${oi}`);
        return {
          ...o,
          text: txtEl ? txtEl.value.trim() : o.text,
          inicetBuzzwords: bzEl ? bzEl.value.trim() : o.inicetBuzzwords,
          decisiveLabAlgorithm: labEl ? labEl.value.trim() : o.decisiveLabAlgorithm,
          ruleOutReason: roEl ? roEl.value.trim() : o.ruleOutReason
        };
      });
    }

    if (!userState.pathwayStepOverrides[pathwayId]) userState.pathwayStepOverrides[pathwayId] = {};
    userState.pathwayStepOverrides[pathwayId][stepId] = {
      ...(userState.pathwayStepOverrides[pathwayId][stepId] || {}),
      prompt: promptVal,
      question: qVal,
      whyBest: whyVal,
      principle: prinVal,
      docPearl: docVal,
      isKeyStep: isKey,
      ...(updatedOptions ? { options: updatedOptions } : {})
    };
    editingStepKey = null;
    persistState();
    renderActivePathwayV5();
    showToast('Saved step & 4-way option edits!');
  }

  // Expose globally
  global.computeDirectorQueue = computeDirectorQueue;
  global.openDirectorItem = openDirectorItem;
  global.startSmartMixedSession = startSmartMixedSession;
  global.renderDirectorDashboard = renderDirectorDashboard;
  global.openWhatToDoNextTab = openWhatToDoNextTab;
  global.renderFourWayMatrix = renderFourWayMatrix;
  global.selectSocraticOption = selectSocraticOption;
  global.toggleNextStepDiff = toggleNextStepDiff;
  global.toggleModuleCollapse = toggleModuleCollapse;
  global.toggleCutModule = toggleCutModule;
  global.renderActivePathwayV5 = renderActivePathwayV5;
  global.saveAlgoStepEditV5 = saveAlgoStepEditV5;
})(window);
