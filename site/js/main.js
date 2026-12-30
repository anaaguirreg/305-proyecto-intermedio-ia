// ── Navegación móvil ────────────────────────────────────────────────────────
// Below 720px the section links collapse into a menu whose button names the
// section being read. Without JS the links stay visible as a scrollable row.

(function () {
  const header = document.querySelector('.site-header');
  const button = document.getElementById('nav-toggle');
  const list = document.getElementById('nav-links');
  if (!header || !button || !list) return;

  const label = button.querySelector('.nav-toggle-label');
  const links = [...list.querySelectorAll('a[href^="#"]')];

  header.classList.add('has-menu');
  button.hidden = false;

  function setOpen(open) {
    header.classList.toggle('is-open', open);
    button.setAttribute('aria-expanded', String(open));
  }

  button.addEventListener('click', () => setOpen(!header.classList.contains('is-open')));
  list.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('click', e => { if (!header.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && header.classList.contains('is-open')) { setOpen(false); button.focus(); }
  });

  // The current section is the one crossing a line one third down the screen.
  const inView = new Set();
  const observer = new IntersectionObserver(entries => {
    entries.forEach(e => (e.isIntersecting ? inView.add(e.target.id) : inView.delete(e.target.id)));
    const current = links.find(a => inView.has(a.hash.slice(1)));
    links.forEach(a => {
      if (a === current) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    label.textContent = current ? current.textContent : 'Menú';
  }, { rootMargin: '-33% 0px -66% 0px' });
  links.forEach(a => {
    const section = document.getElementById(a.hash.slice(1));
    if (section) observer.observe(section);
  });
})();
