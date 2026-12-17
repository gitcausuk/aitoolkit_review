(function () {
  'use strict';

  const PROFILES = window.TOOLKIT_PROFILES;
  const L = window.ToolkitLogic;
  const W = window.ToolkitAIWording;

  // Site settings. Each programme has its own Assessment Team email address, so the toolkit
  // asks faculty to email the team for their programme rather than linking one address.
  const CONFIG = {
    assessmentTeamName: 'Assessment Team for your programme or diploma',
    pilotUrl: 'https://chatgpt.com/plugins/Plugin_aa873b36c63c8191a52e12b526088509',
    pdf: 'oxford-40-format-ai-resilient-design-guide-v2-3.pdf?v=20261115',
    txt: 'accessible/oxford-40-format-ai-resilient-design-guide-v2-3.txt?v=20261115',
    version: '2.4.1 (faculty testing)'
  };

  const app = document.getElementById('app');
  const toastEl = document.getElementById('toast');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const state = {
    design: { data: freshDesign(), step: 0, done: false, chosen: null },
    review: { data: freshReview(), step: 0, done: false },
    formats: { q: '', caps: [], fam: '', flags: [], hideRare: false }
  };

  function freshDesign() { return { caps: [], existingFamilies: [], considerations: [], status: 'Summative' }; }
  function freshReview() { return { caps: [], existingFamilies: [], considerations: [], answers: {}, oralOk:'maybe', groupMode: 'individual', brief: '', files: [] }; }

  // ─── Helpers ────────────────────────────────────────────────────────────────
  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.from((root || document).querySelectorAll(sel)); }
  function ul(items, cls) { return items && items.length ? '<ul' + (cls ? ' class="' + cls + '"' : '') + '>' + items.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul>' : ''; }
  function fmtById(id) { return PROFILES.formats.find(function (f) { return f.id === id; }) || null; }
  function capLabel(id) { return L.capLabel(id); }
  function slug(s) { return String(s || 'assessment').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'assessment'; }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { toastEl.classList.remove('show'); }, 2600);
  }

  function teamRef(text) {
    return '<strong>' + esc(text || 'the ' + CONFIG.assessmentTeamName) + '</strong>';
  }

  // Display titles for results. The University list uses the same name for formats that differ
  // only in their conditions (for example, formats 1 and 6 are both "Essays"). Results add the
  // conditions to those names so the cards can be told apart. The format data and the PDF guide
  // keep the University names unchanged.
  const SHORT_CONDITION = { 'Supervised exam (in person)': 'in-person supervised exam', 'Online invigilated exam': 'online invigilated exam' };
  let titleCounts = null;
  function titleKey(t) { return String(t).toLowerCase().replace(/computational/g, 'computation').replace(/\bquestions\b/g, 'question'); }
  function isSharedTitle(f) {
    if (!titleCounts) { titleCounts = {}; PROFILES.formats.forEach(function (x) { const k = titleKey(x.title); titleCounts[k] = (titleCounts[k] || 0) + 1; }); }
    return titleCounts[titleKey(f.title)] > 1;
  }
  function displayTitle(f) {
    return isSharedTitle(f) ? f.title + ' (' + (SHORT_CONDITION[f.familyLabel] || f.familyLabel.toLowerCase()) + ')' : f.title;
  }
  function fullTitle(f) {
    return isSharedTitle(f) ? displayTitle(f) : f.title + ' (' + f.familyLabel + ')';
  }

  function download(name, content, type) {
    const blob = new Blob([content], { type: type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
  }

  function copy(text, msg) {
    function fallback() {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      toast(ok ? msg : 'Copying was blocked. Try printing or saving as PDF.');
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(function () { toast(msg); }).catch(fallback);
    else fallback();
  }

  function scrollTop() { window.scrollTo(0,0); }
  function focusHeading(sel) {
    const h = $(sel || '#main-content h1');
    if (h) { h.setAttribute('tabindex','-1'); h.focus({preventScroll:true}); h.scrollIntoView({block:'start'}); }
  }

  // ─── Shared option lists ────────────────────────────────────────────────────
  // Public programme list reviewed 15 December 2026. Examples never affect ranking.
  const catalogue = [
  [
    "Undergraduate",
    [
      [
        "BA Economics and Management",
        "BA (Hons) Economics and Management",
        "After a tutorial discussion, could students use a change in incentives to explain why two firms respond differently? Give everyone the same evidence, including those who discussed a different case."
      ]
    ]
  ],
  [
    "MBA programmes and routes",
    [
      [
        "MBA",
        "Oxford MBA",
        "For a strategy case, ask what evidence would change the recommendation. In a large cohort, vary one constraint across groups and use the same criteria for the quality of reasoning."
      ],
      [
        "1+1",
        "Oxford 1+1 MBA",
        "For the MBA year, invite students to test an idea from their first subject against a business case. Make the criteria understandable across disciplines and distinguish new analysis from earlier work."
      ],
      [
        "EMBA",
        "Oxford Executive MBA (EMBA)",
        "For a leadership decision, invite students to compare the action taken with a plausible alternative. Offer a shared case so that access to an employer or a senior role brings no advantage."
      ]
    ]
  ],
  [
    "Master of Science programmes",
    [
      [
        "AIB",
        "MSc AI for Business",
        "Compare two model outputs on a common business decision. Which error would be more costly, and to whom? If operating a tool is the skill, a supplied output alone will not show it."
      ],
      [
        "MAFE",
        "MSc in Applied Financial Economics (MAFE)",
        "Using a shared dataset, ask whether an investment recommendation survives a change in the cost of capital. Reward the explanation of what changes and why. Avoid reliance on employer data or a personal market data subscription."
      ],
      [
        "MFE",
        "MSc in Financial Economics (MFE)",
        "For a valuation problem, ask students to justify a model assumption and explain an unexpected result. Distinguish the quality of the method from numerical accuracy."
      ],
      [
        "MGHL",
        "MSc in Global Healthcare Leadership",
        "Use a fictional service with a staffing constraint. Ask how a proposed change affects access and safety in two health systems. Supply the relevant context without patient or staff records."
      ],
      [
        "MLF",
        "MSc in Law and Finance",
        "For a financing decision, change a covenant and ask how that affects valuation and legal risk. Agree with colleagues what counts as persuasive evidence in each discipline."
      ],
      [
        "MMPM",
        "MSc in Major Programme Management",
        "At a decision point in a major programme, introduce a delay or a change of sponsor. Ask which commitments should be revisited and whose evidence supports that judgement."
      ]
    ]
  ],
  [
    "Oxford Executive Diplomas (PGDip)",
    [
      [
        "DipAI",
        "Diploma in Artificial Intelligence for Business",
        "Give the cohort a common AI proposal. Ask what a small trial could establish, what would remain uncertain and what result would justify stopping it."
      ],
      [
        "DipFS",
        "Diploma in Financial Strategy",
        "For the same business, compare two funding choices under a cash flow constraint. Ask when the preferred option would change and why."
      ],
      [
        "DipGB",
        "Diploma in Global Business",
        "Give everyone comparable evidence on two markets. Ask which local condition most affects the entry decision. Avoid assuming prior knowledge of either market."
      ],
      [
        "DipOL",
        "Diploma in Organisational Leadership",
        "Invite a second interpretation of a leadership decision from the perspective of someone affected by it. A shared scenario can support the same analysis without personal disclosure."
      ],
      [
        "DipSI",
        "Diploma in Strategy and Innovation",
        "Ask students to choose between two experiments with a limited budget. What evidence would lead them to abandon the more attractive proposal?"
      ]
    ]
  ],
  [
    "Doctoral programmes (taught components only)",
    [
      [
        "DPhilF",
        "DPhil in Finance",
        "For a taught methods exercise, ask how an alternative specification changes an estimate and the inference it supports. Use a shared dataset. Thesis examination is outside this toolkit."
      ],
      [
        "DPhilM",
        "DPhil in Management",
        "For a taught seminar, ask students to compare rival explanations of an organisational change. What observation could distinguish them? Thesis examination is outside this toolkit."
      ]
    ]
  ],
  [
    "Other teaching contexts",
    [
      [
        "shared",
        "Shared across programmes",
        "Agree a common outcome and compare sample answers across teaching teams. Would a well argued answer from either discipline receive comparable credit?"
      ],
      [
        "other",
        "Other programme or diploma",
        "Which assumptions about background knowledge, workplace access or specialist software might affect who can demonstrate the intended outcome?"
      ]
    ]
  ]
];
  const programmeOptions = catalogue.map(([group, entries])=>({group, options:entries.map(([value,label])=>({value,label}))}));
  const programmes = new Map(catalogue.flatMap(([group,entries])=>entries.map(([id,label,example])=>[id,{label,example}])));
  function programmeName(d) {
    if (d.programme === 'other') return (d.otherProgramme || '').trim();
    return (programmes.get(d.programme)||{}).label || d.programme;
  }
  function programmeExample(d) {return (programmes.get(d.programme)||{}).example || '';}
  function exampleLabel(d){return d.programme && programmeExample(d) ? (d.programme==='other'?'Other programme or diploma':programmeName(d))+' | '+programmeExample(d) : '';}
  function briefIdeas(d) {
    const ideas = [programmeExample(d)];
    ideas.push('Use the course outcomes in Canvas to choose what this task will show. For each outcome, name one feature of a strong response and the criterion it addresses.');
    if (d.groupMode==='group'||d.groupPref==='group') ideas.push('Distinguish the shared product from each student’s contribution. Where individual judgement matters, ask each person to justify one decision within the existing limit.');
    if (d.status==='Both'||d.status==='Formative') ideas.push('Identify one opportunity to practise and use feedback. Explain separately what AI assistance is available in practice and in any assessed submission.');
    else ideas.push('Consider whether the weighting and word, page, slide or time limit leave room to explain the reasoning. Where could students practise this and use feedback?');
    const role=d.aiPermission||d.aiRole;
    ideas.push(({none:'Explain why the assessed skill needs to be demonstrated unaided. Distinguish general revision from preparing the submission and consider how students will demonstrate the skill.',
    limited:'Specify the stage and function. For instance, how would suggesting questions differ from producing the analysis?',
    open:'List each permitted use by stage. Explain which decisions students make and how they evaluate any output they use.',
    integral:'Separate required AI activity from optional assistance. Identify the function, the output to submit and the decision that students must justify. Explain access, practice and contingency arrangements. What evidence of evaluation will earn credit?'})[role]||'Clarify the role of AI before sharing the brief. Silence about a tool does not tell students how they may use it.');
    ideas.push('Specify any evidence of learning in advance. Distinguish it from the declarations that apply to this assessment, such as the Own Work Declaration. Ask the Assessment Team for your programme or diploma about AI permissions, declaration wording and submission arrangements.');
    if(!['DPhilM','DPhilF'].includes(d.programme)) ideas.splice(-1,0,'Distinguish basic spelling and grammar checks, normally available unless the brief states otherwise, from rewriting or translation. Approved adjustments take precedence.');
    return ideas.filter(Boolean);
  }
  function briefPanel(d) {
    return '<details class="brief-panel"><summary>Applying this to your assessment brief</summary><p><strong>One possible example for '+esc(programmeName(d))+'</strong></p>'+ul(briefIdeas(d))+'</details>';
  }
  function briefSection(d){return {h:'Applying this to your assessment brief',blocks:[{p:'One possible example for '+programmeName(d)}, {list:briefIdeas(d)}]};}
  const programmeFields = [
    { id:'programme',type:'select',label:'Programme or diploma',placeholder:'Choose a programme or diploma',options:programmeOptions,required:true,hint:'Your choice displays an illustrative example. It does not change the ranking or set AI permissions.' },
    { id:'otherProgramme',type:'text',label:'Name of programme or diploma',required:true,showIf:d=>d.programme==='other' }
  ];
  const CAP_OPTIONS = PROFILES.CAPABILITIES.map(function (c) { return { value: c.id, label: c.label }; });
  const FAMILY_OPTIONS = [
    { value: 'supervised', label: 'Supervised exam in person' },
    { value: 'online', label: 'Online invigilated exam' },
    { value: 'openbook', label: 'Open-book or take-home exam' },
    { value: 'submission', label: 'Individual written submission (essay, report, case analysis)' },
    { value: 'live', label: 'Presentation, oral, simulation or other live task' },
    { value: 'group', label: 'Group project or group report' }
  ];
  const CONSIDERATION_OPTIONS = [
    { value: 'language', label: 'Many students write in a second language' },
    { value: 'working', label: 'Many students study alongside work' },
    { value: 'timezones', label: 'Students are spread across time zones' },
    { value: 'adjustments', label: 'Some students have reasonable adjustments' }
  ];
  const INDEPENDENCE_OPTIONS = [
    { value: 'central', label: 'Central', hint: 'The assessment must show what each student can do without help.' },
    { value: 'important', label: 'Important, but not the only goal', hint: 'Some direct evidence matters, alongside supported work.' },
    { value: 'secondary', label: 'Secondary', hint: 'Judgement with tools and sources matters more than unaided performance.' }
  ];

  function formatSelectOptions() {
    const groups = {};
    PROFILES.formats.forEach(function (f) {
      const key = f.format + ': ' + f.type;
      (groups[key] = groups[key] || []).push(f);
    });
    return Object.keys(groups).map(function (k) {
      return { group: k, options: groups[k].map(function (f) { return { value: f.id, label: f.title }; }) };
    }).concat([{ group: 'Other', options: [{ value: 'other', label: 'Other or mixed format' }] }]);
  }

  // ─── Wizard definitions ─────────────────────────────────────────────────────
  const DESIGN_STEPS = [
    { title: 'Course and assessment', intro: 'Choose the programme and estimate the number of students. Cohort size helps identify practical formats.', fields: [
      ...programmeFields,
      { id: 'course', type: 'text', label: 'Course or module', required: true },
      { id: 'title', type: 'text', label: 'Working title for the assessment', hint: 'Optional.' },
      { id: 'status', type: 'radio', label: 'Assessment type', options: [{ value: 'Summative', label: 'Summative' }, { value: 'Formative', label: 'Formative' }, { value: 'Both', label: 'Both' }] },
      { id: 'weighting', type: 'text', label: 'Weighting', hint: 'Optional. For example, 40% of the course mark. This does not affect the ranking.' },
      { id: 'cohort', type: 'number', label: 'Approximate cohort size', required: true }
    ] },
    { title: 'Learning outcomes and capabilities', intro: 'Design from what students should be able to show, not from how to stop AI use.', fields: [
      { id: 'outcomes', type: 'textarea', label: 'Intended learning outcomes this assessment covers', required: true, rows: 5, hint: 'Start with the course outcomes in Canvas. What will students do to demonstrate each one? The toolkit uses your capability choices to rank formats and keeps this text for your plan.' },
      { id: 'caps', type: 'checks', label: 'What should students demonstrate?', options: CAP_OPTIONS, min: 1, hint: 'Choose the capabilities that matter most for this task. These drive the recommendations.' },
      { id: 'judgement', type: 'text', label: 'In one sentence, what should a strong submission show?', hint: 'Optional. For example: a defensible recommendation under uncertainty.' }
    ] },
    { title: 'The role of AI', intro: 'The School’s starting point for taught assessment is to permit specified uses. Decide which functions support learning and which would replace the skill you want to assess. The brief sets the boundaries for each task.', fields: [
      { id: 'aiRole', type: 'radio', label: 'What role should AI play in the assessed task?', required: true, options: [
        { value: 'none', label: 'AI use is not permitted', hint: 'Explain why the assessed skill needs to be demonstrated unaided. Discuss any restriction with the relevant examiners.' },
        { value: 'limited', label: 'AI use is permitted', hint: 'For example, suggesting questions to investigate while leaving the analysis to students.' },
        { value: 'integral', label: 'AI use is required', hint: 'Students use AI and are assessed on how well they evaluate and direct it.' },
        { value: 'undecided', label: 'Not yet decided', hint: 'Show me options either way.' }
      ] },
      { id: 'allowed', type: 'text', label: 'Which AI functions would you permit, and at which stages?', showIf: function (d) { return d.aiRole === 'limited' || d.aiRole === 'open'; }, hint: 'For example, identifying errors in existing code while leaving the choice of model and interpretation to students.' },
      { id: 'excluded', type: 'text', label: 'Which uses would replace the work you want to assess?', showIf: function (d) { return d.aiRole === 'limited' || d.aiRole === 'open'; }, hint: 'For example: producing the analysis or recommendation.' },
      { id: 'requiredAi', type: 'text', label: 'Which AI activity is required, and at what stage?', showIf: function (d) { return d.aiRole === 'integral'; }, hint: 'For example: generate three options with an available tool, then critique and choose one.' },
      { id: 'independence', type: 'radio', label: 'How important is unaided individual performance?', required: true, options: INDEPENDENCE_OPTIONS }
    ] },
    { title: 'Across the programme', intro: 'Variety across a programme lets students show their strengths in different ways and spreads integrity risk.', fields: [
      { id: 'existingFamilies', type: 'checks', label: 'What other assessments do students take in this course, teaching block or term?', options: FAMILY_OPTIONS, hint: 'Optional. The recommendations favour formats that add variety.' },
      { id: 'considerations', type: 'checks', label: 'Does any of this apply to your cohort?', options: CONSIDERATION_OPTIONS, hint: 'Optional. Used for the inclusion guidance.' }
    ] },
    { title: 'Practical constraints', intro: 'Last step. These choices narrow the options and highlight practical trade-offs.', fields: [
      { id: 'marking', type: 'radio', label: 'Marking capacity', required: true, options: [
        { value: 'limited', label: 'Limited', hint: 'I need something efficient to mark.' },
        { value: 'moderate', label: 'Moderate' },
        { value: 'ample', label: 'Ample', hint: 'Marking time is not the main constraint.' }
      ] },
      { id: 'oralOk', type: 'radio', label: 'Could the assessment include a live or oral element?', required: true, options: [
        { value: 'yes', label: 'Yes' }, { value: 'maybe', label: 'Possibly' }, { value: 'no', label: 'No' }
      ] },
      { id: 'groupPref', type: 'radio', label: 'Individual or group?', required: true, options: [
        { value: 'individual', label: 'Individual' }, { value: 'either', label: 'Either' }, { value: 'group', label: 'Group' }
      ] }
    ] }
  ];

  const REVIEW_STEPS = [
    { title: 'Your current assessment', intro: 'Use the current brief for this cohort. You can review the assessment without uploading a document.', fields: [
      ...programmeFields,
      { id: 'course', type: 'text', label: 'Course or module', required: true },
      { id: 'title', type: 'text', label: 'Assessment title', hint: 'Optional.' },
      { id: 'formatId', type: 'select', label: 'Current format', required: true, options: formatSelectOptions(), placeholder: 'Select the closest format' },
      { id: 'weighting', type: 'text', label: 'Weighting', hint: 'Optional. Included for reference, without affecting rankings.' },
      { id: 'cohort', type: 'number', label: 'Approximate cohort size', required: true },
      { id: 'groupMode', type: 'radio', label: 'Individual or group?', options: [{ value: 'individual', label: 'Individual' }, { value: 'group', label: 'Group' }] },
      { id: 'aiPermission', type: 'radio', label: 'What does the brief say about AI use for this task?', required: true, options: [
        { value: 'none', label: 'AI use is not permitted' },
        { value: 'limited', label: 'AI use is permitted' },
        { value: 'integral', label: 'AI use is required' },
        { value: 'unstated', label: 'The brief is silent or unclear' }
      ] },
      { id: 'brief', type: 'brief', label: 'Assessment brief and marking criteria', hint: 'Optional. Use the task instructions and criteria where possible. Omit personal, client and confidential information. The text stays in this browser. Simple keyword prompts cannot assess the quality of your brief.' }
    ] },
    { title: 'Learning outcomes and capabilities', intro: 'Use the outcomes to judge what the task asks students to demonstrate. Your selected capabilities guide the alternatives.', fields: [
      { id: 'outcomes', type: 'textarea', label: 'Intended learning outcomes this assessment covers', rows: 5, hint: 'Use the relevant outcomes from Canvas or your brief, if available.' },
      { id: 'caps', type: 'checks', label: 'What should students demonstrate?', options: CAP_OPTIONS, min: 1 },
      { id: 'independence', type: 'radio', label: 'How important is unaided individual performance?', required: true, options: INDEPENDENCE_OPTIONS }
    ] },
    { title: 'Diagnostic questions', intro: 'Answer as the assessment stands now. “Partly” and “Not sure” are useful answers.', questions: true },
    { title: 'Across the programme', intro: 'Variety and inclusion depend on the wider set of assessments students take.', fields: [
      { id:'oralOk', type:'radio', label:'Could an alternative include a live or oral element?', options:[{value:'yes',label:'Yes'},{value:'maybe',label:'Possibly'},{value:'no',label:'No'}] },
      { id: 'existingFamilies', type: 'checks', label: 'What other assessments do students take in this course, teaching block or term?', options: FAMILY_OPTIONS, hint: 'Optional.' },
      { id: 'considerations', type: 'checks', label: 'Does any of this apply to your cohort?', options: CONSIDERATION_OPTIONS, hint: 'Optional.' }
    ] }
  ];

  // ─── Form rendering ─────────────────────────────────────────────────────────
  function fieldHTML(f, data, prefix) {
    const id = prefix + '-' + f.id;
    const req = f.required || f.min ? '<span class="req"> (required)</span>' : '';
    const hint = f.hint ? '<p class="hint" id="' + id + '-hint">' + esc(f.hint) + '</p>' : '';
    const described = f.hint ? ' aria-describedby="' + id + '-hint"' : '';
    const hidden = f.showIf && !f.showIf(data) ? ' hidden' : '';
    const val = data[f.id];
    let control = '';
    if (f.type === 'text' || f.type === 'number') {
      control = '<input id="' + id + '" name="' + f.id + '" type="' + (f.type === 'number' ? 'number' : 'text') + '"' + (f.type === 'number' ? ' min="1" inputmode="numeric"' : '') + ' value="' + esc(val || '') + '"' + (f.list ? ' list="' + id + '-list"' : '') + (f.required ? ' aria-required="true"' : '') + described + ' autocomplete="off">' +
        (f.list ? '<datalist id="' + id + '-list">' + f.list.map(function (o) { return '<option value="' + esc(o) + '">'; }).join('') + '</datalist>' : '');
      return '<div class="field" data-field="' + f.id + '"' + hidden + '><label for="' + id + '">' + esc(f.label) + req + '</label>' + hint + control + '<p class="field-error" hidden>Please complete this field.</p></div>';
    }
    if (f.type === 'textarea') {
      control = '<textarea id="' + id + '" name="' + f.id + '" rows="' + (f.rows || 4) + '"' + (f.required ? ' aria-required="true"' : '') + described + '>' + esc(val || '') + '</textarea>';
      return '<div class="field" data-field="' + f.id + '"' + hidden + '><label for="' + id + '">' + esc(f.label) + req + '</label>' + hint + control + '<p class="field-error" hidden>Please complete this field.</p></div>';
    }
    if (f.type === 'select') {
      control = '<select id="' + id + '" name="' + f.id + '"' + (f.required ? ' aria-required="true"' : '') + described + '><option value="">' + esc(f.placeholder || 'Select') + '</option>' +
        f.options.map(function (g) {
          return '<optgroup label="' + esc(g.group) + '">' + g.options.map(function (o) { return '<option value="' + esc(o.value) + '"' + (val === o.value ? ' selected' : '') + '>' + esc(o.label) + '</option>'; }).join('') + '</optgroup>';
        }).join('') + '</select>';
      return '<div class="field" data-field="' + f.id + '"' + hidden + '><label for="' + id + '">' + esc(f.label) + req + '</label>' + hint + control + (f.id==='programme'?'<p class="hint programme-example" aria-live="polite">'+esc(exampleLabel(data))+'</p>':'') + '<p class="field-error" hidden>Please choose an option.</p></div>';
    }
    if (f.type === 'radio' || f.type === 'checks') {
      const type = f.type === 'radio' ? 'radio' : 'checkbox';
      const values = Array.isArray(val) ? val : [val];
      control = '<div class="choices' + (f.options.some(function (o) { return o.hint; }) ? ' choices-rich' : '') + '">' + f.options.map(function (o, i) {
        const oid = id + '-' + i;
        return '<label class="choice" for="' + oid + '"><input type="' + type + '" id="' + oid + '" name="' + f.id + '" value="' + esc(o.value) + '"' + (values.indexOf(o.value) !== -1 ? ' checked' : '') + '><span><strong>' + esc(o.label) + '</strong>' + (o.hint ? '<small>' + esc(o.hint) + '</small>' : '') + '</span></label>';
      }).join('') + '</div>';
      return '<fieldset class="field" data-field="' + f.id + '"' + hidden + described + '><legend>' + esc(f.label) + req + '</legend>' + hint + control + '<p class="field-error" hidden>' + (type === 'radio' ? 'Please choose an option.' : 'Please choose at least one.') + '</p></fieldset>';
    }
    if (f.type === 'brief') {
      const files = (data.files || []).map(function (file, i) { return '<li>' + esc(file.name) + ' <button type="button" class="link-button" aria-label="Remove '+esc(file.name)+'" data-remove-file="' + i + '">Remove</button></li>'; }).join('');
      return '<div class="field" data-field="brief"><label for="' + id + '">' + esc(f.label) + '</label>' + hint +
        '<textarea id="' + id + '" name="brief" rows="6" spellcheck="false"' + described + '>' + esc(val || '') + '</textarea>' +
        '<div class="upload-row"><button type="button" class="secondary-button" data-choose-file>Add a file</button><span class="hint">PDF (first 40 pages), Word (.docx) or text. Up to 10 MB and 60,000 characters per file.</span><input type="file" aria-label="Choose a brief" id="' + id + '-file" accept=".pdf,.docx,.txt,.md" hidden></div>' +
        (files ? '<ul class="file-list">' + files + '</ul>' : '') +
        '<p class="hint">Use only non-sensitive examples. Leave out student work, confidential cases and unreleased exam papers.</p></div>';
    }
    return '';
  }

  function questionsHTML(data) {
    return L.activeQuestions(data).map(function (q, qi) {
      const name = 'q-' + q.id;
      const current = data.answers[q.id];
      return '<fieldset class="field question" data-question="' + q.id + '"><legend><span class="q-num">' + (qi + 1) + '</span>' + esc(q.text) + '<span class="req"> (required)</span></legend><div class="choices choices-inline">' +
        q.options.map(function (o, i) {
          const oid = name + '-' + i;
          return '<label class="choice" for="' + oid + '"><input type="radio" id="' + oid + '" name="' + name + '" value="' + esc(o[0]) + '"' + (current === o[0] ? ' checked' : '') + '><span><strong>' + esc(o[1]) + '</strong></span></label>';
        }).join('') + '</div><p class="field-error" hidden>Please choose an answer.</p></fieldset>';
    }).join('');
  }

  function readField(form, f, data) {
    if (f.type === 'checks') data[f.id] = $$('input[name="' + f.id + '"]:checked', form).map(function (i) { return i.value; });
    else if (f.type === 'radio') { const c = $('input[name="' + f.id + '"]:checked', form); data[f.id] = c ? c.value : (data[f.id] || ''); }
    else { const el = form.elements[f.id]; if (el) data[f.id] = f.type === 'number' ? (el.value ? Number(el.value) : '') : el.value; }
  }

  function readStep(form, step, data) {
    if (step.questions) {
      L.activeQuestions(data).forEach(function (q) { const c = $('input[name="q-' + q.id + '"]:checked', form); if (c) data.answers[q.id] = c.value; });
      return;
    }
    step.fields.forEach(function (f) { readField(form, f, data); });
  }

  function validateStep(form, step, data) {
    let firstBad = null;
    function mark(wrapper, bad) {
      if (!wrapper) return;
      wrapper.classList.toggle('invalid', bad);
      const err = $('.field-error', wrapper); if (err) err.hidden = !bad;
      if (err) {
        err.id = 'error-' + (wrapper.dataset.field || wrapper.dataset.question);
        if (wrapper.dataset.field === 'cohort') err.textContent = 'Enter a whole number between 1 and 2,000.';
        $$('input,textarea,select', wrapper).forEach(el => {
          const ids = (el.getAttribute('aria-describedby') || '').split(' ').filter(v => v && v !== err.id);
          if (bad) ids.push(err.id);
          el.setAttribute('aria-describedby', ids.join(' '));
          el.setAttribute('aria-invalid', String(bad));
        });
      }
      if (bad && !firstBad) firstBad = wrapper;
    }
    if (step.questions) {
      L.activeQuestions(data).forEach(function (q) { mark($('[data-question="' + q.id + '"]', form), !data.answers[q.id]); });
    } else {
      step.fields.forEach(function (f) {
        if (f.showIf && !f.showIf(data)) return;
        const v = data[f.id];
        let bad = false;
        if (f.type === 'number') bad = !Number.isSafeInteger(v) || v < 1 || v > 2000;
        else if (f.min) bad = !Array.isArray(v) || v.length < f.min;
        else if (f.required) bad = v === undefined || v === null || String(v).trim() === '';
        mark($('[data-field="' + f.id + '"]', form), bad);
      });
    }
    if (firstBad) {
      const input = $('input,select,textarea', firstBad);
      if (input) { input.focus(); firstBad.scrollIntoView({block:'center'}); }
      toast('Please complete the highlighted questions.');
      return false;
    }
    return true;
  }

  // ─── Wizard shell ───────────────────────────────────────────────────────────
  function renderWizard(kind) {
    const s = state[kind];
    const steps = kind === 'design' ? DESIGN_STEPS : REVIEW_STEPS;
    const step = steps[s.step];
    const prefix = kind;
    const isLast = s.step === steps.length - 1;
    const intro = kind === 'design'
      ? { eyebrow: 'Design a new assessment', h1: 'Design an assessment', lead: 'Five short steps. Choose the capabilities your outcomes call for. Compare formats, then explore AI use, integrity risks and access in a design plan.' }
      : { eyebrow: 'Review an existing assessment', h1: 'Review an assessment', lead: 'Four short steps. You will get a profile of the assessment’s strengths and weaknesses, practical changes in priority order, and alternative formats worth considering.' };
    const doctoral = ['DPhilM','DPhilF'].includes(s.data.programme);
    const body = step.questions ? questionsHTML(s.data) : step.fields.map(function (f) { return fieldHTML(f, s.data, prefix); }).join('');
    app.innerHTML =
      '<div class="page-head"><p class="eyebrow">' + esc(intro.eyebrow) + '</p><h1>' + esc(intro.h1) + '</h1><p class="lead">' + esc(intro.lead) + '</p>' +
      (s.step === 0 ? '<p class="small">Want to see how it works first? <button type="button" class="link-button" data-example="' + kind + '">Load a worked example (replaces current answers)</button></p>' : '') + '</div>' +
      '<nav class="stepper" aria-label="Steps"><ol>' + steps.map(function (st, i) {
        const cls = i === s.step ? 'current' : i < s.step ? 'done' : '';
        return '<li class="' + cls + '"><button type="button" data-goto="' + i + '"' + (i === s.step ? ' aria-current="step"' : '') + (i > s.step ? ' disabled' : '') + '><span class="step-n">' + (i + 1) + '</span><span class="step-t">' + esc(st.title) + '</span></button></li>';
      }).join('') + '</ol></nav>' +
      '<form class="wizard-card" id="wizard-form" autocomplete="off" novalidate><p class="step-count">Step ' + (s.step + 1) + ' of ' + steps.length + '</p><h2 id="step-heading">' + esc(step.title) + '</h2><p class="step-intro">' + esc(doctoral && step===DESIGN_STEPS[2] ? 'For a taught doctoral component, use the arrangements for that specific assessment. Ask the programme team which provisions apply.' : step.intro) + '</p>' + body +
      '<div class="wizard-actions"><button type="button" class="secondary-button" data-back' + (s.step === 0 ? ' disabled' : '') + '>Back</button>' +
      '<button type="submit" class="primary-button">' + (isLast ? (kind === 'design' ? 'Show my recommendations' : 'Show my review') : 'Continue') + '</button></div></form>' +
      assessmentTeamNote();

    const form = $('#wizard-form');
    form.addEventListener('change', function () { readStep(form, step, s.data); refreshConditional(form, step, s.data); });
    form.addEventListener('input', function (e) { if (e.target.matches('input[type=text],input[type=number],textarea')) readStep(form, step, s.data); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      readStep(form, step, s.data);
      if (!validateStep(form, step, s.data)) return;
      if (isLast) { s.done = true; if (kind === 'design') s.chosen = null; renderRoute(); scrollTop(); focusHeading(); }
      else { s.step += 1; renderRoute(); scrollTop(); focusHeading('#step-heading'); }
    });
    $('[data-back]', form).addEventListener('click', function () { readStep(form, step, s.data); s.step = Math.max(0, s.step - 1); renderRoute(); focusHeading('#step-heading'); });
    $$('[data-goto]').forEach(function (b) { b.addEventListener('click', function () { readStep(form, step, s.data); s.step = Number(b.dataset.goto); renderRoute(); focusHeading('#step-heading'); }); });
    const ex = $('[data-example]'); if (ex) ex.addEventListener('click', function () { loadExample(kind); });
    if (step.fields && step.fields.some(function (f) { return f.type === 'brief'; })) bindBrief(form, s.data);
  }

  function refreshConditional(form, step, data) {
    if (!step.fields) return;
    const note=$('.programme-example',form); if(note && note.textContent!==exampleLabel(data)) note.textContent=exampleLabel(data);
    step.fields.forEach(function (f) {
      if (!f.showIf) return;
      const w = $('[data-field="' + f.id + '"]', form);
      if (w) w.hidden = !f.showIf(data);
    });
    if (step.fields.some(function (f) { return f.id === 'groupMode'; })) {
      // Group questions appear in the diagnostic step only for group assessments.
      if (data.groupMode !== 'group') delete data.answers.groupid;
    }
  }

  // ─── Brief text and files (Review step 1) ───────────────────────────────────
  function bindBrief(form, data) {
    const input = $('input[type=file]', form);
    $('[data-choose-file]', form).addEventListener('click', function () { input.click(); });
    input.addEventListener('change', async function () {
      const file = input.files && input.files[0];
      if (!file) return;
      try {
        toast('Reading ' + file.name + ' in your browser…');
        const text = (await extractFile(file)).replace(/\r\n?/g,'\n').trim();
        if (!form.isConnected) return;
        if (!text) throw new Error('No readable text found. Paste text instead.');
        const prefix = data.brief ? '\n\n' : '';
        data.files.push({ name:file.name, text, start:data.brief.length + prefix.length });
        data.brief += prefix + text;
        form.elements.brief.value = data.brief;
        renderRoute();
        $('[data-choose-file]').focus();
        toast(file.name + ' added');
      } catch (err) { toast(file.name + ': ' + err.message); }
      finally { input.value = ''; }
    });
    $$('[data-remove-file]', form).forEach(function (b) {
      b.addEventListener('click', function () {
        data.brief = form.elements.brief.value;
        const i = Number(b.dataset.removeFile), entry = data.files[i];
        const start = entry.start, end = start + entry.text.length;
        if (data.brief.slice(start,end) !== entry.text) {
          if (!confirm('The text has changed. Remove the filename only and keep the edited text for you to revise?')) return;
        } else {
          const cut = start >= 2 && data.brief.slice(start-2,start) === '\n\n' ? start-2 : start;
          data.brief = data.brief.slice(0,cut) + data.brief.slice(end);
          data.files.forEach(x => { if (x.start >= end) x.start -= end-cut; });
        }
        form.elements.brief.value = data.brief;
        data.files.splice(i,1);
        renderRoute();
        $('[name=brief]').focus();
        toast('Review the remaining text.');
      });
    });
  }

  let reader;
  async function loadPDF() {
    if (location.protocol !== 'file:') {
      const lib = await import('./vendor/pdf.min.js');
      lib.GlobalWorkerOptions.workerSrc = new URL('assets/vendor/pdf.worker.min.js',document.baseURI).href;
      return lib;
    }
    await new Promise((resolve,reject) => {
      const script = document.createElement('script');
      script.src = 'assets/vendor/pdf-local.js';
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
    const lib = await import(window.localPDFModules[0]);
    lib.GlobalWorkerOptions.workerSrc = window.localPDFModules[1];
    return lib;
  }

  async function extractFile(file) {
    if (file.size > 10 * 1024 * 1024) throw new Error('File exceeds the 10 MB limit.');
    const ext = file.name.split('.').pop().toLowerCase();
    if (ext === 'pdf') {
      const pdfLib = await (reader ||= loadPDF());
      const pdf = await pdfLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
      const pages = [];
      try {
      for (let i = 1; i <= pdf.numPages && i <= 40; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        pages.push(content.items.map(function (it) { return it.str; }).join(' '));
      }
      return pages.join('\n\n').slice(0, 60000);
      } finally { await pdf.destroy(); }
    }
    if (ext === 'docx') {
      if (!window.mammoth) throw new Error('The Word reader did not load. Paste the text instead.');
      const result = await window.mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
      return result.value.slice(0, 60000);
    }
    if (ext === 'txt' || ext === 'md') return (await file.text()).slice(0, 60000);
    throw new Error('Use a PDF, Word (.docx) or text file.');
  }

  // ─── Worked examples ────────────────────────────────────────────────────────
  function loadExample(kind) {
    if (kind === 'design') {
      state.design.data = Object.assign(freshDesign(), {
        programme: 'MBA', course: 'Strategy', title: 'Strategic recommendation for a live organisational challenge', status: 'Summative', weighting: '40% of the course mark', cohort: 320,
        outcomes: '1. Apply strategy frameworks to a complex organisational problem.\n2. Evaluate incomplete and conflicting evidence.\n3. Reach and communicate a defensible strategic recommendation.\n4. Consider implementation risks and ethical implications.',
        caps: ['judgement', 'apply', 'critical'], judgement: 'A defensible strategic recommendation under uncertainty, with the trade-offs made explicit.',
        aiRole: 'limited', allowed: 'suggesting questions at the planning stage', excluded: 'drafting, rewriting or recommending a course of action', independence: 'important',
        existingFamilies: ['supervised', 'group'], considerations: ['language'], marking: 'moderate', oralOk: 'maybe', groupPref: 'either'
      });
      state.design.step = DESIGN_STEPS.length - 1;
    } else {
      state.review.data = Object.assign(freshReview(), {
        programme: 'MBA', course: 'Strategy', title: 'Individual strategy report', formatId: 'f20', weighting: '50%', cohort: 320, groupMode: 'individual', aiPermission: 'unstated',
        brief: 'Students write an individual 3,000-word report. Describe the strategic position of a company of your choice, summarise its competitive environment and outline the options available. Recommend a course of action. Marking criteria: understanding of concepts (30%), analysis (30%), recommendation (20%), structure and presentation (20%).',
        outcomes: '1. Apply strategy frameworks to a complex organisational problem.\n2. Reach and communicate a defensible strategic recommendation.',
        caps: ['judgement', 'apply', 'analysis'], independence: 'important',
        answers: { align: 'yes', aitest: 'pass', context: 'no', reasoning: 'partly', process: 'no', live: 'no', criteria: 'partly', aiclear: 'no', inclusive: 'unsure', workload: 'yes' },
        existingFamilies: ['submission', 'group'], considerations: ['language', 'adjustments']
      });
      state.review.step = REVIEW_STEPS.length - 1;
    }
    state[kind].done = false;
    renderRoute();
    toast('Worked example loaded. Check the answers, then continue.');
    focusHeading('#step-heading');
  }

  // ─── Shared result pieces ───────────────────────────────────────────────────
  function strategyDetails(f, open, individual) {
    return '<details' + (open ? ' open' : '') + '><summary>AI-resilient design strategies</summary><p>' + esc(f.resilient) + '</p></details>' +
      '<details><summary>AI-enabled assessment options</summary><p>' + esc(f.enhanced) + '</p></details>' +
      '<details><summary>Integrity risks</summary><p>' + esc(individual ? f.riskIndividual : f.risk) + '</p></details>' +
      '<details><summary>Inclusion</summary><p>' + esc(individual ? f.inclusionIndividual : f.inclusion) + '</p></details>';
  }

  function chips(f) {
    return '<p class="chips"><span class="chip">' + esc(f.familyLabel) + '</span><span class="chip">' + esc(f.loadLabel) + '</span>' + (f.group ? '<span class="chip">Group possible</span>' : '') + '</p>';
  }

  function wordingFor(role, d) {
    const map = { none: 'not-permitted', limited: 'limited', open: 'open', integral: 'integral' };
    if (!map[role]) return null;
    try { return W.draft({ permission: map[role], allowed: d.allowed?.trim(), excluded: d.excluded?.trim(), requirement: d.requiredAi?.trim() }).wording; } catch (e) { return null; }
  }

  function resultActions(kind) {
    return '<div class="result-actions hide-print"><button type="button" class="secondary-button" data-act="edit">Change my answers</button><button type="button" class="secondary-button" data-act="copy">Copy as text</button><button type="button" class="secondary-button" data-act="word">Download Word file (.docx)</button><button type="button" class="secondary-button" data-act="print">Print or save as PDF</button><button type="button" class="link-button" data-act="restart">Start again</button></div>';
  }

  function bindResultActions(kind, exportModel) {
    $$('[data-act]').forEach(function (b) {
      b.addEventListener('click', function () {
        const act = b.dataset.act;
        const s = state[kind];
        if (act === 'edit') { s.done = false; s.step = 0; renderRoute(); scrollTop(); focusHeading('#step-heading'); }
        else if (act === 'restart') { state[kind] = { data: kind === 'design' ? freshDesign() : freshReview(), step: 0, done: false, chosen: null }; renderRoute(); scrollTop(); focusHeading(); }
        else if (act === 'copy') copy(toText(exportModel()), 'Copied');
        else if (act === 'word') { const model = exportModel(); toWord(model).then(bytes => download(slug(model.title) + '.docx', bytes, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')).catch(() => toast('Word export unavailable. Use Copy as text or Print instead.')); }
        else if (act === 'print') window.print();
      });
    });
  }

  function assessmentTeamNote() {
    return '<aside class="team-note"><h2>Requirements and approval</h2><p>This toolkit supports pedagogical design. For advice on designing or improving an assessment, contact Teaching and Learning Enhancement (David Dodick). For the current brief template, AI-use requirements, approval routes and quality assurance, email ' + teamRef() + '.</p></aside>';
  }

  // ─── Design results ─────────────────────────────────────────────────────────
  function designInput(d) {
    return { caps: d.caps, aiRole: d.aiRole, independence: d.independence, cohort: d.cohort, marking: d.marking, oralOk: d.oralOk, groupPref: d.groupPref, existingFamilies: d.existingFamilies, limit: 5 };
  }

  function conflictHTML(list) {
    return list.length ? '<div class="conflict-note" role="note"><h2>Points to resolve</h2>' + ul(list) + '</div>' : '';
  }

  function renderDesignResults() {
    const s = state.design, d = s.data;
    const recs = L.recommend(designInput(d));
    const clashes = L.conflicts(d);
    const clashHTML = conflictHTML(clashes);
    if (!recs.length) {
      const advice = d.oralOk === 'no' && d.caps.includes('oral') ? 'Revisit the live or oral choice, or select the capabilities you can assess in writing.' :
        d.caps.includes('collab') && d.groupPref === 'individual' ? 'Revisit the choice of individual or group assessment.' :
        d.aiRole === 'integral' && d.independence === 'central' ? 'Consider separate tasks for using AI and for unaided performance.' :
        'Choose the capabilities that must be shown together. Consider where students demonstrate the others across the programme.';
      app.innerHTML = '<div class="page-head"><h1>No close match</h1><p class="lead">No suggested format covers all your choices under these conditions.</p></div>' + clashHTML +
        '<div class="wizard-card"><p>' + esc(advice) + '</p><div class="wizard-actions"><button type="button" class="primary-button" data-act="edit">Change my answers</button><a href="#formats">Explore all 40 formats</a></div></div>' + assessmentTeamNote();
      bindResultActions('design', function () { return { title:'Design', meta:[], sections:[] }; });
      return;
    }

    const chosenId = recs.some(r => r.format.id === s.chosen) ? s.chosen : recs[0].format.id;
    const f = fmtById(chosenId);
    const plan = L.designPlan(d, f);
    const roleLabel = L.AI_ROLES[d.aiRole] ? L.AI_ROLES[d.aiRole].label : 'Not stated';
    const wording = wordingFor(d.aiRole, d);

    app.innerHTML =
      '<div class="page-head"><p class="eyebrow">Design an assessment</p><h1>' + esc(d.title || 'Your assessment options') + '</h1><p class="lead">' + esc([programmeName(d), d.course, d.status, d.cohort ? d.cohort + ' students' : ''].filter(Boolean).join(' | ')) + '</p></div>' +
      resultActions('design') +
      '<section aria-labelledby="recs-h"><h2 id="recs-h">Recommended formats</h2><p class="section-intro">Ranked by fit with the capabilities you chose, the role of AI, the importance of unaided performance, variety across the course and your practical constraints. Choose one to build a design plan.</p>' +
      clashHTML + '<div class="rec-grid">' + recs.map(function (r, i) {
        const sel = r.format.id === chosenId;
        return '<article class="rec-card' + (sel ? ' selected' : '') + '"><div class="rec-head"><span class="rec-rank" aria-hidden="true">' + (i + 1) + '</span><div><h3>' + esc(displayTitle(r.format)) + '</h3><p class="fit-line"><span class="chip chip-fit chip-' + r.fit.split(' ')[0].toLowerCase() + '">' + esc(r.fit) + '</span> <span class="small">Format ' + r.format.n + ' of 40</span></p>' + chips(r.format) + '</div></div>' +
          '<p>' + esc(r.format.desc) + '</p>' +
          (r.why.length ? '<h4>Why it fits</h4>' + ul(r.why, 'why') : '') +
          (r.watch.length ? '<h4>Watch for</h4>' + ul(r.watch, 'watch') : '') +
          strategyDetails(r.format, false, d.groupPref === 'individual') +
          '<button type="button" class="' + (sel ? 'primary-button' : 'secondary-button') + ' choose-btn" data-choose="' + r.format.id + '" aria-pressed="' + sel + '">' + (sel ? 'Plan shown below' : 'Plan with this format') + '<span class="visually-hidden">: ' + esc(displayTitle(r.format)) + '</span></button></article>';
      }).join('') + '</div>' +
      '<p class="small">Want to compare more? <a href="#formats" data-formats-caps="' + esc((d.caps || []).join(',')) + '">Browse all formats filtered by your capabilities</a>.</p></section>' +

      '<section class="plan" aria-labelledby="plan-h"><h2 id="plan-h">Design plan: ' + esc(displayTitle(f)) + '</h2><p class="section-intro">' + esc(f.familyLabel) + '. ' + esc(f.indLabel) + '.</p>' +
      '<h3>1. Purpose</h3>' + (d.judgement ? '<p><strong>A strong submission shows:</strong> ' + esc(d.judgement) + '</p>' : '') +
      '<p><strong>Learning outcomes</strong></p><div class="pre">' + esc(d.outcomes) + '</div>' +
      '<h3>2. Make each capability visible</h3><div class="table-wrap" tabindex="0" role="region" aria-label="Capability evidence"><table><thead><tr><th scope="col">Capability</th><th scope="col">Fit with this format</th><th scope="col">What to ask students to do</th></tr></thead><tbody>' +
      plan.capRows.map(function (c) { return '<tr><th scope="row">' + esc(c.label) + '</th><td><span class="fit fit-' + c.fit.toLowerCase() + '">' + esc(c.fit) + '</span></td><td>' + esc(c.evidence) + (c.gap ? '<br><strong>' + esc(c.gap) + '</strong>' : '') + '</td></tr>'; }).join('') +
      '</tbody></table></div>' +
      '<h3>3. The role of AI</h3><p><strong>Your choice:</strong> ' + esc(roleLabel) + '</p>' + ul(plan.aiNotes) +
      '<p><strong>Ideas for this format</strong></p><p>' + esc(d.aiRole === 'integral' ? f.enhanced : f.resilient) + '</p>' +
      (d.aiRole !== 'integral' ? '<details><summary>AI-enabled options for this format</summary><p>' + esc(f.enhanced) + '</p></details>' : '') +
      (wording ? '<p><strong>Illustrative wording for the brief</strong></p><div class="copy-box"><div class="pre">' + esc(wording) + '</div><button type="button" class="secondary-button compact" data-copy-wording>Copy wording</button></div><p class="small">Fill in anything in square brackets, and discuss the wording with ' + teamRef() + '.</p>' : '') +
      '<h3>4. Integrity risks and how to reduce them</h3><p>' + esc(d.groupPref === 'individual' ? f.riskIndividual : f.risk) + '</p>' + ul(plan.integrity) +
      '<p class="small">A response shows what was produced under particular conditions. No combination of tasks can establish authorship with certainty.</p>' +
      '<h3>5. Inclusion and variety</h3><p>' + esc(plan.inclusion) + '</p>' + ul(plan.considerations) + '<p>' + esc(plan.variety) + '</p>' +
      briefPanel(d) + '<h3>6. Next steps</h3>' + ul(nextSteps()) + '</section>' +
      assessmentTeamNote();

    $$('[data-choose]').forEach(function (b) {
      b.addEventListener('click', function () {
        s.chosen = b.dataset.choose; renderRoute();
        const h = $('#plan-h'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); h.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }); }
      });
    });
    const cw = $('[data-copy-wording]'); if (cw) cw.addEventListener('click', function () { copy(wording, 'Wording copied'); });
    const fc = $('[data-formats-caps]'); if (fc) fc.addEventListener('click', function () { state.formats.caps = (d.caps || []).slice(); });
    bindResultActions('design', function () { return designExport(d, recs, f, plan, roleLabel, wording); });
  }

  function nextSteps() {
    return [
      'Compare a generic answer with a strong one. Which decision or use of evidence distinguishes the two?',
      'Share the draft with the Programme Director and teaching team, including how it fits the assessment mix across the programme.',
      'Contact the ' + CONFIG.assessmentTeamName + ' about requirements, the approval route and the brief template.',
      'After the first run, review the evidence it produced, marking time and student feedback, and adjust.'
    ];
  }

  function designExport(d, recs, f, plan, roleLabel, wording) {
    return {
      title: d.title || 'Assessment design plan',
      meta: [['Programme or diploma', programmeName(d)], ['Course', d.course], ['Assessment type', d.status], ['Weighting', d.weighting], ['Cohort', d.cohort], ['Chosen format', fullTitle(f)], ['Role of AI', roleLabel]],
      sections: [
        ...(L.conflicts(d).length ? [{h:'Points to resolve',blocks:[{list:L.conflicts(d)}]}] : []),
        { h: 'Recommended formats', blocks: recs.map(function (r, i) { return { h3: (i + 1) + '. ' + fullTitle(r.format) + '. ' + r.fit + '. Format ' + r.format.n, list: r.why.concat(r.watch.map(function (w) { return 'Watch for: ' + w; })) }; }) },
        { h: 'Purpose', blocks: [d.judgement ? { p: 'A strong submission shows: ' + d.judgement } : null, { pre: d.outcomes }].filter(Boolean) },
        { h: 'Make each capability visible', blocks: [{ table: [['Capability', 'Fit', 'How to evidence it']].concat(plan.capRows.map(function (c) { return [c.label, c.fit, c.evidence + (c.gap ? ' ' + c.gap : '')]; })) }] },
        { h: 'The role of AI', blocks: [{ p: 'Your choice: ' + roleLabel }, { list: plan.aiNotes }, { p: 'Ideas for this format: ' + (d.aiRole === 'integral' ? f.enhanced : f.resilient) }].concat(wording ? [{ p: 'Draft instructions for students (confirm with the ' + CONFIG.assessmentTeamName + '):' }, { pre: wording }] : []) },
        { h: 'Integrity risks and how to reduce them', blocks: [{ p: d.groupPref === 'individual' ? f.riskIndividual : f.risk }, { list: plan.integrity }] },
        { h: 'Inclusion and variety', blocks: [{ p: plan.inclusion }, { list: plan.considerations }, { p: plan.variety }] },
        briefSection(d),
        { h: 'Next steps', blocks: [{ list: nextSteps() }] }
      ]
    };
  }

  // ─── Review results ─────────────────────────────────────────────────────────
  function renderReviewResults() {
    const d = state.review.data;
    const r = L.review(d);
    const f = r.format;
    const aiRoleForWording = d.aiPermission === 'unstated' ? null : d.aiPermission;
    const wording = (d.answers.aiclear === 'no' || d.answers.aiclear === 'partly') && aiRoleForWording ? wordingFor(aiRoleForWording, d) : null;

    app.innerHTML =
      '<div class="page-head"><p class="eyebrow">Review an assessment</p><h1>' + esc(d.title || 'Your assessment review') + '</h1><p class="lead">' + esc([programmeName(d), d.course, f ? fullTitle(f) : 'Other format', d.cohort ? d.cohort + ' students' : ''].filter(Boolean).join(' | ')) + '</p></div>' +
      resultActions('review') + conflictHTML(r.clashes) +
      '<section aria-labelledby="profile-h"><h2 id="profile-h">Assessment profile</h2><div class="status-grid">' + Object.keys(r.status).map(function (k) {
        const st = r.status[k];
        return '<div class="status-tile status-' + st.level + '"><span class="status-name">' + esc(st.name) + '</span><span class="status-label">' + esc(st.label) + '</span></div>';
      }).join('') + '</div><p class="small">Based on your answers to the diagnostic questions. It is a prompt for reflection, not a score.</p></section>' +

      '<section aria-labelledby="pri-h"><h2 id="pri-h">Priorities to address</h2>' +
      (r.issues.length ? '<ol class="issue-list">' + r.issues.map(function (i) {
        return '<li class="issue issue-' + i.priority + '"><div class="issue-head"><h3>' + esc(i.title) + '</h3><span class="chip">' + esc(i.area) + '</span><span class="chip chip-' + i.priority + '">' + esc(i.priority.charAt(0).toUpperCase() + i.priority.slice(1)) + ' priority</span></div>' +
          '<p><strong>Within the current format:</strong> ' + esc(i.quick) + '</p><p><strong>Bigger change:</strong> ' + esc(i.bigger) + '</p></li>';
      }).join('') + '</ol>' : '<p>Your answers raised no specific priorities. Consider asking a colleague to answer the questions independently.</p>') +
      (r.prompts.length ? '<h3>Worth checking</h3>' + ul(r.prompts) : '') +
      (wording ? '<h3>Illustrative wording for the brief</h3><div class="copy-box"><div class="pre">' + esc(wording) + '</div><button type="button" class="secondary-button compact" data-copy-wording>Copy wording</button></div><p class="small">Discuss the wording with ' + teamRef() + '.</p>' : '') +
      '</section>' +

      (r.strengths.length ? '<section aria-labelledby="str-h"><h2 id="str-h">Strengths you identified</h2>' + ul(r.strengths, 'why') + '</section>' : '') +

      (f ? '<section aria-labelledby="fmt-h"><h2 id="fmt-h">Strengthening this format: ' + esc(f.title) + '</h2>' +
        '<h3>The current AI position</h3>' + ul(r.aiNotes) +
        '<h3>Reducing integrity risk</h3><p>' + esc(d.groupMode === 'group' ? f.risk : f.riskIndividual) + '</p>' + ul(r.integrity) +
        '<h3>Format-specific ideas</h3>' + strategyDetails(f, true, d.groupMode !== 'group') + '</section>' : '') +

      (r.considerations.length ? '<section aria-labelledby="inc-h"><h2 id="inc-h">Your cohort</h2>' + ul(r.considerations) + '</section>' : '') +
      (r.briefNotes.length ? '<section aria-labelledby="brief-h"><h2 id="brief-h">Keyword checks on your brief text</h2><p class="small">These prompts use words in the text. They cannot judge alignment, permissions or compliance.</p>' + ul(r.briefNotes) + '</section>' : '') +

      '<section aria-labelledby="alt-h"><h2 id="alt-h">Alternative formats worth considering</h2><p class="section-intro">Alternatives use your capabilities, AI choices, cohort and workload answer. Your choice about a live or oral element also applies. Keep the current format if it already gives the evidence you need.</p>' +
      '<div class="rec-grid">' + (r.alternatives.length ? '' : '<p>No close alternative matches these choices. Consider adapting the current task.</p>') + r.alternatives.map(function (a) {
        return '<article class="rec-card"><h3>' + esc(displayTitle(a.format)) + '</h3><p class="fit-line"><span class="chip chip-fit chip-' + a.fit.split(' ')[0].toLowerCase() + '">' + esc(a.fit) + '</span> <span class="small">Format ' + a.format.n + ' of 40</span></p>' + chips(a.format) + '<p>' + esc(a.format.desc) + '</p>' + (a.why.length ? '<h4>Why consider it</h4>' + ul(a.why, 'why') : '') + (a.watch.length ? '<h4>Watch for</h4>' + ul(a.watch, 'watch') : '') + strategyDetails(a.format, false, d.groupMode !== 'group') + '</article>';
      }).join('') + '</div>' +
      '<p><button type="button" class="secondary-button" data-redesign>Start a redesign (replaces any Design answers)</button></p></section>' +

      '<section class="pilot" aria-labelledby="pilot-h"><h2 id="pilot-h">Optional: feedback on the brief itself</h2><p>The Oxford Saïd assessment review pilot in ChatGPT Edu reads a completed brief and its marking criteria and suggests improvements using the 40 formats. Its suggestions need your academic judgement.</p>' +
      '<p><a class="secondary-button" href="' + esc(CONFIG.pilotUrl) + '" target="_blank" rel="noopener noreferrer">Open the review pilot<span class="visually-hidden"> (opens in a new tab)</span></a></p><p class="small">Nothing is transferred automatically. Use an example you are authorised to share and omit personal, commercially sensitive or confidential material. Sign in with Oxford SSO, use the University of Oxford ChatGPT Edu workspace, then select “Try in chat”.</p></section>' +

      briefPanel(d) + '<section aria-labelledby="next-h"><h2 id="next-h">Next steps</h2>' + ul(['Agree which priorities to act on with the Programme Director and teaching team.', 'Try the revised task with a colleague. Agree what evidence would distinguish a strong answer.', 'Contact the ' + CONFIG.assessmentTeamName + ' before changing the format, weighting or brief, so the right approval route is followed.']) + '</section>' +
      assessmentTeamNote();

    const cw = $('[data-copy-wording]'); if (cw) cw.addEventListener('click', function () { copy(wording, 'Wording copied'); });
    $('[data-redesign]').addEventListener('click', function () {
      const roleMap = { none: 'none', limited: 'limited', open: 'open', integral: 'integral', unstated: 'undecided' };
      state.design = { data: Object.assign(freshDesign(), { programme: d.programme, otherProgramme:d.otherProgramme, course: d.course, title: d.title, weighting: d.weighting, cohort: d.cohort, outcomes: d.outcomes, caps: d.caps.slice(), aiRole: roleMap[d.aiPermission], oralOk:d.oralOk, independence: d.independence, existingFamilies: d.existingFamilies.slice(), considerations: d.considerations.slice(), groupPref: d.groupMode || 'individual' }), step: 0, done: false, chosen: null };
      location.hash = '#design';
      toast('Review answers copied. Revisit each step to refine the design.');
    });
    bindResultActions('review', function () { return reviewExport(d, r, wording); });
  }

  function reviewExport(d, r, wording) {
    const f = r.format;
    return {
      title: d.title || 'Assessment review',
      meta: [['Programme or diploma', programmeName(d)], ['Course', d.course], ['AI in the brief', L.AI_ROLES[d.aiPermission]?.label || 'Not stated'], ['Format', f ? fullTitle(f) : 'Other'], ['Weighting', d.weighting], ['Cohort', d.cohort]],
      sections: [
        ...(r.clashes.length ? [{h:'Points to resolve',blocks:[{list:r.clashes}]}] : []),
        { h: 'Assessment profile', blocks: [{ table: [['Area', 'Status']].concat(Object.keys(r.status).map(function (k) { return [r.status[k].name, r.status[k].label]; })) }] },
        { h: 'Priorities to address', blocks: r.issues.map(function (i) { return { h3: i.title + ' (' + i.priority + ' priority)', list: ['Within the current format: ' + i.quick, 'Bigger change: ' + i.bigger] }; }).concat(r.prompts.length ? [{ h3: 'Worth checking', list: r.prompts }] : []).concat(wording ? [{ h3: 'Illustrative wording for discussion with the Assessment Team', pre: wording }] : []) },
        { h: 'Strengths you identified', blocks: [{ list: r.strengths }] },
        f ? { h: 'Strengthening this format', blocks: [{ list: r.aiNotes }, { p: d.groupMode === 'group' ? f.risk : f.riskIndividual }, { list: r.integrity }, { p: 'Designing for AI resilience: ' + f.resilient }, { p: 'Building purposeful AI use into the task: ' + f.enhanced }] } : null,
        r.considerations.length ? { h: 'Your cohort', blocks: [{ list: r.considerations }] } : null,
        r.briefNotes.length ? { h: 'Keyword checks on the brief text', blocks: [{ list: r.briefNotes }] } : null,
        { h: 'Alternative formats worth considering', blocks: !r.alternatives.length ? [{p:'No close alternative matches these choices. Consider adapting the current task.'}] : r.alternatives.map(function (a) { return { h3: fullTitle(a.format) + '. ' + a.fit + '. Format ' + a.format.n, list: a.why.concat(a.watch.map(function (w) { return 'Watch for: ' + w; })) }; }) },
        briefSection(d),
        { h: 'Next steps', blocks: [{ p: 'Contact the ' + CONFIG.assessmentTeamName + ' before changing the format, weighting or brief.' }] }
      ].filter(Boolean)
    };
  }

  // ─── Export ─────────────────────────────────────────────────────────────────
  function toText(m) {
    const out = [m.title, ''];
    m.meta.filter(function (x) { return x[1]; }).forEach(function (x) { out.push(x[0] + ': ' + x[1]); });
    m.sections.forEach(function (s) {
      out.push('', s.h, '');
      s.blocks.forEach(function (b) {
        if (b.h3) out.push(b.h3);
        if (b.p) out.push(b.p);
        if (b.pre) out.push(b.pre);
        if (b.list) b.list.forEach(function (i) { out.push('- ' + i); });
        if (b.table) b.table.forEach(function (row) { out.push(row.join(' | ')); });
        out.push('');
      });
    });
    out.push('Produced with the Oxford Saïd AI toolkit (' + CONFIG.version + '). Rule-based suggestions for academic review, not approval.');
    return out.join('\n').replace(/\n{3,}/g, '\n\n');
  }

  // Native OOXML export. All text is escaped and the package contains no remote resources.
  async function toWord(m) {
    const zip = new JSZip();
    const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const ns = 'http://schemas.openxmlformats.org/';
    const wordNS = ns + 'wordprocessingml/2006/main';
    const type = 'application/vnd.openxmlformats-officedocument.wordprocessingml.';
    zip.file('[Content_Types].xml', xml + '<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="'+type+'document.main+xml"/><Override PartName="/word/styles.xml" ContentType="'+type+'styles+xml"/></Types>');
    function rel(kind,target) {
      return xml + '<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+ns+'officeDocument/2006/relationships/'+kind+'" Target="'+target+'"/></Relationships>';
    }
    zip.file('_rels/.rels',rel('officeDocument','word/document.xml'));
    zip.file('word/_rels/document.xml.rels',rel('styles','styles.xml'));
    const styles = ['Normal','Title','Heading1','Heading2'].map((name,i)=>{
      const font = i ? 'Noto Serif' : 'Roboto';
      return '<w:style w:type="paragraph" w:styleId="'+name+'"'+(!i?' w:default="1"':'')+'><w:name w:val="'+name.replace('Heading','heading ')+'"/><w:pPr>'+(i?'<w:keepNext/>':'')+'<w:spacing w:before="'+(i?200:0)+'" w:after="110"/>'+(i>1?'<w:outlineLvl w:val="'+(i-2)+'"/>':'')+'</w:pPr><w:rPr><w:rFonts w:ascii="'+font+'" w:hAnsi="'+font+'"/>'+(i?'<w:b/>':'')+'<w:color w:val="'+(i?'002147':'211D1C')+'"/><w:sz w:val="'+[22,38,29,24][i]+'"/><w:lang w:val="en-GB"/></w:rPr></w:style>';
    }).join('');
    zip.file('word/styles.xml',xml+'<w:styles xmlns:w="'+wordNS+'">'+styles+'</w:styles>');
    const p = (v,style='Normal') => '<w:p><w:pPr><w:pStyle w:val="'+style+'"/></w:pPr><w:r><w:t xml:space="preserve">'+esc(String(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'')).replace(/\r?\n/g,'</w:t><w:br/><w:t xml:space="preserve">')+'</w:t></w:r></w:p>';
    let body = p(m.title,'Title');
    m.meta.forEach(([key,value])=>{ if(value) body+=p(key+': '+value); });
    for(const section of m.sections) {
      body+=p(section.h,'Heading1');
      for(const block of section.blocks) {
        if(block.h3) body+=p(block.h3,'Heading2');
        if(block.p || block.pre) body+=p(block.p || block.pre);
        if(block.list) block.list.forEach(item=>{ body+=p('• '+item); });
        if(block.table) {
          for(const row of block.table.slice(1)) {
            body+=p(row[0]+' ('+row[1]+')','Heading2');
            if(row[2]) body+=p(row[2]);
          }
        }
      }
    }
    body+=p('Oxford Saïd AI toolkit '+CONFIG.version+'. For requirements and approval, contact the '+CONFIG.assessmentTeamName+'.');
    zip.file('word/document.xml',xml+'<w:document xmlns:w="'+wordNS+'"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>');
    return zip.generateAsync({type:'uint8array',compression:'DEFLATE'});
  }


  // ─── Formats finder ─────────────────────────────────────────────────────────
  const FLAG_OPTIONS = [
    { value: 'direct', label: 'Direct evidence of individual performance', test: function (f) { return f.ind === 3; } },
    { value: 'aiFit', label: 'AI use can be built in', test: function (f) { return f.aiFit === 2; } },
    { value: 'large', label: 'Suits large cohorts', test: function (f) { return f.scale === 2; } },
    { value: 'light', label: 'Lighter marking', test: function (f) { return f.load === 1; } },
    { value: 'group', label: 'Can be a group assessment', test: function (f) { return f.group; } }
  ];

  // Everyday words faculty use, mapped to words in the format names. Matching is by word,
  // so it does not depend on the order of the 40 formats.
  const SEARCH_SYNONYMS = {
    'problem set': 'problem computation', 'calculation': 'problem computation', 'quantitative': 'problem computation',
    'report': 'report case', 'memo': 'case report', 'strategy': 'case business', 'consulting': 'project case',
    'reflection': 'portfolio reflect', 'reflective': 'portfolio reflect', 'pitch': 'presentation business plans',
    'presentation': 'presentation', 'thesis': 'dissertation thesis', 'project': 'project', 'take-home': 'take-home take-away',
    'exam': 'exam', 'viva': 'viva', 'simulation': 'simulations', 'role play': 'simulations', 'negotiation': 'simulations'
  };

  function matchesQuery(f, q) {
    if (!q) return true;
    const hay = [f.title, f.task, f.type, f.format, f.desc, f.resilient, f.enhanced].join(' ').toLowerCase();
    if (hay.indexOf(q) !== -1) return true;
    if (q === 'group') return f.group;
        const names = (f.title + ' ' + f.task + ' ' + f.type).toLowerCase();
    function match(term) {
      if (term === 'group') return f.group;
      if (term === 'leadership') return !!f.caps.reflect || !!f.caps.judgement;
      if (term === 'workplace') return !!f.caps.apply;
      if (term === 'finance') return f.caps.analysis === 2;
      if (Object.prototype.hasOwnProperty.call(SEARCH_SYNONYMS, term)) {
        return SEARCH_SYNONYMS[term].split(' ').some(w => names.includes(w));
      }
      return hay.includes(term);
    }
    if (Object.prototype.hasOwnProperty.call(SEARCH_SYNONYMS,q)) return match(q);
    return match(q) || q.split(/\s+/).every(match);


  }

  function filteredFormats(override) {
    const fs = override || state.formats;
    const q = fs.q.trim().toLowerCase();
    let list = PROFILES.formats.filter(function (f) {
      if (f.rare && fs.hideRare) return false;
      if (fs.fam && f.family !== fs.fam) return false;
      if (!fs.flags.every(function (flag) { return FLAG_OPTIONS.find(function (o) { return o.value === flag; }).test(f); })) return false;
      return matchesQuery(f, q);
    }).map(function (f) {
      const match = fs.caps.reduce(function (s, id) { return s + (f.caps[id] || 0); }, 0);
      return { f: f, match: match };
    });
    if (fs.caps.length) list = list.filter(function (x) { return fs.caps.every(function (id) { return x.f.caps[id] > 0; }); });
    // Catalogue order, or best capability match first; formats less common in business programmes last.
    list.sort(function (a, b) { return (a.f.rare - b.f.rare) || (fs.caps.length ? b.match - a.match : 0) || a.f.n - b.f.n; });
    return list;
  }

  function renderFormats() {
    const fs = state.formats;
    app.innerHTML =
      '<div class="page-head"><p class="eyebrow">Assessment formats and strategies</p><h1>40 Oxford assessment formats</h1><p class="lead">Each format comes with AI-resilient design strategies and AI-enabled assessment options. Filter by the capabilities you need to evidence and the conditions that suit your course, or browse all 40.</p>' +
      '<p class="small">Format names and descriptions: University of Oxford, “Summative assessment options at Oxford” (2022). Strategies, tags and recommendations: David Dodick, Oxford Saïd. They are suggestions for academic judgement, not University guidance. <a href="' + CONFIG.pdf + '" target="_blank" rel="noopener noreferrer">Open the PDF guide<span class="visually-hidden"> (opens in a new tab)</span></a> or read the <a href="' + CONFIG.txt + '">plain-text version</a>.</p></div>' +
      '<form class="filters" id="filters" role="search" aria-label="Filter assessment formats" onsubmit="return false">' +
      '<div class="filter-row"><div class="field"><label for="fq">Search</label><input id="fq" type="search" value="' + esc(fs.q) + '" placeholder="For example: case, pitch, portfolio, problem set, group"></div>' +
      '<div class="field"><label for="ffam">Conditions</label><select id="ffam"><option value="">All conditions</option>' + Object.keys(PROFILES.FAMILIES).map(function (k) { return '<option value="' + k + '"' + (fs.fam === k ? ' selected' : '') + '>' + esc(PROFILES.FAMILIES[k].label) + '</option>'; }).join('') + '</select></div></div>' +
      '<fieldset class="field"><legend>Capabilities to evidence (formats must cover all you select)</legend><div class="chip-choices">' + CAP_OPTIONS.map(function (o) { return '<label class="chip-choice"><input type="checkbox" name="fcap" value="' + o.value + '"' + (fs.caps.indexOf(o.value) !== -1 ? ' checked' : '') + '><span>' + esc(o.label) + '</span></label>'; }).join('') + '</div></fieldset>' +
      '<fieldset class="field"><legend>Practical needs</legend><div class="chip-choices">' + FLAG_OPTIONS.map(function (o) { return '<label class="chip-choice"><input type="checkbox" name="fflag" value="' + o.value + '"' + (fs.flags.indexOf(o.value) !== -1 ? ' checked' : '') + '><span>' + esc(o.label) + '</span></label>'; }).join('') + '</div></fieldset>' +
      '<div class="filter-foot"><label class="inline-check"><input type="checkbox" id="frare"' + (fs.hideRare ? ' checked' : '') + '> Hide the eight formats less common in business programmes (translation, music, clinical, aural and language exams)</label><button type="button" class="link-button" id="fclear">Clear filters</button></div>' +
      '</form><p id="fcount" class="result-count" role="status" aria-live="polite"></p><div id="flist" class="format-list"></div>';

    const form = $('#filters');
    let lastKey = '';
    function update() {
      fs.q = $('#fq').value;
      fs.fam = $('#ffam').value;
      fs.caps = $$('input[name=fcap]:checked', form).map(function (i) { return i.value; });
      fs.flags = $$('input[name=fflag]:checked', form).map(function (i) { return i.value; });
      fs.hideRare = $('#frare').checked;
      const key = JSON.stringify([fs.q, fs.fam, fs.caps, fs.flags, fs.hideRare]);
      if (key === lastKey) return;
      lastKey = key;
      drawList();
    }
    form.addEventListener('input', update);
    form.addEventListener('change', update);
    $('#fclear').addEventListener('click', function () { state.formats = { q: '', caps: [], fam: '', flags: [], hideRare: false }; renderFormats(); $('#fq').focus(); });
    drawList();
  }

  function drawList() {
    const fs = state.formats;
    const list = filteredFormats();
    $('#fcount').textContent = (list.length === 40 ? 'Showing all 40 formats' : list.length + (list.length === 1 ? ' format' : ' formats')) + (fs.caps.length ? ', covering each selected capability. Specialist formats appear last' : '');
    $('#flist').innerHTML = list.length ? list.map(function (x) {
      const f = x.f;
      const matchLabel = fs.caps.length ? (x.match === fs.caps.length * 2 ? 'Strong match' : x.match > fs.caps.length ? 'Mixed coverage' : 'Partial match') : '';
      const strong = Object.keys(f.caps).filter(function (k) { return f.caps[k] === 2; }).map(capLabel);
      return '<details class="format-card"><summary><span class="fc-num" aria-hidden="true">' + f.n + '</span><span class="fc-title">' + esc(f.title) + '</span><span class="fc-meta">' + esc(f.format) + ', ' + esc(f.type.charAt(0).toLowerCase() + f.type.slice(1)) + (f.rare ? '. Less common in business programmes' : '') + '</span>' + (matchLabel ? '<span class="chip chip-match">' + matchLabel + '</span>' : '') + '</summary>' +
        '<div class="fc-body"><p>' + esc(f.desc) + '</p>' + chips(f) +
        '<div class="fc-cols"><div><h3>AI-resilient design strategies</h3><p>' + esc(f.resilient) + '</p></div><div><h3>AI-enabled assessment options</h3><p>' + esc(f.enhanced) + '</p></div></div>' +
        '<p class="fc-attrib">Format ' + f.n + ' of 40, page ' + f.page + ' of the PDF guide. Strategies by David Dodick.</p>' +
        '<details class="fc-more"><summary>Integrity risks, inclusion and evidence</summary>' +
        (strong.length ? '<p><strong>Strongest evidence of:</strong> ' + esc(strong.join('; ')) + '.</p>' : '') +
        '<p><strong>Individual performance:</strong> ' + esc(f.indLabel) + '.</p>' +
        '<p><strong>Integrity risks:</strong> ' + esc(f.risk) + '</p><p><strong>Inclusion:</strong> ' + esc(f.inclusion) + '</p>' + (f.groupNote ? '<p class="small">' + esc(f.groupNote) + '</p>' : '') + '</details>' +
        '<p class="fc-actions"><a class="secondary-button" href="#review?format=' + f.id + '">Review an assessment in this format</a></p></div></details>';
    }).join('') : emptyState();
    $$('[data-relax]').forEach(function (b) { b.addEventListener('click', function () { relax(b.dataset.relax); }); });
  }

  // When filters conflict, explain why and offer the filters whose removal brings results back.
  function activeFilters() {
    const fs = state.formats;
    const out = [];
    if (fs.q.trim()) out.push({ key: 'q', label: 'search “' + fs.q.trim() + '”' });
    if (fs.fam) out.push({ key: 'fam', label: PROFILES.FAMILIES[fs.fam].label });
    fs.caps.forEach(function (c) { out.push({ key: 'cap:' + c, label: capLabel(c) }); });
    fs.flags.forEach(function (f) { out.push({ key: 'flag:' + f, label: FLAG_OPTIONS.find(function (o) { return o.value === f; }).label }); });
    if (fs.hideRare) out.push({ key: 'rare', label: 'Hide less common formats' });
    return out;
  }

  function without(key) {
    const fs = state.formats;
    const copy = { q: fs.q, fam: fs.fam, caps: fs.caps.slice(), flags: fs.flags.slice(), hideRare: fs.hideRare };
    if (key === 'q') copy.q = '';
    else if (key === 'fam') copy.fam = '';
    else if (key === 'rare') copy.hideRare = false;
    else if (key.indexOf('cap:') === 0) copy.caps = copy.caps.filter(function (c) { return c !== key.slice(4); });
    else if (key.indexOf('flag:') === 0) copy.flags = copy.flags.filter(function (f) { return f !== key.slice(5); });
    return copy;
  }

  function relax(key) {
    state.formats = without(key);
    renderFormats();
    const c = $('#fcount'); if (c) { c.setAttribute('tabindex', '-1'); c.focus(); }
  }

  function emptyState() {
    const fs = state.formats;
    const pool = PROFILES.formats.filter(function (f) { return !fs.hideRare || !f.rare; });
    const why = [];
    const famName = fs.fam ? PROFILES.FAMILIES[fs.fam].label.toLowerCase() : '';
    if (fs.fam) {
      const inFam = pool.filter(function (f) { return f.family === fs.fam; });
      fs.flags.forEach(function (flag) {
        if (inFam.some(FLAG_OPTIONS.find(function (o) { return o.value === flag; }).test)) return;
        if (flag === 'direct') why.push(fs.fam === 'submission' ? 'Students complete take-home submissions without supervision, so none gives direct evidence of what each student can do unaided. Pair the task with a supervised or live element, or look at supervised exams and live formats.' : fs.fam === 'openbook' ? 'Open-book exams are completed without supervision, so none gives direct evidence of unaided performance.' : 'Remote invigilation can be circumvented, so online exams give some, but not full, direct evidence of unaided performance.');
        else if (flag === 'aiFit') why.push('In ' + famName + ' formats, AI can feature mainly as supplied material (for example an AI-generated text to critique), not as live use.');
        else if (flag === 'large') why.push('Live and oral formats take assessor time per student, so none suits very large cohorts without sampling or several assessors.');
        else if (flag === 'light') why.push('Formats of this kind need substantial assessor time, so none counts as lighter marking.');
        else if (flag === 'group') why.push('None of the ' + famName + ' formats is normally run as a group assessment.');
      });
      fs.caps.forEach(function (c) {
        if (!inFam.some(function (f) { return f.caps[c]; })) why.push('None of the ' + famName + ' formats is tagged as evidencing ' + capLabel(c).toLowerCase() + '.');
      });
    }
    if (!why.length && fs.caps.length > 1 && !pool.some(function (f) { return fs.caps.every(function (c) { return f.caps[c]; }); })) {
      why.push('No single format covers all the capabilities you selected. Most assessments combine a main task with a smaller evidence component, or assess some capabilities elsewhere in the programme.');
    }
    if (!why.length && fs.flags.length && fs.caps.length) {
      fs.flags.forEach(function (flag) {
        const test = FLAG_OPTIONS.find(function (o) { return o.value === flag; });
        fs.caps.forEach(function (c) {
          if (!pool.some(function (f) { return test.test(f) && f.caps[c]; })) why.push('No format is tagged both “' + test.label.toLowerCase() + '” and as evidencing ' + capLabel(c).toLowerCase() + '.');
        });
      });
    }
    const options = activeFilters().map(function (f) { return { f: f, n: filteredFormats(without(f.key)).length }; })
      .filter(function (o) { return o.n > 0; });
    return '<div class="empty"><p><strong>No format meets all of these filters.</strong></p>' + why.map(function (w) { return '<p>' + esc(w) + '</p>'; }).join('') +
      (options.length ? '<p>Remove one filter to see formats:</p><ul class="relax-list">' + options.map(function (o) {
        return '<li><button type="button" class="secondary-button compact" data-relax="' + esc(o.f.key) + '">Remove “' + esc(o.f.label) + '”</button> <span class="small">(' + o.n + (o.n === 1 ? ' format' : ' formats') + ')</span></li>';
      }).join('') + '</ul>' : '<p>Try clearing the filters.</p>') + '</div>';
  }

  // ─── Home and About ─────────────────────────────────────────────────────────
  function renderHome() {
    app.innerHTML =
      '<section class="hero"><p class="eyebrow">For Oxford Saïd faculty</p><h1>Design and review assessments with AI in mind</h1><p class="lead">What should students be able to do, and where will you see them do it? Choose a starting point to explore evidence of learning, appropriate AI use and inclusive alternatives.</p></section>' +
      '<aside class="principle"><p class="eyebrow">Assessment-design principle</p><p class="principle-main">Make student learning and judgement visible.</p><p>Ask what students must demonstrate and what evidence shows their own reasoning. Keeping an assessment as it is can be the right answer.</p></aside>' +
      '<div class="path-grid">' +
      '<a class="path-card" href="#design"><span class="path-kicker">Start here if you are creating something new</span><span class="path-title">Design an assessment</span><span class="path-text">Answer five short sets of questions about outcomes, capabilities, the role of AI, the wider programme and practical constraints. Get recommended formats and a design plan you can download.</span><span class="path-go">Start designing <span aria-hidden="true">→</span></span></a>' +
      '<a class="path-card" href="#review"><span class="path-kicker">Start here if you have an assessment already</span><span class="path-title">Review an assessment</span><span class="path-text">Describe your current assessment and answer diagnostic questions. Get a profile of strengths and weaknesses, prioritised changes and alternatives worth considering.</span><span class="path-go">Start reviewing <span aria-hidden="true">→</span></span></a>' +
      '</div>' +
      '<a class="path-card path-card-wide" href="#formats"><span class="path-title">40 Oxford assessment formats</span><span class="path-text">Browse all 40 formats with AI-resilient design strategies and AI-enabled assessment options, or filter them by capability, conditions, cohort size, marking load and AI use. No questions to answer first.</span><span class="path-go">Browse formats <span aria-hidden="true">→</span></span></a>' +
      '<section class="home-notes"><div><h2>What to expect</h2>' + ul(['Try a worked example at the start of either path.', 'Your answers stay in this tab. Save the result before reloading or leaving the page.', 'Results are suggestions for your academic judgement, ranked by fixed rules. Copy, print or download the results as a Word file.']) + '</div>' +
      '<div><h2>What this toolkit does not cover</h2><p>Assessment requirements, approval routes, brief templates and quality assurance sit with the Assessment Team, who give authoritative advice on them. Contact ' + teamRef() + ' before changing an approved assessment.</p></div></section>';
  }

  function renderAbout() {
    app.innerHTML =
      '<div class="page-head"><p class="eyebrow">About</p><h1>How the toolkit works</h1><p class="lead">A pedagogical design aid for Oxford Saïd faculty, currently in user testing.</p></div>' +
      '<section class="prose"><h2>What it is for</h2><p>Design a task around course outcomes or review an existing assessment. Programme examples illustrate a possible teaching choice. They do not prescribe formats, criteria or AI permissions. For joint teaching, agree the criteria with colleagues in both subjects. The DPhil examples concern taught components only. The School’s AI and Assessment Policy informs the design prompts. For a shared course, confirm which arrangements apply to each cohort. This toolkit does not complete or record a formal review.</p>' +
      '<h2>How recommendations are produced</h2><p>Fixed rules generate the suggestions. No AI model runs here. Each format carries tags for the capabilities it can reveal, the conditions under which students complete it, how directly it shows individual performance, marking load, suitability for large cohorts and how naturally AI use can be built in. Your selections weight these tags, and the formats with the best fit are shown first, with the reasons. A shortlist can contain up to five designs or three alternatives. Every suggestion covers each selected capability to some extent. Good fit means strong evidence throughout without a major practical caveat. Fair fit indicates a trade-off. Partial fit means every selected capability needs extra support. If no format fits, you can revisit your choices. If unaided performance is central, we require some observation and prioritise it over variety. For analytical reasoning in those conditions, we require strong evidence of method. Required AI use needs a format that supports hands-on use. We omit heavy marking when capacity is limited. Check the scale of each suggestion against your assessment weighting. The eight specialist formats remain available in the finder. The finder shows formats that cover every capability you select.</p>' +
      '<p>The toolkit uses your selected capabilities to rank formats. It does not interpret the wording of your learning outcomes. Your answers determine the review profile. The toolkit cannot judge alignment or grade a brief. If you add brief text, a few keyword checks are run on it in your browser.</p>' +
      '<p>The tags and suggestions are editorial judgements by the toolkit’s author. They are starting points for discussion, not University guidance or validated measures.</p>' +
      '<h2>Sources</h2><p>Format names and descriptions are adapted from the University of Oxford document “Summative assessment options at Oxford” (2022). The author added the design strategies. The strategies shown here match the PDF guide word for word. <a href="' + CONFIG.pdf + '" target="_blank" rel="noopener noreferrer">Download the 40 formats as a PDF<span class="visually-hidden"> (opens in a new tab)</span></a> or read them in <a href="' + CONFIG.txt + '">plain text</a>.</p>' +
      '<h2>Requirements and approval</h2><p>The toolkit focuses on teaching and learning. For advice on designing or improving an assessment, contact Teaching and Learning Enhancement (David Dodick). For the current School AI and Assessment Policy, requirements, approval and quality assurance, email ' + teamRef() + '.</p>' +
      '<h2>Feedback during faculty testing</h2><p>Tell the facilitator or David Dodick which programme and task you tried. Which suggestion would you change, and why? Please flag missing contexts, access barriers or wording that could be mistaken for a requirement. Leave out student details and confidential material.</p>' +
      '<p class="small">Version ' + esc(CONFIG.version) + '.</p></section>';
  }

  // ─── Router ─────────────────────────────────────────────────────────────────
  const TITLES = { home: 'Oxford Saïd AI toolkit', design: 'Design an assessment', review: 'Review an assessment', formats: '40 Oxford assessment formats', about: 'How the toolkit works' };

  function parseHash() {
    const raw = (location.hash || '#home').slice(1);
    const parts = raw.split('?');
    const route = TITLES[parts[0]] ? parts[0] : 'home';
    return { route: route, params: new URLSearchParams(parts[1] || '') };
  }

  function renderRoute() {
    const r = parseHash();
    if (r.route === 'review' && r.params.get('format') && fmtById(r.params.get('format'))) {
      state.review = { data: Object.assign(freshReview(), { formatId: r.params.get('format') }), step: 0, done: false };
      history.replaceState(null, '', '#review');
    }
    if (r.route === 'home') renderHome();
    else if (r.route === 'design') { state.design.done ? renderDesignResults() : renderWizard('design'); }
    else if (r.route === 'review') { state.review.done ? renderReviewResults() : renderWizard('review'); }
    else if (r.route === 'formats') renderFormats();
    else if (r.route === 'about') renderAbout();
    document.title = r.route === 'home' ? TITLES.home : TITLES[r.route] + ' | Oxford Saïd AI toolkit';
    $$('.main-nav a').forEach(function (a) {
      if (a.getAttribute('href') === '#' + r.route) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  let openedForPrint = [];
  window.addEventListener('beforeprint', function () { openedForPrint = $$('main details:not([open])'); openedForPrint.forEach(function (d) { d.open = true; }); });
  window.addEventListener('afterprint', function () { openedForPrint.forEach(function (d) { d.open = false; }); openedForPrint = []; });

  window.addEventListener('hashchange', function () { renderRoute(); window.scrollTo(0, 0); focusHeading(); });
  const skip = $('.skip-link');
  if (skip) skip.addEventListener('click', function (e) { e.preventDefault(); const m = $('#main-content'); m.setAttribute('tabindex', '-1'); m.focus(); });
  renderRoute();
})();
