const formScript = `
<script>
const form = document.getElementById('auth-form');
const password = form.elements.namedItem('password');
const toggle = document.getElementById('password-toggle');
const status = document.getElementById('form-status');
const submit = form.querySelector('button[type="submit"]');
const signup = form.dataset.mode === 'signup';
const recovery = document.getElementById('login-recovery');

toggle.addEventListener('click', () => {
  const showPassword = password.type === 'password';
  password.type = showPassword ? 'text' : 'password';
  toggle.textContent = showPassword ? 'Hide' : 'Show';
  toggle.setAttribute('aria-label', showPassword ? 'Hide password' : 'Show password');
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  status.textContent = '';
  const fields = new FormData(form);
  const body = Object.fromEntries(fields);
  if (signup) {
    if (fields.get('confirmPassword') !== body.password) {
      status.textContent = 'The passwords do not match.';
      return;
    }
    delete body.confirmPassword;
    if(form.dataset.helpInvite) body.helpInvite=form.dataset.helpInvite;

  }

  const label = submit.textContent;
  submit.disabled = true;
  submit.textContent = signup ? 'Creating account…' : 'Logging in…';
  try {
    const response = await fetch(signup ? '/auth/register' : '/auth/login', {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify(body)
    });
    const result = await response.json();
    if (!response.ok) {
      status.textContent = result.error || 'Please check your details and try again.';
      if (recovery && result.showRecovery === true) recovery.hidden = false;
      return;
    }
    window.location.assign(result.role === 'owner' ? '/admin' : form.dataset.helpInvite ? '/help?token='+form.dataset.helpInvite : form.dataset.teacherInvite ? '/teacher-join?invite='+form.dataset.teacherInvite : '/');
  } catch {
    status.textContent = 'StudyNaija could not connect. Please try again.';
  } finally {
    submit.disabled = false;
    submit.textContent = label;
  }
});
</script>`;

export function accountPage({signup = false, classes, examTypes, subjectNames, shell, escape, teacherInvite='', helpInvite='', appearance={design:'split',welcome:''}, preview=false}) {
  const title = signup ? (helpInvite?'Create a helper account':'Create your student account') : 'Welcome back';
  const intro = signup ? (helpInvite?'Use the email address that was invited.':'Choose your exams and subjects after you sign up.') : 'Sign in to continue studying or open the owner panel.';
  const tabs = `<nav class="account-tabs" aria-label="StudyNaija account">
    <a href="/login${helpInvite?'?helpInvite='+helpInvite:teacherInvite?'?teacherInvite='+teacherInvite:''}"${signup ? '' : ' aria-current="page"'}>Log in</a>
    <a href="/register${helpInvite?'?helpInvite='+helpInvite:teacherInvite?'?teacherInvite='+teacherInvite:''}"${signup ? ' aria-current="page"' : ''}>Sign up</a>
  </nav>`;
  const email = '<label>Email address<input name="email" type="email" required autocomplete="email" maxlength="254"></label>';
  const password = `<div class="account-password"><label for="account-password">Password</label>
    <div class="account-password-row">
      <input id="account-password" name="password" type="password" required
        ${signup ? 'minlength="12" maxlength="128" autocomplete="new-password" aria-describedby="password-hint"' : 'autocomplete="current-password"'}>
      <button type="button" id="password-toggle" aria-controls="account-password" aria-label="Show password">Show</button>
    </div>
    ${signup ? '<p id="password-hint" class="hint">Use 12 to 128 characters.</p>' : ''}
  </div>`;

  const teacherSchool = signup&&teacherInvite ? `<div class="account-fields">
    <label>School name<input name="school" required maxlength="120" autocomplete="organization"></label>
    <label>City<input name="city" required maxlength="80" autocomplete="address-level2"></label>
    <label>State<input name="state" required maxlength="80" autocomplete="address-level1"></label>
  </div>` : '';
  const switchUrl=(signup?'/login':'/register')+(helpInvite?'?helpInvite='+helpInvite:teacherInvite?'?teacherInvite='+teacherInvite:'');
  return shell(signup ? 'Sign up' : 'Log in', `
    <div class="account-layout" data-login-design="${appearance.design}">
      <aside class="account-welcome">
        <p class="account-welcome-label">StudyNaija</p>
        <h2>${appearance.welcome?escape(appearance.welcome):signup?'Already studying with us?':'A place to prepare for your next exam.'}</h2>
        <p>${signup?'Sign in to return to your practice, notes and results.':'Practise JAMB CBT, work through WAEC and NECO questions, and review what you got wrong.'}</p>
        <a class="account-switch" href="${switchUrl}">${signup?'Back to log in':(helpInvite?'Create a helper account':'Create a student account')} <span aria-hidden="true">→</span></a>
      </aside>
      <div class="account-form-pane">
    <div class="account-heading">${tabs}<h1>${title}</h1><p>${intro}</p></div>
    <form id="auth-form" ${preview?'inert':''} data-teacher-invite="${teacherInvite}" data-help-invite="${helpInvite}" data-mode="${signup ? 'signup' : 'login'}" method="post" action="${signup ? '/auth/register' : '/auth/login'}">
      ${signup ? '<label>Full name<input name="fullName" required maxlength="80" autocomplete="name"></label>' : ''}
      ${email}
      ${password}
      ${signup ? '<label>Confirm password<input name="confirmPassword" type="password" required minlength="12" maxlength="128" autocomplete="new-password"></label>' : ''}
      ${teacherSchool}
      <button type="submit" class="account-submit">${signup ? (helpInvite?'Create helper account':'Create student account') : 'Log in'}</button>
      <p class="error" id="form-status" role="alert"></p>
    </form>
    ${signup?'':`<p id="login-recovery" hidden><a class="account-switch" href="/forgot-password">Forgot password?</a></p>`}
    <p><a class="account-switch" href="/support">Contact support</a></p>
    </div></div>
    ${formScript}`, signup ? 'account-signup' : 'account-login');
}
