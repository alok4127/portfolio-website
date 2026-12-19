// Decorative only. Keep the content visible even if the animation engine is unavailable.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = matchMedia('(hover: hover) and (pointer: fine)');
  const spotlight = document.querySelector('.portrait-print');
  const art = document.querySelector('.rosette');
  const { animate } = window.anime || {};
  if (!spotlight || !art || !animate) return;

  let turn;
  function rotate(angle) {
    turn?.cancel();
    turn = animate(art, { rotate: angle, duration: 740, ease: 'outQuad' });
  }
  function reset() {
    spotlight.classList.remove('lit');
    if (reduced.matches) {
      turn?.cancel();
      art.style.removeProperty('transform');
    } else rotate(0);
  }
  if (!reduced.matches) rotate(30);
  spotlight.addEventListener('pointerenter', () => {
    if (!reduced.matches && pointer.matches) rotate(75);
  });
  spotlight.addEventListener('pointermove', event => {
    if (reduced.matches || !pointer.matches) return;
    const box = spotlight.getBoundingClientRect();
    spotlight.style.setProperty('--spot-x', (event.clientX - box.left) + 'px');
    spotlight.style.setProperty('--spot-y', (event.clientY - box.top) + 'px');
    spotlight.classList.add('lit');
  });
  spotlight.addEventListener('pointerleave', reset);
  reduced.addEventListener('change', reset);
})();
