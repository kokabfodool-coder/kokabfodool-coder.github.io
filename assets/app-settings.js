import {combine,snapshot,apply,limit,signal,atomic,key,get} from './family-state.js';
import './family-controls.js';
import {settings,enabled,touch} from './play-feedback.js';
import {activeProfile, renameProfile} from './profile-state.js?v=2';
import {audioPreferences, listenToAudioPreferences, setAudioPreference} from './audio-settings.js?v=1';
import {bindGameAudio} from './game-audio.js?v=7';
import {speak, stopSpeech} from './game-voice.js?v=2';
import {unpackLevels,backupVersion, restoreLevels, snapshotLevels} from './progress-transfer.js?v=1';

const language = document.documentElement.lang;
const tr = (ar, en) => language === 'ar' ? ar : en;
const root = document.querySelector('[data-settings]');
if (/FudoolAndroidUnified/.test(navigator.userAgent)) {
  document.documentElement.classList.add('fudool-android-shell');
}
const active = activeProfile();
const label = root.querySelector('[data-player-label]');
const nameForm = root.querySelector('[data-player-form]');

function showPlayer() {
  const player = activeProfile();
  label.textContent = player.name || tr('المستكشف الأول', 'First explorer');
  nameForm.elements.nickname.value = player.name;
}
showPlayer();

nameForm.addEventListener('submit', event => {
  event.preventDefault();
  const status = root.querySelector('[data-player-status]');
  try {
    if (activeProfile().id !== active.id) {
      location.reload();
      return;
    }
    renameProfile(active.id, nameForm.elements.nickname.value);
    showPlayer();
    status.textContent = tr('حُفظ اسم اللاعب.', 'Player name saved.');
  } catch {
    status.textContent = tr('تعذّر حفظ الاسم على هذا الجهاز.', 'Could not save the name on this device.');
  }
});

nameForm.elements.nickname.disabled = false;
nameForm.querySelector('button[type=submit]').disabled = false;

const sliders = [...root.querySelectorAll('[data-volume]')];
function showVolume() {
  const saved = audioPreferences();
  for (const slider of sliders) {
    slider.value = saved[slider.dataset.volume];
    root.querySelector('[for="' + slider.id + '"]').value = slider.value + '%';
  }
}
listenToAudioPreferences(showVolume);
showVolume();
for (const slider of sliders) {
  slider.addEventListener('input', () => {
    root.querySelector('[for="' + slider.id + '"]').value = slider.value + '%';
  });
  slider.addEventListener('change', () => setAudioPreference(slider.dataset.volume, slider.valueAsNumber));
}
const previewEffect = bindGameAudio();
root.querySelector('[data-preview-effects]').addEventListener('click', () => previewEffect('correct', true));
root.querySelector('[data-preview-voice]').addEventListener('click', () => {
  const player = activeProfile().name;
  const praise = player ? tr(`أهلًا يا ${player}، مستعدّ للعب؟`, `Hello, ${player}. Ready to play?`)
    : tr('أهلًا بك في كوكب فضول!', 'Welcome to Kokab Fodool!');
  speak(praise, language, () => {
    root.querySelector('[data-audio-status]').textContent =
      tr('يتوفر نطق الاسم عندما يكون صوت اللغة مثبتًا على الجهاز.', 'Name playback uses a voice installed on your device.');
  }, {localOnly: true});
});
window.addEventListener('pagehide', stopSpeech);

const backupStatus = root.querySelector('[data-backup-status]');
const fileInput = root.querySelector('[data-backup-input]');
const device = window.FudoolDevice;
const exportButton = root.querySelector('[data-export-progress]');
const importButton = root.querySelector('[data-import-progress]');
let pendingImport;

