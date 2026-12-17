/**
 * PediOT SOAP AI — Google Apps Script Backend (Code.gs)
 * Bind this script to a Google Sheet (Extensions -> Apps Script).
 * Optional: Add Script Property GEMINI_API_KEY for server-side Gemini AI generation.
 */

const SHEET_PATIENTS = 'Patients';
const SHEET_SESSIONS = 'Sessions';

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('PediOT SOAP AI — Paediatric Occupational Therapy')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function ensureSheets_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let pSheet = ss.getSheetByName(SHEET_PATIENTS);
  if (!pSheet) {
    pSheet = ss.insertSheet(SHEET_PATIENTS);
    pSheet.appendRow(['IC', 'FullName', 'Age', 'Gender', 'Diagnosis', 'UpdatedAt']);
  }
  let sSheet = ss.getSheetByName(SHEET_SESSIONS);
  if (!sSheet) {
    sSheet = ss.insertSheet(SHEET_SESSIONS);
    sSheet.appendRow([
      'SessionID',
      'IC',
      'PatientName',
      'Therapist',
      'Program',
      'SessionFocus',
      'ObservationsJSON',
      'ParentConcernsJSON',
      'AssessmentsJSON',
      'StatsJSON',
      'TherapistNotes',
      'SOAPText',
      'CreatedAt'
    ]);
  }
  return { pSheet, sSheet };
}

function fetchPatientAndSessions(icDigits) {
  const cleanIC = String(icDigits || '').replace(/\D/g, '');
  if (!cleanIC) return { patient: null, sessions: [] };

  const { pSheet, sSheet } = ensureSheets_();
  const pRows = pSheet.getDataRange().getValues();
  let patient = null;

  for (let i = 1; i < pRows.length; i++) {
    if (String(pRows[i][0]).replace(/\D/g, '') === cleanIC) {
      patient = {
        ic: cleanIC,
        name: pRows[i][1] || '',
        age: pRows[i][2] || '',
        gender: pRows[i][3] || '',
        diagnosis: pRows[i][4] || ''
      };
      break;
    }
  }

  const sRows = sSheet.getDataRange().getValues();
  const sessions = [];
  for (let j = 1; j < sRows.length; j++) {
    if (String(sRows[j][1]).replace(/\D/g, '') === cleanIC) {
      sessions.push({
        id: sRows[j][0],
        ic: cleanIC,
        patientName: sRows[j][2],
        therapist: sRows[j][3],
        program: sRows[j][4],
        sessionFocus: sRows[j][5],
        observations: safeParse_(sRows[j][6], []),
        parentConcerns: safeParse_(sRows[j][7], []),
        assessments: safeParse_(sRows[j][8], {}),
        stats: safeParse_(sRows[j][9], { documented: 0, achieved: 0, assist: 0, needs: 0 }),
        therapistNotes: sRows[j][10] || '',
        soapText: sRows[j][11] || '',
        createdAt: Number(sRows[j][12]) || Date.now()
      });
    }
  }

  sessions.sort(function (a, b) { return b.createdAt - a.createdAt; });
  return { patient: patient, sessions: sessions };
}

function saveSessionRecord(payload) {
  const { pSheet, sSheet } = ensureSheets_();
  const cleanIC = String(payload.ic || '').replace(/\D/g, '') || String(payload.patientName || 'UNKNOWN').toUpperCase();
  const nowTs = Date.now();

  const pRows = pSheet.getDataRange().getValues();
  let foundRow = -1;
  for (let i = 1; i < pRows.length; i++) {
    if (String(pRows[i][0]).replace(/\D/g, '') === cleanIC) {
      foundRow = i + 1;
      break;
    }
  }

  const pValues = [cleanIC, payload.patientName || '', payload.age || '', payload.gender || '', payload.diagnosis || '', new Date(nowTs).toISOString()];
  if (foundRow > 0) {
    pSheet.getRange(foundRow, 1, 1, pValues.length).setValues([pValues]);
  } else {
    pSheet.appendRow(pValues);
  }

  const sessionId = 'sess_' + nowTs;
  sSheet.appendRow([
    sessionId,
    cleanIC,
    payload.patientName || '',
    payload.therapist || '',
    payload.program || 'School Readiness',
    payload.sessionFocus || '',
    JSON.stringify(payload.observations || []),
    JSON.stringify(payload.parentConcerns || []),
    JSON.stringify(payload.assessments || {}),
    JSON.stringify(payload.stats || {}),
    payload.therapistNotes || '',
    payload.soapText || '',
    nowTs
  ]);

  return fetchPatientAndSessions(cleanIC);
}

function generateGeminiSoapServer(promptText) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!apiKey) {
    return { ok: false, reason: 'NO_KEY' };
  }

  const model = PropertiesService.getScriptProperties().getProperty('GEMINI_MODEL') || 'gemini-2.5-flash';
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(apiKey);

  const res = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    muteHttpExceptions: true,
    payload: JSON.stringify({
      contents: [{ parts: [{ text: promptText }] }],
      generationConfig: { temperature: 0.35 }
    })
  });

  if (res.getResponseCode() !== 200) {
    return { ok: false, reason: 'HTTP_' + res.getResponseCode() };
  }

  const json = JSON.parse(res.getContentText());
  const text = json && json.candidates && json.candidates[0] &&
    json.candidates[0].content && json.candidates[0].content.parts
    ? json.candidates[0].content.parts.map(function (p) { return p.text || ''; }).join('')
    : '';

  if (!text) return { ok: false, reason: 'EMPTY' };
  return { ok: true, text: text.trim() };
}

function safeParse_(str, fallback) {
  try {
    return str ? JSON.parse(str) : fallback;
  } catch (e) {
    return fallback;
  }
}
