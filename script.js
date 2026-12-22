'use strict';

const byId = (id) => document.getElementById(id);
const storage = {
  get(key) {
    try { return window.localStorage.getItem(key); } catch { return null; }
  },
  set(key, value) {
    try { window.localStorage.setItem(key, value); } catch { /* Storage can be unavailable. */ }
  }
};
const hosted = ['http:', 'https:'].includes(window.location.protocol);

function savedJson(key) {
  try { return JSON.parse(storage.get(key)); } catch { return null; }
}

async function fetchJson(url, options = {}, timeout = 6500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    if (!response.ok) throw new Error('Request failed: ' + response.status);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function webUrl(value, hostname) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    if (hostname && (url.hostname !== hostname || url.protocol !== 'https:')) return null;
    return url.href;
  } catch {
    return null;
  }
}

function initTheme() {
  const toggle = byId('themeToggle');
  const color = byId('themeColor');
  function applyTheme(dark) {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    color.content = dark ? '#141324' : '#ffffff';
    toggle.setAttribute('aria-pressed', String(dark));
  }

  toggle.addEventListener('click', () => {
    const dark = toggle.getAttribute('aria-pressed') !== 'true';
    storage.set('portfolio_theme', dark ? 'dark' : 'light');
    applyTheme(dark);
  });
  applyTheme(storage.get('portfolio_theme') === 'dark');
  toggle.hidden = false;
}

function initNavigation() {
  const header = byId('header');
  const menu = byId('navMenu');
  const toggle = byId('hamburgerBtn');
  const links = [...header.querySelectorAll('.nav-link')];
  const sections = [...document.querySelectorAll('main section[id]')];
  const mobile = window.matchMedia('(max-width: 790px)');

  function setOpen(open) {
    toggle.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('open', open);
  }

  toggle.addEventListener('click', () => setOpen(!menu.classList.contains('open')));
  mobile.addEventListener('change', () => setOpen(false));
  document.addEventListener('click', (event) => {
    if (!header.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menu.classList.contains('open')) {
      setOpen(false);
      toggle.focus();
    }
  });
  links.forEach((link) => link.addEventListener('click', () => {
    if (!menu.classList.contains('open')) return;
    setOpen(false);
    const section = byId(link.hash.slice(1));
    section.tabIndex = -1;
    section.focus({ preventScroll: true });
  }));

  let active;
  let frame;
  function syncActive() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const threshold = header.offsetHeight + 110;
      const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      const current = atBottom
        ? sections.at(-1)
        : sections.findLast((section) => section.getBoundingClientRect().top <= threshold);
      if (active === current) return;
      active = current;
      links.forEach((link) => {
        if (link.hash === '#' + active?.id) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    });
  }

  window.addEventListener('scroll', syncActive, { passive: true });
  window.addEventListener('resize', syncActive, { passive: true });
  new ResizeObserver(syncActive).observe(byId('main-content'));
  header.classList.add('is-enhanced');
  toggle.hidden = false;
  syncActive();
}

