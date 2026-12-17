
(() => {
    const emailLink = document.getElementById('emailContactLink');
    const emailPanel = document.getElementById('emailContactPanel');
    const emailAddress = document.getElementById('emailContactAddress');
    const copyButton = document.getElementById('emailCopyButton');
    const copyStatus = document.getElementById('emailCopyStatus');
    if (!emailLink || !emailPanel || !emailAddress || !copyButton || !copyStatus) return;

    emailLink.addEventListener('click', event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        emailPanel.hidden = !emailPanel.hidden;
        emailLink.setAttribute('aria-expanded', String(!emailPanel.hidden));
        copyStatus.textContent = '';
    });

    function closeWithEscape(event) {
        if (event.key !== 'Escape' || emailPanel.hidden) return;
        event.preventDefault();
        emailPanel.hidden = true;
        emailLink.setAttribute('aria-expanded', 'false');
        emailLink.focus();
    }

    emailLink.addEventListener('keydown', closeWithEscape);
    emailPanel.addEventListener('keydown', closeWithEscape);

    copyButton.addEventListener('click', async () => {
        copyButton.disabled = true;
        copyStatus.textContent = '';
        try {
            if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
            await navigator.clipboard.writeText(emailAddress.textContent.trim());
            copyStatus.textContent = 'Address copied.';
        } catch {
            const selection = window.getSelection();
            if (selection) {
                const range = document.createRange();
                range.selectNodeContents(emailAddress);
                selection.removeAllRanges();
                selection.addRange(range);
            }
            copyStatus.textContent = 'Select and copy the address above.';
        } finally {
            copyButton.disabled = false;
        }
    });
})();



(() => {
    const root = document.documentElement;
    const progressBar = document.querySelector('.reading-progress');

    if (progressBar) {
        let progressFrame = 0;
        const updateProgress = () => {
            progressFrame = 0;
            const scrollableHeight = root.scrollHeight - root.clientHeight;
            const progress = scrollableHeight > 0
                ? Math.min(1, Math.max(0, window.scrollY / scrollableHeight))
                : 0;
            progressBar.style.setProperty('--reading-progress', String(progress));
        };
        const scheduleProgress = () => {
            if (!progressFrame) progressFrame = requestAnimationFrame(updateProgress);
        };

        window.addEventListener('scroll', scheduleProgress, { passive: true });
        window.addEventListener('resize', scheduleProgress);
        window.addEventListener('pageshow', scheduleProgress);
        window.addEventListener('load', scheduleProgress);
        if ('ResizeObserver' in window) {
            new ResizeObserver(scheduleProgress).observe(document.body);
        }
        if (document.fonts) document.fonts.ready.then(scheduleProgress);
        updateProgress();
    }

    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
    const themeKey = 'aa-site-theme';
    const themeToggle = document.getElementById('themeModeToggle');
    let manualTheme = null;

    function readThemePreference() {
        try {
            const saved = localStorage.getItem(themeKey);
            manualTheme = saved === 'dark' || saved === 'light' ? saved : null;
        } catch {}
    }

    function applyTheme() {
        const theme = manualTheme || (systemTheme.matches ? 'dark' : 'light');
        root.setAttribute('data-theme', theme);
        root.dataset.themeSource = manualTheme ? 'manual' : 'system';
        if (themeToggle) themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
    }

    function syncTheme() {
        readThemePreference();
        applyTheme();
    }

    if (themeToggle) {
        themeToggle.addEventListener('click', () => {
            const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
            manualTheme = next === (systemTheme.matches ? 'dark' : 'light') ? null : next;
            try {
                if (manualTheme) localStorage.setItem(themeKey, manualTheme);
                else localStorage.removeItem(themeKey);
            } catch {}
            applyTheme();
        });
    }

    if (systemTheme.addEventListener) {
        systemTheme.addEventListener('change', applyTheme);
    } else {
        systemTheme.addListener(applyTheme);
    }
    window.addEventListener('pageshow', syncTheme);
    window.addEventListener('focus', syncTheme);
    window.addEventListener('storage', event => {
        if (event.key === themeKey || event.key === null) syncTheme();
    });
    syncTheme();

    const siteHeader = document.getElementById('siteHeader');
    if (siteHeader) {
        const updateHeaderHeight = () => {
            root.style.setProperty('--site-header-height', `${siteHeader.offsetHeight}px`);
        };
        updateHeaderHeight();
        window.addEventListener('resize', updateHeaderHeight);
        if ('ResizeObserver' in window) new ResizeObserver(updateHeaderHeight).observe(siteHeader);
    }

})();



