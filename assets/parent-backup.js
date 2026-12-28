import {get,key,atomic,apply,snapshot,signal} from './family-state.js';
import {read,profiles} from './profile-state.js?v=2';
import {activeProfile} from './profile-state.js?v=2';
import {backupVersion, mergeLevels, restoreLevels, snapshotLevels} from './progress-transfer.js?v=1';

const ar = document.documentElement.lang === 'ar';
const tr = (arText, enText) => ar ? arText : enText;
const authBase = 'https://identitytoolkit.googleapis.com/v1/accounts:';
const databaseBase = 'https://firestore.googleapis.com/v1/';

export async function request(url, {method = 'GET', token, data, form} = {}) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (data) headers['Content-Type'] = 'application/json';
  if (form) headers['Content-Type'] = 'application/x-www-form-urlencoded';
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 12000);
  try {
    const response = await fetch(url, {method, headers, body: form ? new URLSearchParams(form) : data && JSON.stringify(data), signal: abort.signal,
      cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error'});
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = Error('backup-request');
      error.status = response.status;
      error.code = result.error?.status;
      error.reason = result.error?.message?.split(' : ')[0];
      throw error;
    }
    return result;
  } finally {
    clearTimeout(timeout);
  }
}

export async function mountParentBackup(root, playerLabel) {
  let config;
  try { config = await request('/assets/parent-backup-config.json'); } catch { return; }
  if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(config.projectId ?? '') ||
      !/^AIza[a-zA-Z0-9_-]{30,45}$/.test(config.apiKey ?? '')) return;

  const authForm = root.querySelector('[data-parent-auth]');
  const account = root.querySelector('[data-parent-tools]');
  const status = root.querySelector('[data-parent-status]');
  const slot = account.querySelector('select');
  const pending = root.querySelector('[data-parent-pending]');
  const reset = root.querySelector('[data-parent-reset]');
  const emailInput = authForm.elements.email;
  const password = authForm.elements.password;
  const storageKey = 'fudool-parent-session-v1:' + config.projectId;
  const apiKey = '?key=' + encodeURIComponent(config.apiKey);
  const rejectedSession = new Set(['INVALID_REFRESH_TOKEN', 'TOKEN_EXPIRED', 'USER_DISABLED',
    'USER_NOT_FOUND', 'PROJECT_NUMBER_MISMATCH']);
  let session;
  let busy = false;
  const initialId=activeProfile().id;
  const syncArea=document.createElement('section');
  slot.closest('label').before(syncArea);
  function syncPanel(){
    syncArea.replaceChildren();
    if(!session?.verified||!config.familySync)return;
    const binding=get('binding',initialId);
    const message=document.createElement('p');
    message.textContent=tr('المزامنة الاختيارية تحفظ الجولات والنجوم والحكايات والمفضلة والشخصية وفئة العمر دون الاسم.','Optional sync stores rounds, stars, stories, favourites, avatar and age range without a nickname.');
    syncArea.append(message);
    function button(label,action){
      const b=document.createElement('button');b.className='button button-white';b.type='button';b.textContent=label;
      b.onclick=()=>run(async()=>{if(activeProfile().id!==initialId)return location.reload();await action()});
      syncArea.append(b);
    }
    if(!binding.uid){
      button(tr('تفعيل مزامنة هذا اللاعب','Enable player sync'),async()=>{
        if(!confirm(tr('ربط اللاعب الحالي بحساب الأهل وتفعيل المزامنة التلقائية؟','Link this player and enable automatic sync?')))return;
        const cloud=await import('./family-cloud.js');
        await cloud.enable(config,session.uid,await accessToken(),initialId);
        signal();status.textContent=tr('تم ربط اللاعب.','Player linked.');
      });
    }else{
      if(binding.uid===session.uid)button(tr('مزامنة الآن','Sync now'),async()=>{
        const cloud=await import('./family-cloud.js');
        await cloud.sync(config,session.uid,await accessToken(),initialId,true);
        signal();status.textContent=tr('اكتملت المزامنة.','Sync complete.');
      });
      button(tr('إيقاف المزامنة على الجهاز','Disconnect on this device'),async()=>{
        if(confirm(tr('فصل هذا الملف؟ تبقى النسختان محفوظتين.','Disconnect this player and keep both copies?'))){
          (await import('./family-cloud.js')).disconnect(initialId);signal();
        }
      });
    }
    button(tr('استعادة لاعب من العائلة','Recover family player'),async()=>{
      const cloud=await import('./family-cloud.js');
      const slots=await cloud.listSlots(config,session.uid,await accessToken());
      const options=slots.map((x,i)=>x&&!profiles().some(p=>get('binding',p.id).owner===x.owner)?
        (i+1)+' · '+x.data.profile.avatar+' · '+x.data.profile.age+' · ★ '+Array.from(x.data.levels).reduce((sum,v)=>sum+(Number(v)||0),0):null).filter(Boolean);
      if(!options.length){status.textContent=tr('لا توجد ملفات أخرى لاستعادتها.','No other players to restore.');return}
      if(profiles().length>=6){status.textContent=tr('بلغت الحد الأقصى للملفات المحلية.','Local profiles are full.');return}
      const n=Number(prompt(tr('أدخل رقم الملف لاستعادته كلاعب مستقل','Enter the number to recover as a separate player')+'\n'+options.join('\n')));
      if(!options.some(x=>x.startsWith(n+' ·')))return;
      const nickname=prompt(tr('اسم مستعار على هذا الجهاز','Nickname for this device'));
      if(!nickname?.trim())return;
      cloud.recover(slots[n-1],session.uid,n,nickname);location.reload();
    });
  }

  function auth(action, data) {
    return request(authBase + action + apiKey, {method: 'POST', data});
  }

  function saveSession() {
    try {
      if (session) {
        const {email, uid, refreshToken, verified} = session;
        localStorage.setItem(storageKey, JSON.stringify({email, uid, refreshToken, verified}));
      } else {
        localStorage.removeItem(storageKey);
      }
    } catch {
      // The current page still works if device storage is unavailable.
    }
  }

  function validAccount(saved) {
    return /^[\w-]{1,128}$/.test(saved?.uid ?? '') &&
      typeof saved.email === 'string' && saved.email.includes('@') &&
      typeof saved.refreshToken === 'string' && saved.refreshToken.length > 0;
  }

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (validAccount(saved)) session = saved;
  } catch {
    // A malformed entry is equivalent to opening the app signed out.
  }

  async function accessToken(refresh = false) {
    if (!session) throw Error('missing session');
    if (!refresh && session.token && session.expiresAt > Date.now() + 60000) return session.token;
    let updated;
    try {
      updated = await request('https://securetoken.googleapis.com/v1/token' + apiKey, {
        method: 'POST', form: {grant_type: 'refresh_token', refresh_token: session.refreshToken},
      });
    } catch (error) {
      if (rejectedSession.has(error.reason)) {
        session = undefined;
        saveSession();
      }
      throw error;
    }
    if (updated.user_id !== session.uid || !updated.id_token || !updated.refresh_token) {
      session = undefined;
      saveSession();
      throw Error('invalid session');
    }
    session.token = updated.id_token;
    session.refreshToken = updated.refresh_token;
    session.expiresAt = Date.now() + Number(updated.expires_in) * 1000;
    saveSession();
    return session.token;
  }

  async function checkEmail(refresh = false) {
    const idToken = await accessToken(refresh);
    const user = (await auth('lookup', {idToken})).users?.[0];
    if (user?.localId !== session.uid) throw Error('invalid account');
    session.email = user.email || session.email;
    session.verified = user.emailVerified === true;
    saveSession();
    return session.verified;
  }

  const database = 'projects/' + config.projectId + '/databases/(default)';
  function documentName(number) {
    return database + '/documents/familyBackups/' + encodeURIComponent(session.uid) + '/slots/' + number;
  }
  function commit(writes) {
    return request(databaseBase + database + '/documents:commit',
      {method: 'POST', token: session.token, data: {writes}});
  }
  async function readSlot(number) {
    try {
      const document = await request(databaseBase + documentName(number), {token: session.token});
      if (Number(document.fields?.version?.integerValue) !== backupVersion ||
          typeof document.fields?.levels?.stringValue !== 'string') throw Error('backup version');
      return {levels: document.fields.levels.stringValue, updated: document.updateTime};
    } catch (error) {
      if (error.status === 404) return {levels: ''};
      throw error;
    }
  }

  async function saveSlot(number, levels, emptyOnly) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const remote = await readSlot(number);
      if(emptyOnly&&remote.levels)throw Error("occupied");
      const combined = mergeLevels(remote.levels, levels);
      if (combined === remote.levels) return;
      const currentDocument = remote.updated ? {updateTime: remote.updated} : {exists: false};
      const update = {name: documentName(number),
        fields: {version: {integerValue: String(backupVersion)}, levels: {stringValue: combined}}};
      try {
        await commit([{update, currentDocument}]);
        return;
      } catch (error) {
        if (attempt === 2 || !([409, 412].includes(error.status) || error.code === 'FAILED_PRECONDITION' ||
                                    error.code === 'ALREADY_EXISTS')) throw error;
      }
    }
  }

  function showAccount() {
    authForm.hidden = !!session;
    pending.hidden = !session || session.verified === true;
    account.hidden = !session || session.verified !== true;
    reset.hidden=!!session;
    syncPanel();
    pending.querySelector('[data-parent-pending-email]').textContent = session?.email ?? '';
    account.querySelector('[data-parent-email]').textContent = session?.email ?? '';
    account.querySelector('[data-parent-player]').textContent = playerLabel();
  }

  async function run(operation, {quiet = false} = {}) {
    if (busy) return;
    if(activeProfile().id!==initialId)return location.reload();
    busy = true;slot.disabled=true;
    root.setAttribute('aria-busy', 'true');
    for (const button of root.querySelectorAll('button')) button.disabled = true;
    try { await operation(); }
    catch (error) {
      if (!quiet) {
        if(error.message==='no free slot'){
          status.textContent=tr('امتلأت ملفات العائلة الستة. استعد ملفًا موجودًا.','Six family profiles are already linked. Recover an existing player.');
        }else if (error.reason === 'EMAIL_EXISTS') {
          status.textContent = tr('هذا البريد مسجّل. اختر تسجيل الدخول.', 'This email already has an account. Choose Sign in.');
          reset.hidden = false;
        } else if (['INVALID_LOGIN_CREDENTIALS', 'INVALID_PASSWORD', 'EMAIL_NOT_FOUND'].includes(error.reason)) {
          status.textContent = tr('تحقّق من البريد وكلمة المرور.', 'Check your email address and password.');
          reset.hidden = false;
        } else {
          status.textContent = tr('تعذّر إتمام العملية. تحقّق من الاتصال وحاول مجدّدًا.',
            'Could not complete this action. Check your connection and try again.');
        }
      }
    } finally {
      busy = false;slot.disabled=false;
      root.removeAttribute('aria-busy');
      for (const button of root.querySelectorAll('button')) button.disabled = false;
      showAccount();
    }
  }

  async function sendVerification() {
    const idToken = await accessToken();
    await auth('sendOobCode', {requestType: 'VERIFY_EMAIL', idToken});
    status.textContent = tr('أُرسل رابط التأكيد. تحقّق من صندوق الوارد والرسائل غير المرغوب فيها.',
      'Verification link sent. Check your inbox and spam folder.');
  }

  async function acceptLogin(signed){
      const next = {email: signed.email || emailInput.value.trim(), uid: signed.localId, refreshToken: signed.refreshToken,
        token: signed.idToken, expiresAt: Date.now() + Number(signed.expiresIn) * 1000, signedAt: Date.now()};
      if (!validAccount(next) || !next.token) throw Error('invalid session');
      session = next;
      saveSession();
      password.value = '';
      status.textContent = '';
      showAccount();
      if (!await checkEmail()) await sendVerification();
  }
  if(/^[0-9]+-[A-Za-z0-9_-]+[.]apps[.]googleusercontent[.]com$/.test(config.googleClientId)){
    const googleButton=document.createElement('button');
    googleButton.type='button';googleButton.className='button button-white';
    googleButton.textContent=tr('تسجيل الدخول باستخدام Google','Sign in with Google');
    authForm.append(googleButton);
    const accept=credential=>run(async()=>{
      if(!credential)throw Error('cancelled');
      const signed=await auth('signInWithIdp',{requestUri:'https://kokabfodool.com/app/settings/',
       postBody:new URLSearchParams({id_token:credential,providerId:'google.com'}).toString(),returnSecureToken:true,returnIdpCredential:true});
      await acceptLogin(signed);
    });
    if(window.FudoolDevice?.parentGoogleSignIn){
      window.fudoolGoogleResult=accept;
      googleButton.onclick=()=>window.FudoolDevice.parentGoogleSignIn();
    }else{
      // Load the official SDK only when a parent requests Google sign-in.
      // A separate user gesture opens the popup even on slow mobile connections.
      let webAuth;
      googleButton.onclick=()=>run(async()=>{
        if(!webAuth){
          status.textContent=tr('جارٍ تجهيز الدخول…','Preparing sign-in…');
          const [{initializeApp},sdk]=await Promise.all([
            import('https://www.gstatic.com/firebasejs/12.8.0/firebase-app.js'),
            import('https://www.gstatic.com/firebasejs/12.8.0/firebase-auth.js')
          ]);
          const app=initializeApp({apiKey:config.apiKey,projectId:config.projectId,
            authDomain:config.projectId+'.firebaseapp.com'},'parent-web');
          const client=sdk.initializeAuth(app,{persistence:sdk.inMemoryPersistence,
            popupRedirectResolver:sdk.browserPopupRedirectResolver});
          client.languageCode=ar?'ar':'en';
          webAuth={sdk,client};
          googleButton.textContent=tr('متابعة إلى Google','Continue to Google');
          status.textContent=tr('اضغط للمتابعة في نافذة Google.','Continue in the Google window.');
          return;
        }
        const {sdk,client}=webAuth;
        try{
          const {user}=await sdk.signInWithPopup(client,new sdk.GoogleAuthProvider());
          const token=await user.getIdTokenResult();
          if(activeProfile().id!==initialId)return location.reload();
          await acceptLogin({localId:user.uid,email:user.email,idToken:token.token,
            refreshToken:user.refreshToken,expiresIn:Math.max(0,(Date.parse(token.expirationTime)-Date.now())/1000)});
        }catch(err){
          if(err.code==='auth/popup-closed-by-user'){status.textContent='';return}
          if(err.code==='auth/popup-blocked'){
            status.textContent=tr('اسمح بفتح نافذة Google ثم أعد المحاولة.','Allow the Google popup and retry.');return;
          }
          throw err;
        }finally{await sdk.signOut(client)}
      });
    }
  }
  authForm.addEventListener('submit', event => {
    event.preventDefault();
    const create = event.submitter?.value === 'sign-up';
    const email = emailInput.value.trim();
    const secret = password.value;
    if (!emailInput.reportValidity()) return;
    if (!secret || (create && secret.length < 8)) {
      status.textContent = tr('أدخل كلمة المرور. للحساب الجديد استخدم 8 أحرف على الأقل.',
        'Enter your password. Use at least 8 characters for a new account.');
      return;
    }
    run(async () => {
      const signed = await auth(create ? 'signUp' : 'signInWithPassword',
        {email, password: secret, returnSecureToken: true});
      await acceptLogin(signed);
    });
  });

  reset.addEventListener('click', () => {
    if (!emailInput.reportValidity()) return;
    run(async () => {
      await auth('sendOobCode', {requestType: 'PASSWORD_RESET', email: emailInput.value.trim()});
      status.textContent = tr('راجع بريدك لإعادة تعيين كلمة المرور.', 'Check your inbox for a password reset link.');
    });
  });
  pending.querySelector('[data-parent-check]').addEventListener('click', () => run(async () => {
    status.textContent = await checkEmail(true)
      ? tr('تأكّد البريد وأصبح حسابك جاهزًا.', 'Email verified. Your account is ready.')
      : tr('لم يكتمل التأكيد بعد. افتح الرابط في بريدك وحاول مجدّدًا.',
        'Verification is still pending. Open the link in your email and try again.');
  }));
  pending.querySelector('[data-parent-resend]').addEventListener('click', () => run(sendVerification));

  account.querySelector('[data-parent-save]').addEventListener('click', () => run(async () => {
    const number=slot.value,player=initialId;
    const links=read('fudool-legacy-map:'+session.uid)??{};
    if(links[number]&&links[number]!==player){status.textContent=tr('هذه الخانة مرتبطة بلاعب آخر.','Slot belongs to a different player.');return}
    const levels = snapshotLevels(player);
    if (!levels) {
      status.textContent = tr('أكمل مستوى أولًا لتتمكن من حفظه.', 'Finish a level before saving progress.');
      return;
    }
    await accessToken();
    if(activeProfile().id!==player)throw Error('player changed');
    if(!links[number]&&(await readSlot(number)).levels){
      status.textContent=tr('خانة مستخدمة. استعدها بعد التحقق من اللاعب أو اختر خانة فارغة.','Occupied slot. Check and restore it first or choose an empty slot.');return;
    }
    await saveSlot(number, levels,!links[number]);
    atomic([['fudool-legacy-map:'+session.uid,{...links,[number]:player}]]);
    status.textContent = tr('تم تحديث نسخة اللاعب في الخانة المختارة.', 'Backup updated in the selected slot.');
  }));
  account.querySelector('[data-parent-restore]').addEventListener('click', () => run(async () => {
    const playerId = activeProfile().id,number=slot.value;
    const links=read('fudool-legacy-map:'+session.uid)??{};
    if(links[number]&&links[number]!==playerId){status.textContent=tr('هذه الخانة مرتبطة بلاعب آخر.','Slot belongs to a different player.');return}
    await accessToken();
    const {levels} = await readSlot(number);
    if (playerId !== activeProfile().id) throw Error('player changed');
    if (!levels) {
      status.textContent = tr('هذه الخانة فارغة.', 'This backup slot is empty.');
      return;
    }
    if(!confirm(tr('تأكد أن النسخة تخص هذا اللاعب قبل الدمج. الخانة ','Confirm the same player before merging. Slot ')+number+' · '+playerLabel()))return;
    atomic([[key('previous'),snapshot()]]);
    const count = restoreLevels(levels, playerId);
    atomic([['fudool-legacy-map:'+session.uid,{...links,[number]:playerId}]]);signal();
    status.textContent = count ? tr(count === 1 ? 'استُعيد تقدّم مستوى واحد.' : `استُعيد تقدّم ${count} مستوى.`,
        `Progress restored for ${count} ${count === 1 ? 'level' : 'levels'}.`)
      : tr('التقدّم على الجهاز يطابق النسخة أو يتجاوزها.', 'Progress on this device already meets or exceeds this backup.');
  }));
  function signOut() {
    for(const player of profiles())if(get('binding',player.id).uid===session?.uid&&session?.uid)atomic([[key('disconnected',player.id),get('binding',player.id)],[key('binding',player.id),undefined]]);
    session = undefined;
    saveSession();
    authForm.reset();
    reset.hidden = true;
  }

  for (const button of root.querySelectorAll('[data-parent-signout]')) {
    button.addEventListener('click', () => {
      signOut();
      status.textContent = tr('تم تسجيل الخروج.', 'Signed out.');
      showAccount();
    });
  }

  account.querySelector('[data-parent-delete]').addEventListener('click', () => run(async () => {
    if (!(Date.now() - session.signedAt < 4 * 60 * 1000)) {
      status.textContent = tr('لحذف الحساب، سجّل الخروج ثم سجّل الدخول من جديد وحاول الحذف.',
        'To delete the account, sign out, sign in again, and retry.');
      return;
    }
    if (!window.confirm(tr('حذف حساب ولي الأمر وجميع نسخه المحفوظة؟', 'Delete the parent account and all its online backups?'))) return;
    const idToken = await accessToken();
    const {closeFamily}=await import('./family-delete.js');
    try{await closeFamily({config,uid:session.uid,token:idToken,auth,request})}
    catch(e){
      status.textContent=e.message==='restored'?
        tr('لم يتم الحذف. أُعيدت النسخ السحابية.','Deletion failed. Online backups restored.'):
        tr('لم يتأكد اكتمال الحذف. راجع الحساب والنسخ قبل المحاولة مجددًا. بيانات الجهاز لم تتغيّر.','Deletion not confirmed. Check the account and backups before retrying. Local progress is unchanged.');
      return;
    }
    signOut();
    status.textContent = tr('حُذف الحساب والنسخ المحفوظة عبر الإنترنت.', 'The account and its online backups were deleted.');
  }));

  function resumeVerification() {
    if (!session || session.verified || document.visibilityState !== 'visible') return;
    run(async () => {
      if (await checkEmail(true)) status.textContent = '';
    }, {quiet: true});
  }

  root.hidden = false;
  showAccount();
  resumeVerification();
  document.addEventListener('visibilitychange', resumeVerification);
  window.addEventListener('pageshow', event => {
    if (event.persisted) resumeVerification();
  });
}
