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


// Work in document coordinates so native scroll, focus and history still win.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const entries = Array.from(document.querySelectorAll('.project'), project => ({
    project, frame: project.querySelector('figure'), copy: project.querySelector('.project-copy')
  }));
  let request;
  function draw() {
    request = 0;
    const height = innerHeight;
    const boxes = entries.map(({project,copy}) => {
      const box = project.getBoundingClientRect();
      return [box.top, box.bottom, copy.offsetHeight];
    });
    entries.forEach(({project,frame,copy},i) => {
      const [top,bottom] = boxes[i];
      if (reduced.matches || bottom < 0 || top > height || project.matches(':focus-within,:hover')) {
        project.style.removeProperty('--offset');
        project.style.removeProperty('--angle');
        project.style.removeProperty('--inset');
        return;
      }
      // Settle before the visitor reaches the controls. Reverse when scrolling back.
      const t = Math.min(1, Math.max(0,(top / height - .44)/.56));
      const progress = t*t*(3-2*t);
      project.style.setProperty('--offset',progress*46+'px');
      project.style.setProperty('--angle',progress*(i%2 ? 9 : -9)+'deg');
      project.style.setProperty('--inset',progress*19+'%');
    });
  }
  function update(){ if(!request) request=requestAnimationFrame(draw); }
  addEventListener('scroll',update,{passive:true});
  addEventListener('resize',update);
  reduced.addEventListener('change',update);
  update();

  entries.forEach(({project}) => {
    const tools=project.querySelector('.compare-tools');
    const slider=tools.querySelector('input');
    const tour=document.createElement('button');
    tour.type='button';
    tour.className='sweep';
    tour.textContent='Sweep';
    tour.title='Sweep between light and dark themes';
    tools.append(tour);
    let id;
    function stop(){
      cancelAnimationFrame(id);
      id=0;
      tour.textContent='Sweep';
    }
    tools.addEventListener('pointerdown',e=>{if(e.target!==tour)stop()});
    slider.addEventListener('input',stop);
    project.querySelector('.compare-grip').addEventListener('pointerdown',stop);
    tools.querySelectorAll('[data-side]').forEach(b=>b.addEventListener('click',stop));
    reduced.addEventListener('change',stop);
    project.addEventListener('keydown',e=>{if(e.key==='Escape') stop()});
    tour.onclick=()=>{
      if(id||reduced.matches){stop();return}
      const start=performance.now(), original=Number(slider.value);
      const stops=[original,100,0,original];
      tour.textContent='Stop';
      function tick(now){
        const t=Math.min(3,Math.max(0,(now-start)/1050));
        const i=Math.min(2,Math.floor(t));
        const ease=.5-.5*Math.cos((t-i)*Math.PI);
        slider.value=String(Math.round(stops[i]+(stops[i+1]-stops[i])*ease));
        slider.oninput();
        if(t<3)id=requestAnimationFrame(tick);
        else stop();
      }
      id=requestAnimationFrame(tick);
    };
  });
})();
