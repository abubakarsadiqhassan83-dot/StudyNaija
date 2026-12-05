// Stage 3: curated starter catalogue. These are original learning notes,
// pending formal curriculum/teacher review before public release.
const catalog = [
  {id:'separation-of-powers',subject:'Government',title:'Separation of Powers',level:'SS2–SS3',intro:'Separation of powers divides the responsibilities of government among branches. The idea is to reduce abuse and encourage accountability.',points:['The legislature makes laws and checks the executive.','The executive carries out laws and public policies.','The judiciary interprets laws and resolves legal disputes.','Checks and balances allow branches to limit one another within constitutional rules.'],example:'A court may review whether an executive action is lawful. Legislative oversight also helps prevent unchecked executive authority.',terms:[['Legislature','The branch responsible for making laws.'],['Judiciary','The branch responsible for interpreting and applying the law.'],['Checks and balances','Constitutional means of limiting the powers of different branches.']],quiz:[['Which branch interprets laws?',['Judiciary','Executive','Legislature','Cabinet'],0,'The judiciary interprets laws.'],['The main purpose of separation of powers is to:',['End elections','Prevent concentration of power','Remove courts','Prevent debate'],1,'The arrangement helps limit concentration of power.']]},
  {id:'rule-of-law',subject:'Government',title:'The Rule of Law',level:'SS2–SS3',intro:'The rule of law means that public authorities and citizens are subject to law, rather than the arbitrary wishes of an individual.',points:['Nobody should be above the law.','Legal rules should be applied fairly.','Courts should be independent enough to resolve disputes.','People should have access to lawful procedures and remedies.'],example:'A government official accused of wrongdoing should be dealt with under lawful procedures, rather than receiving automatic immunity in everyday matters.',terms:[['Equality before the law','The principle that law should apply without arbitrary discrimination.'],['Due process','Fair procedures for handling legal matters.'],['Arbitrary power','Power exercised without proper lawful limits.']],quiz:[['A key principle of the rule of law is:',['Rule by personal wishes','Equality before the law','No courts','No constitution'],1,'The rule of law requires equal legal standards.'],['Due process relates to:',['Fair legal procedures','Secret punishment','Election colours','Tax exemption'],0,'Due process calls for fair procedures.']]},
  {id:'federalism',subject:'Government',title:'Federalism',level:'SS2–SS3',intro:'Federalism is a system where governing powers are constitutionally shared between a central government and regional or state governments.',points:['More than one level of government has constitutionally recognised authority.','Constitutions usually describe the distribution of powers.','Federalism can accommodate regional differences within one country.','Disputes about powers may be resolved through constitutional processes.'],example:'Nigeria has a federal government and state governments with functions assigned by the Constitution.',terms:[['Federation','A political union organised under federal principles.'],['Central government','The national level of government.'],['Division of powers','Allocation of responsibilities among levels of government.']],quiz:[['Federalism divides government authority between:',['Only courts','National and regional levels','Only soldiers','Only communities'],1,'Federalism shares authority across constitutionally recognised levels.'],['Nigeria is generally described as a:',['Federation','Absolute monarchy','City-state','Confederation only'],0,'Nigeria operates a federal constitutional system.']]},
  {id:'subject-verb-agreement',subject:'English',title:'Subject–Verb Agreement',level:'SS1–SS3',intro:'Subject–verb agreement, or concord, means matching the verb form to the grammatical subject of a sentence.',points:['Singular subjects generally use singular present-tense verb forms.','Plural subjects generally use plural present-tense verb forms.','A phrase between the subject and verb does not automatically change agreement.','Indefinite pronouns such as everyone usually take singular verbs.'],example:'“The list of names is ready.” The subject is “list”, so “is” is correct.',terms:[['Subject','The person or thing a clause is about.'],['Verb','A word expressing an action, occurrence or state.'],['Concord','Grammatical agreement between sentence elements.']],quiz:[['The teacher ___ in the classroom.',['are','is','be','were'],1,'The singular subject “teacher” takes “is”.'],['The students ___ preparing.',['is','was','are','has'],2,'The plural subject “students” takes “are”.']]},
  {id:'comprehension',subject:'English',title:'Reading Comprehension',level:'SS1–SS3',intro:'Reading comprehension involves understanding the meaning, purpose and details of a passage.',points:['Read the question before searching for evidence in the passage.','Distinguish directly stated information from reasonable inference.','Use context to understand unfamiliar words.','Support answers using information from the passage.'],example:'If a passage says a road was flooded after heavy rain, it is reasonable to infer that travel may be difficult; it does not prove that all roads were closed.',terms:[['Main idea','The central message of a passage.'],['Inference','A conclusion supported by evidence but not always stated directly.'],['Context clues','Surrounding words that help reveal meaning.']],quiz:[['The main idea of a passage is its:',['Longest word','Central message','First punctuation mark','Author biography'],1,'The main idea is the central message.'],['An inference should be:',['Supported by the passage','A random guess','Always a quotation','Unrelated to the text'],0,'Evidence must support an inference.']]},
  {id:'essay-structure',subject:'English',title:'Essay Structure',level:'SS1–SS3',intro:'A clear essay organises ideas so the reader can follow the writer’s purpose and reasoning.',points:['The introduction identifies the subject and direction of the essay.','Body paragraphs develop one central point at a time.','Examples and explanations make arguments stronger.','A conclusion ties the main ideas together without introducing unrelated points.'],example:'In an essay on school discipline, one body paragraph could explain punctuality and support it with a realistic example.',terms:[['Thesis','The main claim or controlling idea.'],['Paragraph','A group of sentences developing a related idea.'],['Conclusion','The closing section that draws ideas together.']],quiz:[['Where are the main arguments usually developed?',['Heading','Body paragraphs','Signature only','Footnote only'],1,'Body paragraphs develop arguments.'],['A strong conclusion should:',['Introduce unrelated issues','Summarise central ideas','Ignore the topic','Repeat one word'],1,'A conclusion draws the key ideas together.']]},
  {id:'figures-of-speech',subject:'Literature',title:'Figures of Speech',level:'SS1–SS3',intro:'Figures of speech use language imaginatively to create emphasis, comparison or vivid meaning.',points:['Simile compares using “like” or “as”.','Metaphor presents one thing as another.','Personification gives human characteristics to non-human things.','Hyperbole uses deliberate exaggeration for effect.'],example:'“The city never sleeps” is personification because a city is described using a human activity.',terms:[['Simile','A comparison using like or as.'],['Metaphor','A direct figurative comparison.'],['Personification','Attributing human qualities to non-human things.']],quiz:[['“She is as brave as a lion” is a:',['Simile','Metaphor','Irony','Pun'],0,'“As” signals a simile here.'],['“Time is a thief” is a:',['Simile','Metaphor','Rhyme','Stage direction'],1,'It directly presents time as a thief.']]},
  {id:'plot-and-conflict',subject:'Literature',title:'Plot and Conflict',level:'SS1–SS3',intro:'Plot is the sequence of related events in a literary work. Conflict is the struggle that drives action or change.',points:['Exposition introduces important characters and circumstances.','Rising action develops complications.','A climax is a major turning point.','Conflict may occur between characters or within a character.'],example:'A character deciding whether to tell the truth may experience internal conflict, while arguing with a rival creates external conflict.',terms:[['Plot','The structured sequence of events.'],['Climax','A key point of heightened tension or change.'],['Internal conflict','A struggle within a character.']],quiz:[['The turning point of a story is often called the:',['Climax','Preface','Glossary','Setting'],0,'The climax is a major turning point.'],['A struggle within a character is:',['External conflict','Internal conflict','Narration only','Dialogue only'],1,'Internal conflict occurs within a character.']]},
  {id:'poetry-and-tone',subject:'Literature',title:'Poetry: Tone and Mood',level:'SS2–SS3',intro:'Tone expresses the poet’s or speaker’s attitude; mood describes the emotional atmosphere experienced by the reader.',points:['Word choice often signals tone.','Images and sound patterns contribute to mood.','Tone may be joyful, bitter, reflective or solemn.','Use lines from the poem as evidence for your interpretation.'],example:'Words such as “silent”, “empty” and “dark” might contribute to a gloomy mood, depending on context.',terms:[['Tone','The attitude conveyed by a speaker or writer.'],['Mood','The atmosphere or feeling a text creates.'],['Imagery','Language that appeals to the senses.']],quiz:[['Tone is mainly the writer’s or speaker’s:',['Attitude','Page number','Birthplace','Rhyme count'],0,'Tone indicates attitude.'],['Mood refers to the:',['Font size','Atmosphere created','Publication date','Title length'],1,'Mood is the emotional atmosphere.']]},
  {id:'honesty',subject:'Islamic Studies',title:'Honesty and Trustworthiness',level:'SS1–SS3',intro:'Honesty is truthfulness in speech and conduct. Trustworthiness includes fulfilling responsibilities and protecting what is entrusted to us.',points:['Truthfulness strengthens relationships and social trust.','Keeping promises is part of responsible conduct.','Admitting mistakes helps people learn and improve.','Honesty in examinations protects fairness.'],example:'Returning an item that was entrusted to you demonstrates trustworthiness.',terms:[['Honesty','Being truthful in conduct and words.'],['Trustworthiness','Reliably fulfilling responsibilities.'],['Integrity','Doing what is right even when it is difficult.']],quiz:[['Which behaviour shows trustworthiness?',['Breaking promises','Returning entrusted property','Cheating','Deceiving friends'],1,'Returning entrusted property fulfils a responsibility.'],['Honesty in exams helps ensure:',['Fairness','Unfair advantage','Confusion','Secrecy'],0,'Honesty protects fairness.']]},
  {id:'zakat',subject:'Islamic Studies',title:'Zakat and Social Responsibility',level:'SS2–SS3',intro:'Zakat is an obligatory form of almsgiving for eligible Muslims who meet specified conditions. It supports social welfare and religious responsibility.',points:['Zakat is an important duty in Islam.','Eligibility depends on the type and amount of qualifying wealth and other conditions.','It helps support specified categories of recipients.','It reminds individuals of responsibility toward the wider community.'],example:'A qualifying person may calculate zakat on eligible savings according to the applicable rules and seek knowledgeable guidance for complex cases.',terms:[['Zakat','Obligatory charitable giving under specified rules.'],['Nisab','The qualifying wealth threshold.'],['Recipient','A person or group eligible to receive zakat.']],quiz:[['Zakat primarily concerns:',['Obligatory almsgiving','A school timetable','A type of poem','A court appeal'],0,'Zakat is an obligatory charitable duty.'],['Nisab refers to a:',['Wealth threshold','Prayer location','Writing technique','Government branch'],0,'Nisab is a qualifying threshold.']]},
  {id:'good-character',subject:'Islamic Studies',title:'Good Character and Respect',level:'SS1–SS3',intro:'Good character involves kindness, respect, self-discipline and responsible treatment of other people.',points:['Kindness should appear in words and actions.','Respect includes listening and avoiding unnecessary harm.','Self-control helps resolve disagreements peacefully.','A person’s conduct should be consistent in public and private.'],example:'Listening calmly during a disagreement and responding respectfully shows self-control.',terms:[['Character','A person’s moral qualities shown through conduct.'],['Respect','Consideration for others and their dignity.'],['Self-discipline','Ability to regulate one’s behaviour.']],quiz:[['Which action shows respect?',['Mocking others','Listening carefully','Insulting a classmate','Ignoring others deliberately'],1,'Careful listening shows respect.'],['Self-discipline means:',['Controlling behaviour','Acting without thought','Breaking promises','Avoiding responsibility'],0,'Self-discipline involves regulating behaviour.']]}
];

