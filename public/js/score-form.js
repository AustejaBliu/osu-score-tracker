// Rezultato forma: asinchroninė beatmap'ų paieška (fetch → /api/beatmaps/search).
// Be JavaScript forma vis tiek veikia – tada beatmap'as renkamas iš pilno sąrašo.
(function () {
  'use strict';

  const form = document.getElementById('score-form');
  if (!form) return;

  // Paieškos laukas rodomas tik tada, kai JavaScript veikia
  form.querySelectorAll('.js-only').forEach((el) => { el.hidden = false; });

  const select = document.getElementById('f-beatmap_id');
  const search = document.getElementById('beatmap-search');
  const status = document.getElementById('beatmap-search-status');
  const info = document.getElementById('beatmap-info');
  const allOptions = select.innerHTML; // pilnas sąrašas, kai paieška tuščia
  let timer = null;

  // Laukiame 300 ms po paskutinio klavišo, kad nesiųstume užklausos po kiekvienos raidės
  search.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(runSearch, 300);
  });

  async function runSearch() {
    const q = search.value.trim();
    if (q.length < 2) {
      select.innerHTML = allOptions;
      status.textContent = '';
      showInfo();
      return;
    }

    try {
      const response = await fetch('/api/beatmaps/search?q=' + encodeURIComponent(q));
      const data = await response.json();

      select.innerHTML = '';
      select.add(new Option('– Pasirinkite –', ''));
      for (const b of data.results) {
        const option = new Option(b.label, b.id); // Option() naudoja tekstą, ne HTML – saugu nuo XSS
        option.dataset.objects = b.objectCount;
        option.dataset.maxCombo = b.maxCombo;
        select.add(option);
      }
      if (data.results.length === 1) select.value = String(data.results[0].id);
      status.textContent = data.results.length ? `Rasta: ${data.results.length}.` : 'Nieko nerasta.';
    } catch (err) {
      select.innerHTML = allOptions;
      status.textContent = 'Paieška nepavyko – pasirinkite iš sąrašo.';
    }
    showInfo();
  }

  // Parodo pasirinkto beatmap'o objektų skaičių ir max combo
  function showInfo() {
    const option = select.selectedOptions[0];
    info.textContent = option && option.value
      ? `Objektų: ${option.dataset.objects}, maksimalus combo: ${option.dataset.maxCombo}x.`
      : '';
  }
  select.addEventListener('change', showInfo);
  showInfo();
})();
