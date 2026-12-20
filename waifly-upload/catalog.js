/* Public route catalog and visitor submissions. */
const catalogElement = document.querySelector('#route-catalog');
const routeCountElement = document.querySelector('#route-count');
const submissionForm = document.querySelector('#submission-form');
const submissionStatus = document.querySelector('#submission-status');
const submissionButton = document.querySelector('#submission-submit');

const escapeHtml = (value) => String(value ?? '').replace(/[&<>'"]/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
}[character]));

function safeUrl(value) {
  if (typeof value !== 'string') return '';
  const url = value.trim();
  return /^(https?:\/\/|\.\/|\/|#)/i.test(url) ? url : '';
}

function formatDistance(value) {
  if (value === null || value === undefined || value === '') return 'не указано';
  const number = Number(value);
  if (!Number.isFinite(number)) return 'не указано';
  return `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(number)} км`;
}

function stopsLabel(count) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'точка';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'точки';
  return 'точек';
}

function routeCard(route) {
  const stops = Array.isArray(route.stops) ? route.stops : [];
  const detailsUrl = safeUrl(route.details_url);
  const exportUrl = safeUrl(route.export_url);
  const stopMarkup = stops.length
    ? `<details class="catalog-stops"><summary>Точки маршрута · ${stops.length}</summary><ol>${stops.map((stop) => `<li>${escapeHtml(stop)}</li>`).join('')}</ol></details>`
    : '';
  const links = [
    detailsUrl ? `<a href="${escapeHtml(detailsUrl)}">Подробный маршрут <span aria-hidden="true">↗</span></a>` : '',
    exportUrl ? `<a href="${escapeHtml(exportUrl)}" download>Файлы маршрута <span aria-hidden="true">↓</span></a>` : ''
  ].filter(Boolean).join('');
  return `<article class="catalog-card" data-route-id="${escapeHtml(route.id)}">
    <div class="catalog-card-kicker">${escapeHtml(route.origin)} <span aria-hidden="true">→</span> ${escapeHtml(route.destination)}</div>
    <h3>${escapeHtml(route.title)}</h3>
    <p class="catalog-description">${escapeHtml(route.description)}</p>
    <div class="catalog-facts">
      <span><strong>${escapeHtml(formatDistance(route.distance_km))}</strong> дистанция</span>
      <span><strong>${escapeHtml(route.duration || 'не указано')}</strong> в пути</span>
      <span><strong>${stops.length}</strong> ${stopsLabel(stops.length)}</span>
    </div>
    ${stopMarkup}
    ${links ? `<div class="catalog-links">${links}</div>` : ''}
  </article>`;
}

function renderRoutes(routes) {
  routeCountElement.textContent = String(routes.length);
  if (!routes.length) {
    catalogElement.innerHTML = '<div class="catalog-empty"><h3>Пока нет опубликованных маршрутов</h3><p>Станьте первым, кто предложит направление через форму ниже.</p></div>';
    return;
  }
  catalogElement.innerHTML = routes.map(routeCard).join('');
}

async function loadRoutes() {
  catalogElement.innerHTML = '<p class="catalog-loading">Загружаем маршруты…</p>';
  try {
    const response = await fetch('/api/routes', { cache: 'no-store' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Не удалось загрузить маршруты.');
    if (!Array.isArray(data.routes)) throw new Error('Сервер вернул некорректный список маршрутов.');
    renderRoutes(data.routes);
  } catch (error) {
    routeCountElement.textContent = '—';
    catalogElement.innerHTML = `<div class="catalog-error"><p>${escapeHtml(error.message || 'Сервер временно недоступен.')}</p><button type="button" id="retry-routes">Попробовать снова</button><a href="index.html">Открыть основной маршрут</a></div>`;
    catalogElement.querySelector('#retry-routes')?.addEventListener('click', loadRoutes);
  }
}

function setSubmissionStatus(message, type = '') {
  submissionStatus.textContent = message;
  submissionStatus.className = `form-status${type ? ` is-${type}` : ''}`;
}

submissionForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const value = (id) => document.querySelector(id).value.trim();
  const distance = value('#submission-distance');
  const payload = {
    title: value('#submission-title'),
    origin: value('#submission-origin'),
    destination: value('#submission-destination'),
    description: value('#submission-description'),
    stops: value('#submission-stops'),
    distance_km: distance === '' ? null : Number(distance),
    duration: value('#submission-duration'),
    author_name: value('#submission-author'),
    contact: value('#submission-contact'),
    details_url: value('#submission-details-url'),
    export_url: value('#submission-export-url')
  };
  submissionButton.disabled = true;
  setSubmissionStatus('Отправляем заявку…');
  try {
    const response = await fetch('/api/submissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Не удалось отправить заявку.');
    submissionForm.reset();
    setSubmissionStatus('Спасибо! Заявка отправлена на модерацию и пока не опубликована.', 'success');
  } catch (error) {
    setSubmissionStatus(error.message || 'Сервер временно недоступен. Попробуйте позже.', 'error');
  } finally {
    submissionButton.disabled = false;
  }
});

loadRoutes();