let activeTopic = null;
let flashIndex = 0;
let flashRevealed = false;
let topicTest = null;
const noteStorageKey=window.STUDYNAIJA_ACCOUNT_ID?'studynaija-notes-'+window.STUDYNAIJA_ACCOUNT_ID:'studynaija-notes-v1';
let noteCache = (() => {try{return JSON.parse(localStorage.getItem(noteStorageKey))||{}}catch{return {}}})();
const persistNotes = () => localStorage.setItem(noteStorageKey,JSON.stringify(noteCache));
const originalPage = page;
page = function(name){
  if(name==='notes'){
    current='notes';document.querySelectorAll('.side-link').forEach(b=>b.classList.toggle('active',b.dataset.page===name));
    $('#view').innerHTML=notesList();renderSavedNotes();return;
  }
  originalPage(name);
};
const originalRefreshCloud = refreshCloud;
refreshCloud = async function(){
  await originalRefreshCloud();
  if(!cloudReady)return;
  try{
    const result=await fetch('/api/notes',{cache:'no-store'});
    if(!result.ok)return;
    const body=await result.json();
    for(const n of body.notes) noteCache[n.topicId]=n.body;
    persistNotes();
    if(current==='notes')renderSavedNotes();
  }catch{}
};
const jambSyllabusPortal='https://ibass.jamb.gov.ng/e-syllabus';
const jambSyllabusSubjects=[
  ['Use of English','English'], ['Agricultural Science','Agricultural Science','Agriculture.f128309a62342df5b5c1.pdf'],
  ['Arabic','Arabic','Arabic.1ac9aab960d6c8a98a0d.pdf'], ['Art','Fine Arts','Art.b5ef01d7d40197b921d4.pdf'],
  ['Biology','Biology','Biology.bd7e130486cb35dbf263.pdf'], ['Chemistry','Chemistry'],
  ['Christian Religious Studies','Christian Religious Studies'], ['Commerce','Commerce','Commerce.08a92f82b2004caa2aab.pdf'],
  ['Computer Studies','Computer Studies'], ['Economics','Economics','Economics.56553ef311a8b02d297f.pdf'],
  ['French','French'], ['Geography','Geography'], ['Government','Government'], ['Hausa','Hausa'],
  ['History','History'], ['Home Economics','Home Economics'], ['Igbo','Igbo'],
  ['Islamic Studies','Islamic Studies'], ['Literature in English','Literature'], ['Mathematics','Mathematics'],
  ['Music','Music'], ['Physics','Physics'], ['Principles of Accounts','Financial Accounting'],
  ['Yoruba','Yoruba']
];

