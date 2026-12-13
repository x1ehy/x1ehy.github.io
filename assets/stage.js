(() => {
  const stage = document.querySelector('.stage');
  const clean = stage.querySelector('.clean');
  const lamp = stage.querySelector('.lamp');
  const pc = stage.querySelector('.pc');
  const motion = stage.querySelector('.motion');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(max-aspect-ratio: 1/1)');
  const eyes = stage.querySelector('.eyelids').getContext('2d');
  const sparks = stage.querySelector('.fireworks').getContext('2d');

  const clock = stage.querySelector('.desk-time');
  const day = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' });
  const hour = new Intl.DateTimeFormat('zh-CN', { hour:'2-digit', minute:'2-digit', hourCycle:'h23' });
  let timer;
  function tick() {
    clearTimeout(timer);
    if (document.hidden) return;
    const now = new Date();
    clock.dateTime = now.toISOString();
    clock.querySelector('span').textContent = hour.format(now);
    clock.querySelector('small').textContent = day.format(now);
    timer = setTimeout(tick, 60000 - now.getTime() % 60000);
  }
  tick();
  document.addEventListener('visibilitychange', tick);

  function read(key) {
    try { return localStorage.getItem('desk:' + key) === '1'; }
    catch { return false; }
  }
  function save(key, value) {
    try { localStorage.setItem('desk:' + key, value ? '1' : '0'); }
    catch { /* The controls also work without storage. */ }
  }

  function switchLamp(off) {
    stage.classList.toggle('dim', off);
    lamp.setAttribute('aria-pressed', String(!off));
    lamp.querySelector('span').textContent = off ? '开灯' : '关灯';
  }
  function wallpaper(active) {
    stage.classList.toggle('alternate', active);
    pc.setAttribute('aria-pressed', String(active));
    pc.querySelector('span').textContent = active ? '切回八千代' : '换壁纸';
    startScene();
  }

  // Both photographs share this 184 x 82 local drawing space, registered in home.css.
  // Keep the irises fixed and cover them progressively with the lids and lash lines.
  function blink(t) {
    if (!eyes) return;
    const c = eyes;
    c.setTransform(3,0,0,3,0,0);
    c.clearRect(0,0,184,82);
    if (t<=0) return;
    const mix = (from,to) => from+(to-from)*t;
    function paint(path,fill) {
      c.fillStyle=fill;
      c.fill(new Path2D(path));
    }
    const mobile=portrait.matches;
    const skin=c.createLinearGradient(20,0,68,0);
    skin.addColorStop(0,'#de9cc0');
    skin.addColorStop(.57,mobile?'#dc9bc5':'#d6a1c1');
    skin.addColorStop(1,mobile?'#d3a8ca':'#cda9c9');
    const far=mobile?'#471036':'#532443', near=mobile?'#360c30':'#431d38';
    c.globalAlpha=Math.min(1,t*7);
    c.save();
    c.clip(new Path2D('M8 24 L18 25 Q27 17 31 19 L35 12 L37 18 Q58 23 71 44 L66 60 L38 60 Q26 57 19 34Z'));
    const x=mix(21,25), y=mix(29,43), end=mix(44,51);
    const a=mix(12,54), b=mix(23,55);
    paint(`M8 8H75V${end}H67C51 ${b} 35 ${a} ${x} ${y}L6 34Z`,skin);
    paint('M8 24L18 25L20 37L9 31Z','#a998d4');
    // A small rim of screen light remains on the far cheek.
    paint('M20 30Q23 48 34 55L29 60H18Z','#fff0f5');
    c.globalAlpha=Math.max(0,(t-.75)/.25);
    paint('M24 40 Q37 36 69 43L69 61H39Q28 55 24 40',skin);
    c.restore();
    paint('M8 24L18 27L20 36L9 29Z',mobile?'#b0a6e4':'#aea4df');
    paint(`M${x} ${y} C35 ${a} 51 ${b} 67 ${end}
      C48 ${b+5-t*3} 35 ${a+11-t*5} ${x+4} ${y+4}
      Q${x-3} ${y+1} ${x-11+t*4} ${y-3} Q${x-5} ${y} ${x} ${y}Z`,far);
    paint(`M31 ${mix(22,51)} Q34 ${mix(21,51)} ${mix(35,30)} ${mix(15,55)}
      Q35 ${mix(22,53)} 39 ${mix(22,52)}Z`,far);
    c.save();
    c.clip(new Path2D('M105 41L135 27L136 14L141 27L167 36 Q161 52 150 65L110 67Z'));
    const r=mix(48,54), u=mix(29,63), v=mix(24,61), h=mix(39,52);
    const shade=c.createLinearGradient(133,28,132,64);
    shade.addColorStop(0,mobile?'#d1a2c3':'#cfa6c8');
    shade.addColorStop(.72,mobile?'#d7a3c9':'#cfa5c6');
    shade.addColorStop(1,'#d19abb');
    paint(`M100 8H175V${h+2}L165 ${h} C145 ${v} 129 ${u} 108 ${r}H100Z`,shade);
    c.globalAlpha=Math.max(0,(t-.75)/.25);
    paint('M110 46L168 50L160 69H116Z',shade);
    c.globalAlpha=Math.min(1,t*7);
    paint(`M108 ${r} C129 ${u} 145 ${v} 165 ${h}
      L165 ${h+6} C145 ${v+11-t*5} 129 ${u+6-t*3} 108 ${r}Z`,near);
    paint(`M134 ${mix(33,61)}Q138 ${mix(31,62)} ${mix(137,140)} ${mix(18,66)}
      Q139 ${mix(30,62)} 145 ${mix(33,61)}Z`,near);
    c.lineWidth=.9;
    c.strokeStyle='#845879';
    c.beginPath();
    c.moveTo(110,40);c.quadraticCurveTo(122,33,133,31);
    c.stroke();
    c.restore();
    c.globalAlpha=1;
  }

  // Project two shells with different radii. Drag slows the embers as they fall.
  const embers=Array.from({length:74},(_,i)=>{
    const angle=i*2.39996, radius=Math.sqrt(1-((i+.5)/37-1)**2);
    const speed=(i%4 ? 146 : 94)*radius;
    return {x:Math.cos(angle)*speed,y:Math.sin(angle)*speed,life:1.65+Math.random()*.85};
  });
  function firework(age, alternate) {
    const c=sparks;
    if(!c) return;
    c.clearRect(0,0,360,360);
    if(age<0||age>2.5) return;
    const x=alternate?178:188, y=alternate?148:163;
    const glow=c.createRadialGradient(x,y,0,x,y,112);
    glow.addColorStop(0,'#ffeddb');glow.addColorStop(.36,'#ff99c8');glow.addColorStop(1,'#ff81c000');
    c.globalAlpha=Math.sin(Math.min(1,age/.2)*Math.PI/2)*Math.exp(-2.8*age);
    c.fillStyle=glow;c.fillRect(0,0,360,360);
    c.lineCap='round';
    const distance=t=>1-Math.exp(-2.15*t);
    const head=distance(age), before=Math.max(0,age-.155), tail=distance(before);
    c.shadowColor=alternate?'#ffc1de':'#ff8ec9';
    c.shadowBlur=alternate?5:9;
    for(const [i,e] of embers.entries()){
      if(age>=e.life)continue;
      c.globalAlpha=Math.min(1,age*7)*(1-(age/e.life)**1.65)*(.8+.2*Math.sin(i+age*13));
      c.strokeStyle=i%4===0?'#fff3bf':i%2?'#ffbada':'#fff7ff';
      c.lineWidth=(alternate?2.4:5.6)*(1-age/e.life*.6);
      c.beginPath();
      c.moveTo(x+tail*e.x,y+tail*e.y+before*before*13);
      c.lineTo(x+head*e.x,y+head*e.y+age*age*13);
      c.stroke();
    }
    c.globalAlpha=1;c.shadowBlur=0;
  }
  let paused=read('still'), visible=true, frame, wakeup;
  function startScene() {
    cancelAnimationFrame(frame);
    clearTimeout(wakeup);
    blink(0);firework(-1);
    const away=!visible || document.hidden;
    const still=paused || reduced.matches;
    stage.classList.toggle('away',away);
    stage.classList.toggle('still',still);
    motion.hidden=reduced.matches;
    motion.title=paused?'播放桌面动效':'暂停桌面动效';
    motion.setAttribute('aria-label',motion.title);
    if(still || away) return;
    const alternate=stage.classList.contains('alternate');
    const now=performance.now();
    let nextBlink=alternate?Infinity:now+1850, nextFire=now+440, last=0;
    function draw(time) {
      const elapsed=time-nextBlink;
      if(elapsed>=0) {
        const fraction=Math.max(0,Math.min(1,elapsed/148,(435-elapsed)/225));
        blink(fraction*fraction*(3-2*fraction));
        if(elapsed>=435)nextBlink=time+3650+Math.random()*3800;
      }
      if(time>=nextFire && time-last>=30) {
        last=time;
        firework((time-nextFire)/1000,alternate);
        if(time-nextFire>=2500)nextFire=time+3200+Math.random()*2500;
      }
      const wait=Math.min(nextBlink,nextFire)-time;
      if(wait>50) wakeup=setTimeout(()=>{frame=requestAnimationFrame(draw);},wait);
      else frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
  }
  motion.addEventListener('click',()=>{
    paused=!paused;
    save('still',paused);
    startScene();
  });
  reduced.addEventListener('change',startScene);
  portrait.addEventListener('change',startScene);
  document.addEventListener('visibilitychange',startScene);
  if('IntersectionObserver' in window){
    new IntersectionObserver(([entry])=>{
      if(visible!==entry.isIntersecting){visible=entry.isIntersecting;startScene();}
    }).observe(stage);
  }
  switchLamp(read('dim'));
  wallpaper(read('alternate'));
  lamp.addEventListener('click', () => {
    const dim = !stage.classList.contains('dim');
    switchLamp(dim);
    save('dim', dim);
  });
  pc.addEventListener('click', () => {
    const alternate = !stage.classList.contains('alternate');
    wallpaper(alternate);
    save('alternate', alternate);
  });
  clean.addEventListener('click', () => {
    const hidden = stage.classList.toggle('quiet');
    clean.title = hidden ? '显示标记' : '隐藏标记';
    clean.setAttribute('aria-label', clean.title);
    clean.setAttribute('aria-pressed', String(hidden));
  });

  for (const [opener, id] of [['.directory','directory'], ['.bunny','host']]) {
    const dialog = document.getElementById(id);
    stage.querySelector(opener).addEventListener('click', () => dialog.showModal());
    dialog.addEventListener('click', event => {
      if (event.target.closest('a')) dialog.close();
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
  }

  // Keep the still beside the currently active journal entry.
  const film = [...document.querySelectorAll('.film img')];
  const links = [...document.querySelectorAll('[data-frame]')];
  const show = n => film.forEach((img,i) => img.classList.toggle('current', i === n));
  links.forEach((link, i) => {
    link.addEventListener('pointerenter', () => show(i));
    link.addEventListener('focus', () => show(i));
  });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) show(Number(entry.target.dataset.frame));
      }
    }, { rootMargin: '-25% 0px -25% 0px', threshold: .5 });
    links.forEach(link => observer.observe(link));
  }
})();
