/**
 * PediOT SOAP AI — Clinical SOAP Note Generator
 * Supports both Google Gemini API (when configured) and a built-in
 * offline Paediatric OT Clinical Reasoning Engine (no API key required).
 */

window.SOAP_ENGINE = (function () {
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

      comp.items.forEach((label, idx) => {
        const status = compMap[idx];
        if (!status) return;
        if (status === 'achieved') {
          achieved.push({ comp: comp.title, label });
          compAchieved.push(label);
        } else if (status === 'assist') {
          assist.push({ comp: comp.title, label });
          compAssist.push(label);
        } else if (status === 'needs') {
          needs.push({ comp: comp.title, label });
          compNeeds.push(label);
        }
      });

      const totalAssessed = compAchieved.length + compAssist.length + compNeeds.length;
      if (totalAssessed > 0) {
        summaryByComponent.push({
          title: comp.title,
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

  function buildInterventionSuggestions(summaryByComponent, parentConcerns, observations) {
    const plans = [];
    const compTitlesWithGaps = summaryByComponent
      .filter((c) => c.assist.length > 0 || c.needs.length > 0)
      .map((c) => c.title);

    if (compTitlesWithGaps.some((t) => t.includes('Gross Motor') || t.includes('Postural'))) {
      plans.push('Core strengthening, postural endurance, and dynamic balance activities (e.g., animal walks, therapy ball tasks, single-leg stance games) to support upright seated tolerance.');
    }
    if (compTitlesWithGaps.some((t) => t.includes('Fine Motor'))) {
      plans.push('In-hand manipulation, bilateral coordination, scissor-skills grading, and tripod grasp facilitation using multisensory pre-writing/handwriting tasks.');
    }
    if (compTitlesWithGaps.some((t) => t.includes('Sensory'))) {
      plans.push('Sensory modulation and regulation strategies (proprioceptive warm-up, structured sensory breaks, graded tactile exposure) prior to tabletop work.');
    }
    if (compTitlesWithGaps.some((t) => t.includes('Activities of Daily Living'))) {
      plans.push('Task-specific ADL training using backward/forward chaining and visual schedules for dressing, fasteners, container opening, and school hygiene routines.');
    }
    if (compTitlesWithGaps.some((t) => t.includes('Cognitive'))) {
      plans.push('Structured tabletop cognitive tasks targeting sustained attention, 2-3 step sequencing, matching/sorting, and visual-perceptual problem-solving.');
    }
    if (compTitlesWithGaps.some((t) => t.includes('Behaviour')) || observations.includes('Difficulty with transitions') || observations.includes('Poor frustration tolerance')) {
      plans.push('Positive behaviour support using visual timers, first-then boards, clear expectations, and graded task demands to build frustration tolerance and smooth transitions.');
    }

    if (parentConcerns.length > 0 && !parentConcerns.includes('No new concerns reported')) {
      plans.push('Caregiver coaching and home program carryover addressing reported concerns (' + parentConcerns.join(', ') + ').');
    }

    if (plans.length === 0) {
      plans.push('Continue graded school readiness consolidation activities and periodic functional monitoring.');
    }
    return plans;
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

    const today = new Date().toLocaleDateString('en-MY', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });

    const grouped = groupFindings(assessments, components);
    const totalDocumented = grouped.achieved.length + grouped.assist.length + grouped.needs.length;

    const lines = [];
    lines.push('OCCUPATIONAL THERAPY CLINICAL SOAP NOTE (' + unitDisplay.toUpperCase() + ')');
    lines.push('====================================================================');
    lines.push('Date: ' + today + ' | Therapist: ' + (therapist || '-') + ' | Program: ' + (program || 'School Readiness'));
    lines.push('Patient: ' + (patientName || 'Not specified') + (ic ? ' (IC/MyKid: ' + ic + ')' : ''));
    lines.push('Age / Gender: ' + (age || '-') + ' / ' + (gender || '-') + ' | Diagnosis: ' + (diagnosis || 'Not specified'));
    lines.push('Session Focus: ' + (sessionFocus || 'School Readiness Intervention'));
    lines.push('');

    // S - SUBJECTIVE
    lines.push('S - SUBJECTIVE');
    if (parentConcerns.length > 0) {
      if (parentConcerns.includes('No new concerns reported') && parentConcerns.length === 1) {
        lines.push('- Caregiver reported no new functional concerns since the previous session.');
      } else {
        lines.push('- Caregiver / Parent Concerns: ' + parentConcerns.join('; ') + '.');
      }
    } else {
      lines.push('- Caregiver report: Not formally obtained / no additional concerns documented.');
    }
    if (observations.includes('Accompanied by caregiver')) {
      lines.push('- Patient attended session accompanied by caregiver.');
    }
    if (therapistNotes && therapistNotes.trim()) {
      lines.push('- Session Context & Caregiver Input: ' + therapistNotes.trim());
    }
    lines.push('');

    // O - OBJECTIVE
    lines.push('O - OBJECTIVE');
    if (observations.length > 0) {
      lines.push('- General Clinical Observations: ' + observations.join(', ') + '.');
    } else {
      lines.push('- General Clinical Observations: Observed during structured paediatric OT session.');
    }

    if (totalDocumented > 0) {
      lines.push('- KKM School Readiness Assessment (' + totalDocumented + '/70 items documented):');
      grouped.summaryByComponent.forEach((comp) => {
        lines.push('  * ' + comp.title + ' (' + comp.totalAssessed + '/' + comp.totalItems + ' assessed):');
        if (comp.achieved.length > 0) {
          lines.push('    - Achieved / Independent: ' + comp.achieved.join('; ') + '.');
        }
        if (comp.assist.length > 0) {
          lines.push('    - Emerging / With Assistance: ' + comp.assist.join('; ') + '.');
        }
        if (comp.needs.length > 0) {
          lines.push('    - Needs Support / Dependent: ' + comp.needs.join('; ') + '.');
        }
      });
    } else {
      lines.push('- KKM School Readiness Assessment: No specific checklist items selected for this session.');
    }
    lines.push('');

    // A - ASSESSMENT & CLINICAL REASONING
    lines.push('A - ASSESSMENT & CLINICAL REASONING');
    const strengthAreas = grouped.summaryByComponent
      .filter((c) => c.achieved.length > 0)
      .map((c) => c.title.replace(/^\d+\.\s*/, ''));
    const gapAreas = grouped.summaryByComponent
      .filter((c) => c.assist.length > 0 || c.needs.length > 0)
      .map((c) => c.title.replace(/^\d+\.\s*/, ''));

    if (totalDocumented > 0) {
      lines.push(
        '- Summary Profile: Out of ' + totalDocumented + ' assessed KKM School Readiness items, patient achieved ' +
        grouped.achieved.length + ' independently, required assistance/prompting in ' + grouped.assist.length +
        ', and demonstrated significant support needs in ' + grouped.needs.length + '.'
      );
    }
    if (strengthAreas.length > 0) {
      lines.push('- Functional Strengths: Relative competency noted in ' + strengthAreas.join(', ') + '.');
    }
    if (gapAreas.length > 0) {
      lines.push(
        '- Performance Barriers: Functional limitations in ' + gapAreas.join(', ') +
        ' currently impact classroom readiness, task participation, and age-appropriate independence.'
      );
    } else if (totalDocumented === 0) {
      lines.push('- Clinical Impression: Patient demonstrates ongoing need for structured paediatric occupational therapy targeting foundational school readiness skills.');
    }

    if (observations.some((o) => ['Easily distracted', 'Required frequent redirection', 'Poor frustration tolerance', 'Difficulty with transitions'].includes(o))) {
      lines.push('- Participation Factors: Behavioural/attentional regulation demands (' +
        observations.filter((o) => ['Easily distracted', 'Required frequent redirection', 'Poor frustration tolerance', 'Difficulty with transitions', 'Fatigued easily'].includes(o)).join(', ') +
        ') influence task endurance and consistency of skill execution.');
    }
    lines.push('');

    // P - PLAN
    lines.push('P - PLAN (THERAPY AIMS & INTERVENTION)');
    lines.push('1. Therapy Aims:');
    if (gapAreas.length > 0) {
      lines.push('   - Improve functional independence and skill consistency across ' + gapAreas.join(', ') + ' within structured preschool/school-simulated tasks.');
    } else {
      lines.push('   - Consolidate foundational motor, sensory, cognitive, and self-care readiness skills for school transition.');
    }
    lines.push('2. Intervention Strategies:');
    const suggestions = buildInterventionSuggestions(grouped.summaryByComponent, parentConcerns, observations);
    suggestions.forEach((s) => {
      lines.push('   - ' + s);
    });
    lines.push('3. Follow-up & Home Program:');
    lines.push('   - Caregiver briefed on home practice routines and environmental structuring.');
    lines.push('   - Continue OT follow-up at ' + unitDisplay + '; review progress on documented KKM readiness targets in next session.');

    return lines.join('\n');
  }

  function buildGeminiPrompt(payload) {
    const grouped = groupFindings(payload.assessments, payload.components);
    return [
      'You are an experienced Malaysian Ministry of Health (KKM) Paediatric Occupational Therapist.',
      'Write a concise, clinically sound, hospital-ready Occupational Therapy SOAP Note in professional English.',
      'Do NOT invent assessment results that were not provided.',
      '',
      '=== CLIENT & SESSION ===',
      'Unit: ' + payload.unitDisplay,
      'Patient Name: ' + (payload.patientName || 'Not specified'),
      'IC/MyKid: ' + (payload.ic || 'Not specified'),
      'Age: ' + (payload.age || 'Not specified') + ' | Gender: ' + (payload.gender || 'Not specified'),
      'Diagnosis: ' + (payload.diagnosis || 'Not specified'),
      'Therapist: ' + (payload.therapist || 'Not specified') + ' | Program: ' + (payload.program || 'School Readiness'),
      'Session Focus: ' + (payload.sessionFocus || 'School Readiness Intervention'),
      '',
      '=== CLINICAL OBSERVATIONS ===',
      payload.observations.length ? payload.observations.join(', ') : 'None selected',
      '',
      '=== PARENT CONCERNS ===',
      payload.parentConcerns.length ? payload.parentConcerns.join(', ') : 'None reported',
      '',
      '=== KKM SCHOOL READINESS ASSESSMENT ===',
      JSON.stringify(grouped.summaryByComponent, null, 2),
      '',
      '=== THERAPIST NOTES ===',
      payload.therapistNotes || 'None',
      '',
      'Format clearly with sections: S - SUBJECTIVE, O - OBJECTIVE, A - ASSESSMENT & CLINICAL REASONING, P - PLAN (Therapy Aims, Intervention, Home Program & Follow-up).'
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