function renderJambSyllabus(){
  return `<section class="panel study-recent" aria-labelledby="jamb-syllabus-title">
    <h3 id="jamb-syllabus-title">JAMB syllabus</h3>
    <p class="muted">Choose a UTME subject, then use JAMB’s topic objectives to guide your revision. On IBASS, search for the subject and choose View Details.</p>
    <div class="field"><label for="jamb-syllabus-subject">UTME subject</label>
      <select class="input" id="jamb-syllabus-subject" onchange="updateJambSyllabus(this.selectedIndex)">
        ${jambSyllabusSubjects.map(([name])=>`<option>${name}</option>`).join('')}
      </select>
    </div>
    <div id="jamb-syllabus-actions" class="row" aria-live="polite">${jambSyllabusActions(0)}</div>
  </section>`;
}

function jambSyllabusActions(index){
  const [name, subject, pdf]=jambSyllabusSubjects[index];
  const related=catalog.some(topic=>topic.subject===subject);
  const url=pdf?`https://ibass.jamb.gov.ng/static/media/${pdf}`:jambSyllabusPortal;
  return `<a class="btn" href="${url}" target="_blank" rel="noopener noreferrer">${pdf?`Open ${name} syllabus PDF`:`Find ${name} on IBASS`} <span aria-hidden="true">↗</span></a>
    ${related?`<button type="button" class="btn outline" onclick="showJambRelatedLessons(${index})">Related StudyNaija lessons</button>`:'<small class="muted">StudyNaija lessons for this subject are not available yet.</small>'}`;
}

