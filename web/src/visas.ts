import type { VisaRule, VisaHighlights, VisaView } from '@job-tracker/shared';

const levels = { low: 'Низкая', medium: 'Средняя', high: 'Высокая' };
const colors = { low: 'bg-emerald-50 text-emerald-800', medium: 'bg-amber-50 text-amber-900', high: 'bg-rose-50 text-rose-800' };
const options = Object.entries(levels).map(([id, label]) => `<option value="${id}">${label}</option>`).join('');
const date = (iso: string) => iso.split('-').reverse().join('.');
const field = 'block w-full rounded-lg border-gray-300 bg-white text-sm';
const button = 'rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium hover:bg-gray-50';

export async function renderVisas(api: (url: string, init?: RequestInit) => Promise<unknown>, escape: (value: string) => string) {
  document.title = 'Визовые правила · Job Tracker';
  document.querySelector('#list-view')!.classList.add('hidden');
  const page = document.createElement('section');
  document.querySelector('main')!.append(page);
  page.innerHTML = `
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div><p class="text-sm font-medium text-blue-700">Job Tracker</p>
      <h1 class="mt-1 text-3xl font-bold">Визовые правила</h1></div>
      <a class="${button}" href="/">← К вакансиям</a>
    </header>
    <p class="mt-3 max-w-4xl text-sm leading-6 text-slate-600">Работа в ЕС по офферу для гражданина РФ, проживающего в Сербии. Чем ниже зарплатный порог и короче оформление, тем ниже сложность. Оценку можно изменить вручную. Для конкретной вакансии уточните регион, квалификацию, условия договора и поддержку работодателя.</p>
    <details class="mt-3 text-sm text-slate-700">
      <summary class="cursor-pointer font-medium text-blue-700">Как рассчитана сложность</summary>
      <p class="mt-2">У обоих критериев одинаковый вес. Для каждой страны выбран один маршрут, указанный в пояснении. Оценка относится к исходному срезу и не пересчитывается при ручной правке.</p>
      <ul class="my-2 list-disc space-y-1 pl-5">
        <li>Брутто за год до €35 000 включительно или без фиксированного порога — 0 баллов, до €50 000 — 1, выше — 2. Неизвестная сумма даёт 1 балл.</li>
        <li>До 30 дней включительно — 0 баллов, до 60 — 1, дольше — 2. Для диапазона взята верхняя граница, месяц принят за 30 дней, 5 рабочих дней за 7 календарных.</li>
        <li>Сумма 0–1 означает низкую сложность, 2 — среднюю, 3–4 — высокую.</li>
      </ul>
      <p>Сроки охватывают разные этапы. Неизвестные сроки в расчёт не входят. Для сравнения месячные суммы умножены на 12, в Австрии на 14. Для пересчёта валют использованы <a class="text-blue-700 underline" href="https://eur-lex.europa.eu/legal-content/en/ALL/?uri=CELEX%3AC%2F2026%2F00044" target="_blank" rel="noopener noreferrer">курсы ЕЦБ от 31.12.2025</a>.</p>
    </details>
    <details class="my-4 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-950">
      <summary class="cursor-pointer font-medium">Срез eu-work-visas от 23.12.2026 · Суммы без пометки о 2027 годе относятся к исходному срезу. Сроки указаны по этапам.</summary>
      <p class="mt-2 leading-6">Суммы указаны за год до налогов, если нет другой пометки. В подробных условиях стрелка между суммами показывает изменение с 01.01.2027. Остальные суммы из исходного среза относятся к 2026 году. Сроки предполагают полный комплект документов и обычно не включают ожидание записи. Перед подачей сверьте пороги, ограничения и этапы оформления с ведомством.</p>
    </details>
    <div class="mb-4 flex flex-wrap items-center gap-3">
      <input class="${field} min-w-0 flex-1 basis-72" type="search" aria-label="Поиск по правилам" placeholder="Страна, код, разрешение или условие">
      <select class="${field} sm:w-52" aria-label="Сложность"><option value="">Любая сложность</option>${options}<option value="none">Без оценки</option></select>
      <span role="status" class="text-sm text-slate-500">Загрузка…</span>
    </div>
    <div id="visa-list" class="divide-y divide-gray-200 overflow-hidden rounded-xl border border-gray-200 bg-white text-sm shadow-sm"></div>
    <dialog class="m-auto w-[min(680px,calc(100%-2rem))] rounded-2xl p-0 shadow-xl backdrop:bg-slate-900/40"></dialog>`;
  const input = page.querySelector('input')!;
  const filter = page.querySelector('select')!;
  const list = page.querySelector<HTMLElement>('#visa-list')!;
  const dialog = page.querySelector('dialog')!;
  const rules = await api('/api/visas').catch(error => {
    page.querySelector('[role=status]')!.textContent = 'Справочник не загружен';
    throw error;
  }) as VisaView[];
  rules.sort((a, b) => a.country.localeCompare(b.country, 'ru'));
  const columns = 'gap-4 p-5 lg:grid-cols-[12rem_1.4fr_1fr_11rem]';
  function metric(title: string, entries: VisaHighlights, original: string, salary = false) {
    const tone = salary ? 'border-emerald-300 text-emerald-900' : 'border-blue-300 text-blue-900';
    const heading = `<h3 class="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 lg:hidden">${title}</h3>`;
    if (!entries.length) return heading + `<p class="whitespace-pre-line">${escape(original)}</p>`;
    return heading + `<dl class="space-y-3">${entries.map(([value, context]) =>
      `<div class="flex flex-col border-l-2 pl-3 ${tone}">
        <dt class="mt-0.5 text-sm leading-5 text-slate-600">${escape(context)}</dt>
        <dd class="order-first text-lg font-semibold leading-6 tabular-nums">${escape(value).replace(/(\d) (?=\d{3})/g, '$1&nbsp;')}</dd>
      </div>`).join('')}</dl>
      <details class="mt-2 text-sm text-slate-700"><summary class="cursor-pointer text-blue-700 hover:underline">${salary ? 'Условия и расчёт' : 'Подробнее о сроках'}</summary>
      <p class="mt-1 whitespace-pre-line">${escape(original)}</p></details>`;
  }
  function draw() {
    const query = input.value.trim().toLowerCase();
    const exactCode = rules.some(r => r.country_code === query.toUpperCase());
    const visible = rules.filter(r => (!filter.value || (r.difficulty ?? 'none') === filter.value) &&
      (exactCode ? r.country_code === query.toUpperCase() :
        [r.country, r.requirements, r.timing, r.reason, ...r.salary.flat(), ...r.processing.flat()].some(v => v.toLowerCase().includes(query))));
    page.querySelector('[role=status]')!.textContent = `Стран ${visible.length} из ${rules.length}`;
    list.innerHTML = visible.length ? `<div class="${columns} hidden bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 lg:grid">
      <span>Страна</span><span>Минимальная зарплата · брутто</span><span>Примерный срок выдачи</span><span>Сложность</span></div>` +
      visible.map(r => `<article class="grid ${columns} break-words leading-6">
        <div><h2 class="text-base font-semibold"><span class="mr-2 rounded bg-blue-50 px-2 py-1 text-xs text-blue-800">${r.country_code}</span>${escape(r.country)}</h2>
          <p class="mt-2 text-xs text-gray-500">Срез ${date(r.checked_on)}</p>
          <div class="mt-3 flex flex-wrap gap-x-2 gap-y-1 text-xs">${r.sources.map((url, i) =>
            `<a class="break-all text-blue-700 hover:underline" target="_blank" rel="noopener noreferrer" href="${escape(url)}">${i+1}. ${escape(new URL(url).hostname.replace(/^www\./, ''))} ↗</a>`).join('')}</div>
        </div>
        <div>${metric('Минимальная зарплата · брутто', r.salary, r.requirements, true)}</div>
        <div>${metric('Примерный срок выдачи', r.processing, r.timing)}</div>
        <div><span class="rounded-full px-2.5 py-1 text-xs font-medium ${r.difficulty ? colors[r.difficulty] : 'bg-gray-100 text-gray-600'}">${r.difficulty ? levels[r.difficulty] : 'Без оценки'}</span>
          <p class="my-2 whitespace-pre-line text-slate-700">${escape(r.reason)}</p>
          <button class="font-medium text-blue-700 hover:underline" data-code="${r.country_code}">Изменить${r.revision > 1 ? ' · История' : ''}</button></div>
      </article>`).join('') : '<p class="p-6 text-center text-slate-500">Ничего не найдено. Измените запрос или фильтр сложности.</p>';
  }
  input.oninput = filter.onchange = draw;
  draw();

  list.onclick = async event => {
    const code = (event.target as HTMLElement).closest('button')?.dataset.code;
    const rule = rules.find(r => r.country_code === code);
    if (!rule) return;
    dialog.innerHTML = `<form class="grid gap-4 p-5 text-sm">
      <h2 class="text-xl font-semibold">${escape(rule.country)} · ${code}</h2>
      <label id="versions" hidden>Загрузить версию в форму<select class="${field}"></select></label>
      <div class="grid gap-3 sm:grid-cols-2">
        <label>Дата среза<input class="${field}" type="date" required name="checked_on"></label>
        <label>Сложность<select class="${field}" name="difficulty"><option value="">Без оценки</option>${options}</select></label>
      </div>
      <label>Причина сложности или заметка<textarea class="${field}" name="reason" maxlength="1000" placeholder="Что может затруднить оформление?"></textarea></label>
      <label>Разрешение и зарплата<textarea class="${field}" required rows="5" maxlength="8000" name="requirements"></textarea></label>
      <label>Сроки и этапы<textarea class="${field}" required rows="3" maxlength="4000" name="timing"></textarea></label>
      <label>Источники HTTPS, по одной ссылке в строке<textarea class="${field} text-xs" required rows="4" name="sources"></textarea></label>
      <p role="alert" class="text-red-700"></p>
      <div class="flex justify-end gap-2"><button type="button" class="${button}">Отмена</button>
      <button class="rounded-lg bg-blue-700 px-4 py-2 font-medium text-white disabled:opacity-50" type="submit">Сохранить</button></div>
    </form>`;
    const form = dialog.querySelector('form')!;
    const alert = form.querySelector('[role=alert]')!;
    const difficulty = form.elements.namedItem('difficulty') as HTMLSelectElement;
    const reason = form.elements.namedItem('reason') as HTMLTextAreaElement;
    difficulty.onchange = () => { reason.required = Boolean(difficulty.value); };
    function fill(row: VisaRule) {
      for (const key of ['checked_on', 'requirements', 'timing', 'reason', 'difficulty', 'sources'] as const) {
        const control = form.elements.namedItem(key) as HTMLInputElement;
        control.value = key === 'sources' ? row.sources.join('\n') : row[key] ?? '';
      }
      reason.required = Boolean(row.difficulty);
    }
    fill(rule);
    form.querySelector('button')!.onclick = () => dialog.close();
    dialog.showModal();
    const url = '/api/visas/' + code;
    form.onsubmit = async e => {
      e.preventDefault();
      const save = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
      if (save.disabled) return;
      save.disabled = true;
      const data = new FormData(form);
      const sources = String(data.get('sources')).split('\n').map(s => s.trim()).filter(Boolean);
      const body = JSON.stringify({ revision: rule.revision, checked_on: data.get('checked_on'), requirements: data.get('requirements'),
        timing: data.get('timing'), sources, difficulty: difficulty.value || null, reason: reason.value });
      try {
        Object.assign(rule, await api(url, { method: 'PUT', body }));
        if (form.isConnected) dialog.close();
        draw();
      } catch (error) {
        alert.textContent = (error as Error).message;
        save.disabled = false;
      }
    };
    if (rule.revision > 1) {
      try {
        const history = await api(url + '/history') as VisaRule[];
        const versions = form.querySelector<HTMLElement>('#versions')!;
        const select = versions.querySelector('select')!;
        history.forEach(r => select.add(new Option(`Версия ${r.revision} · срез ${date(r.checked_on)}`, String(r.revision))));
        select.onchange = () => fill(history[select.selectedIndex]);
        versions.hidden = false;
      } catch { alert.textContent = 'Не удалось загрузить историю.'; }
    }
  };
}
