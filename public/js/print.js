// Spausdinimo mygtukas ataskaitos puslapyje (be JavaScript rodomas patarimas naudoti Ctrl + P).
(function () {
  'use strict';
  document.querySelectorAll('[data-print]').forEach((button) => {
    button.hidden = false;
    button.addEventListener('click', () => window.print());
  });
  document.querySelectorAll('.js-hide').forEach((el) => { el.hidden = true; });
})();
