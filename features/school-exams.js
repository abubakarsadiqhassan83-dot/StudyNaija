// WAEC & NECO starter practice. Objective bank is shared foundational content;
// it is not represented as either board's original past papers.
const schoolSubjects=['English','Government','Literature','Islamic Studies','Economics','Commerce','Mathematics','Biology','Chemistry','Physics'];
const schoolPlanned=['Financial Accounting','Civic Education','Geography','Agricultural Science','History','Further Mathematics','French','Christian Religious Studies'];
const writingPrompts={
  English:{question:'Write an argumentative essay on the importance of reading habits among secondary-school students.',rubric:['State a clear position in the introduction.','Develop at least three arguments in separate paragraphs.','Use relevant examples and transitions.','Conclude by connecting your main arguments.','Check grammar, paragraphing and punctuation.']},
  Government:{question:'Explain five ways the rule of law helps protect citizens in a democratic society.',rubric:['Define the rule of law.','Explain equality before the law.','Discuss fair legal procedure and independent courts.','Include accountability or limits on arbitrary power.','Give five distinct, explained points.']},
  Literature:{question:'Discuss four ways conflict can develop a character in a prose narrative.',rubric:['Define conflict and distinguish internal/external conflict.','Explain how choices reveal a character.','Discuss consequences and character development.','Use examples from a studied text or a clearly identified imagined scenario.','Organise four explained points.']},
  'Islamic Studies':{question:'Explain five benefits of honesty and trustworthiness in everyday life.',rubric:['Define honesty and trustworthiness.','Explain effects on family and community relationships.','Discuss responsibility and keeping promises.','Include academic integrity as a practical example.','Present five clearly developed benefits.']},
  Economics:{question:'Explain five factors that can influence the demand for a product.',rubric:['Define demand accurately.','Distinguish a change in demand from a change in quantity demanded.','Explain income and tastes or preferences.','Discuss prices of related goods and expectations.','Develop five separate factors with examples.']},
  Commerce:{question:'Explain five ways transportation contributes to the growth of commerce.',rubric:['Explain transportation as an aid to trade.','Discuss movement of goods to markets.','Explain wider market access and distribution.','Discuss time and place utility or supply reliability.','Give five developed points with examples.']},
  Mathematics:{question:'Explain the steps used to solve a linear equation, then solve 3x + 7 = 22 and check your answer.',rubric:['Identify the variable and the equality.','Subtract 7 from each side.','Divide each side by 3.','State x = 5.','Substitute 5 back into the original equation to verify.']},
  Biology:{question:'Describe five functions of the human circulatory system.',rubric:['Identify the heart, blood and blood vessels.','Explain transport of oxygen and nutrients.','Discuss removal of wastes such as carbon dioxide.','Explain transport of hormones and immune cells.','Discuss heat distribution or body-temperature regulation.']},
  Chemistry:{question:'Distinguish physical and chemical changes, giving three examples of each.',rubric:['Define physical change.','Define chemical change.','Explain differences in chemical identity.','Provide three accurate examples of physical change.','Provide three accurate examples of chemical change.']},
  Physics:{question:'State Newton’s three laws of motion and give an example of each.',rubric:['State the first law accurately and give an example.','State the second law using force, mass and acceleration.','Give a suitable numerical or everyday example for the second law.','State the third law as an interaction pair.','Give a correct example of action and reaction forces.']}
};
let schoolBoard='WAEC',schoolBank=null,schoolQuiz=null,schoolHistory=[];
const stage5Page=page;
page=function(name){
  if(name==='neco'){
    if(mock?.active){
      if(!confirm('Leave your active JAMB mock? Your answers will remain on this device.'))return;
      stopClock();mock.active=false;
    }
    schoolBoard='NECO';current='neco';document.querySelectorAll('.side-link').forEach(b=>b.classList.toggle('active',b.dataset.page===name));
    $('#view').innerHTML=schoolHome();loadSchoolHistory();return;
  }
  if(name==='waec')schoolBoard='WAEC';
  stage5Page(name);
  if(name==='waec')loadSchoolHistory();
};
waec=function(){return schoolHome()};
function schoolHome(){
  return `<div class="practice-heading"><h2>${schoolBoard} practice</h2><p class="lead">Choose a subject, then practise objective questions or work on an essay.</p></div>
  <section class="panel practice-setup" aria-labelledby="school-setup-heading"><div class="row spread"><h3 id="school-setup-heading">Set up a session</h3><button class="btn outline sm" onclick="openExtraPractice('${schoolBoard}')">Extra practice</button></div>
  <div class="field"><label for="school-subject">Subject</label><select class="input" id="school-subject">${schoolSubjects.map(s=>`<option value="${safe(s)}">${safe(s)}</option>`).join('')}</select></div>
  <div class="two practice-modes"><div class="card"><h4>Objective practice</h4><p>8 questions · Answer review and a saved score</p><button class="btn" onclick="beginSchoolQuiz()">Start objective practice</button></div>
  <div class="card"><h4>Essay workshop</h4><p>Writing prompt · Saved draft and marking checklist</p><button class="btn" onclick="openSchoolEssay()">Open essay workshop</button></div></div></section>
  <div class="panel"><h3>More subjects coming</h3><p class="muted">${schoolPlanned.map(s=>safe(s)).join(' · ')}</p><p class="notice">The current questions are original general revision examples. These are not licensed ${schoolBoard} past questions, a full board mock, or an official grade.</p></div>
  <div class="panel"><div class="row spread"><h3>Previous ${schoolBoard} practice</h3><button class="btn outline sm" onclick="loadSchoolHistory()">Refresh</button></div><div id="school-history">${renderSchoolHistory()}</div></div>`;
}
async function loadSchoolBank(){if(schoolBank)return schoolBank;const r=await fetch('/api/school/bank',{cache:'no-store'});if(!r.ok)throw Error('Unavailable');schoolBank=(await r.json()).subjects;return schoolBank}
async function beginSchoolQuiz(){
  const control=$('#school-subject'),subject=control.value,board=schoolBoard;
  try{
    const bank=await loadSchoolBank();
    if(!control.isConnected || control.value!==subject)return;
    schoolQuiz={board,subject,index:0,answers:Array(8).fill(null),questions:bank[subject]};
    renderSchoolQuiz();
  }catch{
    if(control.isConnected)alert('Unable to load questions. Please check your connection.');
  }
}
async function openExtraPractice(board){
  current='extra-practice';
  const returnPage=board==='JAMB'?'cbt':board.toLowerCase();
  $('#view').innerHTML=`<button class="btn outline" onclick="page('${returnPage}')">Back to ${board}</button>
    <section class="panel" style="margin-top:14px"><h2>${board} extra practice</h2><div id="extra-practice-options" role="status">Loading subjects…</div></section>`;
  const target=$('#extra-practice-options');
  const endpoint='/api/extra-practice?board='+encodeURIComponent(board);
  try{
    const response=await fetch(endpoint,{cache:'no-store'});
    if(!response.ok)throw Error();
    const {subjects}=await response.json();
    if(!target.isConnected)return;
    if(!subjects.length){target.textContent='No extra questions have been added for this exam yet.';return}
    target.innerHTML=`<div class="field"><label for="extra-practice-subject">Subject</label><select class="input" id="extra-practice-subject">${subjects.map(row=>`<option value="${safe(row.subject)}">${safe(row.subject)} (${row.count} available)</option>`).join('')}</select></div>
      <button class="btn" id="extra-practice-start">Start extra practice</button><p class="notice" id="extra-practice-status"></p>`;
    const start=$('#extra-practice-start');
    start.onclick=async ()=>{
      start.disabled=true;
      const subject=$('#extra-practice-subject').value;
      try{
        const response=await fetch(endpoint+'&subject='+encodeURIComponent(subject),{cache:'no-store'});
        if(!response.ok)throw Error();
        const {questions}=await response.json();
        if(!target.isConnected)return;
        if(!questions.length)throw Error();
        schoolQuiz={board,subject,index:0,answers:Array(questions.length).fill(null),questions,endpoint:endpoint+'&subject='+encodeURIComponent(subject),returnPage};
        renderSchoolQuiz();
      }catch{if(target.isConnected)$('#extra-practice-status').textContent='Could not load questions. Try again.'}
      finally{start.disabled=false}
    };
  }catch{if(target.isConnected)target.textContent='Could not load extra practice. Go back and try again.'}
}
async function openJambMistakes(){
  current='jamb-mistakes';
  $('#view').innerHTML=`<button class="btn outline" onclick="page('cbt')">Back to JAMB</button>
    <section class="panel" style="margin-top:14px"><h2>Review mistakes</h2>
      <p class="muted">Retry up to eight questions you last answered incorrectly in recent timed mocks. These retries are untimed.</p>
      <div id="jamb-mistakes-status" role="status">Loading missed questions…</div></section>`;
  const target=$('#jamb-mistakes-status');
  try{
    const response=await fetch('/api/jamb/review-mistakes',{cache:'no-store'});
    if(!response.ok)throw Error();
    const {questions}=await response.json();
    if(!target.isConnected)return;
    if(!questions.length){target.textContent='No missed questions to review yet. Finish a timed JAMB mock to get started.';return}
    target.innerHTML=`<button class="btn" type="button">Start review · ${questions.length} questions</button>`;
    target.querySelector('button').onclick=()=>{
      schoolQuiz={board:'JAMB',subject:'Review Mistakes',index:0,answers:Array(questions.length).fill(null),questions,
        endpoint:'/api/jamb/review-mistakes',returnPage:'cbt',title:'JAMB mistake review'};
      renderSchoolQuiz();
    };
  }catch{if(target.isConnected)target.textContent='Could not load missed questions. Go back and try again.'}
}

