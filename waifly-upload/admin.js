/* Administrator authentication, route editing and moderation. */
const loginPanel = document.querySelector('#login-panel');
const adminPanel = document.querySelector('#admin-panel');
const loginForm = document.querySelector('#login-form');
const loginStatus = document.querySelector('#login-status');
const adminRoutesElement = document.querySelector('#admin-routes');
const adminCountElement = document.querySelector('#admin-count');
const adminRouteForm = document.querySelector('#admin-route-form');
const adminFormStatus = document.querySelector('#admin-form-status');
const editorTitle = document.querySelector('#editor-title');
const cancelEditButton = document.querySelector('#cancel-edit');
const saveRouteButton = document.querySelector('#save-route');
const statusLabels = { draft: 'Черновик', pending: 'На модерации', published: 'Опубликован', rejected: 'Отклонён' };
const state = { routes: [], editingId: null };

const escapeHtml = (value) => String(value ?? '').replace(/[&<>'"]/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
}[character]));

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Ошибка сервера (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return data;
}

function setFormStatus(message, type = '') {
  adminFormStatus.textContent = message;
  adminFormStatus.className = `form-status${type ? ` is-${type}` : ''}`;
}

function showLogin(message = '') {
  adminPanel.hidden = true;
  loginPanel.hidden = false;
  loginStatus.textContent = message;
  loginStatus.className = 'form-status';
}

async function showDashboard() {
  loginPanel.hidden = true;
  adminPanel.hidden = false;
  await loadAdminRoutes();
}

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('ru-RU');
}

function adminRouteCard(route) {
  const status = statusLabels[route.status] ? route.status : 'draft';
  const source = route.source === 'visitor' ? 'Заявка посетителя' : 'Ваш маршрут';
  const stops = Array.isArray(route.stops) ? route.stops.length : 0;
  const actions = [`<button type="button" data-action="edit" data-id="${escapeHtml(route.id)}">Редактировать</button>`];
  if (route.status !== 'published') {
    actions.push(`<button type="button" class="is-primary" data-action="publish" data-id="${escapeHtml(route.id)}">Опубликовать</button>`);
  } else {
    actions.push(`<button type="button" data-action="unpublish" data-id="${escapeHtml(route.id)}">Снять с публикации</button>`);
  }
  if (route.status === 'pending') {
    actions.push(`<button type="button" class="is-danger" data-action="reject" data-id="${escapeHtml(route.id)}">Отклонить</button>`);
  }
  const contact = route.contact ? `<p class="admin-contact"><strong>Контакт:</strong> ${escapeHtml(route.contact)}</p>` : '';
  const author = route.author_name ? `<span>Автор: ${escapeHtml(route.author_name)}</span>` : '';
  return `<article class="admin-route-card" data-route-id="${escapeHtml(route.id)}">
    <div class="admin-route-top">
      <span class="status-badge is-${status}">${escapeHtml(statusLabels[status])}</span>
      <span class="admin-source">${escapeHtml(source)}</span>
    </div>
    <h3>${escapeHtml(route.title)}</h3>
    <p class="admin-route-path">${escapeHtml(route.origin)} <span aria-hidden="true">→</span> ${escapeHtml(route.destination)}</p>
    <p class="admin-route-description">${escapeHtml(route.description)}</p>
    <div class="admin-route-meta"><span>${stops} точек</span>${author}<span>${escapeHtml(formatDate(route.created_at))}</span></div>
    ${contact}
    <div class="admin-actions">${actions.join('')}</div>
  </article>`;
}

function renderAdminRoutes(routes) {
  state.routes = routes;
  adminCountElement.textContent = String(routes.length);
  if (!routes.length) {
    adminRoutesElement.innerHTML = '<p class="catalog-empty">Маршрутов и заявок пока нет.</p>';
    return;
  }
  adminRoutesElement.innerHTML = routes.map(adminRouteCard).join('');
}

async function loadAdminRoutes() {
  adminRoutesElement.innerHTML = '<p class="catalog-loading">Загружаем данные…</p>';
  try {
    const data = await apiRequest('/api/admin/routes');
    renderAdminRoutes(Array.isArray(data.routes) ? data.routes : []);
  } catch (error) {
    if (error.status === 401) {
      showLogin('Сессия завершена. Войдите снова.');
      return;
    }
    adminRoutesElement.innerHTML = `<p class="catalog-error">${escapeHtml(error.message)}</p>`;
  }
}

