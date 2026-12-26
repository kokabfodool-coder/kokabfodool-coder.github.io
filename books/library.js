// Progressive enhancement only: generated cards remain visible and usable offline.
(() => {
function countBook(book,source){
  try{
    const endpoint='https://kokabfodool-clicks.onrender.com/click/'+book+'/'+source;
    if(!navigator.sendBeacon?.(endpoint,'1'))fetch(endpoint,{method:'POST',body:'1',keepalive:true,credentials:'omit',referrerPolicy:'no-referrer'}).catch(()=>{});
  }catch{}
}
function registerBook(a,id,src){
  const key={'72-space-maze-missions':'space','72-dinosaur-puzzle-missions':'dino','72-ocean-puzzle-missions':'ocean','72-jungle-puzzle-missions':'jungle'}[id];
  if(!key)return;
  const track=e=>{if(e.type==='click'||e.button===1)countBook(key,src)};
  a.addEventListener('click',track);a.addEventListener('auxclick',track);
}

  const isEnglish = document.documentElement.lang === 'en';
  const hosts = new Set(['www.amazon.com','www.amazon.co.uk','www.amazon.ca','www.amazon.com.au','www.amazon.de','www.amazon.fr','www.amazon.ae','www.amazon.sa']);
  const cards = [...document.querySelectorAll('.book-card[data-book-id]')];
  const grid = document.querySelector('[data-book-grid]');
  const articles = [...document.querySelectorAll('article[data-book-id]')];
  const form = document.querySelector('[data-book-filters]');
  const search = document.querySelector('[data-book-search]');
  const age = document.querySelector('[data-filter-age]');
  const category = document.querySelector('[data-filter-category]');
  const language = document.querySelector('[data-filter-language]');
  const results = document.querySelector('[data-book-results]');
  const empty = document.querySelector('[data-book-empty]');

  const applyFilters = () => {
    if (!form) return;
    const term = (search?.value || '').trim().toLocaleLowerCase();
    const topic = category?.value || '';
    const lang = language?.value || '';
    let minAge = null, maxAge = null;
    if (age?.value) [minAge, maxAge] = age.value.split('-').map(Number);
    let visible = 0;
    for (const card of cards) {
      const matchesTerm = !term || (card.dataset.search || '').toLocaleLowerCase().includes(term);
      const matchesTopic = !topic || (card.dataset.categories || '').split(/\s+/).includes(topic);
      const matchesLanguage = !lang || card.dataset.language === lang;
      const matchesAge = minAge === null || (Number(card.dataset.maxAge) >= minAge && Number(card.dataset.minAge) <= maxAge);
      const show = matchesTerm && matchesTopic && matchesLanguage && matchesAge;
      card.hidden = !show;
      if (show) visible++;
    }
    if (results) results.textContent = isEnglish ? `${visible} ${visible === 1 ? 'book' : 'books'}` : visible === 2 ? 'كتابان' : visible >= 3 && visible <= 10 ? `${visible} كتب` : `${visible} كتاب`;
    if (empty) empty.hidden = visible !== 0;
  };
  if (form) {
    form.addEventListener('submit', event => event.preventDefault());
    for (const control of [search, age, category, language]) control?.addEventListener(control === search ? 'input' : 'change', applyFilters);
    applyFilters();
  }

  const validAmazonListing = book => {
    if (!book || typeof book.amazonUrl !== 'string' || !book.amazonUrl) return null;
    try {
      const url = new URL(book.amazonUrl);
      const match = /^\/dp\/([A-Z0-9]{10})\/?$/.exec(url.pathname);
      if (url.protocol !== 'https:' || !hosts.has(url.hostname) || url.username || url.password || url.port || !match || (book.asin && book.asin !== match[1])) return null;
      url.pathname = '/dp/' + match[1];
      return url.origin + url.pathname;
    } catch (_) { return null; }
  };

  // The live catalog can introduce new books without publishing a new Android bundle.
  const lang = isEnglish ? 'en' : 'ar';
  const tr = (ar, en) => isEnglish ? en : ar;
  const label = value => typeof value === 'string' ? value : (value && (value[lang] || value.en || value.ar)) || '';
  const slug = value => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
  const make = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  };
  const addOption = (select, value, title) => {
    if (!select || !value || [...select.options].some(o => o.value === value)) return;
    const option = make('option', '', title || value);
    option.value = value;
    select.append(option);
  };
  const detailPath = b => {
    const expected = (isEnglish ? '/en' : '') + '/books/' + b.id + '/';
    return b[lang] === expected ? expected : null;
  };
  const ownAsset = (value, id, kind) => {
    if (typeof value !== 'string') return null;
    if (kind === 'sample') return value === '/books/' + id + '/sample.pdf' ? value : null;
    return new RegExp('^/books/' + id + '/media/[a-zA-Z0-9_-]+\\.(webp|png|jpe?g)$').test(value) ? value : null;
  };
  function addBook(book, topics) {
    if (!grid || !slug(book?.id) || !label(book.title) || cards.some(c => c.dataset.bookId === book.id)) return;
    const card = make('article', 'book-card');
    const cats = (Array.isArray(book.categories) ? book.categories : []).filter(slug);
    const bookLang = typeof book.language === 'string' && /^[a-z]{2}$/.test(book.language) ? book.language : '';
    const min = Number(book.minimumAge), max = Number(book.maximumAge);
    card.dataset.bookId = book.id;
    card.dataset.search = [label(book.title), book.title?.en, book.title?.ar, label(book.subtitle), label(book.description), ...cats.map(c => label(topics[c]))].filter(Boolean).join(' ');
    card.dataset.categories = cats.join(' ');
    card.dataset.language = bookLang;
    card.dataset.minAge = Number.isFinite(min) ? String(min) : '';
    card.dataset.maxAge = Number.isFinite(max) ? String(max) : '';
    const route = detailPath(book);
    const cover = ownAsset(book.cover, book.id, 'image');
    const artwork = make(route ? 'a' : 'div', 'book-card-cover');
    if (route) artwork.href = route;
    if (cover) {
      const image = make('img');
      image.src = cover;
      image.alt = label(book.coverAlt) || label(book.title);
      image.width = 796;
      image.height = 1030;
      image.loading = 'lazy';
      image.decoding = 'async';
      artwork.append(image);
    } else {
      artwork.textContent = '📚';
      artwork.setAttribute('aria-hidden', 'true');
    }
    const body = make('div');
    const status = make('span', 'book-status', tr('قريبًا على أمازون', 'Coming soon on Amazon'));
    status.setAttribute('data-book-status', '');
    body.append(status, make('h3', '', label(book.title)), make('p', 'book-card-description', label(book.description)));
    const languageName = bookLang === 'en' ? tr('بالإنجليزية', 'English') : bookLang === 'ar' ? tr('بالعربية', 'Arabic') : bookLang;
    const meta = [min > 0 && max >= min ? tr(min+'–'+max+' سنوات', 'ages '+min+'–'+max) : '', Number(book.pages) > 0 ? tr(book.pages+' صفحة', book.pages+' pages') : '', languageName].filter(Boolean).join(' · ');
    if (meta) body.append(make('p', 'book-card-meta', meta));
    const actions = make('div', 'book-actions');
    const sample = ownAsset(book.sample, book.id, 'sample');
    if (route || sample) {
      const preview = make('a', 'button button-primary', route ? tr('معاينة الكتاب','Preview book') : tr('عينة مجانية','Free sample'));
      preview.href = route || sample;
      actions.append(preview);
    }
    const buy = make('a', 'button book-buy', tr('عرض على أمازون','View on Amazon'));
    buy.setAttribute('data-book-buy', '');
    buy.target = '_blank';
    buy.rel = 'noopener noreferrer';
    buy.hidden = true;
    actions.append(buy);
    body.append(actions);
    card.append(artwork, body);
    grid.append(card);
    cards.push(card);
    for (const cat of cats) addOption(category, cat, label(topics[cat]) || cat);
    addOption(language, bookLang, bookLang === 'ar' ? tr('العربية','Arabic') : bookLang === 'en' ? tr('الإنجليزية','English') : bookLang);
  }

  fetch('/books/catalog.json', {cache: 'no-store'}).then(response => {
    if (!response.ok) throw new Error('catalog unavailable');
    return response.json();
  }).then(data => {
    if (!Array.isArray(data?.books)) throw Error('invalid catalog');
    const topics = data.categories && typeof data.categories === 'object' ? data.categories : {};
    for (const book of data.books) addBook(book, topics);
    const books = new Map(data.books.filter(book => slug(book?.id)).map(book => [book.id, book]));
    for (const node of [...cards, ...articles]) {
      const book = books.get(node.dataset.bookId);
      const status = node.querySelector('[data-book-status]');
      const links = node.querySelectorAll('[data-book-buy]');
      const note = node.querySelector('[data-book-availability-note]');
      const safeUrl = validAmazonListing(book);
      if (safeUrl) {
        if (status) status.textContent = isEnglish ? 'Available on Amazon' : 'متوفر على أمازون';
        for (const link of links) { registerBook(link,book.id,'site'); link.href = ({"https://www.amazon.com/dp/B0HXMSXK87":"https://www.amazon.com/dp/B0HXMSXK87?maas=maas_adg_5B8BDABBC4DD47E4324AD1C6F43BA6D1_afap_abs&ref_=aa_maas&tag=maas","https://www.amazon.com/dp/B0HXMT9JJG":"https://www.amazon.com/dp/B0HXMT9JJG?maas=maas_adg_B907FFDB06E3866859966C1800300EA2_afap_abs&ref_=aa_maas&tag=maas"})[String(safeUrl)] || safeUrl; link.hidden = false; }
        if (note) note.textContent = isEnglish ? 'Check price, delivery and availability for your country on Amazon.' : 'تحقق من السعر والتوصيل والتوفر لبلدك على أمازون.';
      }
    }
    applyFilters();
  }).catch(() => { /* Offline: static content and filters continue to work safely. */ });
})();
