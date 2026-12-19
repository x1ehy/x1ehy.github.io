(() => {
  const stage = document.querySelector('.stage');
  const clean = stage.querySelector('.clean');
  const lamp = stage.querySelector('.lamp');
  const pc = stage.querySelector('.pc');
  const motion = stage.querySelector('.motion');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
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
    firework(-1);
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
    let nextFire=now+440, last=0;
    function draw(time) {
      if(time>=nextFire && time-last>=30) {
        last=time;
        firework((time-nextFire)/1000,alternate);
        if(time-nextFire>=2500)nextFire=time+3200+Math.random()*2500;
      }
      const wait=nextFire-time;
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