function initContact() {
  const copy = byId('copyEmailBtn');
  const address = byId('emailText');
  const form = byId('contactForm');
  const submit = byId('submitBtn');
  const label = byId('submitBtnText');
  const status = byId('formStatus');
  const toast = byId('toast');
  const name = byId('senderName');
  const email = byId('senderEmail');
  const message = byId('senderMessage');
  const fields = [
    { input: name, error: byId('nameError'), validate: () => name.value.trim().length >= 2, text: 'Enter a name with at least two characters.' },
    { input: email, error: byId('emailError'), validate: () => email.validity.valid, text: 'Enter a valid email address.' },
    { input: message, error: byId('messageError'), validate: () => message.value.trim().length >= 10, text: 'Enter a message with at least ten characters.' }
  ];

  let toastTimer;
  function notify(text) {
    clearTimeout(toastTimer);
    toast.textContent = text;
    toastTimer = setTimeout(() => {
      toast.textContent = '';
      copy.textContent = 'Copy';
    }, 3000);
  }

  function setStatus(text, state = '') {
    status.className = state ? 'form-status ' + state : 'form-status';
    status.textContent = text;
  }

  copy.addEventListener('click', async () => {
    const text = address.textContent.trim();
    try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(text);
    } catch {
      const range = document.createRange();
      range.selectNodeContents(address);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      notify('Email selected. Use your device’s copy command.');
      return;
    }
    copy.textContent = 'Copied';
    notify('Email address copied.');
  });
  copy.hidden = false;

  fields.forEach(({ input, error }) => input.addEventListener('input', () => {
    input.removeAttribute('aria-invalid');
    error.textContent = '';
    if (status.classList.contains('error')) setStatus('');
  }));

  if (hosted) {
    const url = new URL(window.location.href);
    if (url.searchParams.get('status') === 'success') {
      setStatus('Thanks! Your message was submitted.', 'success');
      url.searchParams.delete('status');
      window.history.replaceState(null, '', url);
    }
    url.searchParams.set('status', 'success');
    url.hash = 'contact';
    byId('formNext').defaultValue = url.href;
  }

  form.noValidate = true;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    setStatus('');

    let firstInvalid;
    fields.forEach(({ input, error, validate, text }) => {
      if (validate()) {
        input.removeAttribute('aria-invalid');
        error.textContent = '';
        return;
      }
      input.setAttribute('aria-invalid', 'true');
      error.textContent = text;
      firstInvalid ||= input;
    });
    if (firstInvalid) {
      firstInvalid.focus();
      setStatus('Check the highlighted fields.', 'error');
      return;
    }
    if (byId('company_website').value.trim()) {
      setStatus('The message could not be submitted. You can reach me by email.', 'error');
      return;
    }

    if (!hosted) {
      form.submit();
      return;
    }

    const body = Object.fromEntries(new FormData(form));
    delete body._honey;
    delete body._next;
    body.name = body.name.trim();
    body.message = body.message.trim();
    body._subject = body._subject.trim() || 'Portfolio inquiry from ' + body.name;
    submit.disabled = true;
    label.textContent = 'Sending…';
    setStatus('Sending your message…');
    try {
      const ajaxUrl = new URL(form.action);
      ajaxUrl.pathname = '/ajax' + ajaxUrl.pathname;
      const result = await fetchJson(ajaxUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body)
      }, 15000);
      if (result?.success !== true && result?.success !== 'true') throw new Error('Submission declined');
      form.reset();
      setStatus('Thanks! Your message was submitted.', 'success');
    } catch {
      setStatus('Delivery could not be confirmed. Try again or use the email link.', 'error');
    } finally {
      submit.disabled = false;
      label.textContent = 'Send message';
    }
  });
}

function initPrivacy() {
  const dialog = byId('privacyModal');
  const opener = byId('openPrivacyBtn');
  if (typeof dialog.showModal !== 'function') return;
  opener.addEventListener('click', () => dialog.showModal());
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => opener.focus());
  opener.hidden = false;
}

