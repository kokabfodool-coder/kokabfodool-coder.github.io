// Progressive enhancement only: generated cards remain visible and usable offline.
(() => {
  const isEnglish = document.documentElement.lang === 'en';
  const hosts = new Set(['www.amazon.com','www.amazon.co.uk','www.amazon.ca','www.amazon.com.au','www.amazon.de','www.amazon.fr','www.amazon.ae','www.amazon.sa']);
  const cards = [...document.querySelectorAll('.book-card[data-book-id]')];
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
    if (results) results.textContent = isEnglish ? `${visible} ${visible === 1 ? 'book' : 'books'}` : `${visible} كتاب`;
    if (empty) empty.hidden = visible !== 0;
  };
  if (form) {
    form.addEventListener('submit', event => event.preventDefault());
    for (const control of [search, age, category, language]) control?.addEventListener(control === search ? 'input' : 'change', applyFilters);
    applyFilters();
  }

  const validAmazonListing = book => {
    if (!book || book.status !== 'available' || !book.amazonUrl || !/^[A-Z0-9]{10}$/.test(book.asin || '')) return null;
    try {
      const url = new URL(book.amazonUrl);
      if (url.protocol !== 'https:' || !hosts.has(url.hostname) || url.username || url.password || url.port || url.search || url.hash || url.pathname !== '/dp/' + book.asin) return null;
      return url.origin + url.pathname;
    } catch (_) { return null; }
  };

  fetch('/books/catalog.json', {cache: 'no-store'}).then(response => {
    if (!response.ok) throw new Error('catalog unavailable');
    return response.json();
  }).then(data => {
    const books = new Map((data.books || []).map(book => [book.id, book]));
    for (const node of [...cards, ...articles]) {
      const book = books.get(node.dataset.bookId);
      const status = node.querySelector('[data-book-status]');
      const links = node.querySelectorAll('[data-book-buy]');
      const note = node.querySelector('[data-book-availability-note]');
      const safeUrl = validAmazonListing(book);
      if (safeUrl) {
        if (status) status.textContent = isEnglish ? 'Available on Amazon' : 'متوفر على أمازون';
        for (const link of links) { link.href = safeUrl; link.hidden = false; }
        if (note) note.textContent = isEnglish ? 'Check price, delivery and availability for your country on Amazon.' : 'تحقق من السعر والتوصيل والتوفر لبلدك على أمازون.';
      }
    }
  }).catch(() => { /* Offline: static content and filters continue to work safely. */ });
})();
