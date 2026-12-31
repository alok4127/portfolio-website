'use strict';
const root = document.documentElement;
const nav = document.querySelector('nav');
const menu = document.querySelector('#menu');
const theme = document.querySelector('#theme');
root.classList.add('js');
menu.hidden = theme.hidden = false;

// The résumé links directly to the four course records.
function revealCourses() {
  if (location.hash === '#prompting') document.getElementById('prompting').open = true;
}
revealCourses();
window.addEventListener('hashchange', revealCourses);

function displayTheme() {
  const light = root.dataset.theme === 'light';
  for (const link of document.querySelectorAll('[data-shot][data-dark]')) {
    link.href = light ? link.dataset.light : link.dataset.dark;
  }
  theme.setAttribute('aria-label', light ? 'Use dark theme' : 'Use light theme');
}
displayTheme();
theme.onclick = () => {
  root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
  displayTheme();
  try { localStorage.setItem('portfolio-theme', root.dataset.theme); } catch {}
};

function toggleMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.textContent = open ? 'Close' : 'Menu';
}
menu.onclick = () => toggleMenu(!nav.classList.contains('open'));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});

const links = [...nav.querySelectorAll('a')];
const sections = links.map(link => document.querySelector(link.hash));
function updateNav() {
  const bottom = scrollY + innerHeight >= root.scrollHeight - 2;
  const current = bottom ? links.length - 1 :
    sections.findLastIndex(section => section.getBoundingClientRect().top <= 100);
  links.forEach((link, i) => {
    if (i === current) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
}
window.addEventListener('scroll', updateNav, {passive:true});
window.addEventListener('resize', updateNav);
updateNav();

// Direct file links remain available without scripting.
const dialog = document.querySelector('dialog');
const media = document.querySelector('#media');
if (dialog.showModal) {
  document.querySelectorAll('[data-demo],[data-shot]').forEach(link => {
    link.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const article = link.closest('article') || document.getElementById(link.dataset.project);
      const title = article.querySelector('h3').textContent;
      const video = link.hasAttribute('data-demo');
      const item = document.createElement(video ? 'video' : 'img');
      document.querySelector('#media-title').textContent = title;
      document.querySelector('#description').textContent =
        article.querySelector('figcaption,.caption').textContent;
      if (video) {
        item.muted = true;
        item.controls = item.playsInline = true;
        item.setAttribute('aria-label', title + ' silent screen recording');
        item.poster = article.querySelector('[data-shot]').href;
      } else {
        item.alt = link.querySelector('img')?.alt || title + ' application screenshot';
      }
      item.onerror = () => {
        if (item.parentNode !== media) return;
        const download = document.createElement('a');
        download.href = link.href;
        download.textContent = 'Download ' + title + (video ? ' recording' : ' screenshot');
        download.download = '';
        media.replaceChildren(download);
      };
      item.src = link.href;
      media.replaceChildren(item);
      dialog.showModal();
      if (video) item.play().catch(() => {});
    };
  });
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.onclick = event => {
    if (event.target === dialog && !dialog.matches(':hover')) dialog.close();
  };
  dialog.onclose = () => {
    // A queued close event can arrive after the next demo has opened.
    if (dialog.open) return;
    const player = media.querySelector('video');
    if (player) {
      player.onerror = null;
      player.pause();
      player.removeAttribute('src');
      player.load();
    }
    media.replaceChildren();
  };
}
const copy = document.querySelector('#copy');
if (navigator.clipboard) {
  copy.hidden = false;
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(document.querySelector('#contact .line').textContent);
      copy.textContent = 'Copied';
    } catch { copy.textContent = 'Select email to copy'; }
    setTimeout(() => copy.textContent = 'Copy', 2200);
  };
}
const form = document.querySelector('#contactForm');
form.onsubmit = async event => {
  event.preventDefault();
  const submit = form.querySelector('button');
  const status = form.querySelector('[role=status]');
  submit.disabled = true;
  status.textContent = 'Sending…';
  try {
    const response = await fetch(form.action, {
      method:'POST', headers:{Accept:'application/json'}, body:new FormData(form),
      signal:AbortSignal.timeout(15000)
    });
    if (!response.ok) throw Error();
    form.reset();
    status.textContent = 'Thanks for getting in touch. Your message was sent.';
  } catch {
    status.textContent = 'Delivery couldn’t be confirmed. Please email me directly.';
  } finally { submit.disabled = false; }
};
