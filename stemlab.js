/* =========================================================================
   INI-CET Master Clinical Web v5.0 — stemlab.js
   Flat, Atomic, iPad-Safe Anki-Style StemLab Viewer (INICET_QBANK_DECODER_V1)
   Standard non-module script for 100% offline file:// & GitHub Pages
   ========================================================================= */

(function (global) {
  'use strict';

  const STEMLAB_PROMPT_V1 = `You are an expert INI-CET / NEET PG exam reverse-engineer. I have attached a QBank PDF.

TASK:
Process questions strictly in batches of 5–10 (zero skipping). For each question, output ONLY valid JSON matching the exact schema below—no prose before or after the JSON block (except a 1-line batch audit right after: \`Batch audit: Q__–Q__ | Emitted: X | Skipped: 0 | Errata flagged: Y\`).

CLASSIFICATION (pick EXACTLY ONE \`modelType\`):
1. CLINICAL_VIGNETTE_NEXT_STEP
2. IMAGE_BASED_QUESTION
3. ASSERTION_REASON
4. MULTI_STATEMENT_CORRECT
5. MATCH_THE_FOLLOWING
6. CHRONOLOGY_SEQUENCE
7. NUMERICAL_CUTOFF_EXCEPTION
8. ALL_EXCEPT_OR_ONELINER

REASONING RULES:
1. Extract the exact question number, verbatim stem (concise but keeping EVERY clue, age, sex, lab, cutoff, and negative word), and options A–D.
2. Fact-check the official QBank key and every cutoff against current standard guidelines / Indian guidelines. If the key is wrong or outdated, DO NOT blindly copy it—set \`keyCheck.status\` to "ERRATA_FLAGGED" or "OUTDATED_CUTOFF" and explain in \`keyCheck.note\`.
3. \`cluePairs[]\`: Extract EVERY meaningful keyword/phrase from the stem (in order), explain what it infers clinically, and state how it narrows the options.
4. \`narrowingChain[]\`: 2–4 ordered steps showing the differential shrinking from broad → finalist → answer.
5. \`pivotClue\`: The single decisive 50/50 tie-breaker keyword that locks the winner over the #2 distractor.
6. \`options[]\`: For every distractor (A–D), specify whether stem keywords rule it out "DIRECT" (explicitly contradicts a stem keyword) or "INDIRECT" (rules it out via the inference/narrowing chain or epidemiology/cutoff), list the exact \`eliminatingKeywords[]\`, and give a crisp 1-line \`reason\`.
7. Populate \`modelSpecific\` only for the matching \`modelType\`:
   - ASSERTION_REASON: { "aTrue": bool, "rTrue": bool, "rCausesA": bool, "trap": "string" }
   - MULTI_STATEMENT_CORRECT: { "statements": [{ "num": 1, "text": "", "isTrue": bool, "whyOrSwap": "" }] }
   - MATCH_THE_FOLLOWING: { "anchorPairs": [{ "left": "", "right": "", "eliminates": "" }] }
   - CHRONOLOGY_SEQUENCE: { "correctOrder": [""], "commonSwap": "" }
   - NUMERICAL_CUTOFF_EXCEPTION: { "threshold": "", "belowAction": "", "aboveAction": "" }
   - IMAGE_BASED_QUESTION: { "keyVisualSign": "", "pairedStemClue": "", "lookAlikeExcluded": "" }
   - ALL_EXCEPT_OR_ONELINER: { "sharedTrueRule": "", "oddOutlier": "" }
   - CLINICAL_VIGNETTE_NEXT_STEP: null
8. Keep every card 100% atomic and self-contained (zero references to other questions) so it schedules cleanly in FSRS-5.

JSON SCHEMA:
{
  "schema": "INICET_QBANK_DECODER_V1",
  "sourceTag": "SHORT_SOURCE_CODE",
  "subject": "US spelling e.g. Pediatrics / Internal Medicine / Orthopedics",
  "topic": "Concise topic name",
  "batchRange": "Q1-Q10",
  "questions": [
    {
      "id": "QB_SRC_Q001",
      "qNumber": "1",
      "modelType": "CLINICAL_VIGNETTE_NEXT_STEP",
      "stem": "Full self-contained question stem...",
      "officialKey": "B",
      "verifiedAnswer": "B",
      "keyCheck": {
        "status": "VERIFIED | ERRATA_FLAGGED | OUTDATED_CUTOFF",
        "note": ""
      },
      "cluePairs": [
        {
          "keyword": "exact word/value from stem",
          "inference": "what this clues medically",
          "narrowsTo": "which category/diagnosis/step it locks in or excludes"
        }
      ],
      "narrowingChain": [
        "Step 1: Broad bucket from age/setting",
        "Step 2: Narrowed group from key finding",
        "Step 3: Final winner from pivot clue"
      ],
      "pivotClue": "Single 50/50 killer keyword/value",
      "options": [
        {
          "letter": "A",
          "text": "Option text",
          "verdict": "DISTRACTOR",
          "ruleOutMode": "DIRECT",
          "eliminatingKeywords": ["exact stem keyword"],
          "reason": "1-line reason why this option dies",
          "trapIfPicked": "Why students fall for it"
        },
        {
          "letter": "B",
          "text": "Option text",
          "verdict": "CORRECT",
          "ruleOutMode": "NA",
          "eliminatingKeywords": [],
          "reason": "Why every clue converges here",
          "trapIfPicked": ""
        }
      ],
      "modelSpecific": null,
      "fsrsCard": {
        "frontPrompt": "What clue(s) in this stem decide the answer, and why do the other options fail?",
        "tags": ["subject", "topic", "modelType"]
      }
    }
  ]
}`;

  const state = {
    filter: 'ALL',
    activeId: null,
    guessLetter: null,
    revealed: false
  };

  function copyStemLabPrompt() {
    if (typeof copyText === 'function') copyText(STEMLAB_PROMPT_V1, '📋 Copied StemLab Prompt (INICET_QBANK_DECODER_V1)!');
  }

  function getStemLabItems() {
    return Array.isArray(V5State?.stemlabItems) ? V5State.stemlabItems : [];
  }

  function getStemLabCard(id) {
    return (V5State?.fsrsCards && V5State.fsrsCards[id]) || null;
  }

  function isStemLabDue(item, now = Date.now()) {
    const c = getStemLabCard(item.id);
    if (!c || !c.reps) return true; // unreviewed items count as due
    return !!(c.activeMiss || c.due <= now + (V5State?.warnLeadHours || 12) * 3600000);
  }

  function getFilteredItems() {
    const items = getStemLabItems();
    if (state.filter === 'ALL') return items;
    return items.filter(it => `${it.subject || ''} · ${it.topic || ''}` === state.filter || (it.subject || '') === state.filter);
  }

  function pickNextItem(list) {
    if (!list.length) return null;
    const now = Date.now();
    const due = list.filter(it => isStemLabDue(it, now)).sort((a, b) => {
      const ca = getStemLabCard(a.id), cb = getStemLabCard(b.id);
      if (!!ca?.activeMiss !== !!cb?.activeMiss) return ca?.activeMiss ? -1 : 1;
      return (ca?.due || 0) - (cb?.due || 0);
    });
    return due[0] || list[0];
  }

  function selectStemLabItem(id) {
    state.activeId = id;
    state.guessLetter = null;
    state.revealed = false;
    renderStemLabView();
  }

  function setStemLabFilter(val) {
    state.filter = val || 'ALL';
    state.activeId = null;
    state.guessLetter = null;
    state.revealed = false;
    renderStemLabView();
  }

  function selectStemLabGuess(letter) {
    if (state.revealed) return;
    state.guessLetter = letter;
    renderStemLabView();
  }

  function revealStemLabDecoder() {
    state.revealed = true;
    renderStemLabView();
  }

  async function gradeStemLabCard(id, rating) {
    const now = Date.now();
    const existing = getStemLabCard(id);
    let updated = scheduleFSRS({ ...(existing || createDefaultFSRSCard(id, now)), cardId: id }, rating, now);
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
    if (typeof updateDueBadge === 'function') updateDueBadge();
    const labels = { 1: 'Again', 2: 'Hard', 3: 'Good', 4: 'Easy' };
    if (typeof showToast === 'function') showToast(`StemLab: ${labels[rating]} → next in ${formatIntervalShort(updated.intervalDays)}`);
    state.activeId = null;
    state.guessLetter = null;
    state.revealed = false;
    renderStemLabView();
  }

  function renderModelSpecific(item) {
    const ms = item.modelSpecific;
    if (!ms || item.modelType === 'CLINICAL_VIGNETTE_NEXT_STEP') return '';
    const esc = escapeHTML;
    let title = item.modelType.replace(/_/g, ' ');
    let inner = '';

    if (item.modelType === 'ASSERTION_REASON') {
      const gate = (lbl, val) => `<div class="sl-gate ${val ? 'yes' : 'no'}"><span>${esc(lbl)}</span><strong>${val ? 'YES' : 'NO'}</strong></div>`;
      inner = `<div class="sl-gate-row">${gate('A True?', ms.aTrue)}${gate('R True?', ms.rTrue)}${gate('R causes A?', ms.rCausesA)}</div>`
        + (ms.trap ? `<div class="sl-note"><strong>Trap:</strong> ${esc(ms.trap)}</div>` : '');
    } else if (item.modelType === 'MULTI_STATEMENT_CORRECT' && Array.isArray(ms.statements)) {
      inner = `<table class="diff-matrix-table"><thead><tr><th>#</th><th>Statement</th><th>T/F</th><th>Why / Swap</th></tr></thead><tbody>`
        + ms.statements.map(s => `<tr><td><strong>${esc(s.num)}</strong></td><td>${esc(s.text)}</td><td style="font-weight:900;color:${s.isTrue ? '#6ee7b7' : '#fda4af'};">${s.isTrue ? 'TRUE' : 'FALSE'}</td><td>${esc(s.whyOrSwap || '')}</td></tr>`).join('')
        + `</tbody></table>`;
    } else if (item.modelType === 'MATCH_THE_FOLLOWING' && Array.isArray(ms.anchorPairs)) {
      inner = `<div class="sl-anchor-grid">`
        + ms.anchorPairs.map(p => `<div class="sl-anchor-card"><strong>${esc(p.left)}</strong><span>→ ${esc(p.right)}</span>${p.eliminates ? `<small>Eliminates: ${esc(p.eliminates)}</small>` : ''}</div>`).join('')
        + `</div>`;
    } else if (item.modelType === 'CHRONOLOGY_SEQUENCE' && Array.isArray(ms.correctOrder)) {
      inner = `<ol class="sl-chain">${ms.correctOrder.map(step => `<li>${esc(step)}</li>`).join('')}</ol>`
        + (ms.commonSwap ? `<div class="sl-note"><strong>Common Swap:</strong> ${esc(ms.commonSwap)}</div>` : '');
    } else if (item.modelType === 'NUMERICAL_CUTOFF_EXCEPTION') {
      inner = `<div class="sl-ruler">
        <div class="sl-ruler-cell"><strong>Below Threshold</strong><span>${esc(ms.belowAction || '—')}</span></div>
        <div class="sl-ruler-mid"><strong>${esc(ms.threshold || 'Cutoff')}</strong></div>
        <div class="sl-ruler-cell"><strong>Above Threshold</strong><span>${esc(ms.aboveAction || '—')}</span></div>
      </div>`;
    } else if (item.modelType === 'IMAGE_BASED_QUESTION') {
      inner = `<div class="sl-kv">
        <div><strong>Key Visual Sign:</strong> ${esc(ms.keyVisualSign || '—')}</div>
        <div><strong>Paired Stem Clue:</strong> ${esc(ms.pairedStemClue || '—')}</div>
        <div><strong>Look-Alike Excluded:</strong> ${esc(ms.lookAlikeExcluded || '—')}</div>
      </div>`;
    } else if (item.modelType === 'ALL_EXCEPT_OR_ONELINER') {
      inner = `<div class="sl-kv">
        <div><strong>Shared True Rule:</strong> ${esc(ms.sharedTrueRule || '—')}</div>
        <div class="sl-outlier"><strong>Odd Outlier:</strong> ${esc(ms.oddOutlier || '—')}</div>
      </div>`;
    } else {
      return '';
    }

    return `<div class="sl-section"><div class="sl-sec-label">6. ${esc(title)}</div>${inner}</div>`;
  }

  function renderStemLabView() {
    const host = document.getElementById('stemlab-view-wrap');
    if (!host) return;
    const esc = escapeHTML;
    const allItems = getStemLabItems();
    const filterSet = new Set();
    allItems.forEach(it => {
      if (it.subject) filterSet.add(it.subject);
      if (it.subject && it.topic) filterSet.add(`${it.subject} · ${it.topic}`);
    });
    const filterOpts = ['<option value="ALL">All Subjects / Topics</option>']
      .concat(Array.from(filterSet).sort().map(f => `<option value="${esc(f)}" ${state.filter === f ? 'selected' : ''}>${esc(f)}</option>`))
      .join('');

    const filtered = getFilteredItems();
    const dueCount = filtered.filter(it => isStemLabDue(it)).length;

    const topBar = `
      <div class="sl-topbar">
        <select class="form-control sl-filter" onchange="setStemLabFilter(this.value)" aria-label="Filter StemLab by subject or topic">${filterOpts}</select>
        <span class="sl-due-pill">🔥 Due: ${dueCount} / ${filtered.length}</span>
        <button type="button" class="btn btn-primary sl-copy-btn" onclick="copyStemLabPrompt()">📋 Copy StemLab Prompt</button>
      </div>`;

    if (!filtered.length) {
      host.innerHTML = `${topBar}<div class="sl-scroll"><div class="sl-empty"><strong>No StemLab cards loaded yet.</strong><div>Tap <b>Copy StemLab Prompt</b>, generate an <code>INICET_QBANK_DECODER_V1</code> batch, and append it to <code>window.BUILTIN_STEMLAB_V1</code> in <code>stemlab_bank.js</code>.</div></div></div>`;
      return;
    }

    const item = filtered.find(it => it.id === state.activeId) || pickNextItem(filtered);
    state.activeId = item.id;
    const metaLabel = [item.subject, item.topic].filter(Boolean).join(' · ');

    const optsHtml = (Array.isArray(item.options) ? item.options : []).map(o => {
      const picked = state.guessLetter === o.letter;
      if (!state.revealed) {
        return `<button type="button" class="sl-opt ${picked ? 'picked' : ''}" onclick="selectStemLabGuess('${esc(o.letter)}')">
          <span class="sl-opt-ltr">${esc(o.letter)}</span>
          <span class="sl-opt-txt">${esc(o.text)}</span>
        </button>`;
      }
      const isCorrect = o.verdict === 'CORRECT' || o.letter === item.verifiedAnswer;
      const modeBadge = isCorrect ? '' : `<span class="sl-mode ${o.ruleOutMode === 'DIRECT' ? 'direct' : 'indirect'}">${esc(o.ruleOutMode || 'INDIRECT')}</span>`;
      const kwHtml = (!isCorrect && Array.isArray(o.eliminatingKeywords) && o.eliminatingKeywords.length)
        ? `<div class="sl-elim-kws">Killed by: ${o.eliminatingKeywords.map(k => `<span class="sl-kw-tag">${esc(k)}</span>`).join('')}</div>`
        : '';
      return `<div class="sl-kill-row ${isCorrect ? 'correct' : 'distractor'} ${picked ? 'user-picked' : ''}">
        <div class="sl-kill-head">
          <span class="sl-opt-ltr">${esc(o.letter)}</span>
          <strong class="sl-opt-txt">${esc(o.text)}</strong>
          <span class="sl-verdict ${isCorrect ? 'ok' : 'bad'}">${isCorrect ? 'CORRECT' : 'DISTRACTOR'}</span>
          ${modeBadge}
        </div>
        ${kwHtml}
        ${o.reason ? `<div class="sl-kill-reason">${esc(o.reason)}</div>` : ''}
        ${(!isCorrect && o.trapIfPicked) ? `<div class="sl-kill-trap">Trap: ${esc(o.trapIfPicked)}</div>` : ''}
      </div>`;
    }).join('');

    let bodyHtml = '';
    if (!state.revealed) {
      bodyHtml = `
        <div class="sl-front-opts">${optsHtml}</div>
        <button type="button" class="btn btn-add sl-reveal-btn" onclick="revealStemLabDecoder()">Reveal Decoder</button>`;
    } else {
      const kc = item.keyCheck || {};
      const keyWarn = (kc.status === 'ERRATA_FLAGGED' || kc.status === 'OUTDATED_CUTOFF')
        ? `<div class="sl-warn"><strong>⚠️ ${esc(kc.status)}</strong>${kc.note ? ` — ${esc(kc.note)}` : ''}${item.officialKey && item.verifiedAnswer && item.officialKey !== item.verifiedAnswer ? ` (Key: ${esc(item.officialKey)} → Verified: ${esc(item.verifiedAnswer)})` : ''}</div>`
        : '';

      const clueHtml = (Array.isArray(item.cluePairs) && item.cluePairs.length)
        ? `<div class="sl-section"><div class="sl-sec-label">2. Clue Pairs</div><div class="sl-clues">${item.cluePairs.map(cp => `<div class="sl-clue-row"><span class="sl-clue-kw">${esc(cp.keyword)}</span><span class="sl-arrow">→</span><span>${esc(cp.inference)}</span><span class="sl-arrow">→</span><span class="sl-clue-nar">${esc(cp.narrowsTo)}</span></div>`).join('')}</div></div>`
        : '';

      const chainHtml = (Array.isArray(item.narrowingChain) && item.narrowingChain.length)
        ? `<div class="sl-section"><div class="sl-sec-label">3. Narrowing Chain</div><ol class="sl-chain">${item.narrowingChain.map(st => `<li>${esc(st)}</li>`).join('')}</ol></div>`
        : '';

      const pivotHtml = item.pivotClue
        ? `<div class="sl-pivot"><strong>4. Pivot Clue (50/50 Tie-Breaker):</strong> ${esc(item.pivotClue)}</div>`
        : '';

      const killHtml = `<div class="sl-section"><div class="sl-sec-label">5. Options Kill-List (A–D)</div><div class="sl-kill-list">${optsHtml}</div></div>`;
      const msHtml = renderModelSpecific(item);

      const card = getStemLabCard(item.id) || createDefaultFSRSCard(item.id);
      const p1 = scheduleFSRS(card, 1), p2 = scheduleFSRS(card, 2), p3 = scheduleFSRS(card, 3), p4 = scheduleFSRS(card, 4);
      const fsrsBar = `
        <div class="fsrs-grade-bar sl-fsrs-bar">
          <button type="button" class="fsrs-btn again" onclick="gradeStemLabCard('${esc(item.id)}',1)">Again<span class="ivl">${formatIntervalShort(p1.intervalDays)}</span></button>
          <button type="button" class="fsrs-btn hard" onclick="gradeStemLabCard('${esc(item.id)}',2)">Hard<span class="ivl">${formatIntervalShort(p2.intervalDays)}</span></button>
          <button type="button" class="fsrs-btn good" onclick="gradeStemLabCard('${esc(item.id)}',3)">Good<span class="ivl">${formatIntervalShort(p3.intervalDays)}</span></button>
          <button type="button" class="fsrs-btn easy" onclick="gradeStemLabCard('${esc(item.id)}',4)">Easy<span class="ivl">${formatIntervalShort(p4.intervalDays)}</span></button>
        </div>`;

      bodyHtml = `${keyWarn}${clueHtml}${chainHtml}${pivotHtml}${killHtml}${msHtml}${fsrsBar}`;
    }

    host.innerHTML = `${topBar}
      <div class="sl-scroll">
        <article class="sl-card">
          <div class="sl-badges">
            <span class="sl-badge qnum">Q${esc(item.qNumber || '?')}</span>
            <span class="sl-badge model">${esc(item.modelType || 'CLINICAL_VIGNETTE_NEXT_STEP')}</span>
            ${metaLabel ? `<span class="sl-badge meta">${esc(metaLabel)}</span>` : ''}
          </div>
          <div class="sl-stem">${esc(item.stem || '')}</div>
          ${bodyHtml}
        </article>
      </div>`;
  }

  global.STEMLAB_PROMPT_V1 = STEMLAB_PROMPT_V1;
  global.copyStemLabPrompt = copyStemLabPrompt;
  global.getStemLabItems = getStemLabItems;
  global.isStemLabDue = isStemLabDue;
  global.selectStemLabItem = selectStemLabItem;
  global.setStemLabFilter = setStemLabFilter;
  global.selectStemLabGuess = selectStemLabGuess;
  global.revealStemLabDecoder = revealStemLabDecoder;
  global.gradeStemLabCard = gradeStemLabCard;
  global.renderStemLabView = renderStemLabView;
})(window);