(() => {
  const research = document.getElementById('research');
  if (!research) return;

  async function typesetSummary(panel) {
    const math = window.MathJax;
    if (panel.hidden || panel.dataset.mathState || !math?.startup?.promise) return;

    panel.dataset.mathState = 'pending';
    try {
      await math.startup.promise;
      if (panel.hidden) {
        delete panel.dataset.mathState;
        return;
      }
      await math.typesetPromise([panel]);
      panel.dataset.mathState = 'ready';
    } catch (error) {
      delete panel.dataset.mathState;
      console.warn('The summary is available, but its formulas could not be typeset.', error);
    }
  }

  research.querySelectorAll('.research-summary-toggle').forEach((button) => {
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    if (!panel) return;

    const title = button.closest('.research-item').querySelector('h3').textContent.trim();
    const label = button.dataset.panelLabel || 'summary';
    button.addEventListener('click', () => {
      const expanded = button.getAttribute('aria-expanded') !== 'true';
      button.setAttribute('aria-expanded', String(expanded));
      button.setAttribute('aria-label', `${expanded ? 'Hide' : 'Show'} ${label}: ${title}`);
      panel.hidden = !expanded;
      if (expanded) typesetSummary(panel);
    });
  });
  document.getElementById('publications-mathjax')?.addEventListener('load', () => {
    research.querySelectorAll('.research-summary-panel:not([hidden])').forEach(typesetSummary);
  });
})();

(() => {
  const welcome = document.querySelector('.welcome-typewriter');
  if (!welcome) return;
  const text = welcome.querySelector('.welcome-animated');
  const phrases = ['Hello there!', 'Welcome to my page!'];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let phraseIndex = 0, position = 0, stage = 'typing';
  let visible = false, started = false, timer = null;

  function paint() {
    text.textContent = phrases[phraseIndex].slice(0, position);
    welcome.dataset.stage = stage;
  }

  function tick() {
    timer = null;
    if (!visible || document.hidden || reducedMotion.matches) return;
    let delay;
    if (stage === 'typing') {
      position++;
      if (position >= phrases[phraseIndex].length) {
        position = phrases[phraseIndex].length;
        if (phraseIndex === phrases.length - 1) {
          stage = 'done';
          paint();
          return;
        }
        stage = 'hold';
        delay = 1450;
      } else delay = 110;
    } else if (stage === 'hold') {
      stage = 'deleting';
      delay = 38;
    } else if (stage === 'deleting') {
      position--;
      if (position <= 0) {
        position = 0;
        stage = 'between';
        delay = 160;
      } else delay = 38;
    } else {
      phraseIndex++;
      position = 0;
      stage = 'typing';
      delay = 110;
    }
    paint();
    timer = window.setTimeout(tick, delay);
  }

  function synchronize() {
    if (timer !== null) window.clearTimeout(timer);
    timer = null;
    if (stage === 'done') return;
    if (reducedMotion.matches) {
      started = true;
      phraseIndex = phrases.length - 1;
      position = phrases[phraseIndex].length;
      stage = 'done';
      paint();
      delete welcome.dataset.typing;
      return;
    }
    if (!visible || document.hidden) return;
    welcome.dataset.typing = 'true';
    if (!started) {
      started = true;
      paint();
    }
    timer = window.setTimeout(tick, stage === 'hold' ? 1450 : 105);
  }

  document.addEventListener('visibilitychange', synchronize);
  reducedMotion.addEventListener('change', synchronize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      synchronize();
    }).observe(welcome);
  } else {
    visible = true;
    synchronize();
  }
})();