function setValue(selector, value) {
  const element = document.querySelector(selector);
  if (element) element.value = value ?? '';
}

function resetEditor() {
  state.editingId = null;
  adminRouteForm.reset();
  setValue('#admin-status', 'draft');
  editorTitle.textContent = 'Новый маршрут';
  cancelEditButton.hidden = true;
  setFormStatus('');
}

function editRoute(routeId) {
  const route = state.routes.find((item) => item.id === routeId);
  if (!route) return;
  state.editingId = route.id;
  setValue('#admin-title-input', route.title);
  setValue('#admin-origin', route.origin);
  setValue('#admin-destination', route.destination);
  setValue('#admin-description', route.description);
  setValue('#admin-stops', Array.isArray(route.stops) ? route.stops.join('\n') : route.stops);
  setValue('#admin-distance', route.distance_km);
  setValue('#admin-duration', route.duration);
  setValue('#admin-author', route.author_name);
  setValue('#admin-contact', route.contact);
  setValue('#admin-details-url', route.details_url);
  setValue('#admin-export-url', route.export_url);
  setValue('#admin-status', route.status);
  editorTitle.textContent = 'Редактировать маршрут';
  cancelEditButton.hidden = false;
  setFormStatus('');
  document.querySelector('.admin-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function formPayload() {
  const value = (selector) => document.querySelector(selector).value.trim();
  const distance = value('#admin-distance');
  return {
    title: value('#admin-title-input'),
    origin: value('#admin-origin'),
    destination: value('#admin-destination'),
    description: value('#admin-description'),
    stops: value('#admin-stops'),
    distance_km: distance === '' ? null : Number(distance),
    duration: value('#admin-duration'),
    author_name: value('#admin-author'),
    contact: value('#admin-contact'),
    details_url: value('#admin-details-url'),
    export_url: value('#admin-export-url'),
    status: value('#admin-status')
  };
}

loginForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const passwordInput = document.querySelector('#admin-password');
  const button = loginForm.querySelector('button[type="submit"]');
  button.disabled = true;
  loginStatus.textContent = 'Входим…';
  try {
    await apiRequest('/api/auth/login', {
      method: 'POST', body: JSON.stringify({ password: passwordInput.value })
    });
    passwordInput.value = '';
    loginStatus.textContent = '';
    await showDashboard();
  } catch (error) {
    loginStatus.textContent = error.message;
    loginStatus.className = 'form-status is-error';
  } finally {
    button.disabled = false;
  }
});

document.querySelector('#logout-button')?.addEventListener('click', async () => {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' });
  } catch (error) {
    // Local logout is still useful if the network is unavailable.
  }
  state.routes = [];
  resetEditor();
  showLogin('Вы вышли из административной панели.');
});

adminRouteForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  saveRouteButton.disabled = true;
  setFormStatus('Сохраняем…');
  const editing = Boolean(state.editingId);
  try {
    await apiRequest(editing ? `/api/admin/routes/${encodeURIComponent(state.editingId)}` : '/api/admin/routes', {
      method: editing ? 'PATCH' : 'POST',
      body: JSON.stringify(formPayload())
    });
    resetEditor();
    await loadAdminRoutes();
    setFormStatus(editing ? 'Изменения сохранены.' : 'Маршрут сохранён.', 'success');
  } catch (error) {
    if (error.status === 401) showLogin('Сессия завершена. Войдите снова.');
    else setFormStatus(error.message, 'error');
  } finally {
    saveRouteButton.disabled = false;
  }
});

adminRoutesElement?.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const { action, id } = button.dataset;
  if (action === 'edit') {
    editRoute(id);
    return;
  }
  const status = action === 'publish' ? 'published' : action === 'reject' ? 'rejected' : 'draft';
  button.disabled = true;
  try {
    await apiRequest(`/api/admin/routes/${encodeURIComponent(id)}`, {
      method: 'PATCH', body: JSON.stringify({ status })
    });
    await loadAdminRoutes();
  } catch (error) {
    if (error.status === 401) showLogin('Сессия завершена. Войдите снова.');
    else window.alert(error.message);
  } finally {
    button.disabled = false;
  }
});

cancelEditButton?.addEventListener('click', resetEditor);

async function initAdmin() {
  try {
    const data = await apiRequest('/api/auth/me');
    if (data.authenticated) await showDashboard();
    else showLogin();
  } catch (error) {
    showLogin(error.message || 'Административная панель временно недоступна.');
  }
}

initAdmin();
