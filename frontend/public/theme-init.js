(function () {
  try {
    var theme = localStorage.getItem('krepton_theme');
    if (theme !== 'light' && theme !== 'dark') {
      theme =
        window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches
          ? 'light'
          : 'dark';
    }
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
    // Paths match BRAND_FAVICON_PATH_BY_THEME in src/constants.ts.
    var favicon = document.querySelector('link[rel="icon"]');
    if (favicon) {
      favicon.setAttribute('href', theme === 'light' ? '/favicon.svg' : '/favicon-dark.svg');
    }
  } catch (e) {}
})();
