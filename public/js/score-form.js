// Rezultato formos patogumai. Forma veikia ir be šio failo (progresyvus patobulinimas):
//  1. asinchroninė beatmap'ų paieška (fetch → /api/beatmaps/search) susiaurina pasirinkimo sąrašą;
//  2. rodomas objektų skaičius ir max combo pasirinktam beatmap'ui;
//  3. gyva tikslumo ir rango peržiūra (galutinai skaičiuoja serveris).
(function () {
  'use strict';

  const form = document.getElementById('score-form');
  if (!form) return;

  form.querySelectorAll('.js-only').forEach((el) => { el.hidden = false; });

  const select = document.getElementById('f-beatmap_id');
  const search = document.getElementById('beatmap-search');
  const searchStatus = document.getElementById('beatmap-search-status');
  const info = document.getElementById('beatmap-info');
  const preview = document.getElementById('score-preview');
  const field = (name) => form.elements[name];
  const originalOptions = select.innerHTML; // visas sąrašas, kai paieška tuščia

  // ===== 1. Asinchroninė paieška =====
  let timer = null;
  let controller = null;

  search.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(runSearch, 250); // nelaukiame kiekvieno klavišo
  });

  async function runSearch() {
    const q = search.value.trim();
    const keep = select.value;

    if (q.length < 2) {
      select.innerHTML = originalOptions;
      select.value = keep;
      searchStatus.textContent = '';
      updateInfo();
      return;
    }

    if (controller) controller.abort(); // atšaukiame ankstesnę, dar nebaigtą užklausą
    controller = new AbortController();
    searchStatus.textContent = 'Ieškoma…';

    try {
      const response = await fetch('/api/beatmaps/search?q=' + encodeURIComponent(q), { signal: controller.signal });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const { results } = await response.json();

      select.replaceChildren(new Option('– Pasirinkite –', ''));
      for (const r of results) {
        const option = new Option(r.label, r.id); // textContent – saugu nuo XSS
        option.dataset.objects = r.objectCount;
        option.dataset.maxCombo = r.maxCombo;
        select.add(option);
      }
      if (results.length === 1) select.value = String(results[0].id);
      else if (results.some((r) => String(r.id) === keep)) select.value = keep;

      searchStatus.textContent = results.length ? `Rasta: ${results.length}. Pasirinkite sąraše.` : 'Nieko nerasta.';
      updateInfo();
    } catch (err) {
      if (err.name === 'AbortError') return;
      select.innerHTML = originalOptions;
      select.value = keep;
      searchStatus.textContent = 'Paieška nepavyko – pasirinkite iš pilno sąrašo.';
    }
  }

  // ===== 2. Pasirinkto beatmap'o informacija =====
  function selectedBeatmap() {
    const opt = select.selectedOptions[0];
    if (!opt || !opt.value) return null;
    return { objects: Number(opt.dataset.objects), maxCombo: Number(opt.dataset.maxCombo) };
  }

  function updateInfo() {
    const bm = selectedBeatmap();
    info.textContent = bm ? `Objektų: ${bm.objects}, maksimalus combo: ${bm.maxCombo}x.` : '';
    if (bm) field('combo').setAttribute('max', bm.maxCombo);
    updatePreview();
  }
  select.addEventListener('change', updateInfo);

  // ===== 3. Tikslumo ir rango peržiūra (ta pati formulė kaip serveryje) =====
  const readInt = (name) => {
    const text = field(name).value.replace(/\s/g, '');
    return /^\d+$/.test(text) ? Number(text) : null;
  };

  function grade(n300, n50, nmiss, total) {
    const r300 = n300 / total;
    const r50 = n50 / total;
    if (n300 === total) return 'SS';
    if (r300 > 0.9 && r50 <= 0.01 && nmiss === 0) return 'S';
    if ((r300 > 0.8 && nmiss === 0) || r300 > 0.9) return 'A';
    if ((r300 > 0.7 && nmiss === 0) || r300 > 0.8) return 'B';
    if (r300 > 0.6) return 'C';
    return 'D';
  }

  function updatePreview() {
    const [n300, n100, n50, nmiss] = ['n300', 'n100', 'n50', 'nmiss'].map(readInt);
    const bm = selectedBeatmap();
    if ([n300, n100, n50, nmiss].some((n) => n === null)) {
      preview.textContent = 'Įvesk visus paspaudimų skaičius, kad matytum tikslumą.';
      return;
    }
    const total = n300 + n100 + n50 + nmiss;
    if (total === 0) { preview.textContent = ''; return; }

    const accuracy = (300 * n300 + 100 * n100 + 50 * n50) / (300 * total) * 100;
    let text = `Tikslumas ≈ ${accuracy.toFixed(2)} %, rangas ${grade(n300, n50, nmiss, total)}.`;
    if (bm && total !== bm.objects) {
      text += ` Dėmesio: suma ${total}, o objektų ${bm.objects}.`;
      preview.classList.add('preview-warning');
    } else {
      preview.classList.remove('preview-warning');
    }
    preview.textContent = text;
  }
  ['n300', 'n100', 'n50', 'nmiss'].forEach((n) => field(n).addEventListener('input', updatePreview));

  // 300 = objektai − (100 + 50 + miss)
  document.getElementById('fill-300').addEventListener('click', () => {
    const bm = selectedBeatmap();
    const others = ['n100', 'n50', 'nmiss'].map(readInt);
    if (!bm) { preview.textContent = 'Pirmiausia pasirinkite beatmap\'ą.'; return; }
    if (others.some((n) => n === null)) { preview.textContent = 'Pirmiausia įveskite 100, 50 ir miss.'; return; }
    const n300 = bm.objects - others.reduce((a, b) => a + b, 0);
    if (n300 < 0) { preview.textContent = '100 + 50 + miss viršija objektų skaičių.'; return; }
    field('n300').value = n300;
    updatePreview();
  });

  updateInfo();
})();
