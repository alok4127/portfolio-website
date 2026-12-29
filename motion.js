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
// Opt-in scroll playback. Keep the regular gallery available as a fallback.
(() => {
  const start = document.querySelector('.film-start');
  const gallery = document.querySelector('.demo-strip');
  const demos = [...gallery.querySelectorAll('a')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let closeFilm;
  function sync() {
    if (reduced.matches) closeFilm?.();
    start.hidden = reduced.matches;
  }
  reduced.addEventListener('change',sync);
  sync();
  start.onclick = () => {
    if (closeFilm || reduced.matches) return;
    const track = document.createElement('div');
    const stage = document.createElement('div');
    const label = document.createElement('strong');
    const progress = document.createElement('progress');
    const done = document.createElement('button');
    track.className = 'film-track';
    stage.className = 'film-stage';
    done.type = 'button';
    done.textContent = 'Exit walkthrough';
    progress.setAttribute('aria-label','Walkthrough progress');
    const chapters = document.createElement('div');
    chapters.className = 'film-chapters';
    chapters.setAttribute('role','group');
    chapters.setAttribute('aria-label','Jump to a demo');
    const names = demos.map(demo => document.getElementById(demo.dataset.project).querySelector('h3').textContent);
    names.forEach((name, i) => {
      const jump = document.createElement('button');
      jump.type = 'button';
      jump.textContent = name;
      jump.onclick = () => {
        const top = parseFloat(getComputedStyle(stage).top);
        const distance = track.offsetHeight - stage.offsetHeight;
        scrollBy({top:track.getBoundingClientRect().top - top + distance * i / names.length + 1, behavior:'instant'});
        queue();
      };
      chapters.append(jump);
    });
    stage.append(label, done, chapters, progress);
    track.append(stage);
    gallery.before(track);
    start.hidden = true;
    let index = -1, player, raf = 0;
    function release() {
      if (!player) return;
      player.onloadedmetadata = player.onerror = null;
      player.removeAttribute('src');
      player.load();
      player.remove();
    }
    function paint() {
      raf = 0;
      const rect = track.getBoundingClientRect();
      const top = parseFloat(getComputedStyle(stage).top);
      const fraction = Math.min(1,Math.max(0,(top-rect.top)/Math.max(1,rect.height-stage.offsetHeight)));
      const at = Math.min(demos.length-1,Math.floor(fraction*demos.length));
      progress.value = fraction;
      if (index !== at) {
        release();
        index = at;
        player = document.createElement('video');
        player.muted = player.playsInline = true;
        player.preload = 'auto';
        player.poster = demos[at].querySelector('img').src;
        player.setAttribute('aria-hidden','true');
        label.textContent = names[at]+' ('+(at+1)+' of '+demos.length+')';
        [...chapters.children].forEach((button,i) => {
          if (i === at) button.setAttribute('aria-current','step');
          else button.removeAttribute('aria-current');
        });
        player.onloadedmetadata = queue;
        player.onerror = () => { label.textContent = 'Preview unavailable. Use the gallery below.'; };
        player.src = demos[at].href;
        stage.append(player);
      }
      if (Number.isFinite(player.duration)) {
        const time = (fraction*demos.length-at)*Math.max(0,player.duration-.06);
        if (Math.abs(time-player.currentTime)>.03) player.currentTime = time;
      }
    }
    function queue() { if (!raf) raf = requestAnimationFrame(paint); }
    function escape(e) { if (e.key==='Escape' && !document.querySelector('dialog[open]')) closeFilm(); }
    closeFilm = () => {
      const offset = track.getBoundingClientRect().top;
      const below = offset + track.offsetHeight <= 0;
      const galleryTop = gallery.getBoundingClientRect().top;
      removeEventListener('scroll',queue);
      removeEventListener('resize',queue);
      removeEventListener('keydown',escape);
      cancelAnimationFrame(raf);
      release();
      track.remove();
      start.hidden = reduced.matches;
      closeFilm = null;
      if (below) scrollBy({top:gallery.getBoundingClientRect().top-galleryTop,behavior:'instant'});
      else if (offset < innerHeight) {
        start.focus({preventScroll:true});
        start.scrollIntoView({block:'start',behavior:'instant'});
      }
    };
    done.onclick = closeFilm;
    addEventListener('scroll',queue,{passive:true});
    addEventListener('resize',queue);
    addEventListener('keydown',escape);
    track.scrollIntoView({block:'start',behavior:'instant'});
    done.focus({preventScroll:true});
    paint();
  };
})();
// Explore a recording inline by moving across its still or using the arrow keys.
(() => {
  const desktop = matchMedia('(min-width:1024px) and (prefers-reduced-motion:no-preference)');
  let stop;
  for (const link of document.querySelectorAll('.demo-strip [data-demo]')) {
    const frame = link.querySelector('.demo-window');
    let video, fraction = 0, raf = 0;
    function paint() {
      raf = 0;
      if (!video || !Number.isFinite(video.duration)) return;
      video.currentTime = fraction * Math.max(0,video.duration-.06);
      frame.style.setProperty('--played',String(fraction));
    }
    function queue() { if (!raf) raf = requestAnimationFrame(paint); }
    function close() {
      if (!video) return;
      cancelAnimationFrame(raf);
      raf = 0;
      video.onloadedmetadata = video.onerror = null;
      video.removeAttribute('src');
      video.load();
      video.remove();
      video = null;
      fraction = 0;
      frame.style.removeProperty('--played');
      stop = null;
    }
    function preview(value) {
      if (!desktop.matches) return;
      if (!video) {
        stop?.();
        stop = close;
        video = document.createElement('video');
        video.setAttribute('aria-hidden','true');
        video.muted = video.playsInline = true;
        video.preload = 'auto';
        video.poster = frame.querySelector('img').src;
        video.onloadedmetadata = queue;
        video.onerror = close;
        video.src = link.href;
        frame.append(video);
      }
      fraction = Math.min(1,Math.max(0,value));
      queue();
    }
    link.addEventListener('pointermove',event=>{
      if (event.pointerType!=='mouse' || !desktop.matches) return;
      const rect = frame.getBoundingClientRect();
      preview((event.clientX-rect.left)/rect.width);
    });
    link.addEventListener('keydown',event=>{
      if (event.key==='Escape') close();
      if (desktop.matches && ['ArrowLeft','ArrowRight'].includes(event.key)) {
        event.preventDefault();
        preview(fraction+(event.key==='ArrowRight' ? .1 : -.1));
      }
    });
    for (const name of ['pointerleave','blur','click']) link.addEventListener(name,close);
    function describe() {
      close();
      if (desktop.matches) link.setAttribute('aria-description','Move across the preview or press left and right to skim. Enter plays the demo.');
      else link.removeAttribute('aria-description');
    }
    desktop.addEventListener('change',describe);
    describe();
  }
  addEventListener('pagehide',()=>stop?.());
})();
