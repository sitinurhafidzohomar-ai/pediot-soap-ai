/**
 * PediOT SOAP AI — Application Controller & Local Storage Persistence
 */

(function () {
  const DATA = window.PEDIOT_DATA;
  const SOAP = window.SOAP_ENGINE;

  const STORAGE_KEYS = {
    CONFIG: 'pediot_config_v1',
    PATIENTS: 'pediot_patients_v1',
    SESSIONS: 'pediot_sessions_v1'
  };

  function hasGasBackend() {
    return typeof window.google !== 'undefined' && window.google.script && window.google.script.run;
  }

  function runGas(fnName, arg) {
    return new Promise((resolve, reject) => {
      window.google.script.run
        .withSuccessHandler(resolve)
        .withFailureHandler(reject)[fnName](arg);
    });
  }

  const state = {
    config: loadConfig(),
    selectedTherapist: null,
    selectedProgram: null,
    observations: new Set(),
    parentConcerns: new Set(),
    assessments: {}, // { [componentId]: { [itemIdx]: 'achieved' | 'assist' | 'needs' } }
    activeKkmComponentId: null,
    remoteSessionsCache: []
  };

  // ---------- Storage Helpers ----------
  function loadConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.CONFIG);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...DATA.defaultConfig,
          ...parsed,
          therapists: Array.isArray(parsed.therapists) && parsed.therapists.length
            ? parsed.therapists
            : DATA.defaultConfig.therapists
        };
      }
    } catch (e) {
      console.warn('Config load fallback:', e);
    }
    return JSON.parse(JSON.stringify(DATA.defaultConfig));
  }

  function saveConfig(cfg) {
    state.config = cfg;
    localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(cfg));
  }

  function loadPatients() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.PATIENTS) || '{}');
    } catch (e) {
      return {};
    }
  }

  function savePatients(map) {
    localStorage.setItem(STORAGE_KEYS.PATIENTS, JSON.stringify(map));
  }

  function loadSessions() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.SESSIONS) || '[]');
    } catch (e) {
      return [];
    }
  }

  function saveSessions(list) {
    localStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(list));
  }

  // ---------- UI Helpers ----------
  function $(id) {
    return document.getElementById(id);
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  function normalizeIC(val) {
    return (val || '').replace(/\D/g, '').slice(0, 12);
  }

  function inferFromMalaysianIC(digits) {
    if (digits.length !== 12) return null;
    const yy = parseInt(digits.slice(0, 2), 10);
    const mm = parseInt(digits.slice(2, 4), 10);
    const dd = parseInt(digits.slice(4, 6), 10);
    const lastDigit = parseInt(digits.slice(11, 12), 10);
    if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;

    const now = new Date();
    const currentYear2 = now.getFullYear() % 100;
    const fullYear = yy <= currentYear2 ? 2000 + yy : 1900 + yy;
    const dob = new Date(fullYear, mm - 1, dd);
    if (isNaN(dob.getTime()) || dob > now) return null;

    let years = now.getFullYear() - dob.getFullYear();
    let months = now.getMonth() - dob.getMonth();
    if (now.getDate() < dob.getDate()) months -= 1;
    if (months < 0) {
      years -= 1;
      months += 12;
    }

    return {
      ageText: years + ' y/o ' + months + ' m/o',
      gender: lastDigit % 2 === 0 ? 'Female' : 'Male'
    };
  }

  function countDocumentedItems() {
    let total = 0;
    DATA.kkmComponents.forEach((comp) => {
      const m = state.assessments[comp.id] || {};
      total += Object.keys(m).length;
    });
    return total;
  }

  function updateStatusAndCounts() {
    const documented = countDocumentedItems();
    $('stat-documented-items').textContent = documented;

    // Update component cards
    DATA.kkmComponents.forEach((comp) => {
      const countEl = $('kkm-count-' + comp.id);
      const fillEl = $('kkm-fill-' + comp.id);
      if (!countEl || !fillEl) return;
      const done = Object.keys(state.assessments[comp.id] || {}).length;
      countEl.textContent = done + '/' + comp.items.length + ' documented';
      fillEl.style.width = Math.round((done / comp.items.length) * 100) + '%';
    });

    const banner = $('soap-status-banner');
    const soapText = $('soap-output').value.trim();
    if (soapText) {
      banner.textContent = '✅ SOAP note ready. Review clinical accuracy before Save & Sync or Copy.';
    } else if (documented > 0 || state.observations.size > 0 || state.parentConcerns.size > 0) {
      banner.textContent = '✨ ' + documented + ' KKM items documented. Click "Generate AI Clinical SOAP" when ready.';
    } else {
      banner.textContent = '⭐ Select assessment findings to begin.';
    }

    updateWordCount();
  }

  function updateWordCount() {
    const text = $('soap-output').value.trim();
    const words = text ? text.split(/\s+/).length : 0;
    $('soap-word-count').textContent = words + (words === 1 ? ' word' : ' words');
  }

  // ---------- Screen Navigation ----------
  function showScreen(screenId) {
    ['screen-therapist', 'screen-program', 'screen-workspace'].forEach((id) => {
      $(id).classList.toggle('hidden', id !== screenId);
    });
  }

  function applyUnitLabels() {
    const fullSub = state.config.unitName + ' • ' + state.config.hospitalName;
    $('login-unit-subtitle').textContent = fullSub;
    $('program-unit-subtitle').textContent = fullSub;
    const progName = state.selectedProgram ? state.selectedProgram.name : 'School Readiness';
    $('topbar-subtitle').textContent = state.config.hospitalName + ' • ' + progName;
  }

  function renderTherapistScreen() {
    applyUnitLabels();
    const grid = $('therapist-grid');
    grid.innerHTML = '';
    state.config.therapists.forEach((t) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'therapist-card';
      btn.innerHTML =
        '<span class="therapist-avatar">' + (t.avatar || '👩‍⚕️') + '</span>' +
        '<span class="therapist-name">' + escapeHtml(t.name) + '</span>' +
        '<span class="therapist-role">' + escapeHtml(t.role || 'Pediatric OT') + '</span>';
      btn.addEventListener('click', () => {
        state.selectedTherapist = t;
        $('welcome-therapist').textContent = 'Welcome, ' + t.name + ' 🌈';
        renderProgramScreen();
        showScreen('screen-program');
      });
      grid.appendChild(btn);
    });
  }

  function renderProgramScreen() {
    applyUnitLabels();
    const grid = $('program-grid');
    grid.innerHTML = '';
    DATA.programs.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'program-card' + (p.active ? ' active' : '');
      btn.innerHTML =
        '<span class="program-icon">' + p.icon + '</span>' +
        '<span class="program-name">' + escapeHtml(p.name) + '</span>' +
        '<span class="program-status">' + escapeHtml(p.status) + '</span>';
      btn.addEventListener('click', () => {
        if (!p.active) {
          showToast(p.name + ' module is coming soon.');
          return;
        }
        state.selectedProgram = p;
        enterWorkspace();
      });
      grid.appendChild(btn);
    });
  }

  function enterWorkspace() {
    applyUnitLabels();
    $('topbar-therapist-name').textContent = state.selectedTherapist.name;
    $('input-therapist').value = state.selectedTherapist.name;
    $('input-program').value = state.selectedProgram.name;
    renderLast3Sessions();
    showScreen('screen-workspace');
  }

  // ---------- Render Workspace Controls ----------
  function initWorkspaceControls() {
    // Session Focus options
    const focusSel = $('select-session-focus');
    focusSel.innerHTML = '';
    DATA.sessionFocusOptions.forEach((opt) => {
      const o = document.createElement('option');
      o.value = opt;
      o.textContent = opt;
      focusSel.appendChild(o);
    });

    // Clinical Observations chips
    renderChipGroup('obs-chips', DATA.clinicalObservations, state.observations);
    // Parent Concerns chips
    renderChipGroup('concern-chips', DATA.parentConcerns, state.parentConcerns);

    // KKM 7 Component Cards
    const grid = $('kkm-grid');
    grid.innerHTML = '';
    DATA.kkmComponents.forEach((comp) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'kkm-card ' + comp.theme + (comp.spanFull ? ' span-2' : '');
      card.innerHTML =
        '<div class="kkm-card-top">' +
          '<span class="kkm-icon">' + comp.icon + '</span>' +
          '<span class="kkm-arrow">↗</span>' +
        '</div>' +
        '<div class="kkm-title">' + escapeHtml(comp.title) + '</div>' +
        '<div class="kkm-count" id="kkm-count-' + comp.id + '">0/' + comp.items.length + ' documented</div>' +
        '<div class="kkm-progress-track"><div class="kkm-progress-fill" id="kkm-fill-' + comp.id + '"></div></div>';
      card.addEventListener('click', () => openKkmModal(comp.id));
      grid.appendChild(card);
    });
  }

  function renderChipGroup(containerId, items, targetSet) {
    const container = $(containerId);
    container.innerHTML = '';
    items.forEach((label) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-btn' + (targetSet.has(label) ? ' selected' : '');
      btn.textContent = label;
      btn.addEventListener('click', () => {
        if (targetSet.has(label)) {
          targetSet.delete(label);
        } else {
          targetSet.add(label);
        }
        btn.classList.toggle('selected');
        updateStatusAndCounts();
      });
      container.appendChild(btn);
    });
  }

  // ---------- KKM Component Modal ----------
  function openKkmModal(compId) {
    const comp = DATA.kkmComponents.find((c) => c.id === compId);
    if (!comp) return;
    state.activeKkmComponentId = compId;
    $('modal-kkm-title').textContent = comp.icon + ' ' + comp.title;
    renderKkmModalBody(comp);
    $('modal-kkm').classList.remove('hidden');
  }

  function renderKkmModalBody(comp) {
    const body = $('modal-kkm-body');
    body.innerHTML = '';
    const compMap = state.assessments[comp.id] || {};

    comp.items.forEach((itemLabel, idx) => {
      const current = compMap[idx] || '';
      const row = document.createElement('div');
      row.className = 'assess-item';

      const labelEl = document.createElement('div');
      labelEl.className = 'assess-item-label';
      labelEl.textContent = (idx + 1) + '. ' + itemLabel;

      const group = document.createElement('div');
      group.className = 'assess-rating-group';

      const statuses = [
        { key: 'achieved', text: '✓ Achieved', cls: 'active-achieved' },
        { key: 'assist', text: '◐ With Assist', cls: 'active-assist' },
        { key: 'needs', text: '✕ Needs Support', cls: 'active-needs' }
      ];

      statuses.forEach((st) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'rate-btn' + (current === st.key ? ' ' + st.cls : '');
        b.textContent = st.text;
        b.addEventListener('click', () => {
          if (!state.assessments[comp.id]) state.assessments[comp.id] = {};
          if (state.assessments[comp.id][idx] === st.key) {
            delete state.assessments[comp.id][idx];
          } else {
            state.assessments[comp.id][idx] = st.key;
          }
          renderKkmModalBody(comp);
          updateStatusAndCounts();
        });
        group.appendChild(b);
      });

      row.appendChild(labelEl);
      row.appendChild(group);
      body.appendChild(row);
    });
  }

  // ---------- Patient Fetch / Reset / Sessions ----------
  async function fetchPatientByIC() {
    const icDigits = normalizeIC($('input-ic').value);
    if (!icDigits) {
      showToast('Enter Patient IC / MyKid first.');
      return;
    }
    $('input-ic').value = icDigits;

    if (hasGasBackend()) {
      try {
        showToast('🔍 Fetching from Google Sheets...');
        const res = await runGas('fetchPatientAndSessions', icDigits);
        state.remoteSessionsCache = Array.isArray(res.sessions) ? res.sessions : [];
        if (res.patient) {
          $('input-name').value = res.patient.name || '';
          $('input-age').value = res.patient.age || '';
          $('input-gender').value = res.patient.gender || '';
          $('input-diagnosis').value = res.patient.diagnosis || '';
          showToast('Loaded profile from Google Sheets for ' + (res.patient.name || icDigits));
          renderLast3Sessions();
          return;
        }
      } catch (err) {
        console.warn('GAS fetch fallback:', err);
      }
    }

    const patients = loadPatients();
    const record = patients[icDigits];
    if (record) {
      $('input-name').value = record.name || '';
      $('input-age').value = record.age || '';
      $('input-gender').value = record.gender || '';
      $('input-diagnosis').value = record.diagnosis || '';
      showToast('Loaded profile for ' + (record.name || icDigits));
    } else {
      const inferred = inferFromMalaysianIC(icDigits);
      if (inferred) {
        if (!$('input-age').value.trim()) $('input-age').value = inferred.ageText;
        if (!$('input-gender').value) $('input-gender').value = inferred.gender;
        showToast('New patient — auto-filled Age & Gender from IC/MyKid.');
      } else {
        showToast('No saved profile found for this IC/MyKid. Ready for new entry.');
      }
    }
    renderLast3Sessions();
  }

  function resetClientForm() {
    $('input-ic').value = '';
    $('input-name').value = '';
    $('input-age').value = '';
    $('input-gender').value = '';
    $('input-diagnosis').value = '';
    $('input-therapist-notes').value = '';
    $('soap-output').value = '';
    state.observations.clear();
    state.parentConcerns.clear();
    state.assessments = {};
    state.remoteSessionsCache = [];
    renderChipGroup('obs-chips', DATA.clinicalObservations, state.observations);
    renderChipGroup('concern-chips', DATA.parentConcerns, state.parentConcerns);
    renderLast3Sessions();
    updateStatusAndCounts();
    showToast('Ready for new client.');
  }

  function getSessionsForCurrentIC() {
    const icDigits = normalizeIC($('input-ic').value);
    if (!icDigits) return [];
    if (hasGasBackend() && state.remoteSessionsCache.length > 0) {
      return state.remoteSessionsCache
        .filter((s) => s.ic === icDigits)
        .sort((a, b) => b.createdAt - a.createdAt);
    }
    const all = loadSessions();
    return all.filter((s) => s.ic === icDigits).sort((a, b) => b.createdAt - a.createdAt);
  }

  function renderLast3Sessions() {
    const container = $('last-session-slots');
    container.innerHTML = '';
    const matching = getSessionsForCurrentIC().slice(0, 3);

    for (let i = 0; i < 3; i++) {
      const sess = matching[i];
      if (sess) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'session-pill filled';
        btn.textContent = new Date(sess.createdAt).toLocaleDateString('en-MY', {
          day: '2-digit',
          month: 'short',
          year: '2-digit'
        });
        btn.title = 'Click to view this session note';
        btn.addEventListener('click', () => {
          $('soap-output').value = sess.soapText;
          updateStatusAndCounts();
          showToast('Loaded session from ' + btn.textContent);
        });
        container.appendChild(btn);
      } else {
        const span = document.createElement('span');
        span.className = 'session-pill';
        span.textContent = 'Empty';
        container.appendChild(span);
      }
    }
  }

  async function saveCurrentSession() {
    const icDigits = normalizeIC($('input-ic').value);
    const name = $('input-name').value.trim();
    const soapText = $('soap-output').value.trim();

    if (!icDigits && !name) {
      showToast('Please enter Patient IC/MyKid or Patient Name before saving.');
      return;
    }
    if (!soapText) {
      showToast('Generate or write a SOAP note first before saving.');
      return;
    }

    const patientKey = icDigits || name.toUpperCase();
    const patients = loadPatients();
    patients[patientKey] = {
      ic: patientKey,
      name: name || 'Unnamed Patient',
      age: $('input-age').value.trim(),
      gender: $('input-gender').value,
      diagnosis: $('input-diagnosis').value.trim(),
      updatedAt: Date.now()
    };
    savePatients(patients);

    const grouped = SOAP.groupFindings(state.assessments, DATA.kkmComponents);
    const sessionObj = {
      id: 'sess_' + Date.now(),
      ic: patientKey,
      patientName: name || 'Unnamed Patient',
      age: $('input-age').value.trim(),
      gender: $('input-gender').value,
      diagnosis: $('input-diagnosis').value.trim(),
      therapist: state.selectedTherapist ? state.selectedTherapist.name : '',
      program: state.selectedProgram ? state.selectedProgram.name : 'School Readiness',
      sessionFocus: $('select-session-focus').value,
      observations: Array.from(state.observations),
      parentConcerns: Array.from(state.parentConcerns),
      assessments: JSON.parse(JSON.stringify(state.assessments)),
      stats: {
        documented: countDocumentedItems(),
        achieved: grouped.achieved.length,
        assist: grouped.assist.length,
        needs: grouped.needs.length
      },
      therapistNotes: $('input-therapist-notes').value.trim(),
      soapText: soapText,
      createdAt: Date.now()
    };

    const sessions = loadSessions();
    sessions.push(sessionObj);
    saveSessions(sessions);

    if (hasGasBackend()) {
      try {
        showToast('📌 Syncing to Google Sheets...');
        const res = await runGas('saveSessionRecord', sessionObj);
        if (res && Array.isArray(res.sessions)) {
          state.remoteSessionsCache = res.sessions;
        }
        renderLast3Sessions();
        showToast('📌 Saved & synced to Google Sheets!');
        return;
      } catch (err) {
        console.warn('GAS save fallback:', err);
      }
    }

    renderLast3Sessions();
    showToast('📌 Session saved & synced locally!');
  }

  // ---------- Generate SOAP ----------
  async function handleGenerateSOAP() {
    const btn = $('btn-generate-soap');
    btn.disabled = true;
    btn.textContent = '⏳ Generating Clinical OT SOAP Note...';

    const payload = {
      unitDisplay: state.config.unitName + ' (' + state.config.hospitalName + ')',
      patientName: $('input-name').value.trim(),
      ic: normalizeIC($('input-ic').value),
      age: $('input-age').value.trim(),
      gender: $('input-gender').value,
      diagnosis: $('input-diagnosis').value.trim(),
      therapist: state.selectedTherapist ? state.selectedTherapist.name : '',
      program: state.selectedProgram ? state.selectedProgram.name : 'School Readiness',
      sessionFocus: $('select-session-focus').value,
      observations: Array.from(state.observations),
      parentConcerns: Array.from(state.parentConcerns),
      assessments: state.assessments,
      therapistNotes: $('input-therapist-notes').value.trim(),
      components: DATA.kkmComponents
    };

    try {
      let note = '';
      if (state.config.geminiApiKey && state.config.geminiApiKey.trim()) {
        try {
          note = await SOAP.generateWithGemini(
            payload,
            state.config.geminiApiKey.trim(),
            state.config.geminiModel
          );
          showToast('✨ Clinical SOAP generated with Gemini AI!');
        } catch (apiErr) {
          console.warn('Gemini fallback triggered:', apiErr);
          note = SOAP.generateTemplateSOAP(payload);
          showToast('Gemini unavailable — generated via built-in clinical SOAP engine.');
        }
      } else if (hasGasBackend()) {
        try {
          const res = await runGas('generateGeminiSoapServer', SOAP.buildGeminiPrompt(payload));
          if (res && res.ok && res.text) {
            note = res.text;
            showToast('✨ Clinical SOAP generated with Gemini AI!');
          } else {
            note = SOAP.generateTemplateSOAP(payload);
            showToast('✨ Clinical OT SOAP note generated!');
          }
        } catch (gasErr) {
          console.warn('GAS Gemini fallback:', gasErr);
          note = SOAP.generateTemplateSOAP(payload);
          showToast('✨ Clinical OT SOAP note generated!');
        }
      } else {
        note = SOAP.generateTemplateSOAP(payload);
        showToast('✨ Clinical OT SOAP note generated!');
      }
      $('soap-output').value = note;
      updateStatusAndCounts();
    } finally {
      btn.disabled = false;
      btn.textContent = '✨ Generate AI Clinical SOAP ✨';
    }
  }

  // ---------- Compare & All Sessions Modals ----------
  function openCompareModal() {
    const icDigits = normalizeIC($('input-ic').value);
    const matches = getSessionsForCurrentIC();
    const body = $('modal-sessions-body');
    $('modal-sessions-title').textContent = '📊 Compare Sessions';

    if (!icDigits || matches.length === 0) {
      body.innerHTML = '<p style="font-size:13px; color:#64748b;">No previous saved sessions found for this Patient IC/MyKid to compare.</p>';
      $('modal-sessions').classList.remove('hidden');
      return;
    }

    const latest = matches[0];
    const currentGrouped = SOAP.groupFindings(state.assessments, DATA.kkmComponents);
    const currentDoc = countDocumentedItems();

    body.innerHTML =
      '<div class="compare-grid">' +
        '<div class="history-card">' +
          '<div class="history-head"><strong>Previous Saved (' + formatDate(latest.createdAt) + ')</strong></div>' +
          '<p style="font-size:12px; margin-bottom:8px;">Documented: <strong>' + (latest.stats ? latest.stats.documented : 0) + '/70</strong> | ' +
          'Achieved: <strong>' + (latest.stats ? latest.stats.achieved : 0) + '</strong> | ' +
          'Assist: <strong>' + (latest.stats ? latest.stats.assist : 0) + '</strong> | ' +
          'Needs Support: <strong>' + (latest.stats ? latest.stats.needs : 0) + '</strong></p>' +
          '<pre style="white-space:pre-wrap; font-family:inherit; font-size:11.5px; color:#334155;">' + escapeHtml(latest.soapText) + '</pre>' +
        '</div>' +
        '<div class="history-card">' +
          '<div class="history-head"><strong>Current Session (Draft)</strong></div>' +
          '<p style="font-size:12px; margin-bottom:8px;">Documented: <strong>' + currentDoc + '/70</strong> | ' +
          'Achieved: <strong>' + currentGrouped.achieved.length + '</strong> | ' +
          'Assist: <strong>' + currentGrouped.assist.length + '</strong> | ' +
          'Needs Support: <strong>' + currentGrouped.needs.length + '</strong></p>' +
          '<pre style="white-space:pre-wrap; font-family:inherit; font-size:11.5px; color:#334155;">' +
          escapeHtml($('soap-output').value.trim() || 'No draft SOAP note generated yet.') + '</pre>' +
        '</div>' +
      '</div>';

    $('modal-sessions').classList.remove('hidden');
  }

  function openAllSessionsModal() {
    const all = loadSessions().sort((a, b) => b.createdAt - a.createdAt);
    const icFilter = normalizeIC($('input-ic').value);
    const list = icFilter ? all.filter((s) => s.ic === icFilter) : all;

    $('modal-sessions-title').textContent = icFilter
      ? '📁 Sessions for IC: ' + icFilter + ' (' + list.length + ')'
      : '📁 All Saved Unit Sessions (' + list.length + ')';

    const body = $('modal-sessions-body');
    body.innerHTML = '';

    if (list.length === 0) {
      body.innerHTML = '<p style="font-size:13px; color:#64748b;">No saved sessions yet. Complete a session and click "Save & Sync".</p>';
      $('modal-sessions').classList.remove('hidden');
      return;
    }

    list.forEach((sess) => {
      const card = document.createElement('div');
      card.className = 'history-card';
      card.innerHTML =
        '<div class="history-head">' +
          '<div><strong>' + escapeHtml(sess.patientName) + '</strong> (' + escapeHtml(sess.ic) + ') • ' + formatDate(sess.createdAt) + '</div>' +
          '<div style="display:flex; gap:6px;">' +
            '<button type="button" class="btn-action btn-copy btn-load-sess">Load</button>' +
            '<button type="button" class="btn-action btn-clear btn-del-sess">Delete</button>' +
          '</div>' +
        '</div>' +
        '<div style="font-size:11.5px; color:#475569; margin-bottom:6px;">' +
          'Therapist: ' + escapeHtml(sess.therapist || '-') + ' | Focus: ' + escapeHtml(sess.sessionFocus || '-') +
          ' | KKM: ' + (sess.stats ? sess.stats.documented : 0) + '/70' +
        '</div>';

      card.querySelector('.btn-load-sess').addEventListener('click', () => {
        $('input-ic').value = sess.ic;
        fetchPatientByIC();
        $('soap-output').value = sess.soapText;
        $('input-therapist-notes').value = sess.therapistNotes || '';
        state.observations = new Set(sess.observations || []);
        state.parentConcerns = new Set(sess.parentConcerns || []);
        state.assessments = JSON.parse(JSON.stringify(sess.assessments || {}));
        renderChipGroup('obs-chips', DATA.clinicalObservations, state.observations);
        renderChipGroup('concern-chips', DATA.parentConcerns, state.parentConcerns);
        updateStatusAndCounts();
        $('modal-sessions').classList.add('hidden');
        showToast('Session loaded into editor.');
      });

      card.querySelector('.btn-del-sess').addEventListener('click', () => {
        const remaining = loadSessions().filter((x) => x.id !== sess.id);
        saveSessions(remaining);
        renderLast3Sessions();
        openAllSessionsModal();
        showToast('Session deleted.');
      });

      body.appendChild(card);
    });

    $('modal-sessions').classList.remove('hidden');
  }

  // ---------- Settings Modal ----------
  function openSettingsModal() {
    $('set-unit-name').value = state.config.unitName || '';
    $('set-hospital-name').value = state.config.hospitalName || '';
    $('set-therapists').value = state.config.therapists
      .map((t) => t.name + ' | ' + (t.role || 'Pediatric OT'))
      .join('\n');
    $('set-gemini-key').value = state.config.geminiApiKey || '';
    $('modal-settings').classList.remove('hidden');
  }

  function saveSettingsFromModal() {
    const unitName = $('set-unit-name').value.trim() || DATA.defaultConfig.unitName;
    const hospitalName = $('set-hospital-name').value.trim() || DATA.defaultConfig.hospitalName;
    const lines = $('set-therapists').value.split('\n').map((l) => l.trim()).filter(Boolean);
    const therapists = lines.map((line, idx) => {
      const parts = line.split('|').map((p) => p.trim());
      return {
        id: 't' + (idx + 1),
        name: parts[0] || 'Therapist ' + (idx + 1),
        role: parts[1] || 'Pediatric OT',
        avatar: '👩‍⚕️'
      };
    });

    saveConfig({
      ...state.config,
      unitName,
      hospitalName,
      therapists: therapists.length ? therapists : DATA.defaultConfig.therapists,
      geminiApiKey: $('set-gemini-key').value.trim()
    });

    renderTherapistScreen();
    applyUnitLabels();
    $('modal-settings').classList.add('hidden');
    showToast('⚙️ Settings saved!');
  }

  function exportBackup() {
    const dump = {
      exportedAt: new Date().toISOString(),
      config: state.config,
      patients: loadPatients(),
      sessions: loadSessions()
    };
    const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pediot-soap-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('📥 Backup exported.');
  }

  function importBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if (data.patients) savePatients({ ...loadPatients(), ...data.patients });
        if (Array.isArray(data.sessions)) {
          const existing = loadSessions();
          const ids = new Set(existing.map((s) => s.id));
          const merged = existing.concat(data.sessions.filter((s) => !ids.has(s.id)));
          saveSessions(merged);
        }
        renderLast3Sessions();
        showToast('📤 Backup imported successfully!');
      } catch (err) {
        showToast('Invalid JSON backup file.');
      }
    };
    reader.readAsText(file);
  }

  function formatDate(ts) {
    return new Date(ts).toLocaleDateString('en-MY', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ---------- Event Wiring ----------
  function bindEvents() {
    $('btn-change-therapist').addEventListener('click', () => showScreen('screen-therapist'));
    $('btn-switch-therapist').addEventListener('click', () => showScreen('screen-therapist'));
    $('btn-new-client').addEventListener('click', resetClientForm);
    $('btn-fetch-patient').addEventListener('click', fetchPatientByIC);
    $('input-ic').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        fetchPatientByIC();
      }
    });

    $('btn-generate-soap').addEventListener('click', handleGenerateSOAP);
    $('btn-save-sync').addEventListener('click', saveCurrentSession);
    async function copySoapToClipboard(triggerBtn) {
      const editor = $('soap-output');
      const text = editor.value.trim();
      if (!text) {
        showToast('Nothing to copy yet. Generate or write a SOAP note first.');
        return;
      }
      try {
        await navigator.clipboard.writeText(text);
      } catch (err) {
        editor.focus();
        editor.select();
        document.execCommand('copy');
      }

      if (triggerBtn) {
        const originalText = triggerBtn.dataset.originalLabel || triggerBtn.textContent;
        triggerBtn.dataset.originalLabel = originalText;
        triggerBtn.textContent = '✅ Copied! Ready to paste into CPRC';
        triggerBtn.classList.add('copied');
        clearTimeout(triggerBtn._copyTimer);
        triggerBtn._copyTimer = setTimeout(() => {
          triggerBtn.textContent = originalText;
          triggerBtn.classList.remove('copied');
        }, 2200);
      }
      showToast('📋 All SOAP note copied! Ready to paste into CPRC.');
    }

    $('btn-copy-soap').addEventListener('click', (e) => copySoapToClipboard(e.currentTarget));
    $('btn-copy-cprc').addEventListener('click', (e) => copySoapToClipboard(e.currentTarget));
    $('btn-print-soap').addEventListener('click', () => window.print());
    $('btn-clear-soap').addEventListener('click', () => {
      $('soap-output').value = '';
      updateStatusAndCounts();
    });
    $('soap-output').addEventListener('input', updateWordCount);

    $('btn-compare-sessions').addEventListener('click', openCompareModal);
    $('btn-view-all-sessions').addEventListener('click', openAllSessionsModal);

    // KKM modal actions
    $('btn-kkm-clear-comp').addEventListener('click', () => {
      const comp = DATA.kkmComponents.find((c) => c.id === state.activeKkmComponentId);
      if (!comp) return;
      delete state.assessments[comp.id];
      renderKkmModalBody(comp);
      updateStatusAndCounts();
    });
    $('btn-kkm-mark-achieved').addEventListener('click', () => {
      const comp = DATA.kkmComponents.find((c) => c.id === state.activeKkmComponentId);
      if (!comp) return;
      state.assessments[comp.id] = {};
      comp.items.forEach((_, idx) => {
        state.assessments[comp.id][idx] = 'achieved';
      });
      renderKkmModalBody(comp);
      updateStatusAndCounts();
    });

    // Settings
    $('btn-open-settings-login').addEventListener('click', openSettingsModal);
    $('btn-open-settings').addEventListener('click', openSettingsModal);
    $('btn-save-settings').addEventListener('click', saveSettingsFromModal);
    $('btn-export-data').addEventListener('click', exportBackup);
    $('input-import-data').addEventListener('change', (e) => {
      importBackup(e.target.files[0]);
      e.target.value = '';
    });

    // Modal close buttons & backdrop click
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $(btn.getAttribute('data-close-modal')).classList.add('hidden');
      });
    });
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.add('hidden');
      });
    });
  }

  // ---------- Boot ----------
  renderTherapistScreen();
  initWorkspaceControls();
  bindEvents();
  updateStatusAndCounts();
})();
