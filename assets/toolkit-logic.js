// Rule-based logic for the Design and Review paths. No AI model is called.
// Every recommendation is assembled from the format profiles and the answers given.
(function (root) {
  'use strict';

  const PROFILES = root.TOOLKIT_PROFILES;
  const CAP = {};
  PROFILES.CAPABILITIES.forEach(function (c) { CAP[c.id] = c; });

  function capLabel(id) { return CAP[id] ? CAP[id].label : id; }
  function lowerFirst(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  function listText(items) {
    if (items.length < 2) return items.join('');
    return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
  }

  // ─── Recommendation ─────────────────────────────────────────────────────────
  // input: { caps, aiRole, independence, cohort, marking, oralOk, groupPref,
  //          existingFamilies, excludeId, showRare, limit }
  function scoreFormat(f, input) {
    const caps = input.caps || [];
    const why = [];
    const watch = [];
    let score;

    if (caps.length) {
      const total = caps.reduce(function (sum, id) { return sum + (f.caps[id] || 0); }, 0);
      score = total / (2 * caps.length);
      const strong = caps.filter(function (id) { return f.caps[id] === 2; });
      const some = caps.filter(function (id) { return f.caps[id] === 1; });
      const missing = caps.filter(function (id) { return !f.caps[id]; });
      if (strong.length) why.push('Strong evidence of ' + listText(strong.map(function (id) { return lowerFirst(capLabel(id)); })) + '.');
      if (some.length) why.push('Some evidence of ' + listText(some.map(function (id) { return lowerFirst(capLabel(id)); })) + '.');
      if (missing.length) watch.push('Gives little evidence of ' + listText(missing.map(function (id) { return lowerFirst(capLabel(id)); })) + '; add a component or assess this elsewhere in the programme.');
    } else {
      score = 0.5;
    }

    const indNorm = (f.ind - 1) / 2;
    if (input.independence === 'central') {
      score += 0.35 * indNorm;
      if (f.ind === 3) why.push('Allows observation of the performance. Specify the aids available to students.');
      if (f.ind === 1) { score -= 0.2; watch.push('On its own, this task gives little direct evidence of unaided performance, which you said is central. Pair it with an observed or supervised element, or identify where else students demonstrate it.'); }
    } else if (input.independence === 'important') {
      score += 0.15 * indNorm;
    }

    if (input.aiRole === 'none') {
      score += 0.15 * indNorm;
      if (f.ind === 1) { score -= 0.15; if (input.independence !== 'central') watch.push('Unsupervised work alone gives limited evidence of unaided performance. Decide where students demonstrate that skill under observation.'); }
      else if (f.ind === 3 && input.independence !== 'central') why.push('Observation can help distinguish what students do during the task from what they prepare beforehand.');
    } else if (input.aiRole === 'integral') {
      score += 0.25 * (f.aiFit / 2);
      if (f.aiFit === 2) why.push('AI use can be built into the task naturally.');
      if (f.aiFit === 0) { score -= 0.3; watch.push('Hard to build AI use into this format. Assess AI use in a separate component.'); }
      else if (f.aiFit === 1) watch.push('Critiquing supplied output is possible. If students must operate a tool, plan access and time for that separately.');
    } else if (input.aiRole === 'limited' || input.aiRole === 'open') {
      score += 0.05 * (f.aiFit / 2);
    }

    if (input.independence === 'central' && f.ind === 2) watch.push('Observation gives only partial evidence of unaided work. Clarify what can be prepared or supported.');
    if (input.aiRole === 'none' && f.family === 'online') watch.push('Remote invigilation cannot guarantee unaided work.');
    const cohort = Number(input.cohort) || 0;
    if (cohort >= 100) {
      if (f.scale === 0) { score -= 0.3; watch.push('Difficult to run for a cohort of ' + cohort + '.'); }
      else if (f.scale === 1) { score -= 0.1; watch.push('Needs planning (for example sampling, groups or several assessors) for a cohort of ' + cohort + '.'); }
      else why.push('Can work with a common task and clear criteria for a cohort of ' + cohort + '.');
    } else if (cohort >= 50 && f.scale === 0) {
      score -= 0.12; watch.push('Time-intensive for a cohort of ' + cohort + '.');
    }

    if (input.marking === 'limited') {
      if (f.load === 3) { score -= 0.25; watch.push('Heavier marking than your stated capacity.'); }
      else if (f.load === 2) { score -= 0.08; watch.push('Allow for marking time. Replace a descriptive section with a short justification inside the existing limit.'); }
      else why.push('Lighter to mark.');
    } else if (input.marking === 'moderate' && f.load === 3) {
      score -= 0.1; watch.push('Heavier to mark. Replace rather than add components.');
    }

    const existing = input.existingFamilies || [];
    if (existing.length) {
      const fams = existing.filter(function (x) { return x !== 'group'; });
      const protectedByValidity = input.independence === 'central';
      if (fams.indexOf(f.family) !== -1) {
        if (!protectedByValidity) score -= 0.06;
        watch.push('Students already meet ' + lowerFirst(PROFILES.FAMILIES[f.family].short) + ' assessments in this course or term. Compare the actual tasks before assuming this repeats them.');
      } else if (fams.length) { if (!protectedByValidity) score += 0.06; why.push('Adds a different kind of assessment to what students already take.'); }
    }

    if (input.groupPref === 'group') {
      if (f.group) { score += 0.1; why.push('Can be run as a group assessment.'); }
      else { score -= 0.15; watch.push('Usually individual. To use it for group work, add an individual element so each contribution is visible.'); }
    }

    return { format: f, score: Math.round(score * 1000) / 1000, why: why, watch: watch };
  }

  // Exclude formats that cannot support the selected task. The catalogue stays complete.
  function eligible(f, d) {
    const caps = d.caps || [];
    if (d.independence === 'central' && caps.includes('analysis') && f.caps.analysis !== 2) return false;
    if (f.id === d.excludeId || (f.rare && !d.showRare)) return false;
    if (d.oralOk === 'no' && (f.oral || caps.includes('oral'))) return false;
    if (d.groupPref === 'group' && !f.group) return false;
    if (d.groupPref === 'individual' && caps.includes('collab')) return false;
    if (d.independence === 'central' && f.ind < 2) return false;
    if (d.aiRole === 'integral' && f.aiFit < 2) return false;
    if (d.marking === 'limited' && f.load === 3) return false;
    if (f.load === 3 && f.caps.research === 2 && !caps.includes('research')) return false;
    return caps.every(id => f.caps[id] > 0);
  }

  function recommend(input) {
    const caps = input.caps || [];
    if (!caps.length) return [];
    const limit = input.limit || 5;
    const scored = PROFILES.formats.filter(f => eligible(f,input)).map(f => {
      const r = scoreFormat(f,input);
      r.strong = caps.filter(id => f.caps[id] === 2).length;
      const limitedAI = input.aiRole === 'none' && caps.includes('ai');
      const needsSupport = input.independence === 'central' && (f.ind < 3 || input.groupPref === 'group');
      if (limitedAI) r.watch.push('Only evaluation of supplied output is possible here. Assess tool use separately if it is an outcome.');
      if (f.contextNote) r.watch.push(f.contextNote);
      if (caps.includes('analysis') && f.caps.analysis === 1) r.watch.push('This offers limited evidence of quantitative method. Ask for workings if method is important.');
      if (f.load === 3) r.watch.push('Allow enough time for this extended or intensive task. Compare its demands with the weighting.');
      if (input.groupPref === 'group' && input.independence === 'central') r.watch.push('Include an observed individual task so that the group product is not the sole evidence.');
      if (input.groupPref === 'either' && caps.includes('collab')) r.watch.push('Use this as a group activity if you want to observe collaboration.');
      const constrained = (f.load === 3 && input.marking !== 'ample') || limitedAI || needsSupport || f.contextNote || (input.cohort >= 100 && f.scale === 0) || (input.marking === 'limited' && f.load > 1);
      r.fit = !r.strong ? 'Partial fit' : !constrained && r.strong === caps.length ? 'Good fit' : 'Fair fit';
      return r;
    });
    // Evidence is ordered before practical preferences. Variety only breaks close ties.
    scored.sort((a,b) => (input.independence === 'central' ? b.format.ind-a.format.ind : 0) ||
      b.strong-a.strong || Number(!!a.format.contextNote)-Number(!!b.format.contextNote) || b.score-a.score || a.format.load-b.format.load || a.format.n-b.format.n);
    const out = [], families = {}, seen = new Set(), examTasks = new Map();
    for (const r of scored) {
      const f = r.format;
      if (r.score < 0.3 || (!r.strong && scored.some(x => x.strong && x.score >= 0.3))) continue;
      const key = f.family + '|' + (f.family === 'openbook' ? f.task : f.title).toLowerCase();
      if (seen.has(key) || (families[f.family] || 0) >= 3) continue;
      if (['supervised','online','openbook'].includes(f.family)) {
        const count = examTasks.get(f.task) || 0;
        if (count >= 2) continue;
        examTasks.set(f.task,count+1);
      }
      seen.add(key);
      families[f.family] = (families[f.family] || 0) + 1;
      out.push(r);
      if (out.length >= limit) break;
    }
    return out;
  }


  // Answers that pull in different directions. Shown above the shortlist so faculty see why
  // no format fits perfectly, instead of an empty result.
  function conflicts(d) {
    const out = [];
    const caps = d.caps || [];
    if (caps.length > 5) out.push('You selected ' + caps.length + ' capabilities. It is difficult to assess that many capabilities well in one task. Consider which two to four matter most here, and where the others are assessed elsewhere in the programme.');
    if (d.aiRole === 'none' && caps.indexOf('ai') !== -1) out.push('Critical use of AI is a capability you want to see, but AI use is not allowed. Students can still critique supplied AI output, which shows evaluation but not how they use a tool.');
    if (d.oralOk === 'no' && caps.indexOf('oral') !== -1) out.push('Oral communication is a capability you want to see, but a live or oral element is not possible. A written pitch cannot demonstrate speech. If a recording is feasible, allow an oral element. Otherwise assess oral communication separately.');
    if (d.groupPref === 'individual' && caps.indexOf('collab') !== -1) out.push('Teamwork is a capability you want to see, but the assessment is individual. An individual account can show reflection on teamwork. To assess collaboration itself, include a shared task or assess it elsewhere.');
    if (d.independence === 'central' && d.groupPref === 'group') out.push('Unaided individual performance is central, but the assessment is a group task. Add an individual element that each student completes on their own.');
    if (d.independence === 'central' && d.aiRole === 'integral') out.push('Unaided performance is central, yet AI use is part of the task. Decide which part students complete without AI, and make that boundary explicit.');
    const cohort = Number(d.cohort) || 0;
    if (cohort >= 150 && d.marking === 'limited' && d.oralOk === 'yes') out.push('A live element for ' + cohort + ' students with limited marking capacity needs sampling, groups or several assessors.');
    return out;
  }

  // ─── Design plan ────────────────────────────────────────────────────────────
  const AI_ROLES = {
    none: { label: 'AI use is not permitted', wording: 'not-permitted' },
    limited: { label: 'AI use is permitted', wording: 'limited' },
    open: { label: 'AI use is permitted at several specified stages', wording: 'open' },
    integral: { label: 'AI use is required', wording: 'integral' },
    undecided: { label: 'Not yet decided', wording: null },
    unstated: { label: 'Not stated in the brief', wording: null }
  };

  function aiCoherence(role, f) {
    const notes = [];
    if (role === 'none') {
      notes.push(f.ind === 1 ? 'Time limits and instructions alone cannot demonstrate unaided performance. Decide where students need to show the skill independently.' : f.family === 'online' ? 'Remote invigilation cannot rule out assistance. Explain which resources and assistive functions are available.' : 'Distinguish preparation from performance under observation. Explain the resources and assistive functions students can use at each stage.');
    } else if (role === 'limited' || role === 'open') {
      notes.push('Distinguish spelling correction from rewriting or translating an argument. Which would replace the skill you want students to demonstrate? Give a concrete example of the boundary.');
      if (f.ind > 1) notes.push('Separate use during preparation from use during the task.');
    } else if (role === 'integral') {
      notes.push('Provide an accessible tool at no extra cost and time to practise. Ask students to verify a claim against evidence and explain what they kept, changed or rejected.');
      if (f.aiFit < 2) notes.push('A supplied response can test critique. If operating the tool is an outcome, provide a separate opportunity to demonstrate that skill.');
    } else notes.push('Which uses of AI would support learning? Which would do the thinking you want to assess?');
    return notes;
  }

  // Practical integrity actions, chosen by the conditions of the format and then by the
  // capabilities selected. No discipline-specific example is inserted unless it fits both.
  function integrityActions(f, input) {
    const actions = [];
    const caps = input.caps || [];
    const isMCQ = /multiple choice/i.test(f.task);
    const testBrief = 'If helpful, compare a fictional response with your criteria. Use only non-sensitive examples and keep confidential material and unreleased questions out of AI tools.';
    if (f.family === 'submission' || (f.family === 'openbook' && !f.type.includes('up to three hours'))) {
      actions.push('Anchor the task in material a general AI tool would not have: a course-specific case, supplied data, class discussion or the student’s own organisation.');
      actions.push('Ask for the reasoning behind key choices, including an alternative the student rejected and why.');
      if (f.family === 'submission') actions.push('Build in a checkpoint (a plan, short draft or in-class element) so you can see how the work develops.');
      if (input.oralOk !== 'no' && +input.cohort < 100 && input.marking !== 'limited') actions.push('Consider a short, scheduled discussion of the submitted work, specified in advance and applied to every student, with an accessible alternative.');
      actions.push(testBrief);
    } else if (f.family === 'openbook') {
      actions.push('Set questions that use material supplied in the paper or specific to the course, so a generic answer scores poorly.');
      actions.push('Introduce a changed condition or new data that students must respond to within the time.');
      actions.push(testBrief);
    } else if (f.family === 'live') {
      actions.push('Include questions or prompts students cannot script in advance.');
      actions.push('Use comparable prompts and shared criteria. Offer practice and an accessible way to demonstrate the same capability. Avoid selective follow-up as an authorship test.');
      actions.push('Say whether AI-prepared slides, notes or scripts are allowed.');
    } else {
      actions.push(isMCQ ? 'Write scenario-based items where the best answer depends on a stated constraint, at application and evaluation level rather than recall.' : 'Write questions at application and evaluation level rather than recall.');
      actions.push('Use supplied cases, data or sources so students work with material in front of them.');
      actions.push(f.family === 'online' ? 'Remote invigilation reduces but does not remove access to other devices. Check that the arrangements match the AI rule you set.' : 'Check that device and invigilation arrangements match the AI rule you set.');
    }
    // Capability-specific prompts, at most two, only where the format can carry them.
    const capIdeas = [];
    if (!isMCQ) {
      if (caps.indexOf('judgement') !== -1) capIdeas.push('Ask for a decision under stated constraints, then change one condition (for example a budget cut or a new stakeholder objection). Ask what changes and why.');
      if (caps.indexOf('analysis') !== -1) capIdeas.push('Ask students to show their method, then change one input and explain the direction and size of the effect.');
      if (caps.indexOf('reflect') !== -1 && f.family !== 'supervised' && f.family !== 'online') capIdeas.push('Ask students to compare a decision before and after feedback: which assumption changed, and what they did differently as a result.');
      if (caps.indexOf('critical') !== -1 || caps.indexOf('research') !== -1) capIdeas.push('Ask students to reconcile two conflicting sources and defend their conclusion. Say whether originality lies in the question, the synthesis, the critical judgement or the position defended.');
    }
    if (caps.indexOf('ai') !== -1) {
      if (input.aiRole === 'none' || input.aiPermission === 'none') capIdeas.push('If students cannot use a tool, give them an AI response to critique. This shows evaluation, but operating a tool needs a different task.');
      else capIdeas.push('Ask students to show the AI output they evaluated, verify one claim against evidence, and explain what they kept, changed or rejected.');
    }
    capIdeas.slice(0, 2).forEach(function (x) { actions.push(x); });
    if (f.ind === 1) actions.push('AI can also generate a convincing account of a decision or process. Use such accounts to explore reasoning. Neither a process record nor an oral response establishes authorship.');
    if (input.groupPref === 'group' || input.groupMode === 'group') actions.push('Ask each person to explain one contribution and how a colleague changed their thinking. Make the distinction between team and individual evidence clear.');
    if (+input.cohort >= 100 || input.marking === 'limited') actions.push('Replace existing work within the same limit rather than adding to it. For a large cohort, use one common prompt and compare a few sample responses with the marking team.');
    const workplace = (input.considerations || []).indexOf('working') !== -1 || caps.indexOf('reflect') !== -1 || /\b(executive|emba)\b/i.test(input.programme || '');
    if (workplace && f.ind === 1) actions.push('If students draw on their own organisations, agree how commercially sensitive information is handled, offer a shared case as an alternative, and say that confidential material must not be entered into an AI tool without specific authorisation to share that material with that tool.');
    return actions;
  }

  const CONSIDERATIONS = {
    language: 'If language proficiency is outside the outcome, distinguish reasoning from fluency. Explain how the brief treats language support, translation and rewriting.',
    working: 'Map deadlines against residential modules and work commitments. If you invite workplace examples, offer a shared case of comparable difficulty.',
    timezones: 'Give deadlines in Oxford local time. For live online tasks, consider daylight saving changes and offer comparable time slots where feasible.',
    adjustments: 'Plan for agreed adjustments in timed, oral and group tasks. Preserve the intended capability when adapting the way students demonstrate it.'
  };

  function varietyNote(f, existing) {
    const fams = (existing || []).filter(function (x) { return x !== 'group'; });
    if (!fams.length && (existing || []).indexOf('group') === -1) return 'You did not record other assessments in this course or term. Check the mix across the programme so students meet a range of formats and can show their strengths in different ways.';
    const names = fams.map(function (x) { return lowerFirst(PROFILES.FAMILIES[x].short); });
    if (fams.indexOf(f.family) !== -1) return 'Students already meet ' + listText(names) + ' assessments. This adds another ' + lowerFirst(PROFILES.FAMILIES[f.family].short) + '. Check whether a different format would give a more varied and inclusive mix.';
    return 'Students already meet ' + (names.length ? listText(names) : 'group') + ' assessments. Compare what students actually do, including timing and access, before assuming a new format adds variety.';
  }

  function designPlan(data, f) {
    const caps = data.caps || [];
    const capRows = caps.map(function (id) {
      const rating = f.caps[id] || 0;
      return {
        id: id,
        label: capLabel(id),
        fit: rating === 2 ? 'Strong' : rating === 1 ? 'Partial' : 'Weak',
        evidence: id === 'ai' && data.aiRole === 'none' ? 'Provide an AI response for students to evaluate without using a tool. This cannot show tool operation.' : CAP[id].evidence,
        gap: rating === 0 ? 'This format gives little evidence of this capability. Add a component for it or assess it elsewhere in the programme.' : ''
      };
    });
    return {
      format: f,
      capRows: capRows,
      aiNotes: aiCoherence(data.aiRole, f),
      integrity: integrityActions(f, data),
      inclusion: data.groupPref === 'individual' ? f.inclusionIndividual : f.inclusion,
      considerations: (data.considerations || []).map(function (k) { return CONSIDERATIONS[k]; }).filter(Boolean),
      variety: varietyNote(f, data.existingFamilies)
    };
  }

  // ─── Review ─────────────────────────────────────────────────────────────────
  // Each question names the area it informs and the issue raised when the answer is weak.
  const AREAS = {
    alignment: 'Alignment and marking criteria',
    rigour: 'Rigour and AI resilience',
    inclusion: 'Inclusion and variety',
    clarity: 'Clarity and workload'
  };

  const QUESTIONS = [
    { id: 'align', area: 'alignment', text: 'Does each part of the task map to a learning outcome, and is every outcome you intend to assess actually assessed?',
      options: [['yes', 'Yes', 2], ['partly', 'Partly', 1], ['no', 'No', 0], ['unsure', 'Not sure', null]],
      issue: { title: 'Task and learning outcomes are not fully aligned', priority: 'high',
        quick: 'Map each task element to an outcome in a two-column table. Remove or reword elements that serve no outcome, and add a prompt for any outcome that is not yet assessed.',
        bigger: 'If this format gives students little opportunity to demonstrate an outcome, assess it in a separate component or elsewhere in the programme.' },
      strength: 'The task is aligned with the learning outcomes.' },
    { id: 'aitest', area: 'rigour', text: 'Where AI is available, how would an unedited AI response fare against your criteria?',
      options: [['fail', 'It would fall short', 2], ['might', 'It might pass', 1], ['pass', 'It would pass comfortably', 0], ['untried', 'Unsure', null], ['na', 'Not relevant here', null]],
      issue: { title: 'An AI tool could produce a passing answer', priority: 'high',
        quick: 'Tie the task to course-specific material (a case from class, live data, a guest session) and ask students to justify choices against it. Re-test the brief afterwards.',
        bigger: 'Change what is assessed: ask students to critique or improve an AI-generated answer, or add an observed element where they apply their work to a new situation.' },
      untried: 'Discuss a fictional example with a colleague. Would a generic answer earn credit without showing the intended reasoning?',
      strength: 'An AI tool would struggle to produce a passing answer.' },
    { id: 'context', area: 'rigour', text: 'Where context matters, must students use specific evidence from a case, dataset or experience to support their answer?',
      options: [['yes', 'Yes', 2], ['partly', 'Partly', 1], ['no', 'No', 0], ['na', 'Not relevant here', null]],
      issue: { title: 'The context could do more to shape the answer', priority: 'medium',
        quick: 'Require students to draw on named course material, a dataset you supply or their own organisation, and make that requirement visible in the criteria.',
        bigger: 'Rebuild the task around a live or locally developed case that changes each year.' },
      strength: 'Students use specific evidence to support their answer.' },
    { id: 'reasoning', area: 'rigour', text: 'Does the task require students to show how they reached their answer (method, choices, trade-offs), not only the final product?',
      options: [['yes', 'Yes', 2], ['partly', 'Partly', 1], ['no', 'No', 0]],
      issue: { title: 'Students could show more of their reasoning', priority: 'medium',
        quick: 'Add a short decision account within the existing word limit: the key choices, the evidence used and one alternative rejected.',
        bigger: 'Make the reasoning the main assessed product, for example a recommendation with a justified response to a changed condition.' },
      strength: 'Students must show how they reached their answers.' },
    { id: 'process', area: 'rigour', text: 'Do students produce anything along the way (a plan, draft, checkpoint or in-class element) that shows how the work developed?',
      options: [['yes', 'Yes', 2], ['partly', 'Partly', 1], ['no', 'No', 0], ['na', 'Not relevant to the outcome', null]],
      issue: { title: 'The development of the work could be clearer', priority: 'medium',
        quick: 'Replace a summary with a short account of a decision revised after feedback, if development is an outcome.',
        bigger: 'Restructure as a staged assessment where an early formative stage informs the final piece.' },
      strength: 'There is evidence of how the work develops.' },
    { id: 'live', area: 'rigour', text: 'Is there any point where students explain, defend or apply their work in observed conditions?',
      options: [['yes', 'Yes', 2], ['partly', 'Partly', 1], ['no', 'No', 0], ['na', 'Not appropriate here', null]],
      onlyIf: function (d) { return d.independence === 'central' || d.independence === 'important'; },
      issue: { title: 'Consider where individual understanding is observed', priority: 'medium',
        quick: 'Consider a brief in-class activity where students apply their submitted analysis to a new scenario.',
        bigger: 'Use a common supervised application task with equivalent accessible arrangements. Replace an existing task to keep workload manageable.' },
      strength: 'Students explain or apply their work in observed conditions.' },
    { id: 'criteria', area: 'alignment', text: 'Do the criteria reward the capabilities you selected, including communication where that is an outcome?',
      options: [['yes', 'Yes', 2], ['partly', 'Partly', 1], ['no', 'No', 0], ['unsure', 'Not sure', null]],
      issue: { title: 'Criteria could reflect the intended capabilities more closely', priority: 'high',
        quick: 'Name what distinguishes a strong answer for each outcome. Separate reasoning from fluency unless both are assessed.',
        bigger: 'Rewrite the criteria around the capabilities you selected, with descriptors for what strong judgement looks like at each level.' },
      strength: 'The criteria reflect the intended capabilities.' },
    { id: 'aiclear', area: 'clarity', text: 'Do the instructions tell students clearly which uses of AI are allowed, and does that match how the task is designed?',
      options: [['yes', 'Yes', 2], ['partly', 'Partly', 1], ['no', 'No', 0]],
      issue: { title: 'AI instructions are unclear or do not fit the task', priority: 'high',
        quick: 'State the allowed and excluded uses in plain words, with an example of each. If undecided, first identify which thinking students need to do themselves.',
        bigger: 'Decide the role of AI first, then adjust the task so the allowed uses support learning rather than complete it.' },
      strength: 'AI instructions are clear and fit the task.' },
    { id: 'groupid', area: 'rigour', text: 'Can you identify each student’s individual contribution?',
      options: [['yes', 'Yes', 2], ['partly', 'Partly', 1], ['no', 'No', 0]],
      onlyIf: function (d) { return d.groupMode === 'group'; },
      issue: { title: 'Individual contributions are hard to see', priority: 'medium',
        quick: 'Add an individual contribution statement or reflection, marked against its own criteria.',
        bigger: 'Split the mark between a group product and an individual component, such as individual questioning on the group work.' },
      strength: 'Individual contributions in group work are visible.' },
    { id: 'inclusive', area: 'inclusion', text: 'Could every student show the capability without being held back by factors unrelated to it, such as language fluency, time zones, disability or access to tools?',
      options: [['yes', 'Yes', 2], ['partly', 'Partly', 1], ['no', 'No', 0], ['unsure', 'Not sure', null]],
      issue: { title: 'Some students may be disadvantaged for reasons unrelated to the capability', priority: 'high',
        quick: 'Check timing, format and tool access against the cohort considerations below. Agree alternatives for any timed, oral or group element in advance.',
        bigger: 'Offer a choice of format for showing the same outcome (for example a written or recorded response), assessed against the same criteria.' },
      strength: 'The design is inclusive.' },
    { id: 'workload', area: 'clarity', text: 'Is the student and marking workload proportionate to the weighting?',
      options: [['yes', 'Yes', 2], ['partly', 'Partly', 1], ['no', 'No', 0]],
      issue: { title: 'Workload is out of proportion to the weighting', priority: 'medium',
        quick: 'Trim requirements that duplicate evidence already gathered elsewhere, and replace rather than add components.',
        bigger: 'Consider a format with lighter marking that still shows the key capabilities (see the alternatives below).' },
      strength: 'Workload is proportionate.' }
  ];

  function activeQuestions(data) {
    return QUESTIONS.filter(function (q) { return !q.onlyIf || q.onlyIf(data); });
  }

  function areaStatus(values) {
    const known = values.filter(function (v) { return v !== null && v !== undefined; });
    if (!known.length) return { label: 'Not enough information', level: 'unknown' };
    const min = Math.min.apply(null, known);
    const avg = known.reduce(function (a, b) { return a + b; }, 0) / known.length;
    if (min === 0 || avg < 1) return { label: 'Needs attention', level: 'weak' };
    if (known.length < values.length && min === 2) return { label: 'Worth exploring', level: 'unknown' };
    if (min < 2 || avg < 1.75) return { label: 'Some gaps', level: 'partial' };
    return { label: 'Strong', level: 'strong' };
  }

  function briefChecks(text) {
    const source = String(text || '');
    if (/delete any categories that do not apply|default list; edit as needed|describe the required use of AI|course leader to add instructions|XXX%\s*Individual\/group|get this info from Canvas/i.test(source)) return ['This looks like a partly completed template. Try just the task instructions and criteria. Standard text and unused AI options can obscure what students are actually being asked to do.'];
    const task = source.match(/(?:^|\n)\s*assessment instructions\s*:?\s*([\s\S]*?)(?=\s*(?:guidance for working in groups|good academic practice|using generative AI in your assessment|penalties|how your work will be marked|assessment criteria)\b|$)/i);
    const t = task ? task[1].trim() : source;
    if (task && t.length<40) return ['The section headed Assessment instructions is very short. Try pasting the task itself, including any linked case question.'];
    if (t.trim().length < 40) return [];
    const notes = [];
    if (task) notes.push('These prompts refer only to the Assessment instructions section. Consider the criteria and AI wording separately.');
    const words = (t.match(/\b[\w'’-]+\b/g) || []).length;
    notes.push('About ' + words.toLocaleString('en-GB') + ' words considered.');
    if (!task && !/\b(AI|A\.I\.|artificial intelligence|generative|ChatGPT|Copilot|Gemini|Claude|LLMs?)\b/i.test(t)) notes.push('The text does not appear to mention AI. Students need to know which uses are allowed.');
    const higher = (t.match(/\b(evaluat\w*|critiqu\w*|critically|justif\w*|recommend\w*|assess(?:es|ed|ing)?|compar\w*|defend\w*|decid\w*|prioriti[sz]\w*|argu\w*|propos\w*)\b/gi) || []).length;
    const lower = (t.match(/\b(describ\w*|summari[sz]\w*|outlin\w*|list|define|identify|explain what)\b/gi) || []).length;
    if (lower > higher) notes.push('Descriptive verbs (describe, summarise, outline) outnumber evaluative ones (evaluate, justify, recommend). If description is the intended skill, what makes it accurate? If judgement matters, ask students to justify a choice.');
    else if (higher) notes.push('An evaluative verb was found. Does the task actually require evidence for the decision?');
    if (/\b(confidential|commercially sensitive|proprietary|internal data|client data)\b/i.test(t)) notes.push('The text mentions confidential or commercially sensitive material. Agree how students handle it, and make clear it must not go into an AI tool without specific authorisation to share that material with that tool.');
    if (!task && !/\b(criteri\w*|rubric|marking|mark scheme|grade descriptors?)\b/i.test(t)) notes.push('No familiar criteria heading was recognised. Which part of the response would earn credit?');
    if (!/\b(your (own )?(organi[sz]ation|company|workplace|team|experience)|in class|session|week \d|guest|live case|(?:supplied|provided|specified) (?:case|data ?set)|(?:case|data ?set) (?:provided|supplied))\b/i.test(t)) notes.push('No familiar context phrase was recognised. If context matters, which specific evidence should students use?');
    return notes;
  }

  function review(data) {
    const qs = activeQuestions(data);
    const byArea = {};
    Object.keys(AREAS).forEach(function (a) { byArea[a] = []; });
    const strengths = [];
    const issues = [];
    const prompts = [];
    qs.forEach(function (q) {
      const ans = data.answers && data.answers[q.id];
      const opt = q.options.find(function (o) { return o[0] === ans; });
      if (!opt) return;
      const value = opt[2];
      if (ans !== 'na') byArea[q.area].push(value);
      if (value === 2) strengths.push(q.strength);
      else if (value === 0 || value === 1) {
        issues.push(Object.assign({ id: q.id, area: AREAS[q.area], severity: value === 0 ? 'Needs attention' : 'Some gaps' }, q.issue,
          { priority: value === 0 ? q.issue.priority : (q.issue.priority === 'high' ? 'medium' : 'low') }));
      } else if (q.untried && ans === 'untried') prompts.push(q.untried);
      else if (ans === 'unsure') prompts.push('You answered \u201cnot sure\u201d to: ' + q.text + ' A colleague or the Programme Director may help you check.');
    });
    const order = { high: 0, medium: 1, low: 2 };
    issues.sort(function (a, b) { return order[a.priority] - order[b.priority]; });

    // Variety and inclusion across the programme also inform the inclusion area.
    const f = data.formatId ? PROFILES.formats.find(function (x) { return x.id === data.formatId; }) : null;
    const fams = (data.existingFamilies || []).filter(function (x) { return x !== 'group'; });
    if (f && fams.length && fams.indexOf(f.family) !== -1) {
      prompts.push('This format family occurs elsewhere. Compare the actual tasks, timing and barriers. Repetition can support practice and does not by itself indicate an inclusion problem.');
    }

    if (data.aiPermission === 'unstated' && (data.answers || {}).aiclear !== 'no' && (data.answers || {}).aiclear !== 'partly') {
      byArea.clarity.push(0);
      const clear = QUESTIONS.find(q => q.id === 'aiclear');
      const i = strengths.indexOf(clear.strength);
      if (i >= 0) strengths.splice(i,1);
      issues.unshift(Object.assign({id:clear.id,area:AREAS.clarity},clear.issue));
    }
    if (f && f.ind === 1 && data.independence === 'central') prompts.push('You need unaided performance. Identify where this is observed, here or elsewhere in the programme.');
    const status = {};
    Object.keys(AREAS).forEach(function (a) { status[a] = Object.assign({ name: AREAS[a] }, areaStatus(byArea[a])); });

    const aiMap = { none: 'none', limited: 'limited', open: 'open', integral: 'integral', unstated: 'undecided' };
    const workloadWeak = data.answers && (data.answers.workload === 'no' || data.answers.workload === 'partly');
    const reviewInput = {
      caps: data.caps, aiRole: aiMap[data.aiPermission] || 'undecided', independence: data.independence,
      cohort: data.cohort, marking: workloadWeak ? 'limited' : 'moderate', oralOk: data.oralOk || 'maybe',
      groupPref: data.groupMode || 'individual', existingFamilies: data.existingFamilies,
      excludeId: data.formatId, limit: 3
    };
    const alternatives = recommend(reviewInput);
    const clashes = conflicts(reviewInput);
    if (data.oralOk === 'no') {
      for (const item of issues) {
        if(item.id === 'live') {item.quick='Identify where students demonstrate the skill under supervision elsewhere in the programme.'; item.bigger='Consider a supervised written task if independent reasoning is the intended outcome.';}
        if(item.id === 'groupid') item.bigger='Ask each student to explain a specific contribution in a short individual note within the existing limit.';
      }
    }

    return {
      format: f,
      status: status,
      strengths: strengths,
      issues: issues,
      prompts: prompts,
      aiNotes: f ? aiCoherence(data.aiPermission || 'unstated', f) : aiCoherence(data.aiPermission || 'unstated', { ind: 1, aiFit: 2 }),
      integrity: f ? integrityActions(f, { caps: data.caps, aiPermission: data.aiPermission, cohort: data.cohort, groupMode: data.groupMode, oralOk: data.oralOk || 'maybe', programme: data.programme, considerations: data.considerations }) : [],
      considerations: (data.considerations || []).map(function (k) { return CONSIDERATIONS[k]; }).filter(Boolean),
      briefNotes: briefChecks(data.brief),
      clashes: clashes,
      alternatives: alternatives
    };
  }

  root.ToolkitLogic = Object.freeze({
    recommend: recommend, conflicts: conflicts, scoreFormat: scoreFormat, designPlan: designPlan, review: review,
    QUESTIONS: QUESTIONS, AREAS: AREAS, AI_ROLES: AI_ROLES, CONSIDERATIONS: CONSIDERATIONS,
    activeQuestions: activeQuestions, briefChecks: briefChecks, capLabel: capLabel
  });
})(typeof window !== 'undefined' ? window : globalThis);
