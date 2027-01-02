// Public letter hunt only. Read the solved on-screen clue, never read the saved game.
(() => {
  const cue = document.querySelector('[data-cue]');
  const result = document.querySelector('[data-level-result]');
  const sheet = result?.querySelector('[data-earned-sheet]');
  if (!cue || !sheet) return;
  const en = document.documentElement.lang === 'en';
  const letters = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي';
  const sheets = 'alif baa taa thaa jeem haa khaa daal dhaal raa zay seen sheen saad daad tah zah ayn ghayn faa qaaf kaaf laam meem noon ha waw yaa'.split(' ');
  function update() {
    if (result.hidden) return;
    const picked = document.querySelector('[data-game] [data-state="correct"].game-option');
    const text = cue.querySelector('.game-target-letter')?.textContent ||
      (picked && picked.textContent.trim().length <= 2 ? picked.textContent : cue.textContent);
    const ch = text.trim().normalize('NFC').replace(/[ًٌٍَُِّْ]/g, '').replace(/[أإآ]/g, 'ا');
    const key = ch.length === 1 ? sheets[letters.indexOf(ch)] : '';
    sheet.href = (en ? '/en' : '') + '/grown-ups/practice/arabic-letters/' + (key ? key + '/' : '');
    sheet.textContent = key ? (en ? 'Print a worksheet for ' : 'اطبع ورقة حرف ') + ch :
      (en ? 'Choose a letter worksheet' : 'اختر ورقة الحرف للتدريب');
    sheet.hidden = false;
  }
  new MutationObserver(update).observe(result, {attributes:true, attributeFilter:['hidden']});
})();
