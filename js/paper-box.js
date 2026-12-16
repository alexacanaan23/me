// Paper boxes (a.paper-box in a post): clicking opens the box, then follows the link.
// Cmd/Ctrl/Shift/middle-clicks still open a new tab straight away.
(() => {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const OPEN_MS = 850;   // long enough to watch the lid flip and the sheet rise

  document.querySelectorAll('a.paper-box').forEach(box => {
    box.addEventListener('click', e => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || reduceMotion) return;
      e.preventDefault();
      if (box.classList.contains('open')) return;
      box.classList.add('open');
      setTimeout(() => location.assign(box.href), OPEN_MS);
    });
  });

  // coming back with the browser's back button: close the boxes again
  addEventListener('pageshow', () =>
    document.querySelectorAll('a.paper-box.open').forEach(box => box.classList.remove('open')));
})();
