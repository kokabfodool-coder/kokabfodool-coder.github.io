// No trackers, cookies or checkout. Keep the buying action hidden until a verified listing is supplied.
(async function () {
  const nodes = [...document.querySelectorAll('[data-book-id]')];
  if (!nodes.length) return;
  const isEnglish = document.documentElement.lang === 'en';
  const hosts = new Set(['www.amazon.com','www.amazon.co.uk','www.amazon.ca','www.amazon.com.au','www.amazon.de','www.amazon.fr','www.amazon.ae','www.amazon.sa']);
  try {
    const res = await fetch('/books/catalog.json', {cache:'no-store'});
    if (!res.ok) return;
    const data = await res.json();
    for (const el of nodes) {
      const b = data.books?.find(item => item.id === el.dataset.bookId);
      if (!b || b.status !== 'available' || !b.amazonUrl || !/^[A-Z0-9]{10}$/.test(b.asin || '')) continue;
      const url = new URL(b.amazonUrl);
      if (url.protocol !== 'https:' || !hosts.has(url.hostname) || url.username || url.password || url.port || url.pathname !== '/dp/' + b.asin) continue;
      const status = el.querySelector('[data-book-status]');
      const link = el.querySelector('[data-book-buy]');
      if (status) status.textContent = isEnglish ? 'Available on Amazon' : 'متوفر على أمازون';
      if (link) { link.href = url.origin + url.pathname; link.hidden = false; }
      const note = el.querySelector('[data-book-availability-note]');
      if (note) note.textContent = isEnglish ? 'Check price, delivery and availability for your country on Amazon.' : 'تحقق من السعر والتوصيل والتوفر لبلدك على أمازون.';
    }
  } catch (_) { /* Offline or invalid catalogue: safe coming-soon fallback. */ }
})();
