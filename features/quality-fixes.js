// Keep older prototype copy accurate as account and examination features grow.
const earlierDashboard=dashboard;
dashboard=function(){
  return earlierDashboard().replace('Early release: progress is stored locally on this device. This is not yet an online student account.','Student profiles and completed examination scores can be saved to your signed-in account. Topic quiz history and some local preferences remain on this device.');
};
const earlierProfile=profile;
profile=function(){
  return earlierProfile()
    .replace('Set up a profile for this device. Online registration is planned for a later release.',window.STUDYNAIJA_LOCAL?'Update your local StudyNaija learner profile.':'Set up your StudyNaija learner profile. The private beta currently uses ChatGPT sign-in.')
    .replace('Do not enter sensitive personal information. This prototype does not create an online account or synchronise across devices.',window.STUDYNAIJA_LOCAL?'Your learner profile is saved to your local StudyNaija account.':'Saved profiles can sync to your signed-in account.');
};
const earlierCloudRefresh=refreshCloud;
refreshCloud=async function(){
  await earlierCloudRefresh();
  const banner=document.getElementById('stage-note');
  if(banner)banner.textContent='StudyNaija private beta · JAMB, WAEC and NECO practice · Original sample content';
};

// Local profile settings have separate summaries and edit forms.
const hostedProfile=profile;
profile=function(){
  const options=window.STUDYNAIJA_PROFILE_OPTIONS;
  if(!options)return hostedProfile();
  const selected=data.subjects.map(subject=>subject==='Literature'?'Literature in English':subject);
  return `<div class="practice-heading"><h2>My profile</h2><p class="lead">Manage the details you use to study on StudyNaija.</p></div>
    <div class="profile-cards" id="student-profile-settings">
      <section class="panel"><h3>Personal details</h3><dl class="profile-summary">
        <div><dt>Full name</dt><dd id="profile-name-summary">${safe(data.name||'Not set')}</dd></div>
        <div><dt>Class or exam level</dt><dd id="profile-class-summary">${safe(data.class)}</dd></div></dl>
        <details><summary class="profile-edit">Edit personal details</summary>
          <form class="student-profile-form" method="post" data-profile-section="personal">
            <div class="field"><label for="student-name">Full name</label><input class="input" id="student-name" name="name" autocomplete="name" maxlength="80" required value="${safe(data.name)}"></div>
            <div class="field"><label for="student-class">Class or exam level</label><select class="input" name="class" id="student-class">${options.classes.map(level=>`<option${level===data.class?' selected':''}>${safe(level)}</option>`).join('')}</select></div>
            <button class="btn" type="submit">Save personal details</button><p class="notice" role="status"></p>
          </form>
        </details>
      </section>
      <section class="panel"><h3>School</h3>
        <p class="notice">These registration details are used to match your account to school live classes.</p>
        <dl class="profile-summary"><div><dt>School name</dt><dd id="profile-school-name">Loading…</dd></div>
          <div><dt>City</dt><dd id="profile-school-city">Loading…</dd></div><div><dt>State</dt><dd id="profile-school-state">Loading…</dd></div></dl>
        <form class="student-profile-form" method="post" data-profile-section="school" hidden><h4>Add your school details</h4>
          <div class="field"><label for="profile-school-input">School name</label><input class="input" name="school" id="profile-school-input" required maxlength="120"></div>
          <div class="field"><label for="profile-city-input">City</label><input class="input" name="city" id="profile-city-input" required maxlength="80"></div>
          <div class="field"><label for="profile-state-input">State</label><input class="input" name="state" id="profile-state-input" required maxlength="80"></div>
          <button class="btn" type="submit">Save school details</button><p class="notice" role="status"></p></form>
      </section>
      <section class="panel profile-study"><h3>Study preferences</h3>
        <dl class="profile-summary"><div><dt>Target exams</dt><dd id="profile-exam-summary">Loading…</dd></div>
          <div><dt>Subjects</dt><dd id="profile-subject-summary">${safe(selected.join(', ')||'Not set')}</dd></div></dl>
        <details><summary class="profile-edit">Edit study preferences</summary>
          <form class="student-profile-form" method="post" data-profile-section="study">
            <fieldset><legend>Target exams</legend><div class="row">
              ${options.examTypes.map(exam=>`<label><input type="checkbox" name="exams" value="${safe(exam)}"> ${safe(exam)}</label>`).join('')}</div></fieldset>
            <fieldset><legend>Subjects</legend>
              <div class="field"><label for="profile-subject-filter">Search subjects</label><input class="input" id="profile-subject-filter" type="search"></div>
              <p class="notice" id="profile-subject-count" role="status"></p>
              <div class="two">${options.subjectNames.map(subject=>`<label data-profile-subject><input type="checkbox" name="subjects" value="${safe(subject)}"${selected.includes(subject)?' checked':''}> ${safe(subject)}</label>`).join('')}</div>
              <p class="muted" id="profile-no-subjects" hidden>No matching subjects.</p></fieldset>
            <button class="btn" type="submit" disabled>Save study preferences</button><p class="notice" role="status"></p>
          </form>
        </details>
      </section>
    </div>`;
};