function updateJambSyllabus(index){
  $('#jamb-syllabus-actions').innerHTML=jambSyllabusActions(index);
}

function showJambRelatedLessons(index){
  clearTopicSearch();
  chooseSubject(jambSyllabusSubjects[index][1]);
  $('#find-topic').focus();
}

study = function(){
  const subjects=['All',...new Set(catalog.map(topic=>topic.subject))];
  const recent=(data.recentStudyTopics||[]).map(id=>catalog.find(topic=>topic.id===id)).filter(Boolean).slice(0,3);
  return `<div class="dashboard-intro study-centre-intro"><div><h2>Study Centre</h2><p>Find a lesson, review key terms, or test yourself with a short quiz.</p></div></div>
    ${recent.length?`<section class="panel study-recent" aria-labelledby="study-recent-title">
      <h3 id="study-recent-title">Continue studying</h3>
      <div class="study-recent-grid">${recent.map(topic=>`<button class="btn outline" onclick="openTopic('${topic.id}')">
        <span><strong>${safe(topic.title)}</strong><small>${safe(topic.subject)}</small></span><span aria-hidden="true">→</span>
      </button>`).join('')}</div>
    </section>`:''}
    ${renderJambSyllabus()}
    <div class="panel study-finder">
      <div class="field"><label for="find-topic">Search lessons</label><div class="study-search-row"><input class="input" type="search" id="find-topic" placeholder="Try federalism or poetry" oninput="filterTopics()"><button type="button" class="btn outline sm" id="clear-topic-search" onclick="clearTopicSearch()" hidden>Clear</button></div></div>
      <div class="row" role="group" aria-label="Filter by subject" id="subject-filters">${subjects.map(subject=>`
        <button class="btn ${subject==='All'?'':'outline'} sm" data-filter="${safe(subject)}" aria-pressed="${subject==='All'}" onclick="chooseSubject(this.dataset.filter)">${subject==='All'?'All subjects':safe(subject)}</button>`).join('')}</div>
    </div>
    <div class="row spread study-list-heading"><h3>Lessons</h3><p class="muted" id="topic-count" role="status"></p></div>
    <div id="topic-grid" class="study-cards"></div>
    <details class="panel study-request"><summary>Save a topic request on this device</summary>
      <div class="field"><label for="topic-request">Topic you want to study</label><input class="input" id="topic-request" placeholder="Type a topic"></div>
      <button class="btn outline" onclick="requestTopic()">Save request</button><p id="topic-feedback" class="notice" role="status"></p>
    </details>`;
};
let chosenSubject='All';
const originalPage2 = page;
page = function(name){originalPage2(name);if(name==='study'){chosenSubject='All';filterTopics()}};
function chooseSubject(subject){
  chosenSubject=subject;
  document.querySelectorAll('#subject-filters [data-filter]').forEach(button=>{
    const selected=button.dataset.filter===subject;
    button.classList.toggle('outline',!selected);
    button.setAttribute('aria-pressed',String(selected));
  });
  filterTopics();
}
function clearTopicSearch(){
  const input=$('#find-topic');
  input.value='';
  filterTopics();
  input.focus();
}
function filterTopics(){
  const input=$('#find-topic');
  if(!input)return;
  const term=input.value.trim().toLowerCase();
  $('#clear-topic-search').hidden=!input.value;
  const opened=new Set(data.studiedTopics||[]);
  const matches=catalog.filter(topic=>(chosenSubject==='All'||topic.subject===chosenSubject)
    && [topic.title,topic.subject,topic.intro].some(text=>text.toLowerCase().includes(term)));
  $('#topic-count').textContent=matches.length+(matches.length===1?' lesson':' lessons');
  $('#topic-grid').innerHTML=matches.length?matches.map(topic=>`
    <button class="card study-topic" onclick="openTopic('${topic.id}')">
      <span class="pill">${safe(topic.subject)}</span><strong>${safe(topic.title)}</strong>
      <span class="muted study-topic-intro">${safe(topic.intro.slice(0,103))}${topic.intro.length>103?'…':''}</span>
      <span class="study-topic-action">${opened.has(topic.id)?'Reopen lesson':'Open lesson'} <span aria-hidden="true">→</span></span>
    </button>`).join(''):'<p class="empty">No matching lessons. Try another keyword or subject.</p>';
}
function openTopic(id){
  const t=catalog.find(t=>t.id===id);if(!t)return;
  activeTopic=id;
  data.studiedTopics=[...new Set([...(data.studiedTopics||[]),id])];
  data.recentStudyTopics=[id,...(data.recentStudyTopics||[]).filter(topic=>topic!==id)].slice(0,3);
  save();
  $('#view').innerHTML=`<div class="row spread"><button class="btn outline sm" onclick="page('study')">← All lessons</button><span class="pill">${safe(t.subject)} · ${safe(t.level)}</span></div>
  <div class="panel study-lesson"><h2 id="study-lesson-title" tabindex="-1">${safe(t.title)}</h2><p class="notice">StudyNaija original practice lesson · Teacher review pending</p><div class="lesson"><h4>Overview</h4><p>${safe(t.intro)}</p><h4>Important points</h4><ol>${t.points.map(p=>`<li>${safe(p)}</li>`).join('')}</ol><h4>Practical example</h4><p>${safe(t.example)}</p><h4>Important terms</h4>${t.terms.map(([a,b])=>`<p><b>${safe(a)}:</b> ${safe(b)}</p>`).join('')}</div><div class="row"><button class="btn" onclick="startTopicTest('${id}')">Take topic quiz</button><button class="btn outline" onclick="showFlashcards('${id}')">Flashcards</button><button class="btn outline" onclick="editTopicNote('${id}')">My notes</button></div></div>`;
  document.getElementById('study-lesson-title').focus();
}
function showFlashcards(id){
  let t=catalog.find(t=>t.id===id);activeTopic=id;flashIndex=0;flashRevealed=false;renderCard(t);
}
function renderCard(t){
  let [front,back]=t.terms[flashIndex];
  $('#view').innerHTML=`<button class="btn outline sm" onclick="openTopic('${t.id}')">← Back to lesson</button><div class="panel" style="margin-top:17px;text-align:center"><span class="pill">FLASHCARD ${flashIndex+1} OF ${t.terms.length}</span><h2 style="margin:30px 0">${safe(flashRevealed?back:front)}</h2><button class="btn light" onclick="flashRevealed=!flashRevealed;renderCard(catalog.find(x=>x.id==='${t.id}'))">${flashRevealed?'Show term':'Reveal meaning'} ↻</button><div class="row spread" style="margin-top:35px"><button class="btn outline" ${flashIndex===0?'disabled':''} onclick="flashIndex--;flashRevealed=false;renderCard(catalog.find(x=>x.id==='${t.id}'))">← Previous</button><button class="btn" ${flashIndex===t.terms.length-1?'disabled':''} onclick="flashIndex++;flashRevealed=false;renderCard(catalog.find(x=>x.id==='${t.id}'))">Next →</button></div></div>`;
}
function startTopicTest(id){
  let t=catalog.find(t=>t.id===id);topicTest={id,index:0,answers:Array(t.quiz.length).fill(null)};renderTopicTest();
}
function renderTopicTest(){
  const t=catalog.find(x=>x.id===topicTest.id),q=t.quiz[topicTest.index];
  $('#view').innerHTML=`<button class="btn outline sm" onclick="openTopic('${t.id}')">← Exit quiz</button><div class="panel" style="margin-top:16px"><span class="pill">${safe(t.title)} · Question ${topicTest.index+1}/${t.quiz.length}</span><h3 style="margin-top:18px;line-height:1.5">${safe(q[0])}</h3><div class="question-options">${q[1].map((s,i)=>`<button class="option ${topicTest.answers[topicTest.index]===i?'selected':''}" onclick="topicTest.answers[topicTest.index]=${i};renderTopicTest()">${'ABCD'[i]}. ${safe(s)}</button>`).join('')}</div><div class="row spread"><button class="btn outline" ${topicTest.index===0?'disabled':''} onclick="topicTest.index--;renderTopicTest()">← Previous</button><button class="btn" onclick="${topicTest.index===t.quiz.length-1?'finishTopicTest()':'topicTest.index++;renderTopicTest()'}">${topicTest.index===t.quiz.length-1?'Submit':'Next →'}</button></div></div>`;
}
function finishTopicTest(){
  let t=catalog.find(t=>t.id===topicTest.id);let correct=t.quiz.filter((q,i)=>q[2]===topicTest.answers[i]).length;
  data.topicResults=data.topicResults||[];data.topicResults.unshift({id:t.id,correct,total:t.quiz.length,date:new Date().toISOString()});save();
  $('#view').innerHTML=`<h2>Topic quiz complete 🎉</h2><div class="panel"><div class="result-score">${correct}/${t.quiz.length}</div><p>You can review the explanations below, then revise the lesson.</p><button class="btn" onclick="openTopic('${t.id}')">Back to lesson</button>${t.quiz.map((q,i)=>`<div class="review"><b>${safe(q[0])}</b><p class="${q[2]===topicTest.answers[i]?'correct':'wrong'}">Your answer: ${topicTest.answers[i]===null?'Not answered':safe(q[1][topicTest.answers[i]])}</p><p class="correct">Correct: ${safe(q[1][q[2]])}</p><p class="muted">${safe(q[3])}</p></div>`).join('')}</div><p class="notice">Topic quizzes are formative practice and are stored locally in this release.</p>`;
}
function editTopicNote(id){
  let t=catalog.find(t=>t.id===id);activeTopic=id;
  $('#view').innerHTML=`<button class="btn outline sm" onclick="openTopic('${id}')">← Back to lesson</button><div class="panel" style="margin-top:17px"><span class="pill">YOUR PRIVATE NOTES</span><h2>${safe(t.title)}</h2><p class="muted">Summarise the lesson in your own words or write what you want to remember.</p><label for="study-note" class="notice">Your note</label><textarea id="study-note" class="input" rows="10" maxlength="5000" placeholder="My key points...">${safe(noteCache[id]||'')}</textarea><div class="row" style="margin-top:12px"><button class="btn" onclick="storeTopicNote('${id}')">Save notes</button><button class="btn outline" onclick="deleteTopicNote('${id}')">Clear note</button></div><p class="notice" id="note-status" role="status"></p></div>`;
}
async function storeTopicNote(id){
  const content=$('#study-note').value.slice(0,5000);noteCache[id]=content;persistNotes();
  $('#note-status').textContent='Saved on this device.';
  if(cloudReady){try{const r=await fetch('/api/notes',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({topicId:id,body:content})});if(!r.ok)throw new Error();$('#note-status').textContent='Saved to your signed-in account ✓';}catch{$('#note-status').textContent='Saved on this device; online sync failed.'}}
}
async function deleteTopicNote(id){$('#study-note').value='';await storeTopicNote(id);delete noteCache[id];persistNotes()}
function notesList(){
  const subjects=[...new Set(catalog.map(topic=>topic.subject))].sort();
  return `<div class="dashboard-intro"><div><h2>My Notes</h2><p>Find your saved notes and return to the lesson when you need a refresher.</p></div>
    <button class="btn" onclick="page('study')">Open Study Centre <span aria-hidden="true">→</span></button></div>
    <div class="panel two">
      <div class="field"><label for="notes-search">Search notes</label><input class="input" id="notes-search" type="search" oninput="renderSavedNotes()"></div>
      <div class="field"><label for="notes-subject">Subject</label><select class="input" id="notes-subject" onchange="renderSavedNotes()"><option value="">All subjects</option>${subjects.map(subject=>`<option>${safe(subject)}</option>`).join('')}</select></div>
    </div>
    <p id="notes-count" class="muted" role="status"></p><div id="saved-notes" class="saved-notes-grid"></div>`;
}

