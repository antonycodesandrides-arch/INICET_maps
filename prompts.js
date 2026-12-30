/* =========================================================================
   INI-CET Master Clinical Web v5.0 — prompts.js
   Separate Node (10-Point Checked) & Algorithm (12-Point Checked) AI Prompts,
   Pre-Import Checklist Auditor, Direct JSON Importer &
   Two-Tier Duplicate Review Modal (100% Exact + 80-99% Near-Duplicates)
   ========================================================================= */

(function (global) {
  'use strict';

  const AI_NODE_PROMPT_V5 = `You are an expert INI-CET 2027 Medical Educator strictly grounded in standard Indian/South Asian textbooks (Harrison 22e, Robbins 11e South Asia, Bailey & Love 28e, Park 28e, DC Dutta 11e) and MoHFW / NTEP / NACO / ICMR guidelines.
Convert the provided notes into STRICT JSON ONLY (no markdown fences) matching schema "INICET_NODES_V5":
{
  "schema": "INICET_NODES_V5",
  "batchId": "batch_nodes_unique_id",
  "fileName": "Topic_Nodes.json",
  "subject": "Medicine",
  "nodes": [
    {
      "id": "C_UNIQUE_ID",
      "type": "condition",
      "cluster": "Topic Cluster",
      "label": "Condition Name",
      "connector": "Four word memory hook",
      "chain": "Cause → Pathophysiology → Classic Presentation",
      "pearl": "High-yield INI-CET pearl with cutoffs, DOC, and key contraindications",
      "integration": {
        "patho": "Gross/microscopy/stain/hallmark",
        "micro": "Organism/virulence/gold-standard test",
        "pharm": "DOC, mechanism & key contraindication"
      },
      "links": [{ "targetLabel": "Existing or New Node Label", "edgeLabel": "Causal/diagnostic link", "isTrap": false, "trapDesc": "" }],
      "trapLinks": [{ "targetId": "C_OTHER_ID", "label": "50/50 discriminator" }],
      "indianProtocolNote": "MoHFW / NTEP / NACO / ICMR / Indian cutoff note"
    }
  ],
  "wireExistingPairs": [
    { "sourceLabel": "Existing Node A", "targetLabel": "Existing Node B", "edgeLabel": "50/50 trap or link", "isTrap": true, "trapDesc": "Decisive discriminator" }
  ]
}
MANDATORY 10-POINT + AUTO-WIRE PRE-OUTPUT CHECKLIST (verify every node before outputting):
1. type is strictly "condition" or "symptom", with cluster assigned.
2. connector is a crisp ~4-word memory hook.
3. chain follows A → B → C causal progression.
4. pearl includes volatile cutoffs, DOC, and contraindications.
5. integration.patho is filled (stain/hallmark).
6. integration.micro is filled (bug/test) or N/A with reason.
7. integration.pharm is filled (DOC + contraindication).
8. links[] connects new-to-existing and new-to-new nodes (targetLabel, edgeLabel, isTrap, trapDesc).
9. wireExistingPairs[] wires relevant existing-to-existing pairs (sourceLabel, targetLabel, edgeLabel, isTrap, trapDesc).
10. indianProtocolNote aligns with MoHFW/NTEP/NACO/ICMR guidelines; output raw valid JSON only.`;

  const AI_ALGO_PROMPT_V5 = `### MASTER PROMPT CHECKLIST — GENERATING INICET_ALGORITHMS_V5 JSON

Generate a complete 6-stage clinical algorithm JSON (schemaType: "INICET_ALGORITHMS_V5") tailored for INI-CET / NEET PG preparation (grounded in Harrison 22e, Robbins 11e South Asia, Bailey & Love 28e, and Indian/WHO guidelines). Strictly obey every rule below:

1. Top-Level & Algorithm Structure:
   - Include "schemaType": "INICET_ALGORITHMS_V5", "batchId", "fileName", "subject", "checklistAudit", and "algorithms[]".
   - Group the 6 sequential steps[] ("presentation", "workup", "radiology", "differential", "manage", "prognosis") into 3 logical modules[] ("MOD_1", "MOD_2", "MOD_3") for modular FSRS study.
   - Include a comprehensive algorithm-level "labTests[]" array covering every relevant diagnostic test in the case. Each object MUST specify:
     - "testId", "testName", "normalValue"
     - "principle" (physiological/biochemical basis)
     - "ifPositiveOrAbnormal" (what diagnosis/stage it directs toward or rules in)
     - "ifNegativeOrNormal" (what diagnosis it rules out or excludes)

2. Mandatory Fields on EVERY Step (steps[0..5]):
   - "stemDecode[]": Extract 2-5 decisive clinical keywords/findings from clinicalState, mapping each to "keyword", "mechanism", and "inference".
   - "feynmanEvolution": Explain the disease state in 3 crisp beats ("title", "normalBaseline", "evolution", "bedsideImpact").
   - "mimickers[]": Table of 2-4 look-alike differentials at that exact clinical stage ("condition", "keyFeatures", "discriminator").
   - "verticalIntegration": Link downward to basic sciences ("discipline", "topic", "mechanismLink", "examTrap").
   - "horizontalIntegration": Link laterally across specialties ("specialty", "crossLink", "bedsideAction").
   - "options[]" (4 options: A, B, C, D — exactly 1 "RULED IN" and 3 "RULED OUT"): Every option MUST include "id", "text", "isOptimal", "verdict", "consequence", "inicetBuzzwords", "decisiveLabAlgorithm" (exact cutoffs/timings), and "ruleOutReason".
   - "seniorBreakdown":
     - "whyBest": Concise clinical rationale.
     - "interventionToComponent[]": Explicit mapping ("intervention", "targetComponent", "mechanism").
     - "interventionFeynman": 3-beat explanation ("brokenState", "therapeuticLever", "restoredPhysiology").
     - "principle", "docPearl" (50/50 INI-CET exam trap), and "trapNodeRef".
   - "revisionTrajectoryGate": Forward-chaining question ("prompt" + "expectedAnswer") testing physiological trajectory prediction before revealing the next stage.
   - Also include "isKeyStep" (boolean) and "question" (senior doctor bedside prompt).

3. JSON Hygiene:
   - Output valid, parseable raw JSON only (no trailing commas, no markdown fences/comments, ASCII-safe math notation) ready to be saved/downloaded as a .json file and dropped straight into the Algorithm Importer.`;

  function copyNodePromptV5() {
    if (typeof copyText === 'function') copyText(AI_NODE_PROMPT_V5, '📋 Copied Node Prompt (10-Point Checked)!');
  }

  function copyAlgoPromptV5() {
    if (typeof copyText === 'function') copyText(AI_ALGO_PROMPT_V5, '📋 Copied Algorithm Prompt (12-Point Checked)!');
  }

  // --- PRE-IMPORT CHECKLIST AUDITOR (ZERO AUTO-BLOCKING) ---
  function auditNode10Point(node) {
    const missing = [];
    if (!['condition', 'symptom'].includes(node.type)) missing.push('type');
    if (!node.connector || !String(node.connector).trim()) missing.push('connector');
    if (!node.chain || !String(node.chain).trim()) missing.push('chain');
    if (!node.pearl || !String(node.pearl).trim()) missing.push('pearl');
    if (!node.integration?.patho) missing.push('patho');
    if (!node.integration?.micro) missing.push('micro');
    if (!node.integration?.pharm) missing.push('pharm');
    if (!Array.isArray(node.trapLinks) || !node.trapLinks.length) missing.push('trapLinks');
    if (!node.indianProtocolNote) missing.push('indianProtocolNote');
    if (!node.label) missing.push('label');
    return missing;
  }

  function auditAlgo12Point(algo) {
    const missing = [];
    const steps = Array.isArray(algo.steps) ? algo.steps : [];
    const stages = new Set(steps.map(s => s.stage));
    ['presentation', 'workup', 'radiology', 'differential', 'manage', 'prognosis'].forEach(st => {
      if (!stages.has(st)) missing.push(`stage:${st}`);
    });
    if (!Array.isArray(algo.labTests) || !algo.labTests.length) missing.push('labTests');
    steps.forEach((s, idx) => {
      const pfx = `s${idx + 1}`;
      if (!s.question) missing.push(`${pfx}.question`);
      if (!Array.isArray(s.options) || s.options.length < 4) missing.push(`${pfx}.options(4)`);
      else {
        if (s.options.some(o => !o.verdict)) missing.push(`${pfx}.verdict`);
        if (s.options.some(o => !o.isOptimal && !o.consequence)) missing.push(`${pfx}.consequence`);
        if (s.options.some(o => !o.inicetBuzzwords)) missing.push(`${pfx}.inicetBuzzwords`);
        if (s.options.some(o => !o.decisiveLabAlgorithm)) missing.push(`${pfx}.decisiveLabAlgorithm`);
        if (s.options.some(o => !o.ruleOutReason)) missing.push(`${pfx}.ruleOutReason`);
      }
      const sb = s.seniorBreakdown || {};
      if (!(sb.whyBest || s.whyBest)) missing.push(`${pfx}.whyBest`);
      if (!(sb.principle || s.principle)) missing.push(`${pfx}.principle`);
      if (typeof s.isKeyStep !== 'boolean') missing.push(`${pfx}.isKeyStep`);
    });
    return missing;
  }

  function parseAIJSONPayload(raw) {
    if (!raw || !raw.trim()) return { ok: false, error: 'Empty JSON input' };
    try {
      const cleaned = raw.trim().replace(/^```json\s*/i, '').replace(/```$/, '');
      const p = JSON.parse(cleaned);
      if (!p || typeof p !== 'object') return { ok: false, error: 'JSON must be an object' };
      const nodes = Array.isArray(p.nodes) ? p.nodes : [];
      const rawAlgos = Array.isArray(p.algorithms) ? p.algorithms : [];
      const algorithms = rawAlgos.map(a =>
        typeof normalizeAlgorithmV5 === 'function' ? normalizeAlgorithmV5(a) : a
      );
      const counts = typeof computeAlgorithmSchemaCounts === 'function'
        ? computeAlgorithmSchemaCounts(algorithms)
        : { steps: algorithms.reduce((s, a) => s + (Array.isArray(a.steps) ? a.steps.length : 0), 0), stemDecodes: 0, mimickerTables: 0, bridges: 0, labTests: 0, trajectoryGates: 0 };

      let incompleteFields = 0;
      const details = [];
      nodes.forEach(n => {
        const m = auditNode10Point(n);
        if (m.length) { incompleteFields += m.length; details.push(`Node "${n.label || n.id}": ${m.slice(0, 4).join(', ')}`); }
      });
      algorithms.forEach(a => {
        const m = auditAlgo12Point(a);
        if (m.length) { incompleteFields += m.length; details.push(`Algo "${a.title || a.pathwayId}": ${m.slice(0, 4).join(', ')}`); }
      });

      return { ok: true, data: p, nodes, algorithms, stepsCount: counts.steps, counts, incompleteFields, details };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  let _queuedAlgoFiles = []; // [{ name, size, text, validation }]

  function formatBytes(bytes = 0) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(2)} MB`;
  }

  function openAddNodeOrAlgoModal() {
    _queuedAlgoFiles = [];
    const subjOpts = INICET_SUBJECTS.map(s => `<option value="${escapeHTML(s)}">${escapeHTML(s)}</option>`).join('');
    AppModal.open({
      title: '+ Add Node / Algorithm (v5.0)',
      size: 'lg',
      body: `
        <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:space-between;align-items:center;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" style="min-height:40px;font-size:11px;" onclick="copyNodePromptV5()">📋 Copy Node Prompt (10-Point Checked)</button>
            <button type="button" class="btn btn-add" style="min-height:40px;font-size:11px;" onclick="copyAlgoPromptV5()">📋 Copy Algorithm Prompt (12-Point Checked)</button>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn" style="min-height:38px;font-size:11px;" onclick="AppModal.close(); openAddNodeModal('create')">Manual Node</button>
            <button type="button" class="btn" style="min-height:38px;font-size:11px;" onclick="AppModal.close(); openAddNodeModal('wire')">Wire Link</button>
            <button type="button" class="btn" style="min-height:38px;font-size:11px;" onclick="AppModal.close(); openCleanDuplicatesModal()">🧹 Clean Duplicates</button>
          </div>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>Batch File Name</label>
            <input id="ai-batch-file" class="form-control" type="text" placeholder="Auto-filled from uploaded file(s)" value="Imported_Batch.json" />
          </div>
          <div class="form-group">
            <label>Subject (19 INI-CET Subjects)</label>
            <select id="ai-batch-subj" class="form-control">${subjOpts}</select>
          </div>
        </div>

        <label id="algo-json-dropzone" class="pdf-dropzone" for="algo-json-file-input"
          ondragover="event.preventDefault(); this.style.borderColor='#38bdf8';"
          ondragleave="this.style.borderColor='';"
          ondrop="event.preventDefault(); this.style.borderColor=''; handleAlgoFilesDrop(event);">
          <span class="pdf-dropzone-main">📂 Upload .JSON Algorithm / Node File(s)</span>
          <span class="pdf-dropzone-sub">Tap to browse Apple Files / drag &amp; drop one or multiple .json files (iPadOS Safari safe)</span>
          <input id="algo-json-file-input" type="file" accept=".json,application/json" multiple style="display:none;" onchange="handleAlgoFilesSelected(this.files)" />
        </label>

        <div id="algo-file-list" style="display:none;flex-direction:column;gap:5px;"></div>
        <span id="ai-json-summary" class="dryrun-pill">Select .json file(s) above to preview schema counts</span>
        <div id="ai-audit-strip" class="audit-strip" style="display:none;"></div>

        <details style="margin-top:4px;border:1px solid var(--border-subtle);border-radius:10px;padding:8px 10px;background:rgba(2,6,23,0.45);">
          <summary style="cursor:pointer;font-size:11.5px;font-weight:700;color:var(--text-muted);">Paste raw JSON instead (optional fallback)</summary>
          <div class="form-group" style="margin-top:8px;">
            <textarea id="ai-json-input" class="form-control" rows="6" placeholder='{"schemaType":"INICET_ALGORITHMS_V5","batchId":"b1","algorithms":[...]}' oninput="previewAIJSONBatch()"></textarea>
          </div>
        </details>
      `,
      actions: [
        { label: 'Cancel', onClick: () => AppModal.close() },
        { label: '✓ Import', cls: 'btn-emerald', onClick: () => commitAIJSONBatch() }
      ]
    });
  }

  function handleAlgoFilesDrop(ev) {
    const files = ev.dataTransfer?.files;
    if (files && files.length) handleAlgoFilesSelected(files);
  }

  async function handleAlgoFilesSelected(fileList) {
    const files = Array.from(fileList || []).filter(f => f && (f.name.endsWith('.json') || f.type === 'application/json' || !f.type));
    if (!files.length) {
      if (typeof showToast === 'function') showToast('Please choose valid .json file(s).');
      return;
    }
    _queuedAlgoFiles = [];
    for (const f of files) {
      let text = '';
      try { text = await f.text(); } catch (e) { text = ''; }
      const validation = typeof validateAlgorithmJSONText === 'function'
        ? validateAlgorithmJSONText(text, f.name)
        : parseAIJSONPayload(text);
      _queuedAlgoFiles.push({ name: f.name, size: f.size || text.length, text, validation });
    }
    const fnInput = document.getElementById('ai-batch-file');
    if (fnInput) fnInput.value = files.map(f => f.name).join(', ');
    previewQueuedAlgoFiles();
  }

  function previewQueuedAlgoFiles() {
    const listEl = document.getElementById('algo-file-list');
    const sum = document.getElementById('ai-json-summary');
    const strip = document.getElementById('ai-audit-strip');
    if (!_queuedAlgoFiles.length) return;

    let totalNodes = 0, totalAlgos = 0, totalSteps = 0, totalStem = 0, totalMim = 0, totalBr = 0, totalLabs = 0, totalGates = 0;
    const errors = [];
    const rows = _queuedAlgoFiles.map(qf => {
      const v = qf.validation;
      if (!v || !v.ok) {
        errors.push(`${qf.name}: ${v?.error || 'Invalid JSON'}`);
        return `<div class="storage-item-row" style="border-color:rgba(244,63,94,0.5);"><span style="color:#fda4af;font-size:11.5px;font-weight:800;">✕ ${escapeHTML(qf.name)} (${formatBytes(qf.size)})</span><span style="font-size:11px;color:#fda4af;">${escapeHTML(v?.error || 'Error')}</span></div>`;
      }
      totalNodes += (v.nodes?.length || 0);
      totalAlgos += (v.algorithms?.length || 0);
      const c = v.counts || {};
      totalSteps += (c.steps || 0);
      totalStem += (c.stemDecodes || 0);
      totalMim += (c.mimickerTables || 0);
      totalBr += (c.bridges || 0);
      totalLabs += (c.labTests || 0);
      totalGates += (c.trajectoryGates || 0);
      return `<div class="storage-item-row"><span style="color:#e2e8f0;font-size:11.5px;font-weight:800;">✓ ${escapeHTML(qf.name)} <span style="color:var(--text-muted);font-weight:600;">(${formatBytes(qf.size)})</span></span><span style="font-size:10.5px;color:#6ee7b7;">${v.algorithms?.length || 0} algos • ${c.steps || 0} steps</span></div>`;
    }).join('');

    if (listEl) {
      listEl.style.display = 'flex';
      listEl.innerHTML = rows;
    }
    if (sum) {
      sum.textContent = `${totalAlgos} Algorithms • ${totalNodes} Nodes • ${totalSteps} Steps • ${totalStem} Stem Decodes • ${totalMim} Mimicker Tables • ${totalBr} Bridges • ${totalLabs} Lab Tests • ${totalGates} Trajectory Gates`;
      sum.style.color = errors.length ? '#fde68a' : '#6ee7b7';
    }
    if (strip) {
      strip.style.display = 'block';
      if (errors.length) {
        strip.className = 'audit-strip warn';
        strip.innerHTML = `⚠️ <strong>${errors.length} file error(s):</strong> ${escapeHTML(errors.join(' • '))}`;
      } else {
        strip.className = 'audit-strip pass';
        strip.textContent = `✓ ${_queuedAlgoFiles.length} file(s) validated (${totalAlgos} algorithms ready to import).`;
      }
    }
  }

  function loadAIJSONFile(e) {
    if (e?.target?.files?.length) handleAlgoFilesSelected(e.target.files);
  }

  function previewAIJSONBatch() {
    const ta = document.getElementById('ai-json-input');
    const sum = document.getElementById('ai-json-summary');
    const strip = document.getElementById('ai-audit-strip');
    if (!ta || !sum) return;
    const res = parseAIJSONPayload(ta.value);
    if (!res.ok) {
      sum.textContent = `Invalid JSON: ${res.error}`;
      sum.style.color = '#fda4af';
      if (strip) strip.style.display = 'none';
      return;
    }
    const c = res.counts || { steps: res.stepsCount, stemDecodes: 0, mimickerTables: 0, bridges: 0, labTests: 0, trajectoryGates: 0 };
    sum.textContent = `${res.nodes.length} Nodes • ${res.algorithms.length} Algorithms • ${c.steps} Steps • ${c.stemDecodes} Stem Decodes • ${c.mimickerTables} Mimicker Tables • ${c.bridges} Bridges • ${c.labTests} Lab Tests • ${c.trajectoryGates} Trajectory Gates`;
    sum.style.color = '#6ee7b7';
    if (strip) {
      strip.style.display = 'block';
      if (res.incompleteFields === 0) {
        strip.className = 'audit-strip pass';
        strip.textContent = '✓ All Checks Passed — Ready for direct import.';
      } else {
        strip.className = 'audit-strip warn';
        strip.innerHTML = `⚠️ <strong>${res.incompleteFields} checklist fields incomplete</strong> (still importable, zero auto-blocking): ${escapeHTML(res.details.slice(0, 3).join(' • '))}`;
      }
    }
  }

  async function commitAIJSONBatch() {
    const payloads = [];
    if (_queuedAlgoFiles.length) {
      const validFiles = _queuedAlgoFiles.filter(f => f.validation && f.validation.ok);
      if (!validFiles.length) {
        showToast('Import failed: no valid .json files selected.');
        return;
      }
      validFiles.forEach(f => payloads.push({ res: f.validation, fileName: f.name }));
    } else {
      const raw = document.getElementById('ai-json-input')?.value || '';
      const res = parseAIJSONPayload(raw);
      if (!res.ok) { showToast(`Import failed: ${res.error}`); return; }
      const fn = document.getElementById('ai-batch-file')?.value.trim() || res.data.fileName || '';
      payloads.push({ res, fileName: fn });
    }

    const now = Date.now();
    const subjectDefault = document.getElementById('ai-batch-subj')?.value || currentSys;
    let totalNodes = 0, totalAlgos = 0, totalWired = 0;

    for (const { res, fileName: fName } of payloads) {
      const batchId = res.data.batchId || `batch_${now}_${Math.random().toString(36).slice(2, 6)}`;
      const fileName = fName || res.data.fileName || `${batchId}.json`;
      const subject = res.data.subject || subjectDefault;

      await AppStorage.saveBatch({ batchId, fileName, subject, importedAt: now });

      const addedNodes = [];
      for (const n of (res.nodes || [])) {
        const nodeRec = {
          ...n,
          id: n.id || `C_IMP_${now}_${Math.random().toString(36).slice(2, 5)}`,
          type: n.type || 'condition',
          sysKey: currentSys,
          subject,
          batchId,
          isCustom: true
        };
        if (!userState.customNodes[currentSys]) userState.customNodes[currentSys] = [];
        userState.customNodes[currentSys].push(nodeRec);
        addedNodes.push(nodeRec);
        await AppStorage.saveNode(nodeRec);
        totalNodes++;
      }

      for (const a of (res.algorithms || [])) {
        const rawAlgo = {
          ...a,
          pathwayId: a.pathwayId || `ALGO_IMP_${now}_${Math.random().toString(36).slice(2, 5)}`,
          kind: a.kind || 'algorithm',
          sysKey: currentSys,
          subject,
          batchId,
          isCustom: true,
          steps: Array.isArray(a.steps) ? a.steps : []
        };
        const algoRec = typeof normalizeAlgorithmV5 === 'function' ? normalizeAlgorithmV5(rawAlgo) : rawAlgo;
        if (!userState.customPathways[currentSys]) userState.customPathways[currentSys] = [];
        userState.customPathways[currentSys].push(algoRec);
        await AppStorage.saveAlgorithm(algoRec);
        if (typeof registerAlgorithmSubCards === 'function') {
          await registerAlgorithmSubCards(algoRec);
        }
        totalAlgos++;
      }

      totalWired += autoWireImportedLinks(
        addedNodes,
        Array.isArray(res.data.wireExistingPairs) ? res.data.wireExistingPairs : [],
        currentSys
      );
    }

    _queuedAlgoFiles = [];
    persistState();
    if (typeof buildGraph === 'function') buildGraph();
    if (typeof renderChecklistAndAccordions === 'function') renderChecklistAndAccordions();
    if (typeof renderPathwayDirectory === 'function') renderPathwayDirectory();
    if (workspaceMode === 'algo' && typeof renderActivePathway === 'function') renderActivePathway();
    if (workspaceMode === 'director' && typeof renderDirectorDashboard === 'function') renderDirectorDashboard();
    AppModal.close();
    showToast(`Imported ${totalAlgos} Algorithms • ${totalNodes} Nodes • ${totalWired} Auto-Wired Links`);
  }

  function findNodeIdByLabelOrId(ref, sysKey = currentSys) {
    if (!ref) return null;
    const all = typeof getSysNodes === 'function' ? getSysNodes(sysKey) : (userState.customNodes?.[sysKey] || []);
    const byId = all.find(n => n.id === ref);
    if (byId) return byId.id;
    const norm = String(ref).toLowerCase().replace(/[^a-z0-9]/g, '').trim();
    const byExact = all.find(n => String(n.label || '').toLowerCase().replace(/[^a-z0-9]/g, '').trim() === norm);
    if (byExact) return byExact.id;
    const bySub = all.find(n => String(n.label || '').toLowerCase().includes(String(ref).toLowerCase().trim()));
    return bySub ? bySub.id : null;
  }

  function autoWireImportedLinks(importedNodes = [], wireExistingPairs = [], sysKey = currentSys) {
    if (!userState.customLinks[sysKey]) userState.customLinks[sysKey] = [];
    const existingKeys = new Set(userState.customLinks[sysKey].map(l => `${l.source}::${l.target}::${!!l.isTrap}`));
    let added = 0;

    function pushLink(srcId, tgtId, edgeLabel, isTrap, trapDesc) {
      if (!srcId || !tgtId || srcId === tgtId) return;
      const k = `${srcId}::${tgtId}::${!!isTrap}`;
      if (existingKeys.has(k)) return;
      existingKeys.add(k);
      userState.customLinks[sysKey].push({
        source: srcId,
        target: tgtId,
        label: edgeLabel || (isTrap ? '50/50 Trap' : 'Linked'),
        isTrap: !!isTrap,
        trapDesc: trapDesc || ''
      });
      added++;
    }

    // 1. Node links[] (new-to-existing and new-to-new) + trapLinks[]
    importedNodes.forEach(n => {
      if (!n || !n.id) return;
      if (Array.isArray(n.links)) {
        n.links.forEach(lk => {
          const tgtId = findNodeIdByLabelOrId(lk.targetId || lk.targetLabel, sysKey);
          pushLink(n.id, tgtId, lk.edgeLabel || lk.label, lk.isTrap, lk.trapDesc);
        });
      }
      if (Array.isArray(n.trapLinks)) {
        n.trapLinks.forEach(tl => {
          const tgtId = findNodeIdByLabelOrId(tl.targetId || tl.targetLabel, sysKey);
          pushLink(n.id, tgtId, tl.label || tl.edgeLabel || '50/50 Trap', true, tl.trapDesc || tl.label || '');
        });
      }
    });

    // 2. wireExistingPairs[] (existing-to-existing)
    wireExistingPairs.forEach(wp => {
      const srcId = findNodeIdByLabelOrId(wp.sourceId || wp.sourceLabel, sysKey);
      const tgtId = findNodeIdByLabelOrId(wp.targetId || wp.targetLabel, sysKey);
      pushLink(srcId, tgtId, wp.edgeLabel || wp.label, wp.isTrap, wp.trapDesc);
    });

    return added;
  }
  global.autoWireImportedLinks = autoWireImportedLinks;

  // --- TWO-TIER DUPLICATE REVIEW MODAL ---
  function tokenizeForDup(str) {
    return new Set(String(str || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 2));
  }

  function tokenOverlapSimilarity(a, b) {
    const sA = tokenizeForDup(a);
    const sB = tokenizeForDup(b);
    if (!sA.size || !sB.size) return 0;
    let inter = 0;
    sA.forEach(t => { if (sB.has(t)) inter++; });
    return inter / Math.min(sA.size, sB.size);
  }

  function normalizeExactTitle(str) {
    return String(str || '').toLowerCase().replace(/[^a-z0-9]/g, '').trim();
  }

  function getMaxFSRSStabilityForAlgo(pathwayId) {
    const vals = Object.values(V5State.fsrsCards)
      .filter(c => c.cardId.startsWith(`ALGO::${pathwayId}::`) || c.cardId.startsWith(`${pathwayId}::`))
      .map(c => c.stability || 0);
    return vals.length ? Math.max(...vals) : 0;
  }

  function getFSRSStabilityForNode(sysKey, nodeId) {
    const c = V5State.fsrsCards[`NODE::${sysKey}::${nodeId}`];
    return c ? (c.stability || 0) : 0;
  }

  function highlightWordDiff(titleA, titleB) {
    const setB = tokenizeForDup(titleB);
    return String(titleA || '').split(/\s+/).map(w => {
      const clean = w.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (clean.length > 2 && !setB.has(clean)) {
        return `<mark style="background:rgba(245,158,11,0.3);color:#fef08a;border-radius:3px;padding:0 2px;">${escapeHTML(w)}</mark>`;
      }
      return escapeHTML(w);
    }).join(' ');
  }

  function scanDuplicateTiers(sysKey = currentSys) {
    const exact = [];
    const near = [];

    const algos = typeof getSysPathways === 'function' ? getSysPathways(sysKey) : [];
    for (let i = 0; i < algos.length; i++) {
      for (let j = i + 1; j < algos.length; j++) {
        const a = algos[i], b = algos[j];
        const normA = normalizeExactTitle(a.title), normB = normalizeExactTitle(b.title);
        const sim = tokenOverlapSimilarity(a.title, b.title);
        if (normA && normA === normB) {
          exact.push({ kind: 'algorithm', sim: 1, a, b, stabA: getMaxFSRSStabilityForAlgo(a.pathwayId), stabB: getMaxFSRSStabilityForAlgo(b.pathwayId) });
        } else if (sim >= 0.8) {
          near.push({ kind: 'algorithm', sim, a, b, stabA: getMaxFSRSStabilityForAlgo(a.pathwayId), stabB: getMaxFSRSStabilityForAlgo(b.pathwayId) });
        }
      }
    }

    const nodes = typeof getSysNodes === 'function' ? getSysNodes(sysKey) : [];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j];
        const normA = normalizeExactTitle(a.label), normB = normalizeExactTitle(b.label);
        const sim = tokenOverlapSimilarity(a.label, b.label);
        if (normA && normA === normB) {
          exact.push({ kind: 'node', sim: 1, a, b, stabA: getFSRSStabilityForNode(sysKey, a.id), stabB: getFSRSStabilityForNode(sysKey, b.id) });
        } else if (sim >= 0.8) {
          near.push({ kind: 'node', sim, a, b, stabA: getFSRSStabilityForNode(sysKey, a.id), stabB: getFSRSStabilityForNode(sysKey, b.id) });
        }
      }
    }

    return { exact, near };
  }

  let _dupPairsCache = { exact: [], near: [] };
  let _dupDismissedKeys = new Set();

  function updateDupFooterCount() {
    const cbs = document.querySelectorAll('.dup-chk:checked');
    const btn = document.getElementById('dup-clean-selected-btn');
    if (btn) btn.textContent = `🧹 Clean Selected (${cbs.length})`;
  }

  function toggleAllExactDups(checked) {
    document.querySelectorAll('.dup-chk-exact').forEach(cb => { cb.checked = !!checked; });
    updateDupFooterCount();
  }

  function openCleanDuplicatesModal() {
    _dupPairsCache = scanDuplicateTiers(currentSys);
    const exact = _dupPairsCache.exact;
    const near = _dupPairsCache.near.filter(p => !_dupDismissedKeys.has(`${p.kind}::${p.a.pathwayId || p.a.id}::${p.b.pathwayId || p.b.id}`));

    if (!exact.length && !near.length) {
      AppModal.open({
        title: '🧹 Clean Duplicates (0 pairs)',
        size: 'sm',
        body: `<div style="padding:18px;text-align:center;color:#6ee7b7;background:var(--bg-canvas);border-radius:10px;">✓ Zero exact or near-duplicate pairs found in ${currentSys}.</div>`,
        actions: [{ label: 'Close', cls: 'btn-primary', onClick: () => AppModal.close() }]
      });
      return;
    }

    const exactHtml = exact.length ? `
      <div style="display:flex;flex-direction:column;gap:8px;">
        <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:900;color:#6ee7b7;cursor:pointer;">
          <input type="checkbox" checked onchange="toggleAllExactDups(this.checked)" style="width:18px;height:18px;accent-color:#10b981;" />
          <span>100% Exact Duplicates — Select All (${exact.length})</span>
        </label>
        ${exact.map((p, idx) => {
          const keepA = p.stabA >= p.stabB;
          const keepItem = keepA ? p.a : p.b;
          const dropItem = keepA ? p.b : p.a;
          const keepName = p.kind === 'algorithm' ? keepItem.title : keepItem.label;
          const dropName = p.kind === 'algorithm' ? dropItem.title : dropItem.label;
          return `
            <label class="storage-item-row" style="cursor:pointer;">
              <input type="checkbox" class="dup-chk dup-chk-exact" data-tier="exact" data-idx="${idx}" checked onchange="updateDupFooterCount()" style="width:18px;height:18px;accent-color:#10b981;" />
              <div style="flex:1;min-width:0;">
                <div style="font-size:12px;font-weight:800;color:#fff;">${escapeHTML(keepName)} <span class="comp-badge completed">100% Match</span> <span class="comp-badge" style="border:1px solid #10b981;color:#6ee7b7;">Keep (${Math.max(p.stabA, p.stabB).toFixed(1)}d)</span></div>
                <div style="font-size:10.5px;color:var(--text-muted);">Move to 7-day Bin: ${escapeHTML(dropName)} (${escapeHTML(dropItem.batchId || 'built-in')})</div>
              </div>
            </label>`;
        }).join('')}
      </div>` : '';

    const nearHtml = near.length ? `
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">
        <div style="font-size:12.5px;font-weight:900;color:#fcd34d;">80%–99% Near-Duplicates (Unchecked by Default — ${near.length})</div>
        ${near.map((p, idx) => {
          const tA = p.kind === 'algorithm' ? p.a.title : p.a.label;
          const tB = p.kind === 'algorithm' ? p.b.title : p.b.label;
          const key = `${p.kind}::${p.a.pathwayId || p.a.id}::${p.b.pathwayId || p.b.id}`;
          return `
            <div style="padding:10px;border-radius:10px;border:1px solid var(--border-strong);background:rgba(30,41,59,0.45);display:flex;flex-direction:column;gap:8px;">
              <label style="display:flex;align-items:center;gap:8px;font-size:11px;font-weight:900;color:#fcd34d;cursor:pointer;">
                <input type="checkbox" class="dup-chk" data-tier="near" data-idx="${idx}" onchange="updateDupFooterCount()" style="width:16px;height:16px;" />
                <span>${p.kind.toUpperCase()} • ${(p.sim * 100).toFixed(0)}% overlap</span>
              </label>
              <div class="dup-pair-grid">
                <div class="dup-card">
                  <strong style="color:#fff;">${highlightWordDiff(tA, tB)}</strong>
                  <span style="font-size:10.5px;color:var(--text-muted);">Batch: ${escapeHTML(p.a.batchId || 'built-in')} • Stability: ${p.stabA.toFixed(1)}d</span>
                </div>
                <div class="dup-card">
                  <strong style="color:#fff;">${highlightWordDiff(tB, tA)}</strong>
                  <span style="font-size:10.5px;color:var(--text-muted);">Batch: ${escapeHTML(p.b.batchId || 'built-in')} • Stability: ${p.stabB.toFixed(1)}d</span>
                </div>
              </div>
              <div style="display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap;">
                <button type="button" class="btn btn-emerald" style="min-height:36px;font-size:11px;" onclick="executeSingleDupMerge('near',${idx})">Merge (Keep Best FSRS)</button>
                <button type="button" class="btn btn-rose" style="min-height:36px;font-size:11px;" onclick="executeSingleDupMerge('near',${idx},true)">Move Copy to Bin</button>
                <button type="button" class="btn" style="min-height:36px;font-size:11px;" onclick="keepBothDup('${escapeHTML(key)}')">Keep Both</button>
              </div>
            </div>`;
        }).join('')}
      </div>` : '';

    AppModal.open({
      title: `🧹 Duplicate Review Modal (${exact.length} exact • ${near.length} near)`,
      size: 'lg',
      body: `<p style="margin:0;font-size:12px;color:var(--text-muted);">Nothing is deleted automatically. Removed duplicates go to the 7-day Recycle Bin while preserving the highest FSRS stability and non-empty notes/triad fields.</p>${exactHtml}${nearHtml}`,
      actions: [
        { label: 'Cancel', onClick: () => AppModal.close() },
        { label: `🧹 Clean Selected (${exact.length})`, cls: 'btn-emerald', onClick: () => executeSelectedDups() }
      ]
    });
    const footerBtns = document.querySelectorAll('#app-modal-footer button');
    if (footerBtns.length >= 2) footerBtns[footerBtns.length - 1].id = 'dup-clean-selected-btn';
    updateDupFooterCount();
  }

  function keepBothDup(key) {
    _dupDismissedKeys.add(key);
    openCleanDuplicatesModal();
  }

  async function executeSingleDupMerge(tier, idx, moveCopyOnly = false) {
    const p = _dupPairsCache[tier]?.[idx];
    if (!p) return;
    await mergeAndTrashDupPair(p, moveCopyOnly);
    openCleanDuplicatesModal();
  }

  async function mergeAndTrashDupPair(p, moveCopyOnly = false) {
    const keepA = p.stabA >= p.stabB;
    const keep = keepA ? p.a : p.b;
    const drop = keepA ? p.b : p.a;

    if (p.kind === 'node') {
      if (!moveCopyOnly) {
        // Merge non-empty triad fields & notes into kept node override
        const mergedInt = {
          patho: keep.integration?.patho || drop.integration?.patho || '',
          micro: keep.integration?.micro || drop.integration?.micro || '',
          pharm: keep.integration?.pharm || drop.integration?.pharm || ''
        };
        if (!userState.nodeOverrides[currentSys]) userState.nodeOverrides[currentSys] = {};
        userState.nodeOverrides[currentSys][keep.id] = {
          ...(userState.nodeOverrides[currentSys][keep.id] || {}),
          integration: mergedInt
        };
        const keepNote = (userState.nodeNotes?.[currentSys]?.[keep.id] || '').trim();
        const dropNote = (userState.nodeNotes?.[currentSys]?.[drop.id] || '').trim();
        if (dropNote && !keepNote) {
          if (!userState.nodeNotes[currentSys]) userState.nodeNotes[currentSys] = {};
          userState.nodeNotes[currentSys][keep.id] = dropNote;
        } else if (dropNote && keepNote && !keepNote.includes(dropNote)) {
          userState.nodeNotes[currentSys][keep.id] = `${keepNote}\n${dropNote}`;
        }
      }
      if (drop.isCustom) {
        const tr = await AppStorage.softDelete('node', drop.label, drop.subject || currentSys, { nodes: [{ ...drop, sysKey: currentSys }] });
        userState.customNodes[currentSys] = (userState.customNodes[currentSys] || []).filter(n => n.id !== drop.id);
        V5State.nodes = V5State.nodes.filter(n => n.id !== drop.id);
        await AppStorage.del('nodes', drop.id);
        persistState();
        if (typeof buildGraph === 'function') buildGraph();
        if (typeof renderPathwayDirectory === 'function') renderPathwayDirectory();
        return tr?.trashId || null;
      }
    } else if (p.kind === 'algorithm') {
      if (drop.isCustom) {
        const fsrsForDrop = Object.values(V5State.fsrsCards).filter(c =>
          c.cardId.startsWith(`ALGO::${drop.pathwayId}::`) || c.cardId.startsWith(`${drop.pathwayId}::`)
        );
        const tr = await AppStorage.softDelete('algorithm', drop.title, drop.subject || currentSys, {
          algorithms: [{ ...drop, sysKey: currentSys }],
          fsrsCards: fsrsForDrop
        });
        userState.customPathways[currentSys] = (userState.customPathways[currentSys] || []).filter(x => x.pathwayId !== drop.pathwayId);
        V5State.algorithms = V5State.algorithms.filter(x => x.pathwayId !== drop.pathwayId);
        await AppStorage.del('algorithms', drop.pathwayId);
        persistState();
        if (typeof buildGraph === 'function') buildGraph();
        if (typeof renderPathwayDirectory === 'function') renderPathwayDirectory();
        return tr?.trashId || null;
      }
    }
    persistState();
    if (typeof buildGraph === 'function') buildGraph();
    if (typeof renderPathwayDirectory === 'function') renderPathwayDirectory();
    return null;
  }

  let _lastDupUndoTrashIds = [];
  async function undoLastDupClean() {
    if (!_lastDupUndoTrashIds.length) return false;
    const ids = [..._lastDupUndoTrashIds];
    _lastDupUndoTrashIds = [];
    for (const tid of ids) await AppStorage.restoreTrash(tid);
    if (typeof buildGraph === 'function') buildGraph();
    if (typeof renderPathwayDirectory === 'function') renderPathwayDirectory();
    showToast(`♻️ Undid duplicate cleanup (${ids.length} restored)`);
    return true;
  }

  async function executeSelectedDups() {
    const cbs = Array.from(document.querySelectorAll('.dup-chk:checked'));
    if (!cbs.length) { showToast('No duplicates selected.'); return; }
    let count = 0;
    const trashIds = [];
    for (const cb of cbs) {
      const tier = cb.getAttribute('data-tier');
      const idx = parseInt(cb.getAttribute('data-idx'), 10);
      const p = _dupPairsCache[tier]?.[idx];
      if (p) {
        const tid = await mergeAndTrashDupPair(p, false);
        if (tid) trashIds.push(tid);
        count++;
      }
    }
    _lastDupUndoTrashIds = trashIds;
    if (typeof lastUndoAction !== 'undefined') {
      global.__v5PendingUndo = undoLastDupClean;
    }
    AppModal.close();
    showToast(`Cleaned ${count} duplicate pair${count === 1 ? '' : 's'} → moved copies to 7-day Bin`, true);
  }
  global.undoLastDupClean = undoLastDupClean;

  // Expose globally
  global.AI_NODE_PROMPT_V5 = AI_NODE_PROMPT_V5;
  global.AI_ALGO_PROMPT_V5 = AI_ALGO_PROMPT_V5;
  global.copyNodePromptV5 = copyNodePromptV5;
  global.copyAlgoPromptV5 = copyAlgoPromptV5;
  global.auditNode10Point = auditNode10Point;
  global.auditAlgo12Point = auditAlgo12Point;
  global.parseAIJSONPayload = parseAIJSONPayload;
  global.openAddNodeOrAlgoModal = openAddNodeOrAlgoModal;
  global.handleAlgoFilesDrop = handleAlgoFilesDrop;
  global.handleAlgoFilesSelected = handleAlgoFilesSelected;
  global.previewQueuedAlgoFiles = previewQueuedAlgoFiles;
  global.loadAIJSONFile = loadAIJSONFile;
  global.previewAIJSONBatch = previewAIJSONBatch;
  global.commitAIJSONBatch = commitAIJSONBatch;
  global.tokenizeForDup = tokenizeForDup;
  global.tokenOverlapSimilarity = tokenOverlapSimilarity;
  global.scanDuplicateTiers = scanDuplicateTiers;
  global.openCleanDuplicatesModal = openCleanDuplicatesModal;
  global.toggleAllExactDups = toggleAllExactDups;
  global.updateDupFooterCount = updateDupFooterCount;
  global.keepBothDup = keepBothDup;
  global.executeSingleDupMerge = executeSingleDupMerge;
  global.executeSelectedDups = executeSelectedDups;
})(window);