function importProgress(source, profileId) {
  try {
    if (source.length > limit) throw Error('large backup');
    const file=JSON.parse(source),{version,levels}=file;
    if (![backupVersion,2].includes(version) || profileId !== activeProfile().id || profileId!==active.id) throw Error('wrong backup');
    if(version===1)unpackLevels(levels);else combine(snapshot(),file);
    if(!confirm(tr('استعادة التقدّم لهذا اللاعب مع الاحتفاظ بأفضل النجوم؟ ','Restore to this player, keeping higher stars? ')+label.textContent))return;
    if(version===1)atomic([[key('previous'),snapshot()]]);
    const count=version===2?apply(file,profileId,{identity:!snapshotLevels()&&!get('binding').uid}):restoreLevels(levels,profileId);
    signal();
    backupStatus.textContent = count ? tr(count === 1 ? 'استُعيد تقدّم مستوى واحد.' : `استُعيد تقدّم ${count} مستوى.`,
        `Progress restored for ${count} ${count === 1 ? 'level' : 'levels'}.`)
      : tr('اكتملت الاستعادة واحتُفظ بأفضل النجوم.', 'Restored, keeping best scores.');
  } catch {
    backupStatus.textContent = tr('تعذّرت الاستعادة. اختر ملف تقدّم من كوكب فضول.', 'Restore failed. Choose a Kokab Fodool progress file.');
  }
}

exportButton.addEventListener('click', () => {
  if(active.id!==activeProfile().id)return location.reload();
  let file;
  try{file=snapshot()}catch{backupStatus.textContent=tr('تعذّر تجهيز النسخة.','Unable to prepare backup.');return}
  if(!file.levels&&!Object.keys(file.games).length&&!Object.keys(file.stories).length&&!Object.keys(file.likes).length){
    backupStatus.textContent = tr('أكمل مستوى أولًا لتتمكن من حفظه.', 'Finish a level before saving progress.');
    return;
  }
  const data = JSON.stringify(file);
  if (device?.saveBackup) {
    device.saveBackup(data);
    return;
  }
  const url = URL.createObjectURL(new Blob([data], {type: 'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'kokab-fodool-progress.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  backupStatus.textContent = tr('طُلب تنزيل ملف تقدّم اللاعب الحالي.', 'The current player’s progress file was sent to downloads.');
});
importButton.addEventListener('click', () => {
  if(active.id!==activeProfile().id)return location.reload();
  pendingImport = activeProfile().id;
  if (device?.openBackup) device.openBackup();
  else fileInput.click();
});
fileInput.addEventListener('change', async () => {
  const file = fileInput.files[0];
  const target = pendingImport;
  fileInput.value = '';
  if (!file) return;
  try { importProgress(file.size > limit ? '' : await file.text(), target); }
  catch { importProgress('', target); }
});
window.fudoolBackupFile = (status, contents) => {
  if (status === 'import') importProgress(contents, pendingImport);
  else if (status === 'saved') backupStatus.textContent = tr('حُفظ ملف التقدّم بنجاح.', 'Progress file saved.');
  else if (status === 'error') backupStatus.textContent = tr('تعذّر فتح ملف التقدّم أو حفظه.', 'Could not open or save the progress file.');
};

if (device?.emailBackupAvailable?.() || (!device && ['kokabfodool.com','www.kokabfodool.com'].includes(location.hostname) && location.protocol==='https:')) {
  const parentPanel = root.querySelector('[data-parent-backup]');
  import('./parent-backup.js?v=2')
    .then(module => module.mountParentBackup(parentPanel, () => label.textContent))
    .catch(() => {});
}

// Respect the existing motion control and offer touch only on supported devices.
if(window.FudoolDevice?.tick || navigator.vibrate){
  const row=document.createElement('label');
  row.className='settings-check';
  const box=document.createElement('input');
  box.type='checkbox';
  box.name=settings.touch;
  box.checked=enabled(settings.touch);
  const copy=document.createElement('span');
  const title=document.createElement('strong');
  title.textContent=tr('اهتزاز خفيف','Light vibration');
  const note=document.createElement('small');
  note.textContent=tr('عند العدّ ومطابقة البطاقات واختيار البوابات.','When counting, matching cards and choosing gates.');
  copy.append(title,note);
  row.append(box,copy);
  const status=root.querySelector('[data-preferences-status]');
  status.before(row);
  box.addEventListener('change',()=>{
    try{
      localStorage.setItem(settings.touch,box.checked?'1':'0');
      if(box.checked)touch();
      status.textContent=tr('تم حفظ التفضيل على هذا الجهاز.','Preference saved on this device.');
    }catch{
      box.checked=enabled(settings.touch);
      status.textContent=tr('تعذّر حفظ التفضيلات.','Could not save preferences.');
    }
  });
}