const beforeProfilePage=page;
page=function(name){
  beforeProfilePage(name);
  const panel=document.getElementById('student-profile-settings');
  if(name==='profile'&&panel&&!panel.dataset.ready)wireStudentProfile(panel);
};

async function wireStudentProfile(panel){
  panel.dataset.ready='true';
  const study=panel.querySelector('[data-profile-section="study"]');
  const subjects=[...study.querySelectorAll('[data-profile-subject]')];
  const count=()=>{panel.querySelector('#profile-subject-count').textContent=study.querySelectorAll('[name=subjects]:checked').length+' of 9 selected.'};
  study.addEventListener('change',count);
  count();
  panel.querySelector('#profile-subject-filter').oninput=event=>{
    const query=event.target.value.trim().toLowerCase();
    subjects.forEach(label=>{label.hidden=!label.querySelector('input').value.toLowerCase().includes(query)});
    panel.querySelector('#profile-no-subjects').hidden=subjects.some(label=>!label.hidden);
  };
  for(const form of panel.querySelectorAll('form')){
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      const button=form.querySelector('button'), status=form.querySelector('p[role=status]:last-child');
      if(button.disabled)return;
      const fields=new FormData(form), section=form.dataset.profileSection;
      const update=section==='personal'?{section,name:fields.get('name').trim(),class:fields.get('class')}
        :section==='school'?{section,school:fields.get('school'),city:fields.get('city'),state:fields.get('state')}
        :{section,exams:fields.getAll('exams'),subjects:fields.getAll('subjects')};
      if(section==='study'&&(!update.exams.length||!update.subjects.length||update.subjects.length>9)){
        status.textContent='Choose at least one exam and between one and nine subjects.';
        return;
      }
      button.disabled=true;
      status.textContent='Saving…';
      try{
        const response=await fetch('/api/profile-settings',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(update)});
        const result=await response.json();
        if(!response.ok)throw Error(result.error);
        if(section==='personal'){
          data.name=update.name;data.class=update.class;
          panel.querySelector('#profile-name-summary').textContent=data.name;
          panel.querySelector('#profile-class-summary').textContent=data.class;
        }else if(section==='school'){
          panel.querySelector('#profile-school-name').textContent=update.school.trim();
          panel.querySelector('#profile-school-city').textContent=update.city.trim();
          panel.querySelector('#profile-school-state').textContent=update.state.trim();
          form.hidden=true;
        }else{
          data.subjects=update.subjects;
          panel.querySelector('#profile-subject-summary').textContent=update.subjects.join(', ');
          panel.querySelector('#profile-exam-summary').textContent=update.exams.join(', ');
        }
        save();
        status.textContent='Changes saved.';
      }catch(error){status.textContent=error.message||'Could not save your profile.'}
      finally{button.disabled=false}
    });
  }
  try{
    const response=await fetch('/api/profile-settings',{cache:'no-store'});
    if(!response.ok)throw Error();
    const {school,exams}=await response.json();
    if(!panel.isConnected)return;
    for(const [field,value] of Object.entries(school))panel.querySelector('#profile-school-'+field).textContent=value||'Not set';
    const schoolForm=panel.querySelector('[data-profile-section="school"]');
    if(!school.name||!school.city||!school.state){
      schoolForm.elements.school.value=school.name||'';
      schoolForm.elements.city.value=school.city||'';
      schoolForm.elements.state.value=school.state||'';
      schoolForm.hidden=false;
    }
    panel.querySelector('#profile-exam-summary').textContent=exams.join(', ')||'Not set';
    study.querySelectorAll('[name=exams]').forEach(box=>{box.checked=exams.includes(box.value)});
    study.querySelector('button').disabled=false;
  }catch{
    panel.querySelectorAll('.profile-summary dd').forEach(field=>{if(field.textContent==='Loading…')field.textContent='Unavailable'});
    study.querySelector('p[role=status]:last-child').textContent='Could not load study preferences. Reopen My Profile to try again.';
  }
}