function initProjects() {
  const grid = byId('projectsGrid');
  const toolbar = byId('projectToolbar');
  const filters = byId('projectFilters');
  const count = byId('projectCount');
  const cards = [...grid.children];
  let selected = 'all';

  const revealObserver = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver((entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove('project-reveal-pending');
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.12 })
    : null;

  function observeCard(card) {
    if (!revealObserver) return;
    card.classList.add('project-reveal-pending');
    revealObserver.observe(card);
  }

  cards.forEach(observeCard);

  function render() {
    filters.querySelectorAll('button').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.filter === selected));
    });
    let visible = 0;
    cards.forEach((card) => {
      card.hidden = selected !== 'all' && !card.dataset.categories.split(' ').includes(selected);
      if (!card.hidden) visible += 1;
    });
    count.textContent = visible + (visible === 1 ? ' project' : ' projects');
  }

  function showStars(card, stars) {
    if (!Number.isInteger(stars) || stars < 1) return;
    const badge = card.querySelector('[data-stars]');
    badge.textContent = '★ ' + stars;
    badge.setAttribute('aria-label', stars + (stars === 1 ? ' GitHub star' : ' GitHub stars'));
    badge.hidden = false;
  }

  function addRepositories(repos) {
    if (!Array.isArray(repos)) return;
    const template = byId('repoTemplate').content.firstElementChild;
    const byName = new Map(cards.map((card) => [card.dataset.repo, card]));
    let added = 0;

    for (const repo of repos) {
      const name = typeof repo?.name === 'string' ? repo.name.trim() : '';
      const slug = name.toLowerCase();
      if (!name || repo.fork || repo.private || slug === 'practice') continue;
      const key = slug === 'bibhushrestha.github.io' ? 'bibhushrestha-portfolio' : slug;
      const description = typeof repo.description === 'string' ? repo.description.trim() : '';
      if (byName.has(key)) {
        const card = byName.get(key);
        showStars(card, repo.stargazers_count);
        if (description && card.classList.contains('repo-card')) {
          card.querySelector('.project-description').textContent = description;
        }
        continue;
      }

      const url = webUrl(repo.html_url, 'github.com');
      if (!url || added >= 6) continue;
      const card = template.cloneNode(true);
      const language = typeof repo.language === 'string' ? repo.language.trim() : '';
      const primary = language.toLowerCase();
      const web = ['html', 'css', 'javascript', 'typescript', 'vue', 'svelte'].includes(primary);
      const category = web ? 'web' : primary.replace(/\s+/g, '-');
      card.dataset.repo = key;
      card.dataset.categories = category;
      card.querySelector('[data-kind]').textContent = language || 'Public repository';
      card.querySelector('[data-repo-name]').textContent = name;
      card.querySelector('h3 a').href = url;
      if (description) card.querySelector('.project-description').textContent = description;
      else card.querySelector('.project-description').hidden = true;
      showStars(card, repo.stargazers_count);

      const topics = Array.isArray(repo.topics) ? repo.topics.filter((topic) => typeof topic === 'string' && topic.trim()) : [];
      const tags = card.querySelector('.tag-list');
      for (const topic of topics.slice(0, 4)) {
        const tag = document.createElement('li');
        tag.textContent = topic;
        tags.append(tag);
      }
      tags.hidden = !tags.children.length;

      const demo = webUrl(repo.homepage);
      if (demo) {
        const link = document.createElement('a');
        link.className = 'text-link repo-demo';
        link.textContent = 'Live demo';
        link.href = demo;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        card.querySelector('.project-body').append(link);
      }

      if (category && ![...filters.children].some((button) => button.dataset.filter === category)) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.filter = category;
        button.textContent = language;
        filters.append(button);
      }
      cards.push(card);
      byName.set(key, card);
      grid.append(card);
      observeCard(card);
      added += 1;
    }
    render();
  }

  filters.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-filter]');
    if (!button) return;
    selected = button.dataset.filter;
    render();
  });
  render();
  toolbar.hidden = false;
  return addRepositories;
}

async function syncGitHub(addRepositories) {
  const avatar = byId('heroAvatar');
  avatar.addEventListener('error', () => { avatar.hidden = true; });
  if (avatar.complete && avatar.naturalWidth === 0) avatar.hidden = true;

  function applyAvatar(user) {
    const url = webUrl(user?.avatar_url, 'avatars.githubusercontent.com');
    if (!url || avatar.src === url) return;
    avatar.addEventListener('load', () => { avatar.hidden = false; }, { once: true });
    avatar.src = url;
  }

  const key = 'portfolio_github_cache';
  const cached = savedJson(key);
  if (!hosted) {
    addRepositories(cached?.repos);
    return;
  }
  const source = 'https://api.github.com/users/BibhuShrestha';
  const [profile, repositories] = await Promise.allSettled([
    fetchJson(source),
    fetchJson(source + '/repos?sort=updated&per_page=12')
  ]);
  const user = profile.status === 'fulfilled' ? profile.value : cached?.user;
  const freshRepos = repositories.status === 'fulfilled' && Array.isArray(repositories.value);
  const repos = freshRepos ? repositories.value : cached?.repos;
  if (freshRepos) storage.set(key, JSON.stringify({ user, repos }));
  addRepositories(repos);
  applyAvatar(user);
}

