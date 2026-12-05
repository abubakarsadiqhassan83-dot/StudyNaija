(() => {
  const key='studynaija-v5-theme';
  let alternate=false;
  try{alternate=localStorage.getItem(key)==='blue'}catch{}
  const apply=()=>{
    if(alternate)document.documentElement.dataset.studyTheme='blue';
    else delete document.documentElement.dataset.studyTheme;
  };
  apply();
  document.addEventListener('DOMContentLoaded',()=>{
    const navigation=document.querySelector('header .nav');
    const authBrand=document.querySelector('.auth-brand');
    if(!navigation&&!authBrand)return;
    const control=document.createElement('button');
    control.type='button';
    control.className='study-theme-control';
    const icon=document.createElement('span');
    icon.setAttribute('aria-hidden','true');
    control.append(icon);
    const update=()=>{
      const label=alternate?'Switch to original colors':'Switch to Blue Night';
      icon.textContent=alternate?'☀︎':'☾';
      control.title=label;
      control.setAttribute('aria-label',label);
    };
    update();
    control.addEventListener('click',()=>{
      alternate=!alternate;
      apply();
      update();
      try{localStorage.setItem(key,alternate?'blue':'original')}catch{}
    });
    if(navigation)navigation.append(control);
    else{
      const top=document.createElement('div');
      top.className='study-auth-top';
      authBrand.before(top);
      top.append(authBrand,control);
    }
  },{once:true});
})();
