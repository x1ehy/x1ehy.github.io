(() => {
  const stage = document.querySelector('.stage');
  const clean = stage.querySelector('.clean');
  const lamp = stage.querySelector('.lamp');
  const pc = stage.querySelector('.pc');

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