async function syncProfile() {
  if (!hosted) return;
  try {
    const profile = await fetchJson('profile.json', { cache: 'no-cache' });
    if (typeof profile?.bio === 'string' && profile.bio.trim()) {
      byId('heroBio').textContent = profile.bio.trim();
    }
    if (typeof profile?.title === 'string') {
      const roles = profile.title.split(/[·|]/).map((role) => role.trim()).filter(Boolean);
      const title = byId('heroTitle');
      if (roles.length && title.textContent !== roles.join(' · ')) {
        const labels = roles.flatMap((role, index) => {
          const label = document.createElement('span');
          label.className = 'hero-role';
          label.textContent = role;
          return index ? [' · ', label] : [label];
        });
        title.replaceChildren(...labels);
      }
    }
    if (!Array.isArray(profile?.education)) return;
    const template = byId('educationTemplate').content.firstElementChild;
    const education = profile.education.filter((entry) =>
      ['degree', 'institution', 'year', 'description'].every((key) => typeof entry?.[key] === 'string'));
    if (!education.length) return;
    byId('educationList').replaceChildren(...education.map((entry) => {
      const item = template.cloneNode(true);
      item.querySelector('h3').textContent = entry.degree;
      item.querySelector('.education-institution').textContent = entry.institution;
      item.querySelector('.education-year').textContent = entry.year;
      item.querySelector('.education-description').textContent = entry.description;
      return item;
    }));
  } catch { /* The page already includes a complete profile. */ }
}

async function loadVisitCount() {
  const key = 'portfolio_visitor_count';
  const counter = byId('visitorCounter');
  function display(value) {
    if (!Number.isSafeInteger(value) || value < 0) return;
    byId('visitorCount').textContent = value.toLocaleString();
    counter.hidden = false;
  }

  const saved = storage.get(key);
  if (saved !== null) display(Number(saved));
  if (!hosted) return;
  try {
    const data = await fetchJson('https://countapi.mileshilliard.com/api/v1/hit/bibhushrestha_github_io');
    if (!Number.isSafeInteger(data?.value) || data.value < 0) return;
    storage.set(key, String(data.value));
    display(data.value);
  } catch { /* Keep the last available count. */ }
}

function initHeroFade() {
  const hero = byId('hero');
  const name = byId('heroName');
  const header = byId('header');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fadeStart = 24;
  let fadeEnd = 180;
  let frame = 0;

  function update() {
    frame = 0;
    if (reducedMotion.matches) {
      hero.style.removeProperty('--hero-identity-opacity');
      return;
    }
    const progress = Math.min(1, Math.max(0, (window.scrollY - fadeStart) / (fadeEnd - fadeStart)));
    hero.style.setProperty('--hero-identity-opacity', String(1 - progress));
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  function measure() {
    fadeEnd = Math.max(180, name.getBoundingClientRect().bottom + window.scrollY - header.offsetHeight);
    schedule();
  }

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', measure, { passive: true });
  reducedMotion.addEventListener('change', schedule);
  if (typeof ResizeObserver === 'function') new ResizeObserver(measure).observe(hero);
  measure();
}

function initDocumentDownloads(ready) {
  if (!hosted) return;
  const documents = byId('documents');
  const status = byId('documentStatus');
  if (!documents || !status) return;
  let downloading = false;

  documents.addEventListener('click', async (event) => {
    const link = event.target.closest('a[data-document-type]');
    if (!link) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (downloading) return;

    downloading = true;
    const documentType = link.dataset.documentType;
    const label = documentType === 'resume' ? 'résumé' : 'CV';
    link.setAttribute('aria-busy', 'true');
    status.textContent = 'Preparing your ' + label + '…';
    try {
      const { downloadPortfolioDocument } = await import('./cv.js?v=3');
      await downloadPortfolioDocument(ready, documentType, link.download);
      status.textContent = '';
    } catch {
      const fallback = document.createElement('a');
      fallback.href = link.href;
      fallback.download = link.download;
      fallback.click();
      status.textContent = 'Downloaded the saved ' + label + ' because the latest version could not be generated.';
    } finally {
      downloading = false;
      link.removeAttribute('aria-busy');
    }
  });
}

byId('currentYear').textContent = new Date().getFullYear();
initTheme();
initNavigation();
initHeroFade();
initContact();
initPrivacy();
const portfolioReady = Promise.allSettled([syncGitHub(initProjects()), syncProfile()]);
initDocumentDownloads(portfolioReady);
loadVisitCount();
