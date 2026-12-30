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

// Keep the static screenshots and links usable when scripting is unavailable.
const projects = [...document.querySelectorAll('.project')];
const indexPanel = document.querySelector('.work-index');
const indexToggle = indexPanel.querySelector('button');
function setIndex(compact) {
  const name = compact ? 'Expand sidebar' : 'Collapse sidebar';
  indexToggle.setAttribute('aria-expanded', String(!compact));
  indexToggle.setAttribute('aria-label', 'Projects, '+name);
  indexToggle.title = name;
  indexPanel.classList.toggle('compact',compact);
}
indexPanel.hidden = false;
let startCompact = false;
try { startCompact = localStorage.getItem('portfolio.index') === 'compact'; } catch {}
setIndex(startCompact);
indexToggle.onclick = () => {
  const compact = !indexPanel.classList.contains('compact');
  setIndex(compact);
  try { localStorage.setItem('portfolio.index',compact ? 'compact' : 'open'); } catch {}
};
const chapters = projects.map(project => {
  const name = project.querySelector('h3').textContent;
  const link = document.createElement('a');
  const text = document.createElement('span');
  link.href = '#' + project.id;
  link.title = name;
  link.setAttribute('aria-label',name);
  link.textContent = name.replace(/[^A-Z]/g,'') || name.slice(0,2);
  text.textContent = name;
  link.append(text);
  indexPanel.querySelector('#chapter-links').append(link);
  const frame = project.querySelector('.compare-frame');
  const enlarge = frame.querySelector('a');
  const light = enlarge.querySelector('img');
  const dark = new Image();
  dark.alt = '';
  dark.className = 'compare-dark';
  dark.loading = 'lazy';
  const controls = project.querySelector('.compare-tools');
  const slider = controls.querySelector('input');
  function position() {
    const amount = Number(slider.value);
    frame.style.setProperty('--split',amount + '%');
    slider.setAttribute('aria-valuetext',amount + '% light, ' + (100-amount) + '% dark');
    const scheme = amount >= 50 ? 'light' : 'dark';
    enlarge.href = scheme === 'light' ? light.src : dark.src;
    frame.closest('article').querySelector('.actions [data-shot]').href = enlarge.href;
    enlarge.setAttribute('aria-label','Enlarge '+name+' '+scheme+' screenshot');
  }
  // Drag the divider directly or use the labelled range below the frame.
  const grip = document.createElement('span');
  grip.className = 'compare-grip';
  grip.setAttribute('aria-hidden','true');
  grip.textContent = '↔';
  frame.append(grip);
  function drag(event) {
    if (!grip.hasPointerCapture(event.pointerId)) return;
    const rect = frame.getBoundingClientRect();
    if (!rect.width) return;
    const x = event.clientX - rect.left;
    // A small center detent helps touch users land on an even split.
    slider.value = String(Math.abs(x - rect.width / 2) <= 6 ? 50 : Math.round(100*x/rect.width));
    position();
  }
  grip.onpointerdown = event => {
    if(!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    grip.setPointerCapture(event.pointerId);
    slider.focus({preventScroll:true});
  };
  grip.onpointermove = drag;
  grip.onpointerup = drag;
  function center() {
    slider.value = '50';
    slider.dispatchEvent(new Event('input', {bubbles:true}));
  }
  grip.title = 'Double-click for an even split';
  grip.ondblclick = center;
  slider.setAttribute('aria-description','Home for dark, End for light, Enter for an even split.');
  slider.title = 'Home for dark, End for light, Enter for an even split';
  slider.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); center(); }
  });
  dark.onload = () => {
    controls.hidden = false;
    frame.classList.add('comparing');
    position();
  };
  dark.src = light.src.replace('-light.png','-dark.png');
  enlarge.append(dark);
  slider.oninput = position;
  for (const button of controls.querySelectorAll('button')) {
    button.onclick = () => {slider.value = button.dataset.side; position();};
  }
  return link;
});
function chapterPosition() {
  const work = document.querySelector('#projects').getBoundingClientRect();
  const visible = (work.top < 134 && work.bottom > innerHeight * .46) || indexPanel.contains(document.activeElement);
  const film = document.querySelector('.film-track')?.getBoundingClientRect();
  const inFilm = film && film.top < innerHeight && film.bottom > 0;
  indexPanel.classList.toggle('in-work',visible && !inFilm);
  const current = Math.max(0,projects.findLastIndex(el => el.getBoundingClientRect().top < innerHeight*.45));
  chapters.forEach((link,i)=>{
    if (current === i) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
  root.style.setProperty('--read',String(scrollY / Math.max(1,root.scrollHeight-innerHeight)));
}
window.addEventListener('scroll',chapterPosition,{passive:true});
window.addEventListener('resize',chapterPosition);
chapterPosition();