function renderSchoolQuiz(){
  const t=schoolQuiz,q=t.questions[t.index],total=t.questions.length;
  const answered=t.answers.filter(answer=>answer!==null).length,last=t.index===total-1;
  $('#view').innerHTML=`
    <div class="practice-session-header"><div><h2>${t.title||t.board+' '+(t.endpoint?'extra practice':'objective practice')}</h2><p>${answered} of ${total} answered</p></div>
      <button class="btn outline" onclick="page('${t.returnPage||t.board.toLowerCase()}')">Exit practice</button>
    </div>
    <div class="mocklayout exam-session-layout">
      <section class="panel exam-question" aria-labelledby="exam-question-title">
        <div class="row spread"><span class="pill">${safe(q.subject||t.subject)}</span><span>Question ${t.index+1} of ${total}</span></div>
        <h3 id="exam-question-title" tabindex="-1">${safe(q.question)}</h3>
        <div class="question-options">${examAnswers(q.options,t.answers[t.index],'pickSchoolAnswer')}</div>
        <div class="row spread">
          <button class="btn outline" ${t.index===0?'disabled':''} onclick="jumpSchoolQuestion(${t.index-1})">Previous</button>
          <button class="btn" onclick="${last?'submitSchoolQuiz()':'jumpSchoolQuestion('+(t.index+1)+')'}">${last?'Submit answers':'Next question'}</button>
        </div>
      </section>
      <aside class="panel mockside" aria-label="Question navigation"><h3>Question map</h3><p class="notice">Green means answered.</p>
        <div class="qnav">${examQuestionMap(t.questions,{index:t.index,answered:(_,i)=>t.answers[i]!==null,action:'jumpSchoolQuestion'})}</div>
      </aside>
    </div>`;
}
function pickSchoolAnswer(index){
  schoolQuiz.answers[schoolQuiz.index]=index;
  renderSchoolQuiz();
  document.querySelector(`[data-exam-answer="${index}"]`)?.focus();
}
function jumpSchoolQuestion(index){
  schoolQuiz.index=index;
  renderSchoolQuiz();
  document.getElementById('exam-question-title')?.focus();
}
async function submitSchoolQuiz(){
  const t=schoolQuiz;
  if(t.answers.includes(null)&&!confirm('Some answers are blank. Submit anyway?'))return;
  $('#view').innerHTML='<div class="panel"><h3>Marking your practice...</h3></div>';
  try{
    const payload=t.endpoint?{items:t.questions.map((question,index)=>({id:question.id,answer:t.answers[index]}))}:{board:t.board,subject:t.subject,answers:t.answers};
    const r=await fetch(t.endpoint||'/api/school/submit',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
    const result=await r.json();
    if(r.status===429){
      $('#view').innerHTML=`<div class="panel"><h3>Daily practice limit reached</h3><p>${safe(result.error)}</p><button class="btn" onclick="page('dashboard')">Back to dashboard</button></div>`;
      return;
    }
    if(!r.ok)throw Error();showSchoolResult(result);
  }catch{$('#view').innerHTML=`<div class="panel"><h3>Could not submit</h3><p>Check the connection. Your answers are kept in this session.</p><button class="btn" onclick="submitSchoolQuiz()">Retry submission</button></div>`}
}
function showSchoolResult(result){
  showExamResults({...result,title:result.board+' practice results',subtitle:result.subject,percent:result.score,returnPage:result.board==='JAMB'?'cbt':result.board.toLowerCase()});
}
function renderSchoolHistory(){const rows=schoolHistory.filter(x=>x.board===schoolBoard);return rows.length?rows.slice(0,15).map(x=>`<div class="review row spread"><div><b>${safe(x.subject)}</b><span class="notice">${safe(x.date)} · ${x.correct}/${x.total} correct</span></div><span class="pill">${x.score}%</span></div>`).join(''):'<p class="muted">No saved results for this examination yet.</p>'}
async function loadSchoolHistory(){try{const r=await fetch('/api/school/history',{cache:'no-store'});if(!r.ok)throw Error();schoolHistory=(await r.json()).attempts;const el=$('#school-history');if(el)el.innerHTML=renderSchoolHistory()}catch{const el=$('#school-history');if(el)el.textContent='Unable to retrieve examination history.'}}
function openSchoolEssay(){
  const subject=$('#school-subject').value,board=schoolBoard;
  const {question,rubric}=writingPrompts[subject];
  $('#view').innerHTML=`
    <div class="practice-session-header">
      <div><h2>${board} essay workshop</h2><p>${safe(subject)}</p></div>
      <button class="btn outline" id="essay-back">Back to ${board}</button>
    </div>
    <section class="panel essay-prompt" aria-labelledby="essay-prompt-title">
      <h3 id="essay-prompt-title" tabindex="-1">Writing prompt</h3><p>${safe(question)}</p>
    </section>
    <div class="essay-workspace">
      <section class="panel" aria-labelledby="essay-editor-title">
        <div class="row spread"><h3 id="essay-editor-title"><label for="school-draft">Your answer</label></h3><span class="notice" id="essay-word-count">0 words</span></div>
        <textarea class="input" id="school-draft" rows="13" maxlength="10000" aria-describedby="essay-limit" placeholder="Write your answer here"></textarea>
        <p class="notice" id="essay-limit">Maximum 10,000 characters.</p>
        <button class="btn" id="essay-save" disabled>Save draft</button>
        <p class="notice" role="status" id="draft-status">Loading saved draft…</p>
      </section>
      <section class="panel essay-checklist" aria-labelledby="essay-checklist-title">
        <h3 id="essay-checklist-title">Marking checklist</h3>
        <p class="muted">Tick each point you covered. Use this guide to review your own answer.</p>
        <ul>${rubric.map(point=>`<li><label><input type="checkbox"><span>${safe(point)}</span></label></li>`).join('')}</ul>
      </section>
    </div>`;

  const field=$('#school-draft'), words=$('#essay-word-count');
  const status=$('#draft-status'), save=$('#essay-save');
  let savedText='', edited=false;
  const updateCount=()=>{
    const text=field.value.trim();
    const count=text?text.split(/\s+/).length:0;
    words.textContent=count+(count===1?' word':' words');
  };

  field.addEventListener('input',()=>{
    edited=true;
    updateCount();
    if(!save.disabled) status.textContent=field.value===savedText?'No unsaved changes.':'Unsaved changes.';
  });
  $('#essay-back').addEventListener('click',()=>{
    if(field.value!==savedText&&!confirm('Leave this workshop with unsaved changes?'))return;
    page(board.toLowerCase());
  });
  save.addEventListener('click',async ()=>{
    const text=field.value;
    save.disabled=true;
    status.textContent='Saving draft…';
    try{
      const response=await fetch('/api/school/essay',{
        method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({board,subject,text})
      });
      if(!response.ok)throw Error('Save failed');
      savedText=text;
      status.textContent=field.value===text?'Draft saved to your account.':'Draft saved. You have newer unsaved changes.';
    }catch{
      status.textContent='Could not save your draft. Try again before leaving.';
    }finally{
      save.disabled=false;
    }
  });

  $('#essay-prompt-title').focus();
  const params=new URLSearchParams({board,subject});
  fetch('/api/school/essay?'+params,{cache:'no-store'})
    .then(async response=>{
      if(!response.ok)throw Error('Load failed');
      const result=await response.json();
      if(!field.isConnected)return;
      savedText=result.draft||'';
      if(!edited)field.value=savedText;
      updateCount();
      status.textContent=field.value!==savedText?'Unsaved changes.':savedText?'Saved draft loaded.':'No saved draft yet.';
    })
    .catch(()=>{status.textContent='Could not load your saved draft. Saving will replace any previous draft.';})
    .finally(()=>{save.disabled=false;});
}
