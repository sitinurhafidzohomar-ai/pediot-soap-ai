/**
 * PediOT SOAP AI — OTPF-4 Clinical SOAP Note Generator
 * Structured according to the AOTA Occupational Therapy Practice Framework:
 * Domain and Process (4th Edition / OTPF-4) using occupational therapy terminology.
 * Supports both Google Gemini API and a built-in offline OTPF-4 Clinical Engine.
 */

window.SOAP_ENGINE = (function () {
  const OTPF_DOMAIN_MAP = {
    gross_motor: {
      otpfDomain: 'Performance Skills — Motor Skills (Gross Mobility, Coordinates & Bilateral Integration)',
      shortLabel: 'Motor Skills (Gross Motor & Mobility)'
    },
    postural_balance: {
      otpfDomain: 'Client Factors — Neuromusculoskeletal Functions & Motor Skills (Aligns & Stabilizes)',
      shortLabel: 'Postural Stability & Equilibrium'
    },
    fine_motor: {
      otpfDomain: 'Performance Skills — Motor Skills (Manipulates, Grips, Calibrates & Tool/Graphomotor Use)',
      shortLabel: 'Fine Motor & Graphomotor Skills'
    },
    sensory_integration: {
      otpfDomain: 'Client Factors — Sensory Functions & Modulation (Tactile, Vestibular, Proprioceptive & Visual)',
      shortLabel: 'Sensory Processing & Arousal Modulation'
    },
    adl: {
      otpfDomain: 'Occupations — Activities of Daily Living (ADLs) & School Routine Participation',
      shortLabel: 'ADLs & Self-Care Independence'
    },
    cognitive: {
      otpfDomain: 'Performance Skills — Process Skills (Attends, Sequences, Organizes) & Mental Functions',
      shortLabel: 'Process & Cognitive-Perceptual Skills'
    },
    behaviour: {
      otpfDomain: 'Performance Skills — Social Interaction Skills & Performance Patterns (Routines/Self-Regulation)',
      shortLabel: 'Social Interaction & Self-Regulation'
    }
  };

  function mapConcernsToOccupations(parentConcerns) {
    const areas = new Set();
    parentConcerns.forEach((c) => {
      if (c === 'Handwriting difficulties' || c === 'Learning difficulties' || c === 'Difficulty following instructions') {
        areas.add('Education (academic & pre-writing participation)');
      }
      if (c === 'Dependent in self-care') {
        areas.add('Activities of Daily Living (ADLs)');
      }
      if (c === 'Poor social interaction' || c === 'Behavioural difficulties') {
        areas.add('Social Participation & Play');
      }
      if (c === 'Poor attention span' || c === 'Sensory difficulties') {
        areas.add('Task Engagement & Sensory Regulation across daily routines');
      }
    });
    return Array.from(areas);
  }

  function groupFindings(assessments, components) {
    const achieved = [];
    const assist = [];
    const needs = [];
    const summaryByComponent = [];

    components.forEach((comp) => {
      const compMap = assessments[comp.id] || {};
      const compAchieved = [];
      const compAssist = [];
      const compNeeds = [];
      const otpfInfo = OTPF_DOMAIN_MAP[comp.id] || {
        otpfDomain: comp.title,
        shortLabel: comp.title
      };

      comp.items.forEach((label, idx) => {
        const status = compMap[idx];
        if (!status) return;
        if (status === 'achieved') {
          achieved.push({ comp: comp.title, otpf: otpfInfo.shortLabel, label });
          compAchieved.push(label);
        } else if (status === 'assist') {
          assist.push({ comp: comp.title, otpf: otpfInfo.shortLabel, label });
          compAssist.push(label);
        } else if (status === 'needs') {
          needs.push({ comp: comp.title, otpf: otpfInfo.shortLabel, label });
          compNeeds.push(label);
        }
      });

      const totalAssessed = compAchieved.length + compAssist.length + compNeeds.length;
      if (totalAssessed > 0) {
        summaryByComponent.push({
          id: comp.id,
          title: comp.title,
          otpfDomain: otpfInfo.otpfDomain,
          shortLabel: otpfInfo.shortLabel,
          totalItems: comp.items.length,
          totalAssessed,
          achieved: compAchieved,
          assist: compAssist,
          needs: compNeeds
        });
      }
    });

    return { achieved, assist, needs, summaryByComponent };
  }

  function buildOtpfInterventions(summaryByComponent, parentConcerns, observations) {
    const establishRestore = [];
    const modifyAdapt = [];
    const educateTrain = [];

    const gapIds = new Set(
      summaryByComponent
        .filter((c) => c.assist.length > 0 || c.needs.length > 0)
        .map((c) => c.id)
    );

    if (gapIds.has('gross_motor') || gapIds.has('postural_balance')) {
      establishRestore.push(
        'Establish/Restore — Neuromusculoskeletal & Motor Skills: Core stabilization, proximal shoulder/trunk endurance, bilateral integration, and dynamic equilibrium tasks (e.g., prone extension, therapy-ball play, obstacle courses) to support upright seated posture during table-top occupations.'
      );
      modifyAdapt.push(
        'Modify/Adapt — Context & Ergonomics: Ensure optimal 90-90-90 seating ergonomics (foot support and appropriate desk height) to stabilize posture during classroom-simulated tasks.'
      );
    }

    if (gapIds.has('fine_motor')) {
      establishRestore.push(
        'Establish/Restore — Fine Motor & Praxis: Graded in-hand manipulation (translation, shift, rotation), palmar arch strengthening, bilateral tool use (scissor grading), and dynamic tripod grasp facilitation through purposeful play and pre-writing/graphomotor occupations.'
      );
      modifyAdapt.push(
        'Modify/Adapt — Activity Demands & Tools: Provide angled writing surfaces, adaptive pencil grips, or thick-shafted writing tools as needed to reduce hand fatigue and enhance motor precision.'
      );
    }

    if (gapIds.has('sensory_integration')) {
      establishRestore.push(
        'Establish/Restore — Sensory Processing & Modulation: Preparatory proprioceptive/heavy-work input, graded tactile desensitization, and vestibular regulation activities to facilitate an optimal calm-alert state prior to cognitive/educational occupations.'
      );
      modifyAdapt.push(
        'Modify/Adapt — Sensory Environment: Incorporate structured movement breaks and minimize extraneous auditory/visual distractions within the therapy and classroom context.'
      );
    }

    if (gapIds.has('adl')) {
      establishRestore.push(
        'Establish/Restore — ADL Occupation-Based Training: Task-specific practice of self-care and school-routine ADLs (donning/doffing uniforms, fastener manipulation, mealtime container opening, toileting, and school-bag organization) using backward/forward chaining and graded cueing.'
      );
      modifyAdapt.push(
        'Modify/Adapt — Performance Patterns: Introduce visual task-sequence schedules to embed consistent self-care habits and morning/school routines.'
      );
    }

    if (gapIds.has('cognitive')) {
      establishRestore.push(
        'Establish/Restore — Process Skills: Structured cognitive-perceptual and executive-function occupations targeting sustained attention, multi-step sequencing (heeds/initiates/sequences), visual discrimination, and problem-solving.'
      );
    }

    if (
      gapIds.has('behaviour') ||
      observations.includes('Difficulty with transitions') ||
      observations.includes('Poor frustration tolerance') ||
      observations.includes('Required frequent redirection')
    ) {
      modifyAdapt.push(
        'Modify/Adapt — Behavioural & Transition Supports: Utilize visual timers, First-Then boards, clear task boundaries, and graded activity demands to support emotional self-regulation, task completion, and smoother occupational transitions.'
      );
    }

    if (parentConcerns.length > 0 && !parentConcerns.includes('No new concerns reported')) {
      educateTrain.push(
        'Educate/Train — Caregiver Coaching: Collaborative caregiver consultation to generalize therapeutic strategies into home habits and routines, specifically addressing ' +
        parentConcerns.join(', ') + '.'
      );
    } else {
      educateTrain.push(
        'Educate/Train — Caregiver Consultation: Reinforce home program carryover embedding motor, sensory, and self-care opportunities within natural family routines.'
      );
    }

    if (establishRestore.length === 0 && modifyAdapt.length === 0) {
      establishRestore.push(
        'Create/Promote & Maintain — School Readiness Consolidation: Engage client in graded purposeful play, peer/turn-taking occupations, and classroom-simulated routines to consolidate role competence.'
      );
    }

    return { establishRestore, modifyAdapt, educateTrain };
  }

  function toEnglishUnitDisplay(unitDisplay) {
    return String(unitDisplay || 'Pediatric Occupational Therapy Unit')
      .replace(/Unit Terapi Cara Kerja/gi, 'Pediatric Occupational Therapy Unit')
      .replace(/Hospital Daerah \/ Klinik Kesihatan/gi, 'District Hospital / Health Clinic')
      .replace(/Klinik Kesihatan/gi, 'Health Clinic');
  }

  function generateTemplateSOAP(payload) {
    const {
      unitDisplay,
      patientName,
      ic,
      age,
      gender,
      diagnosis,
      therapist,
      program,
      sessionFocus,
      observations,
      parentConcerns,
      assessments,
      therapistNotes,
      components
    } = payload;

    const englishUnit = toEnglishUnitDisplay(unitDisplay);

    const today = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });

    const grouped = groupFindings(assessments, components);
    const totalDocumented = grouped.achieved.length + grouped.assist.length + grouped.needs.length;
    const impactedOccupations = mapConcernsToOccupations(parentConcerns);

    const lines = [];
    lines.push('OCCUPATIONAL THERAPY CLINICAL SOAP NOTE (OTPF-4 FRAMEWORK)');
    lines.push(englishUnit.toUpperCase());
    lines.push('====================================================================');
    lines.push('Date: ' + today + ' | Occupational Therapist: ' + (therapist || '-') + ' | Program: ' + (program || 'School Readiness'));
    lines.push('Client: ' + (patientName || 'Not specified') + (ic ? ' (IC/MyKid: ' + ic + ')' : ''));
    lines.push('Age / Gender: ' + (age || '-') + ' / ' + (gender || '-') + ' | Diagnosis / Condition: ' + (diagnosis || 'Not specified'));
    lines.push('Session Focus: ' + (sessionFocus || 'School Readiness Intervention'));
    lines.push('');

    // S - SUBJECTIVE (Occupational Profile)
    lines.push('S - SUBJECTIVE (OCCUPATIONAL PROFILE & CAREGIVER REPORT)');
    lines.push(
      '- Occupational Role & Context: Paediatric client preparing for preschool/primary school transition (' +
      (program || 'School Readiness') + ' module)' +
      (observations.includes('Accompanied by caregiver') ? ', attended session accompanied by caregiver.' : '.')
    );
    if (parentConcerns.length > 0) {
      if (parentConcerns.includes('No new concerns reported') && parentConcerns.length === 1) {
        lines.push('- Caregiver Report: Caregiver reported no new occupational performance concerns since the previous session.');
      } else {
        lines.push('- Caregiver-Identified Occupational Barriers: ' + parentConcerns.join('; ') + '.');
        if (impactedOccupations.length > 0) {
          lines.push('- Affected Areas of Occupation: Reported difficulties primarily impact ' + impactedOccupations.join(', ') + '.');
        }
      }
    } else {
      lines.push('- Caregiver Report: No formal caregiver concern checklist recorded for this session.');
    }
    if (therapistNotes && therapistNotes.trim()) {
      lines.push('- Caregiver Input & Session Context: ' + therapistNotes.trim());
    }
    lines.push('');

    // O - OBJECTIVE (Analysis of Occupational Performance)
    lines.push('O - OBJECTIVE (ANALYSIS OF OCCUPATIONAL PERFORMANCE)');
    if (observations.length > 0) {
      lines.push('- Performance Context & Behavioural Observation: During structured therapeutic occupations, client demonstrated: ' + observations.join(', ') + '.');
    } else {
      lines.push('- Performance Context & Behavioural Observation: Observed during structured occupational therapy tasks targeting school readiness.');
    }

    if (totalDocumented > 0) {
      lines.push('- KKM School Readiness Assessment Mapped to OTPF-4 Domains (' + totalDocumented + '/70 items assessed):');
      grouped.summaryByComponent.forEach((comp) => {
        lines.push('  * ' + comp.otpfDomain + ' [' + comp.title + ' — ' + comp.totalAssessed + '/' + comp.totalItems + ' assessed]:');
        if (comp.achieved.length > 0) {
          lines.push('    - Independent / Competent: ' + comp.achieved.join('; ') + '.');
        }
        if (comp.assist.length > 0) {
          lines.push('    - Emerging / Requires Cueing or Grading: ' + comp.assist.join('; ') + '.');
        }
        if (comp.needs.length > 0) {
          lines.push('    - Dependent / Maximal Support Required: ' + comp.needs.join('; ') + '.');
        }
      });
    } else {
      lines.push('- KKM School Readiness Assessment: No specific checklist items documented for this session.');
    }
    lines.push('');

    // A - ASSESSMENT (Occupational Synthesis & Clinical Reasoning)
    lines.push('A - ASSESSMENT (OCCUPATIONAL SYNTHESIS & CLINICAL REASONING)');
    const strengthLabels = grouped.summaryByComponent
      .filter((c) => c.achieved.length > 0)
      .map((c) => c.shortLabel);
    const barrierLabels = grouped.summaryByComponent
      .filter((c) => c.assist.length > 0 || c.needs.length > 0)
      .map((c) => c.shortLabel);

    if (totalDocumented > 0) {
      lines.push(
        '- Occupational Performance Profile: Across ' + totalDocumented + ' evaluated KKM School Readiness items, client performed ' +
        grouped.achieved.length + ' independently, required verbal/physical cueing or task grading in ' + grouped.assist.length +
        ', and required maximal assistance in ' + grouped.needs.length + '.'
      );
    }
    if (strengthLabels.length > 0) {
      lines.push('- Occupational Strengths & Foundations: Relative competence observed in ' + strengthLabels.join(', ') + ', which serves as a therapeutic asset to scaffold emerging skills.');
    }
    if (barrierLabels.length > 0) {
      lines.push(
        '- Clinical Reasoning (Performance Skills & Client Factors): Deficits in ' + barrierLabels.join(', ') +
        ' restrict consistent occupational performance in Education (classroom readiness, tool/graphomotor use, task sequencing), ADLs (self-care & school routine independence), and Social Participation.'
      );
    } else if (totalDocumented === 0) {
      lines.push('- Clinical Reasoning: Client continues to require structured occupational therapy intervention to support foundational client factors, performance skills, and student role competence.');
    }

    const regObs = observations.filter((o) =>
      ['Easily distracted', 'Required frequent redirection', 'Poor frustration tolerance', 'Difficulty with transitions', 'Fatigued easily'].includes(o)
    );
    if (regObs.length > 0) {
      lines.push(
        '- Performance Patterns & Regulation Demands: Observed self-regulation/endurance factors (' + regObs.join(', ') +
        ') reduce sustained occupational engagement and consistency of skill execution across structured routines.'
      );
    }
    lines.push('');

    // P - PLAN (OTPF-4 Intervention Plan & Outcomes)
    lines.push('P - PLAN (OTPF-4 INTERVENTION APPROACH, GOALS & OUTCOMES)');
    lines.push('1. Occupational Performance Goals:');
    if (barrierLabels.length > 0) {
      lines.push('   - Enhance occupational participation, task independence, and student role competence across ' + barrierLabels.join(', ') + ' within structured school-simulated occupations.');
    } else {
      lines.push('   - Consolidate age-appropriate occupational performance across Education, ADLs, Play, and Social Participation for smooth school transition.');
    }

    lines.push('2. Intervention Approaches & Types (OTPF-4):');
    const interventions = buildOtpfInterventions(grouped.summaryByComponent, parentConcerns, observations);
    interventions.establishRestore.forEach((item) => lines.push('   - ' + item));
    interventions.modifyAdapt.forEach((item) => lines.push('   - ' + item));
    interventions.educateTrain.forEach((item) => lines.push('   - ' + item));

    lines.push('3. Targeted Outcomes & Follow-Up:');
    lines.push('   - Expected Outcomes: Improved occupational performance, greater self-care/classroom autonomy, and strengthened caregiver capacity to support daily routines.');
    lines.push('   - Follow-Up: Continue paediatric OT intervention at ' + englishUnit + '; re-evaluate documented KKM School Readiness & OTPF-4 performance indicators next session.');

    return lines.join('\n');
  }

  function buildGeminiPrompt(payload) {
    const grouped = groupFindings(payload.assessments, payload.components);
    const englishUnit = toEnglishUnitDisplay(payload.unitDisplay);
    return [
      'You are an experienced Ministry of Health Malaysia (KKM) Paediatric Occupational Therapist.',
      'Write a concise, clinically sound, hospital-ready Occupational Therapy SOAP Note strictly grounded in the AOTA Occupational Therapy Practice Framework: Domain and Process (4th Edition / OTPF-4) and using accurate occupational therapy terminology.',
      'IMPORTANT LANGUAGE REQUIREMENT: Write the ENTIRE SOAP note 100% in professional clinical English only. Do NOT include any Bahasa Melayu words; if any input field (unit name, caregiver report, or therapist notes) contains Bahasa Melayu, translate it accurately into standard English clinical occupational therapy terminology.',
      'Explicitly incorporate relevant OTPF-4 concepts where supported by the data: Occupational Profile, Areas of Occupation (ADLs, Education, Play, Social Participation), Client Factors (Sensory Functions, Neuromusculoskeletal/Postural Functions, Mental Functions), Performance Skills (Motor Skills, Process Skills, Social Interaction Skills), Performance Patterns (Habits, Routines, Student Role), Contexts, and Intervention Approaches (Establish/Restore, Modify/Adapt, Create/Promote, Educate/Train).',
      'Do NOT invent assessment results that were not provided.',
      '',
      '=== CLIENT & SESSION ===',
      'Unit: ' + englishUnit,
      'Client Name: ' + (payload.patientName || 'Not specified'),
      'IC/MyKid: ' + (payload.ic || 'Not specified'),
      'Age: ' + (payload.age || 'Not specified') + ' | Gender: ' + (payload.gender || 'Not specified'),
      'Diagnosis / Condition: ' + (payload.diagnosis || 'Not specified'),
      'Occupational Therapist: ' + (payload.therapist || 'Not specified') + ' | Program: ' + (payload.program || 'School Readiness'),
      'Session Focus: ' + (payload.sessionFocus || 'School Readiness Intervention'),
      '',
      '=== CLINICAL OBSERVATIONS ===',
      payload.observations.length ? payload.observations.join(', ') : 'None selected',
      '',
      '=== CAREGIVER / PARENT CONCERNS ===',
      payload.parentConcerns.length ? payload.parentConcerns.join(', ') : 'None reported',
      '',
      '=== KKM SCHOOL READINESS ASSESSMENT (WITH OTPF-4 MAPPING) ===',
      JSON.stringify(grouped.summaryByComponent, null, 2),
      '',
      '=== THERAPIST NOTES ===',
      payload.therapistNotes || 'None',
      '',
      'Format clearly with sections:',
      'S - SUBJECTIVE (OCCUPATIONAL PROFILE & CAREGIVER REPORT)',
      'O - OBJECTIVE (ANALYSIS OF OCCUPATIONAL PERFORMANCE)',
      'A - ASSESSMENT (OCCUPATIONAL SYNTHESIS & CLINICAL REASONING)',
      'P - PLAN (OTPF-4 INTERVENTION APPROACH, GOALS & OUTCOMES)'
    ].join('\n');
  }

  async function generateWithGemini(payload, apiKey, model) {
    const structuredPrompt = buildGeminiPrompt(payload);

    const chosenModel = model || 'gemini-2.5-flash';
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
      encodeURIComponent(chosenModel) + ':generateContent?key=' + encodeURIComponent(apiKey);

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: structuredPrompt }] }],
        generationConfig: { temperature: 0.35 }
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error('Gemini API error (' + response.status + '): ' + errText);
    }

    const data = await response.json();
    const text = data &&
      data.candidates &&
      data.candidates[0] &&
      data.candidates[0].content &&
      data.candidates[0].content.parts &&
      data.candidates[0].content.parts.map((p) => p.text || '').join('');

    if (!text) {
      throw new Error('Empty response from Gemini API');
    }
    return text.trim();
  }

  return {
    groupFindings,
    buildGeminiPrompt,
    generateTemplateSOAP,
    generateWithGemini
  };
})();
