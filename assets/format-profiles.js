// Toolkit profiles for the 40 assessment formats.
// These tags drive filtering and recommendations. They are editorial judgements by the
// toolkit's author, not University classifications. Format names, descriptions and the two
// strategy columns stay in formats-data.js (kept in step with the PDF).
(function () {
  'use strict';

  // Capabilities a Saïd Business School assessment may need to evidence.
  const CAPABILITIES = [
    { id: 'know', label: 'Subject knowledge and understanding', evidence: 'Ask students to use concepts accurately in a new situation rather than restate them. Application-level multiple choice or short answers under supervised conditions give direct evidence.' },
    { id: 'analysis', label: 'Analytical and quantitative reasoning', evidence: 'Supply data or a case specific to the course, require workings and method choices, and vary parameters between cohorts or sittings.' },
    { id: 'critical', label: 'Critical evaluation of evidence and arguments', evidence: 'Give students an argument, source set or AI-generated analysis to evaluate, and mark the quality of the critique rather than the summary.' },
    { id: 'judgement', label: 'Professional judgement and decision-making', evidence: 'Ask for a recommendation under stated constraints and trade-offs, then introduce a changed condition and ask how the decision changes and why.' },
    { id: 'apply', label: 'Application to real or novel contexts', evidence: 'Ask students to apply a concept to a specific case. Offer a shared case when workplace information is sensitive.' },
    { id: 'write', label: 'Written communication', evidence: 'Name the audience and purpose. If independent writing matters, distinguish drafting from editing and identify where students write unaided.' },
    { id: 'oral', label: 'Oral communication and presentation', evidence: 'Include questions students cannot script in advance, and separate the marking of content from delivery.' },
    { id: 'collab', label: 'Teamwork and collaboration', evidence: 'Pair a group product with an individual component, such as a contribution statement, individual reflection or individual questioning.' },
    { id: 'research', label: 'Research and inquiry', evidence: 'Ask for a source trail showing how sources were found, why they were chosen and how key claims were checked.' },
    { id: 'reflect', label: 'Reflective practice and self-evaluation', evidence: 'Tie reflection to specific course moments or the student’s own practice, with evidence of what changed as a result.' },
    { id: 'create', label: 'Creative problem-solving and design', evidence: 'Assess the design rationale and the iterations, not only the final artefact.' },
    { id: 'ai', label: 'Critical and responsible use of AI', evidence: 'Specify the AI task, ask students to show the outputs they evaluated, and mark their evaluation and decisions rather than the AI output.' }
  ];

  // Families group formats by the conditions under which students complete them.
  const FAMILIES = {
    supervised: {
      label: 'Supervised exam (in person)',
      short: 'Supervised exam',
      conditions: 'Supervised',
      risk: 'Low exposure to AI during the exam itself. Questions that reward recall can still be prepared with AI beforehand, and device rules only help if they are enforced. Very predictable questions reduce what the exam can show.',
      inclusion: 'Plan for extra time, rest breaks and assistive technology. Time pressure weighs more heavily on students writing in a second language, so check that the time allowed matches the thinking you want to see.'
    },
    online: {
      label: 'Online invigilated exam',
      short: 'Online exam',
      conditions: 'Remotely supervised',
      risk: 'Remote invigilation can be circumvented, for example with a second device. Its reliability depends on the service and set-up, and students need a fair fallback if the technology fails.',
      inclusion: 'Check time zones, connectivity, a quiet space to sit the exam and compatibility with assistive technology. Agree adjustments in advance.'
    },
    openbook: {
      label: 'Open-book exam',
      short: 'Open-book exam',
      conditions: 'Unsupervised, timed',
      risk: 'Treat AI tools as available unless conditions genuinely prevent them. Short durations do not prevent AI use, and generic questions are the most exposed.',
      inclusion: 'Longer windows ease time-zone and caring pressures but can turn into an unplanned all-nighter. State the expected working time, not only the window.'
    },
    submission: {
      label: 'Take-home submission',
      short: 'Submission',
      conditions: 'Unsupervised',
      risk: 'Unsupervised. AI can produce fluent text, analysis, code and references. Typical risks are fabricated sources, generic analysis that ignores course material, and polished work the student cannot explain. Contract cheating also applies.',
      inclusion: 'Watch for deadlines that bunch with other courses. Where AI use is permitted, make sure every student has access to a University-provided tool and knows how to use it.'
    },
    live: {
      label: 'Live, oral or practical',
      short: 'Live or oral',
      conditions: 'Observed',
      risk: 'Observation samples performance on the day. It may reveal little about how prepared work was produced. Prepared material such as slides or scripts may still be AI-produced, and consistency between assessors needs planning.',
      inclusion: 'Speaking assessments can disadvantage students with anxiety, some disabilities or less fluent English for reasons unrelated to the capability. Separate content from delivery in the criteria and agree alternatives in advance.'
    }
  };

  const GROUP_NOTE = 'Group possible means the format can be run as group work, not that it must be. Teamwork is evidenced only when individual contributions are assessed.';
  const GROUP_RISK = 'In group work, individual contributions can be hard to see, and one member’s AI use may affect the shared result. Include an individual element.';
  const GROUP_INCLUSION = 'For group tasks, consider team composition, time zones, caring responsibilities and how contribution is judged. Peer assessment needs clear criteria and a way to raise concerns.';

  // c: capability ratings (2 strong, 1 some). ind: how directly it evidences individual,
  // unaided performance (3 high, 2 medium, 1 low). load: marking load (1 low, 2 medium, 3 high).
  // scale: suits large cohorts (2 yes, 1 with planning, 0 hard). aiFit: how naturally the format
  // can build in AI use (2 good, 1 limited, 0 poor). rel: relevance at Saïd Business School
  // (core or rare; rare formats are hidden unless the user asks for all 40).
  const P = {
    1:  { fam:'supervised', c:{know:2,analysis:1,critical:2,judgement:1,apply:1,write:2,ai:1}, ind:3, load:2, scale:1, aiFit:1 },
    2:  { fam:'supervised', c:{know:2,analysis:1,apply:1,ai:1}, ind:3, load:1, scale:2, aiFit:1 },
    3:  { fam:'supervised', c:{know:2,analysis:1,apply:1,critical:1,write:1,ai:1}, ind:3, load:1, scale:2, aiFit:1 },
    4:  { fam:'supervised', c:{know:1,analysis:2,apply:2,judgement:1,ai:1}, ind:3, load:2, scale:2, aiFit:1 },
    5:  { fam:'supervised', c:{know:1,write:1}, ind:3, load:2, scale:1, aiFit:0, rel:'rare' },
    6:  { fam:'online', c:{know:2,analysis:1,critical:2,judgement:1,apply:1,write:2,ai:1}, ind:2, load:2, scale:1, aiFit:1 },
    7:  { fam:'online', c:{know:2,analysis:1,apply:1,ai:1}, ind:2, load:1, scale:2, aiFit:1 },
    8:  { fam:'online', c:{know:2,analysis:1,apply:1,critical:1,write:1,ai:1}, ind:2, load:1, scale:2, aiFit:1 },
    9:  { fam:'online', c:{know:1,analysis:2,apply:2,judgement:1,ai:1}, ind:2, load:2, scale:2, aiFit:1 },
    10: { fam:'online', c:{know:1,write:1}, ind:2, load:2, scale:1, aiFit:0, rel:'rare' },
    11: { fam:'openbook', c:{know:1,analysis:1,critical:2,judgement:1,apply:1,write:2,ai:1}, ind:1, load:2, scale:1, aiFit:1 },
    12: { fam:'openbook', c:{know:1,analysis:1,apply:1,ai:1}, ind:1, load:1, scale:2, aiFit:1 },
    13: { fam:'openbook', c:{analysis:2,judgement:2,apply:2,critical:1,write:1,ai:1}, ind:1, load:2, scale:2, aiFit:1 },
    14: { fam:'openbook', c:{know:1,critical:2,write:2,analysis:1,judgement:1,research:1,apply:1,ai:2}, ind:1, load:2, scale:1, aiFit:2 },
    15: { fam:'openbook', c:{know:1,analysis:1,apply:1,ai:1}, ind:1, load:1, scale:2, aiFit:1 },
    16: { fam:'openbook', c:{know:1,analysis:2,judgement:2,apply:2,critical:1,write:1,ai:2}, ind:1, load:2, scale:1, aiFit:2 },
    17: { fam:'openbook', c:{know:1,critical:2,write:2,research:1,analysis:1,judgement:1,ai:2}, ind:1, load:2, scale:1, aiFit:2 },
    18: { fam:'openbook', c:{know:1,analysis:2,judgement:2,apply:2,critical:1,write:2,research:1,ai:2}, ind:1, load:2, scale:1, aiFit:2 },
    19: { fam:'submission', c:{know:1,apply:1,reflect:1,critical:2,write:2,research:1,analysis:1,judgement:1,ai:2}, ind:1, load:2, scale:1, aiFit:2 },
    20: { fam:'submission', c:{know:1,analysis:2,judgement:2,apply:2,critical:2,write:2,collab:1,ai:2}, ind:1, load:2, scale:2, aiFit:2, group:true },
    21: { fam:'submission', c:{know:1,judgement:1,analysis:2,apply:2,research:1,write:1,ai:2}, ind:1, load:2, scale:2, aiFit:2 },
    22: { fam:'submission', c:{write:1,oral:0,create:1,research:1,collab:1,ai:1}, ind:1, load:1, scale:2, aiFit:1, group:true },
    23: { fam:'submission', c:{know:1,judgement:2,apply:2,create:2,analysis:1,collab:1,write:1,ai:2}, ind:1, load:2, scale:2, aiFit:2, group:true },
    24: { fam:'submission', c:{write:1,know:1}, ind:1, load:2, scale:1, aiFit:1, rel:'rare' },
    25: { contextNote:'Consider a dissertation only where an extended independent investigation is already intended.', fam:'submission', c:{know:1,research:2,critical:2,analysis:2,write:2,judgement:1,reflect:0,ai:2}, ind:1, load:3, scale:1, aiFit:2 },
    26: { fam:'submission', c:{know:1,critical:2,write:2,research:2,analysis:1,ai:2}, ind:1, load:3, scale:1, aiFit:2 },
    27: { fam:'submission', c:{know:1,apply:2,analysis:2,collab:2,create:1,research:1,judgement:1,ai:2}, ind:1, load:3, scale:1, aiFit:2, group:true },
    28: { contextNote:'Use only where fieldwork or a visit is part of the course. A workplace reflection does not require a visit.', fam:'submission', c:{know:1,apply:2,reflect:1,critical:1,write:1,research:1,ai:1}, ind:1, load:2, scale:1, aiFit:1, group:true },
    29: { fam:'submission', c:{know:1,reflect:2,apply:2,create:1,write:1,critical:1,ai:2}, ind:1, load:3, scale:1, aiFit:2 },
    30: { fam:'submission', c:{know:1,research:2,critical:2,analysis:2,write:2,ai:2}, ind:1, load:3, scale:1, aiFit:2 },
    31: { fam:'submission', c:{know:1,write:2,judgement:2,apply:2,create:2,analysis:2,collab:1,research:1,ai:2}, ind:1, load:3, scale:1, aiFit:2, group:true },
    32: { fam:'submission', c:{write:1,know:1}, ind:1, load:2, scale:1, aiFit:1, rel:'rare' },
    33: { fam:'live', c:{judgement:2,apply:2,collab:2,oral:1,analysis:1,ai:1}, ind:3, load:2, scale:1, aiFit:1, group:true, oral:true },
    34: { fam:'live', c:{oral:2,judgement:1,apply:1,collab:1,critical:1,ai:1}, ind:2, load:2, scale:1, aiFit:1, group:true, oral:true },
    35: { fam:'live', c:{ai:1,oral:2,critical:2,judgement:2,know:2,research:1,reflect:1}, ind:3, load:3, scale:0, aiFit:1, oral:true },
    36: { fam:'live', c:{create:2,oral:0}, ind:3, load:3, scale:0, aiFit:0, oral:true, rel:'rare' },
    37: { fam:'live', c:{create:2,oral:0,reflect:1}, ind:2, load:2, scale:1, aiFit:1, group:true, oral:true },
    38: { fam:'live', c:{apply:2,judgement:1,oral:1}, ind:3, load:3, scale:0, aiFit:0, oral:true, rel:'rare' },
    39: { fam:'live', c:{know:1}, ind:3, load:2, scale:1, aiFit:0, rel:'rare' },
    40: { fam:'live', c:{oral:2,know:1}, ind:3, load:3, scale:0, aiFit:0, oral:true, rel:'rare' }
  };

  const LOAD_LABEL = { 1: 'Lighter marking', 2: 'Moderate marking', 3: 'Heavier marking' };
  const IND_LABEL = { 3: 'Direct observation of performance', 2: 'Some direct evidence of individual performance', 1: 'Little direct evidence of unaided performance' };

  function title(f) {
    if (/^Various$|^In relation to/i.test(f.task)) return f.type;
    if ([11,12,13,14,15,16,17,18].includes(f.n)) return f.task + (f.n < 14 ? ' (up to three hours)' : f.n < 17 ? ' (two or three day window)' : ' (long duration)');
    if ([23,24,31,32].includes(f.n)) return f.task + (f.n < 25 ? ' (short duration)' : ' (long duration)');
    return f.task;
  }

  const formats = (window.TOOLKIT_FORMATS || []).map(function (f) {
    const p = P[f.n] || { fam: 'submission', c: {}, ind: 1, load: 2, scale: 1, aiFit: 1 };
    const fam = FAMILIES[p.fam];
    return Object.assign({}, f, {
      id: 'f' + f.n,
      title: title(f),
      family: p.fam,
      familyLabel: fam.label,
      conditions: fam.conditions,
      contextNote: p.contextNote || '',
      caps: p.c,
      ind: p.ind,
      load: p.load,
      scale: p.scale,
      aiFit: p.aiFit,
      group: !!p.group,
      oral: !!p.oral,
      rare: p.rel === 'rare',
      risk: fam.risk + (p.group ? ' ' + GROUP_RISK : ''),
      inclusion: fam.inclusion + (p.group ? ' ' + GROUP_INCLUSION : ''),
      riskIndividual: fam.risk,
      inclusionIndividual: fam.inclusion,
      loadLabel: LOAD_LABEL[p.load],
      indLabel: IND_LABEL[p.ind],
      groupNote: p.group ? GROUP_NOTE : ''
    });
  });

  window.TOOLKIT_PROFILES = Object.freeze({ CAPABILITIES, FAMILIES, formats });
})();