function renderSavedNotes(){
  const target=$('#saved-notes');
  if(!target)return;
  const search=$('#notes-search').value.trim().toLowerCase(), subject=$('#notes-subject').value;
  const saved=catalog.filter(topic=>typeof noteCache[topic.id]==='string'&&noteCache[topic.id].trim());
  const matches=saved.filter(topic=>(!subject||subject===topic.subject)
    && [topic.title,topic.subject,noteCache[topic.id]].some(value=>value.toLowerCase().includes(search)));
  $('#notes-count').textContent=matches.length+' of '+saved.length+' saved notes';
  target.innerHTML=matches.length?matches.map(topic=>{
    const body=noteCache[topic.id];
    return `<article class="panel saved-note"><span class="pill">${safe(topic.subject)}</span>
      <h3>${safe(topic.title)}</h3><p class="muted">${safe(body.slice(0,175))}${body.length>175?'…':''}</p>
      <div class="row"><button class="btn sm" onclick="editTopicNote('${topic.id}')">Open note</button>
        <button class="btn outline sm" onclick="openTopic('${topic.id}')">Open lesson</button></div></article>`;
  }).join(''):`<p class="panel muted">${saved.length?'No notes match those filters.':'No saved notes yet. Open a lesson and choose My notes to write one.'}</p>`;
}
