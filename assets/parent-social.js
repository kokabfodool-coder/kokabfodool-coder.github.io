if (/FudoolAndroidUnified/.test(navigator.userAgent)) {
    for (const link of document.querySelectorAll('[data-parent-social]')) {
        if (link.closest('#family-books')) {
            link.href = (document.documentElement.lang === 'ar' ? '' : '/en') + '/play-app/#v5-books';
            continue;
        }
        link.href = '/play-app/external/?url=' + encodeURIComponent(link.href);
    }
}
