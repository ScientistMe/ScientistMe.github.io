(() => {
  // ── language ──────────────────────────────────────────────────
  const sel = document.getElementById('langSelect');
  sel.innerHTML = Object.entries(i18n.languages).map(([code, name]) => `<option value="${code}">${name}</option>`).join('');
  // ?lang= wins, so a shared link can land in a specific language.
  const urlLang = new URLSearchParams(location.search).get('lang');
  const saved = localStorage.getItem('gantt-ai-site-lang');
  const initial = (urlLang && i18n.languages[urlLang]) ? urlLang
    : (saved && i18n.languages[saved]) ? saved
    : (navigator.language || 'en').slice(0, 2);
  i18n.setLanguage(i18n.languages[initial] ? initial : 'en');
  sel.value = i18n.getLanguage();
  const applyAria = () => document.querySelectorAll('[data-i18n-aria]').forEach(el => el.setAttribute('aria-label', i18n.t(el.getAttribute('data-i18n-aria'))));
  applyAria();
  sel.addEventListener('change', () => {
    i18n.setLanguage(sel.value);
    localStorage.setItem('gantt-ai-site-lang', sel.value);
    applyAria();
  });

  // ── what's new: release notes from release-notes/<lang>/<version>.md ─────
  const newsList = document.getElementById('newsVersions');
  const newsBody = document.getElementById('newsBody');
  const newsMore = document.getElementById('newsMore');
  const NEWS_SHOWN = 6;
  let versions = [];
  let current = 0;
  let expanded = false;
  const noteCache = {};
  const relayout = () => dispatchEvent(new Event('resize'));
  const renderVersionList = () => {
    const shown = expanded ? versions : versions.slice(0, NEWS_SHOWN);
    newsList.innerHTML = shown.map((v, i) =>
      `<li><button type="button" class="v" data-i="${i}"${i === current ? ' aria-current="true"' : ''}>${v}${i === 0 ? `<span class="badge">${i18n.t('releaseNotes.latest')}</span>` : ''}</button></li>`).join('');
    newsMore.hidden = versions.length <= NEWS_SHOWN;
    newsMore.textContent = i18n.t(expanded ? 'releaseNotes.hideOlder' : 'releaseNotes.showOlder');
  };
  const showVersion = async (i) => {
    current = i;
    renderVersionList();
    const lang = i18n.getLanguage();
    const key = `${lang}/${versions[i]}`;
    try {
      if (!noteCache[key]) {
        const r = await fetch(`release-notes/${key}.md`);
        if (!r.ok) throw new Error(r.status);
        noteCache[key] = releaseNotesMarkdownToHtml(stripMdH1(await r.text()));
      }
      if (current === i && i18n.getLanguage() === lang) newsBody.innerHTML = noteCache[key];
    } catch (e) {
      newsBody.innerHTML = `<p class="news-status">${i18n.t('releaseNotes.error')}</p>`;
    }
    relayout();
  };
  if (newsList) {
    newsList.addEventListener('click', (e) => {
      const b = e.target.closest('button.v');
      if (b) showVersion(Number(b.dataset.i));
    });
    newsMore.addEventListener('click', () => { expanded = !expanded; renderVersionList(); relayout(); });
    fetch('release-notes/versions.json').then(r => r.json()).then(v => { versions = v; showVersion(0); })
      .catch(() => { newsBody.innerHTML = `<p class="news-status">${i18n.t('releaseNotes.error')}</p>`; });
    sel.addEventListener('change', () => { if (versions.length) showVersion(current); });
  }

  // ── copy build commands ───────────────────────────────────────
  const copyBtn = document.getElementById('copyCmd');
  copyBtn?.addEventListener('click', async () => {
    const text = [...document.getElementById('buildCmd').childNodes]
      .filter(n => !(n.nodeType === 1 && n.classList.contains('c')))
      .map(n => n.textContent).join('')
      .split('\n').map(l => l.trimEnd()).filter(Boolean).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      copyBtn.textContent = i18n.t('oss.copied');
      setTimeout(() => { copyBtn.textContent = i18n.t('oss.copy'); }, 1400);
    } catch (e) { /* clipboard blocked: nothing to do */ }
  });

  // ── theme: system by default, the button pins light/dark ─────────
  const root = document.documentElement;
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  const isDark = () => (root.getAttribute('data-theme') || (systemDark.matches ? 'dark' : 'light')) === 'dark';
  document.getElementById('themeBtn').addEventListener('click', () => {
    const next = isDark() ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    localStorage.setItem('gantt-ai-site-theme', next);
  });

  // ── page ruler: the page drawn as a timeline. Ticks every 2.5 %, sections as
  // milestones, a band for the visible part and a dashed "today" needle. ─────────
  const ruler = document.getElementById('ruler');
  if (ruler && getComputedStyle(ruler).display !== 'none') {
    const band = document.getElementById('rulerBand');
    const needle = document.getElementById('rulerNeedle');
    const pct = document.getElementById('rulerPct');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (let i = 0; i <= 40; i++) {
      const m = document.createElement('span');
      m.className = 'mk' + (i % 4 === 0 ? ' maj' : '');
      m.style.top = (i / 40 * 100) + '%';
      if (i % 4 === 0) { const t = document.createElement('i'); t.textContent = i * 2.5; m.appendChild(t); }
      ruler.insertBefore(m, band);
    }
    const sections = [...document.querySelectorAll('[data-ruler]')];
    const milestones = sections.map(sec => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ms'; b.textContent = sec.dataset.ruler;
      b.addEventListener('click', (e) => { e.stopPropagation(); sec.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); });
      ruler.insertBefore(b, band);
      return b;
    });
    const H = () => document.documentElement.scrollHeight;
    const place = () => milestones.forEach((b, i) => {
      b.style.top = (sections[i].getBoundingClientRect().top + scrollY) / H() * 100 + '%';
      b.title = sections[i].querySelector('.kicker span:last-child')?.textContent || '';
    });
    const update = () => {
      const h = H(), vh = innerHeight, max = Math.max(1, h - vh);
      const p = Math.min(1, Math.max(0, scrollY / max));
      needle.style.top = (p * 100) + '%';
      band.style.top = (scrollY / h * 100) + '%';
      band.style.height = (vh / h * 100) + '%';
      const v = Math.round(p * 100);
      pct.textContent = String(v).padStart(3, '0') + ' %';
      ruler.setAttribute('aria-valuenow', v);
      const mid = scrollY + vh * 0.4;
      let cur = -1; sections.forEach((s, i) => { if (s.getBoundingClientRect().top + scrollY <= mid) cur = i; });
      milestones.forEach((b, i) => b.classList.toggle('on', i === cur));
    };
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', () => { place(); update(); });
    addEventListener('load', () => { place(); update(); });
    document.querySelector('.more-features')?.addEventListener('toggle', () => { place(); update(); });
    place(); update();
    ruler.addEventListener('click', (e) => {
      const r = ruler.getBoundingClientRect();
      scrollTo({ top: (e.clientY - r.top) / r.height * (H() - innerHeight), behavior: reduce ? 'auto' : 'smooth' });
    });
  }

  // ── scroll reveal ─────────────────────────────────────────────
  const els = document.querySelectorAll('.section-head, .highlights li, .steps, .news-grid, .shot, .oss-grid, .closing-inner');
  els.forEach(el => el.classList.add('reveal'));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    els.forEach(el => io.observe(el));
  } else {
    els.forEach(el => el.classList.add('visible'));
  }
})();
