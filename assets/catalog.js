(() => {
  const query = document.querySelector('#query');
  const buttons = [...document.querySelectorAll('[data-term]')];
  const rows = [...document.querySelectorAll('[data-course]')].map(el => ({
    el,
    name: el.querySelector('summary span').textContent.toLowerCase(),
    work: [...el.querySelectorAll('li')].map(item => item.textContent.toLowerCase())
  }));
  const empty = document.querySelector('#empty');
  let term = '0';

  function filter() {
    const key = query.value.trim().toLowerCase();
    let count = 0;
    for (const { el, name, work } of rows) {
      const matched = !key || name.includes(key);
      const inWork = !matched && work.some(text => text.includes(key));
      el.hidden = (term !== '0' && el.dataset.course !== term) || (!matched && !inWork);
      if (!el.hidden) {
        count++;
        if (inWork) el.open = true;
      }
    }
    buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.term === term));
    document.querySelector('#count').textContent = '共 ' + count + ' 门';
    empty.hidden = count > 0;
  }

  function reset() {
    query.value = '';
    term = '0';
    filter();
  }
  function locate() {
    const target = document.getElementById(location.hash.slice(1));
    if (target?.matches('[data-course]')) {
      if (target.hidden) reset();
      target.open = true;
      target.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
  }
  query.addEventListener('input', filter);
  buttons.forEach(b => b.addEventListener('click', () => {
    term = b.dataset.term;
    filter();
  }));
  empty.querySelector('button').addEventListener('click', () => {
    reset();
    query.focus();
  });
  window.addEventListener('hashchange', locate);
  filter();
  locate();
})();
