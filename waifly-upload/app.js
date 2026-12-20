/* Наглядный маршрут. Расстояния и время — приблизительные оценки OSRM. */
const stops = [
  {
    name: 'Чебоксары', short: 'Старт', coords: [56.1439, 47.2489],
    description: 'Начало путешествия', detail: 'Чувашская Республика'
  },
  {
    name: 'ГЭС «Пороги»', short: 'Пороги', coords: [55.281867, 59.134217],
    description: 'Старая ГЭС на реке Большая Сатка', detail: 'Саткинский район'
  },
  {
    name: 'Печи у Межевого', short: 'Печи', coords: [55.15562, 58.82986],
    description: 'Старые печи у Парамоновки', detail: 'Межевая / Парамоновка'
  },
  {
    name: 'Сухие водопады', short: 'Водопады', coords: [55.14530, 58.707217],
    description: 'Природный каньон на реке Ай', detail: 'река Ай'
  },
  {
    name: 'Большие Айские притёсы', short: 'Айские притёсы', coords: [55.15447, 58.69209],
    description: 'Скалы над рекой Ай и территория Grifon', detail: 'рядом с Алексеевкой'
  }
];

// Крупные города на пути следования. Координаты [широта, долгота]
// используются только для отображения на карте, а не для экспорта маршрута.
const passThroughCities = [
  { id: 'kazan', name: 'Казань', coords: [55.7963, 49.1088] },
  { id: 'chelny', name: 'Набережные Челны', coords: [55.7379, 52.4055] },
  { id: 'ufa', name: 'Уфа', coords: [54.7388, 55.9721] }
];

// Отдельные запросы OSRM для каждого участка, без пробок и остановок.
const legs = [
  { distance: 947.5, duration: 48223.9 },
  { distance: 32.4, duration: 2127.9 },
  { distance: 14.0, duration: 2028.1 },
  { distance: 2.0, duration: 718.9 }
];
// Две альтернативы OSRM для обратного участка, без пробок и остановок.
const returnOptions = {
  fastest: {
    label: 'Быстрый по времени', shortLabel: 'быстрый', geometry: 'return',
    color: '#2878b5', dashArray: null,
    distance: 919.4996, duration: 47201.1,
    description: 'Из двух вариантов: на ≈2 минуты быстрее',
    geometryLabel: 'основной обратный контур'
  },
  shortest: {
    label: 'Короткий по расстоянию', shortLabel: 'короткий', geometry: 'returnShortest',
    color: '#9b5de5', dashArray: '8 8',
    distance: 918.0342, duration: 47342.6,
    description: 'Из двух вариантов: на ≈1,5 км короче, на ≈2 минуты дольше',
    geometryLabel: 'альтернативный контур OSRM'
  }
};

const modes = {
  oneway: {
    label: 'Только туда', distance: 995.9, driving: '14 ч 45 мин', real: '18–22 ч', days: '2 дня',
    daysCaption: 'с ночёвкой на месте'
  },
  ring: {
    label: 'С возвратом', distance: 1915.4, driving: '27 ч 52 мин', real: '35–40 ч', days: '3 дня',
    daysCaption: 'с ночёвкой по пути'
  }
};

let currentMode = 'oneway';
let currentReturnOption = 'fastest';
let map;
let routeLayer;
let placeLayer;
let fuelLayer;
let cityLayer = null;
let externalTileLayer = null;
let externalTilesFailed = false;
let markers = [];
let placeMarkers = [];
let fuelMarkers = [];
let cityMarkers = [];
let activeStop = null;
let activePlace = null;
let activeFuel = null;
let currentFuelFilter = 'all';
let usingSchematic = true;
let currentRoute;
let selectedNavigationVariant = 'outbound';

// OSM returns blocked-tile responses in the preview. Keep the external layer
// disabled until a provider with a verified usage policy is configured.
const EXTERNAL_TILES_ENABLED = false;
const EXTERNAL_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const EXTERNAL_TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

const $ = (selector) => document.querySelector(selector);
const formatDistance = (km) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(Math.round(km));
const formatKilometers = (km) => new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(km);
const escapeHtml = (text) => String(text).replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
const toLatLng = ([longitude, latitude]) => [latitude, longitude];
const placeData = () => window.PLACE_DATA || [];
const placeById = (id) => placeData().find((place) => place.id === id);
const fuelData = () => window.FUEL_DATA || [];
const fuelById = (id) => fuelData().find((fuel) => fuel.id === id);
const formatCoords = (coords, digits = 6) => coords
  ? `${coords[0].toFixed(digits)}, ${coords[1].toFixed(digits)}`
  : 'координаты не подтверждены';
const kindLabel = (place) => place.kind === 'meal' ? 'Питание' : 'Ночёвка';
const isApproximate = (place) => place.coordStatus !== 'directory';

function formatDuration(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  return hours ? `${hours} ч ${String(minutes).padStart(2, '0')} мин` : `${minutes} мин`;
}

function getReturnOption() {
  return returnOptions[currentReturnOption] || returnOptions.fastest;
}

function getCurrentModeStats() {
  if (currentMode === 'oneway') return modes.oneway;
  const option = getReturnOption();
  const outboundDistance = legs.reduce((sum, leg) => sum + leg.distance, 0);
  const outboundDuration = legs.reduce((sum, leg) => sum + leg.duration, 0);
  return {
    ...modes.ring,
    distance: outboundDistance + option.distance,
    driving: formatDuration(outboundDuration + option.duration)
  };
}

function getReturnLine(outbound, returnRoute) {
  if (!outbound.length || !returnRoute.length) return returnRoute;
  const outboundEnd = outbound[outbound.length - 1];
  const returnStart = returnRoute[0];
  // Some OSRM responses include the snapped endpoint, others start just after it.
  const needsConnector = Math.abs(returnStart[0] - outboundEnd[0]) > 0.01
    || Math.abs(returnStart[1] - outboundEnd[1]) > 0.01;
  return needsConnector ? [outboundEnd, ...returnRoute] : returnRoute;
}

function getRoute() {
  const data = window.ROUTE_DATA;
  if (!data) {
    const fallback = stops.map((stop) => stop.coords);
    return { outbound: fallback, returnRoute: [], returnLines: {}, coordinates: fallback };
  }
  const outbound = data.outbound.map(toLatLng);
  const returnLines = {};
  Object.entries(returnOptions).forEach(([id, option]) => {
    const returnCoordinates = data[option.geometry] || [];
    returnLines[id] = getReturnLine(outbound, returnCoordinates.map(toLatLng));
  });
  const returnRoute = returnLines[currentReturnOption] || [];
  return {
    outbound,
    returnRoute,
    returnLines,
    coordinates: currentMode === 'ring' ? [...outbound, ...returnRoute.slice(1)] : outbound
  };
}

function navigationVariants() {
  const data = window.ROUTE_EXPORTS;
  return data && Array.isArray(data.variants) ? data.variants : [];
}

function renderNavigationExport() {
  const select = $('#navigation-route');
  if (!select) return;
  const variants = navigationVariants();
  const pointList = $('#navigation-points');
  if (!variants.length) {
    select.innerHTML = '<option>Файлы экспорта не загружены</option>';
    select.disabled = true;
    $('#navigation-route-summary').textContent = 'Обновите страницу, чтобы загрузить локальный манифест маршрутов.';
    if (pointList) pointList.replaceChildren();
    return;
  }

  select.disabled = false;
  if (!variants.some((variant) => variant.id === selectedNavigationVariant)) {
    selectedNavigationVariant = variants[0].id;
  }
  select.innerHTML = variants.map((variant) => `<option value="${escapeHtml(variant.id)}">${escapeHtml(variant.label)}</option>`).join('');
  select.value = selectedNavigationVariant;
  const variant = variants.find((item) => item.id === selectedNavigationVariant) || variants[0];
  $('#navigation-route-summary').textContent = `${variant.title} · контрольных точек: ${variant.pointCount}`;

  const setLink = (id, url, external = true) => {
    const link = $(id);
    if (!link) return;
    link.href = url;
    if (external) {
      link.target = '_blank';
      link.rel = 'noopener';
    } else {
      link.removeAttribute('target');
      link.removeAttribute('rel');
    }
  };
  setLink('#navigation-yandex-maps', variant.links.yandexMaps);
  setLink('#navigation-yandex-navigator', variant.links.yandexNavigator, false);
  setLink('#navigation-dgis', variant.links.dgis);

  const setDownload = (id, file, extension) => {
    const link = $(id);
    if (!link) return;
    link.href = file;
    link.download = `ural-route-${variant.id}.${extension}`;
  };
  setDownload('#navigation-download-gpx', variant.files.gpx, 'gpx');
  setDownload('#navigation-download-kml', variant.files.kml, 'kml');
  setDownload('#navigation-download-csv', variant.files.csv, 'csv');

  if (pointList) {
    pointList.innerHTML = variant.points.map((point, index) => `
      <li>
        <span>${index + 1}</span>
        <div><strong>${escapeHtml(point.name)}</strong><small>${Number(point.lat).toFixed(6)}, ${Number(point.lon).toFixed(6)} · широта, долгота</small></div>
      </li>`).join('');
  }
}

function renderStats() {
  const mode = getCurrentModeStats();
  $('#total-distance').innerHTML = `${formatDistance(mode.distance)} <small>км</small>`;
  $('#total-driving').textContent = mode.driving;
  $('#total-real').textContent = mode.real;
  $('#total-days').textContent = mode.days;
  $('#days-caption').textContent = mode.daysCaption;
  $('#map-title').textContent = currentMode === 'ring'
    ? `${mode.label} · 2 варианта`
    : mode.label;
  const returnDayDistance = $('#return-day-distance');
  if (returnDayDistance) returnDayDistance.textContent = `~${formatKilometers(getReturnOption().distance)} км`;
  renderReturnLegend();
}

function renderReturnLegend() {
  const legend = $('#return-map-legend');
  if (!legend) return;
  legend.hidden = currentMode !== 'ring' || usingSchematic;
  legend.querySelectorAll('[data-return-legend]').forEach((item) => {
    item.classList.toggle('is-selected', item.dataset.returnLegend === currentReturnOption);
  });
}

function renderReturnOptions() {
  const container = $('#return-options-list');
  if (!container) return;
  container.innerHTML = Object.entries(returnOptions).map(([id, option]) => `
    <button type="button" class="return-option return-option-${id}${currentReturnOption === id ? ' is-active' : ''}" data-return-option="${id}" aria-pressed="${currentReturnOption === id}">
      <span class="return-option-icon" aria-hidden="true">${id === 'fastest' ? '↻' : '↔'}</span>
      <span class="return-option-copy">
        <strong>${escapeHtml(option.label)}</strong>
        <small>${formatKilometers(option.distance)} км · ${formatDuration(option.duration)}</small>
        <span>${escapeHtml(option.description)}</span>
        <span class="return-option-geometry">Геометрия: ${escapeHtml(option.geometryLabel)}</span>
      </span>
    </button>`).join('');
}

function selectReturnOption(id) {
  if (!returnOptions[id]) return;
  currentReturnOption = id;
  setMode('ring');
  if (usingSchematic) showMap();
}

function renderRouteList() {
  const list = $('#route-list');
  list.innerHTML = '';
  stops.forEach((stop, index) => {
    const item = document.createElement('li');
    item.className = `route-item${index === activeStop ? ' is-active' : ''}`;
    item.tabIndex = 0;
    item.setAttribute('role', 'button');
    item.setAttribute('aria-label', `${index + 1}. ${stop.name}`);
    const leg = index > 0 ? legs[index - 1] : null;
    item.innerHTML = `
      <span class="route-number">${String(index + 1).padStart(2, '0')}</span>
      <div>
        <div class="route-item-title">${escapeHtml(stop.name)}</div>
        <div class="route-item-meta"><span>${escapeHtml(stop.detail)}</span></div>
        ${leg
          ? `<p class="route-item-leg">↳ ${formatDistance(leg.distance)} км · ${formatDuration(leg.duration)}</p>`
          : '<p class="route-item-leg">Отсюда начинаем путь</p>'}
      </div>`;
    const activate = () => selectStop(index, true);
    item.addEventListener('click', activate);
    item.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        activate();
      }
    });
    list.appendChild(item);
  });
}

function popupContent(stop, index) {
  const leg = index > 0 ? legs[index - 1] : null;
  return `<div class="popup-kicker">Точка ${String(index + 1).padStart(2, '0')}</div>
    <div class="popup-title">${escapeHtml(stop.name)}</div>
    <div class="popup-meta">${escapeHtml(stop.description)}</div>
    ${leg
      ? `<div class="popup-action">${formatDistance(leg.distance)} км · ${formatDuration(leg.duration)} от предыдущей</div>`
      : '<div class="popup-action">Начало маршрута</div>'}`;
}

function cityPopup(city) {
  return `<div class="popup-kicker">Крупный город на пути</div>
    <div class="popup-title">${escapeHtml(city.name)}</div>
    <div class="popup-meta">Ориентир на пути следования. Это не контрольная остановка.</div>`;
}

function cityIcon() {
  return L.divIcon({
    className: 'custom-city-pin-wrap',
    html: '<div class="map-city-pin"><span>★</span></div>',
    iconSize: [26, 26], iconAnchor: [13, 13], popupAnchor: [0, -14]
  });
}

function pinIcon(index) {
  return L.divIcon({
    className: 'custom-pin-wrap',
    html: `<div class="map-pin${index === 0 ? ' is-start' : ''}"><span>${index + 1}</span></div>`,
    iconSize: [32, 32], iconAnchor: [16, 29], popupAnchor: [0, -29]
  });
}

function placeIcon(place) {
  const approximate = isApproximate(place);
  return L.divIcon({
    className: 'custom-place-pin-wrap',
    html: `<div class="map-place-pin ${place.kind === 'meal' ? 'is-meal' : 'is-stay'}${approximate ? ' is-approximate' : ''}"><span>${place.kind === 'meal' ? 'П' : 'Н'}</span>${approximate ? '<b>?</b>' : ''}</div>`,
    iconSize: [34, 34], iconAnchor: [17, 31], popupAnchor: [0, -31]
  });
}

function placePopup(place) {
  return `<div class="popup-kicker">${escapeHtml(kindLabel(place))} · ${escapeHtml(place.city)}</div>
    <div class="popup-title">${escapeHtml(place.name)}</div>
    <div class="popup-meta">${escapeHtml(place.address)}</div>
    <div class="popup-action">${escapeHtml(formatCoords(place.coords))}</div>
    <p class="popup-note">${escapeHtml(place.coordNote)}</p>
    <a class="popup-link" href="#place-${escapeHtml(place.id)}">Открыть карточку →</a>`;
}

function fuelMatchesFilter(fuel, filter) {
  if (filter === 'all') return true;
  if (filter === 'petrol') return fuel.fuels.some((fuelType) => fuelType.startsWith('АИ-'));
  if (filter === 'ai92') return fuel.fuels.some((fuelType) => fuelType === 'АИ-92' || fuelType === 'АИ-92+');
  if (filter === 'ai95') return fuel.fuels.some((fuelType) => fuelType === 'АИ-95' || fuelType === 'АИ-95+');
  if (filter === 'diesel') return fuel.fuels.includes('ДТ');
  if (filter === 'propane') return fuel.fuels.includes('пропан');
  if (filter === 'methane') return fuel.fuels.includes('метан');
  return true;
}

function visibleFuelData() {
  return fuelData().filter((fuel) => fuelMatchesFilter(fuel, currentFuelFilter));
}

function fuelIcon(fuel) {
  const type = fuel.fuels.includes('метан') ? 'methane'
    : fuel.fuels.includes('пропан') ? 'propane'
      : fuel.fuels.includes('ДТ') ? 'diesel' : 'petrol';
  const symbol = type === 'methane' ? 'М' : type === 'propane' ? 'П' : type === 'diesel' ? 'Д' : 'Б';
  return L.divIcon({
    className: 'custom-fuel-pin-wrap',
    html: `<div class="map-fuel-pin is-${type}"><span>${symbol}</span></div>`,
    iconSize: [34, 34], iconAnchor: [17, 31], popupAnchor: [0, -31]
  });
}

function fuelPopup(fuel) {
  return `<div class="popup-kicker">АЗС · ${escapeHtml(fuel.city)}</div>
    <div class="popup-title">${escapeHtml(fuel.name)}</div>
    <div class="popup-meta">${escapeHtml(fuel.address)}</div>
    <div class="popup-action">${escapeHtml(fuel.fuels.join(' · '))}</div>
    <p class="popup-note">${escapeHtml(fuel.routeNote)}</p>
    <p class="popup-note">${escapeHtml(fuel.catalogStatus)}</p>
    <a class="popup-link" href="${escapeHtml(fuel.sourceUrl)}" target="_blank" rel="noopener">Карточка 2ГИС ↗</a>`;
}

function drawFuelMarkers() {
  if (!map || !window.L) return;
  if (fuelLayer) map.removeLayer(fuelLayer);
  fuelMarkers = [];
  fuelLayer = L.layerGroup().addTo(map);
  visibleFuelData().forEach((fuel) => {
    if (!fuel.coords) return;
    const marker = L.marker(fuel.coords, {
      icon: fuelIcon(fuel), title: `${fuel.name} · АЗС`, keyboard: true
    });
    marker.fuelId = fuel.id;
    marker.bindPopup(fuelPopup(fuel));
    marker.on('click', () => selectFuel(fuel.id, false));
    marker.addTo(fuelLayer);
    fuelMarkers.push(marker);
  });
}

function drawPlaceMarkers() {
  if (!map || !window.L) return;
  if (placeLayer) map.removeLayer(placeLayer);
  placeMarkers = [];
  placeLayer = L.layerGroup().addTo(map);
  placeData().forEach((place) => {
    if (!place.coords) return;
    const marker = L.marker(place.coords, {
      icon: placeIcon(place), title: `${place.name} · ${kindLabel(place)}`, keyboard: true
    });
    marker.placeId = place.id;
    marker.bindPopup(placePopup(place));
    marker.on('click', () => selectPlace(place.id, false));
    marker.addTo(placeLayer);
    placeMarkers.push(marker);
  });
}

function routeStatusLabel() {
  return currentMode === 'ring'
    ? ` · возврат: 2 варианта · выбран: ${getReturnOption().shortLabel}`
    : '';
}

function tileFallbackMessage() {
  return `Маршрут OSRM${routeStatusLabel()} · внешние тайлы недоступны · локальная схема`;
}

function updateMapStatus(message) {
  const tileStatus = externalTilesFailed
    ? 'внешние тайлы недоступны · локальная схема'
    : externalTileLayer ? 'внешние тайлы OpenStreetMap' : 'локальная карта · внешние тайлы отключены';
  const text = message || `Маршрут OSRM${routeStatusLabel()} · ${tileStatus}`;
  $('#map-status').innerHTML = `<span class="status-dot"></span> ${escapeHtml(text)}`;
}

function useLocalTileFallback(layer = null) {
  externalTilesFailed = true;
  if (layer && externalTileLayer === layer) {
    externalTileLayer = null;
    if (map) map.removeLayer(layer);
  }
  if (map) {
    map.getContainer().classList.add('has-local-fallback');
    if (map.attributionControl) {
      map.attributionControl.addAttribution('Локальная схема · резервный фон');
    }
  }
  // A labelled schematic is more useful than a grid with broken tile images.
  if (!usingSchematic) showSchematic(tileFallbackMessage());
}

function addExternalTiles() {
  if (!EXTERNAL_TILES_ENABLED || !map || !window.L || externalTileLayer || externalTilesFailed) return;
  const layer = L.tileLayer(EXTERNAL_TILE_URL, {
    attribution: EXTERNAL_TILE_ATTRIBUTION,
    maxZoom: 19
  });

  // Leaflet's native <img> loader treats an HTTP 403 response with a valid
  // PNG body as a loaded tile. Fetch each tile first so blocked responses
  // never reach the map as images.
  layer.createTile = function (coords, done) {
    const tile = document.createElement('img');
    tile.alt = '';
    tile.setAttribute('role', 'presentation');
    let objectUrl = null;
    let settled = false;

    const finish = (error) => {
      if (settled) return;
      settled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
      }
      if (!tile.isConnected) return;
      done(error, tile);
    };

    fetch(this.getTileUrl(coords), {
      method: 'GET',
      mode: 'cors',
      cache: 'no-store',
      credentials: 'omit'
    })
      .then((response) => {
        if (!response.ok) throw new Error(`Tile HTTP ${response.status}`);
        return response.blob();
      })
      .then((blob) => {
        if (blob.type && !blob.type.startsWith('image/')) throw new Error('Tile is not an image');
        if (externalTilesFailed || !tile.isConnected) return;
        objectUrl = URL.createObjectURL(blob);
        tile.addEventListener('load', () => finish(null), { once: true });
        tile.addEventListener('error', () => finish(new Error('Tile image could not be decoded')), { once: true });
        tile.src = objectUrl;
      })
      .catch((error) => finish(error));
    return tile;
  };

  externalTileLayer = layer;
  layer.on('load', () => {
    if (externalTileLayer !== layer || !map) return;
    externalTilesFailed = false;
    map.getContainer().classList.remove('has-local-fallback');
    if (!usingSchematic) updateMapStatus();
  });
  layer.on('tileerror', () => {
    if (externalTileLayer !== layer || !map) return;
    useLocalTileFallback(layer);
  });
  layer.addTo(map);
  if (!usingSchematic && !externalTilesFailed) updateMapStatus();
}

function drawCityMarkers() {
  if (!map || !window.L) return;
  if (cityLayer) map.removeLayer(cityLayer);
  cityMarkers = [];
  cityLayer = L.layerGroup().addTo(map);
  passThroughCities.forEach((city) => {
    const marker = L.marker(city.coords, {
      icon: cityIcon(), title: `${city.name} · город на пути`, keyboard: true,
      zIndexOffset: 1000, riseOnHover: true
    });
    marker.cityId = city.id;
    marker.bindPopup(cityPopup(city));
    marker.bindTooltip(escapeHtml(city.name), {
      permanent: true,
      direction: 'top',
      offset: [0, -12],
      className: 'route-city-tooltip'
    });
    marker.addTo(cityLayer);
    cityMarkers.push(marker);
  });
}

function drawRoute() {
  if (!map || !window.L) return;
  if (routeLayer) map.removeLayer(routeLayer);
  markers.forEach((marker) => map.removeLayer(marker));
  markers = [];

  currentRoute = getRoute();
  routeLayer = L.layerGroup().addTo(map);
  L.polyline(currentRoute.outbound, {
    color: '#ffffff', weight: 9, opacity: .85, lineCap: 'round', lineJoin: 'round'
  }).addTo(routeLayer);
  L.polyline(currentRoute.outbound, {
    color: '#c9784c', weight: 4, opacity: .95, lineCap: 'round', lineJoin: 'round'
  }).addTo(routeLayer);

  if (currentMode === 'ring') {
    const returnLines = currentRoute.returnLines || {};
    // Draw both casings first so overlapping routes do not hide each other's colors.
    Object.entries(returnLines).forEach(([id, line]) => {
      if (!line.length) return;
      L.polyline(line, {
        color: '#ffffff', weight: 8, opacity: .75, lineCap: 'round', lineJoin: 'round',
        className: `return-route-casing return-route-casing-${id}`
      }).addTo(routeLayer);
    });
    Object.entries(returnLines).forEach(([id, line]) => {
      if (!line.length) return;
      const option = returnOptions[id];
      const selected = id === currentReturnOption;
      L.polyline(line, {
        color: option.color,
        weight: selected ? 4 : 3,
        opacity: selected ? .95 : .7,
        ...(option.dashArray ? { dashArray: option.dashArray } : {}),
        lineCap: 'round', lineJoin: 'round',
        className: `return-route return-route-${id}${selected ? ' is-selected' : ''}`,
        returnOption: id
      }).addTo(routeLayer);
    });
  }

  stops.forEach((stop, index) => {
    const marker = L.marker(stop.coords, { icon: pinIcon(index), title: stop.name, keyboard: true });
    marker.bindPopup(popupContent(stop, index));
    marker.bindTooltip(escapeHtml(stop.name), {
      permanent: true,
      direction: 'top',
      offset: [0, -28],
      className: 'route-stop-tooltip'
    });
    marker.on('click', () => selectStop(index, false));
    marker.addTo(map);
    markers.push(marker);
  });

  drawPlaceMarkers();
  drawFuelMarkers();
  drawCityMarkers();
  updateMapStatus();
  fitWholeRoute();
  renderRouteList();
}

function fitWholeRoute() {
  if (!map || usingSchematic || !currentRoute) return;
  const points = [...currentRoute.coordinates];
  if (currentMode === 'ring') {
    Object.values(currentRoute.returnLines || {}).forEach((line) => points.push(...line));
  }
  visibleFuelData().forEach((fuel) => {
    if (fuel.coords) points.push(fuel.coords);
  });
  placeData().forEach((place) => {
    if (place.coords) points.push(place.coords);
  });
  passThroughCities.forEach((city) => points.push(city.coords));
  map.fitBounds(L.latLngBounds(points), { padding: [45, 45], maxZoom: 8 });
}

function selectStop(index, scroll) {
  activeStop = index;
  activePlace = null;
  activeFuel = null;
  document.querySelectorAll('[data-fuel-card]').forEach((cardElement) => cardElement.classList.remove('is-selected'));
  document.querySelectorAll('.place-card').forEach((card) => card.classList.remove('is-active'));
  renderRouteList();
  if (usingSchematic) {
    renderSchematic();
  } else if (map && markers[index]) {
    map.flyTo(stops[index].coords, index === 0 ? 6 : 10, { duration: .7 });
    markers[index].openPopup();
  }
  if (scroll && window.innerWidth < 761) {
    $('#route').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function selectFuel(id, focusMap = true) {
  const fuel = fuelById(id);
  if (!fuel) return;
  activeFuel = id;
  activePlace = null;
  activeStop = null;
  document.querySelectorAll('[data-fuel-card]').forEach((cardElement) => {
    cardElement.classList.toggle('is-selected', cardElement.dataset.fuelCard === id);
  });
  const marker = fuelMarkers.find((item) => item.fuelId === id);
  if (marker) {
    if (focusMap && map) map.flyTo(fuel.coords, 12, { duration: .65 });
    marker.openPopup();
  }
}

function selectPlace(id, scroll) {
  const place = placeById(id);
  if (!place) return;
  activePlace = id;
  activeFuel = null;
  activeStop = null;
  document.querySelectorAll('[data-fuel-card]').forEach((cardElement) => cardElement.classList.remove('is-selected'));
  renderRouteList();
  document.querySelectorAll('.place-card').forEach((card) => {
    card.classList.toggle('is-active', card.dataset.placeId === id);
  });
  if (usingSchematic) {
    renderSchematic();
  } else {
    const marker = placeMarkers.find((item) => item.placeId === id);
    if (marker) marker.openPopup();
  }
  if (scroll) {
    const card = document.getElementById(`place-${id}`);
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function focusFuel(id) {
  const fuel = fuelById(id);
  if (!fuel) return;
  activeFuel = id;
  activePlace = null;
  activeStop = null;
  document.querySelectorAll('[data-fuel-card]').forEach((cardElement) => {
    cardElement.classList.toggle('is-selected', cardElement.dataset.fuelCard === id);
  });
  document.querySelectorAll('.place-card').forEach((card) => card.classList.remove('is-active'));
  renderRouteList();
  const wasSchematic = usingSchematic;
  if (wasSchematic) showMap();
  const reveal = () => {
    if (!map || usingSchematic) return;
    map.flyTo(fuel.coords, 12, { duration: .7 });
    const marker = fuelMarkers.find((item) => item.fuelId === id);
    if (marker) marker.openPopup();
  };
  setTimeout(reveal, wasSchematic ? 80 : 0);
}

function focusPlace(id) {
  const place = placeById(id);
  if (!place) return;
  if (!place.coords) {
    selectPlace(id, true);
    showSchematic('Координаты этого объекта не подтверждены');
    return;
  }
  activePlace = id;
  activeFuel = null;
  activeStop = null;
  document.querySelectorAll('[data-fuel-card]').forEach((cardElement) => cardElement.classList.remove('is-selected'));
  renderRouteList();
  const reveal = () => {
    if (usingSchematic || !map || !window.L) {
      selectPlace(id, false);
      return;
    }
    const marker = placeMarkers.find((item) => item.placeId === id);
    map.flyTo(place.coords, isApproximate(place) ? 12 : 14, { duration: .7 });
    if (marker) marker.openPopup();
    document.querySelectorAll('.place-card').forEach((card) => {
      card.classList.toggle('is-active', card.dataset.placeId === id);
    });
  };
  if (usingSchematic) {
    showMap();
    // showMap fits the complete route on the next tick; focus after that fit.
    setTimeout(reveal, 60);
  } else {
    reveal();
  }
}

function placePhotoMarkup(place) {
  if (!place.photo || !place.photo.url) {
    return `<div class="place-photo place-photo-empty"><span>Фото не подтверждено</span><a href="${escapeHtml(place.galleryUrl)}" target="_blank" rel="noopener">Открыть галерею источника</a></div>`;
  }
  return `<figure class="place-photo">
    <span class="place-photo-fallback">Фото из источника<br><a href="${escapeHtml(place.galleryUrl)}" target="_blank" rel="noopener">Открыть галерею ↗</a></span>
    <img src="${escapeHtml(place.photo.url)}" alt="${escapeHtml(place.name)} — фото из источника" loading="lazy" referrerpolicy="no-referrer" />
    <figcaption><a href="${escapeHtml(place.galleryUrl)}" target="_blank" rel="noopener">${escapeHtml(place.photo.caption)}</a></figcaption>
  </figure>`;
}

function placeReviewsMarkup(place) {
  const reviews = place.reviews || [];
  const items = reviews.map((review) => `<li>
    <div class="place-review-meta">${escapeHtml(review.date)} · ${escapeHtml(review.source)}</div>
    <p>${escapeHtml(review.text)}</p>
    ${review.url ? `<a href="${escapeHtml(review.url)}" target="_blank" rel="noopener">Источник отзыва ↗</a>` : ''}
  </li>`).join('');
  const empty = `<li class="place-unavailable">${escapeHtml(place.reviewNote || 'Тексты отзывов не извлечены; откройте карточку отзывов источника.')}</li>`;
  return `<details class="place-reviews">
    <summary>Отзывы и источники <span>${reviews.length ? reviews.length : 'ссылка'}</span></summary>
    <ul class="place-review-list">${items || empty}</ul>
    <p class="place-review-disclaimer">Отзывы — мнение гостей; не подтверждённые утверждения не считаются фактами.</p>
  </details>`;
}

function placeLinksMarkup(place) {
  const links = [
    { url: place.sourceUrl, label: 'Карточка источника' },
    { url: place.reviewsUrl, label: 'Все отзывы' },
    { url: place.galleryUrl, label: 'Галерея' },
    { url: place.officialUrl, label: place.officialLabel || 'Дополнительный источник' }
  ].filter((link) => link.url);
  return links.map((link) => `<a href="${escapeHtml(link.url)}" target="_blank" rel="noopener">${escapeHtml(link.label)} ↗</a>`).join('');
}

function renderFuel() {
  const container = $('#fuel-list');
  if (!container) return;
  const fuels = visibleFuelData();
  container.innerHTML = fuels.map((fuel) => `<article class="fuel-card" id="fuel-${escapeHtml(fuel.id)}" data-fuel-card="${escapeHtml(fuel.id)}">
    <div class="fuel-card-top">
      <span class="fuel-route-badge ${fuel.routeType === 'detour' ? 'is-detour' : ''}">${fuel.routeType === 'detour' ? 'Возможен объезд' : 'Рядом с трассой'}</span>
      <span class="fuel-source-badge">2ГИС · 19.12.2026</span>
    </div>
    <h3>${escapeHtml(fuel.name)}</h3>
    <p class="fuel-address">${escapeHtml(fuel.city)} · ${escapeHtml(fuel.address)}</p>
    <div class="fuel-types" aria-label="Топливо по карточке источника">
      ${fuel.fuels.map((type) => `<span class="fuel-type ${type === 'пропан' ? 'is-propane' : type === 'метан' ? 'is-methane' : ''}">${escapeHtml(type)}</span>`).join('')}
    </div>
    <dl class="fuel-facts">
      <div><dt>Координаты <span>широта, долгота</span></dt><dd>${escapeHtml(formatCoords(fuel.coords))}<small>${escapeHtml(fuel.coordNote)}</small></dd></div>
      <div><dt>График</dt><dd>${escapeHtml(fuel.hours)}</dd></div>
      <div><dt>Положение на маршруте</dt><dd>${escapeHtml(fuel.routeNote)}</dd></div>
      <div><dt>Наличие топлива</dt><dd>${escapeHtml(fuel.catalogStatus)}</dd></div>
    </dl>
    <p class="fuel-note">${escapeHtml(fuel.note)}</p>
    <div class="fuel-actions">
      <button type="button" class="place-focus" data-focus-fuel="${escapeHtml(fuel.id)}">Показать на карте</button>
      <a href="${escapeHtml(fuel.sourceUrl)}" target="_blank" rel="noopener">Карточка 2ГИС ↗</a>
    </div>
  </article>`).join('');
  const count = $('#fuel-count');
  if (count) count.textContent = `${fuels.length} ${fuels.length === 1 ? 'точка' : fuels.length < 5 ? 'точки' : 'точек'}`;
}

function renderPlaces() {
  const container = $('#places-list');
  if (!container) return;
  container.innerHTML = placeData().map((place) => {
    const approximate = isApproximate(place);
    return `<article class="place-card${approximate ? ' is-approximate' : ''}" id="place-${escapeHtml(place.id)}" data-place-id="${escapeHtml(place.id)}">
      <div class="place-card-top">
        <span class="place-kind ${place.kind === 'meal' ? 'is-meal' : 'is-stay'}">${escapeHtml(kindLabel(place))}</span>
        ${approximate ? '<span class="place-status">приблизительно</span>' : '<span class="place-status is-directory">координаты по каталогу</span>'}
      </div>
      <h3>${escapeHtml(place.name)}</h3>
      <p class="place-address">${escapeHtml(place.city)} · ${escapeHtml(place.address)}</p>
      ${placePhotoMarkup(place)}
      <dl class="place-facts">
        <div><dt>Координаты <span>широта, долгота</span></dt><dd>${escapeHtml(formatCoords(place.coords))}<small>${escapeHtml(place.coordNote)}</small></dd></div>
        <div><dt>Часы работы</dt><dd>${escapeHtml(place.hours)}</dd></div>
        <div><dt>Цена</dt><dd>${escapeHtml(place.price)}</dd></div>
        <div><dt>Рейтинг</dt><dd>${escapeHtml(place.rating)}</dd></div>
      </dl>
      ${placeReviewsMarkup(place)}
      <div class="place-actions">
        <button type="button" class="place-focus" data-focus-place="${escapeHtml(place.id)}" ${place.coords ? '' : 'disabled'}>Показать на карте</button>
        <div class="place-source-links">${placeLinksMarkup(place)}</div>
      </div>
      <p class="place-note">${escapeHtml(place.note)}</p>
    </article>`;
  }).join('');

  container.querySelectorAll('.place-photo img').forEach((image) => {
    const figure = image.closest('.place-photo');
    const loaded = () => figure.classList.add('is-loaded');
    const failed = () => {
      figure.classList.add('is-unavailable');
      image.style.display = 'none';
      const caption = figure.querySelector('figcaption');
      if (caption) caption.textContent = 'Фото недоступно · откройте исходную галерею';
    };
    image.addEventListener('load', loaded);
    image.addEventListener('error', failed);
    if (image.complete) {
      if (image.naturalWidth) loaded();
      else failed();
    }
  });
  container.querySelectorAll('[data-focus-place]').forEach((button) => {
    button.addEventListener('click', () => focusPlace(button.dataset.focusPlace));
  });
}

function renderSchematic() {
  const svg = $('#schematic-svg');
  const mobile = window.innerWidth < 761;
  svg.setAttribute('viewBox', mobile ? '0 0 400 740' : '0 0 900 620');
  const positions = mobile
    ? [[55, 370], [125, 85], [235, 160], [275, 300], [350, 85]]
    : [[100, 355], [280, 110], [490, 160], [665, 290], [790, 120]];
  const labels = mobile ? [
    { title: 'Чебоксары', sub: 'старт', x: 55, y: 410, anchor: 'middle' },
    { title: 'Пороги', sub: 'Большая Сатка', x: 125, y: 45, anchor: 'middle' },
    { title: 'Печи', sub: 'Парамоновка', x: 235, y: 120, anchor: 'middle' },
    { title: 'Водопады', sub: 'река Ай', x: 275, y: 340, anchor: 'middle' },
    { title: 'Айские притёсы', sub: 'Grifon', x: 370, y: 45, anchor: 'end' }
  ] : [
    { title: 'Чебоксары', sub: 'старт', x: 100, y: 402, anchor: 'middle' },
    { title: 'ГЭС «Пороги»', sub: 'Большая Сатка', x: 280, y: 67, anchor: 'middle' },
    { title: 'Печи', sub: 'Межевая / Парамоновка', x: 490, y: 117, anchor: 'middle' },
    { title: 'Сухие водопады', sub: 'река Ай', x: 665, y: 337, anchor: 'middle' },
    { title: 'Айские притёсы', sub: 'Grifon', x: 815, y: 77, anchor: 'end' }
  ];
  const path = positions.map((point, index) => `${index ? 'L' : 'M'} ${point[0]} ${point[1]}`).join(' ');
  let markup = `<path class="schematic-route" d="${path}" />`;
  if (currentMode === 'ring') {
    const shortestReturn = currentReturnOption === 'shortest';
    const returnPath = mobile
      ? (shortestReturn ? 'M 350 85 C 315 405, 105 430, 55 370' : 'M 350 85 C 300 430, 130 450, 55 370')
      : (shortestReturn ? 'M 790 120 C 720 405, 245 435, 100 355' : 'M 790 120 C 700 445, 260 475, 100 355');
    markup += `<path class="schematic-route-return" data-return-geometry="${escapeHtml(currentReturnOption)}" d="${returnPath}" />`;
    if (!mobile) {
      markup += `<text x="450" y="452" text-anchor="middle" class="schematic-sub">условный возврат · ${escapeHtml(getReturnOption().shortLabel)} · примерно ${formatKilometers(getReturnOption().distance)} км</text>`;
    }
  }
  positions.forEach((point, index) => {
    const [x, y] = point;
    const label = labels[index];
    markup += `<g class="schematic-node${index === activeStop ? ' is-active' : ''}" data-stop="${index}" role="button" tabindex="0" aria-label="${escapeHtml(stops[index].name)}">
      <circle cx="${x}" cy="${y}" r="19"></circle><text x="${x}" y="${y + 5}">${index + 1}</text>
      <text x="${label.x}" y="${label.y}" text-anchor="${label.anchor}" class="schematic-label">${escapeHtml(label.title)}</text>
      <text x="${label.x}" y="${label.y + 18}" text-anchor="${label.anchor}" class="schematic-sub">${escapeHtml(label.sub)}</text>
    </g>`;
    if (index > 0) {
      const previous = positions[index - 1];
      const midX = (previous[0] + x) / 2;
      const midY = (previous[1] + y) / 2 - 15;
      markup += `<text x="${midX}" y="${midY}" text-anchor="middle" class="schematic-sub schematic-distance">${formatDistance(legs[index - 1].distance)} км</text>`;
    }
  });

  // Города — отдельная информационная строка, а не контрольные остановки.
  // Ниже остаются кандидаты питания и ночёвок с координатами.
  const bandY = 475;
  const bandHeight = mobile ? 265 : 145;
  const cityY = 490;
  const placesTitleY = 512;
  markup += `<rect class="schematic-places-band" x="0" y="${bandY}" width="${mobile ? 400 : 900}" height="${bandHeight}" />`;
  markup += `<text x="${mobile ? 20 : 30}" y="${cityY}" class="schematic-band-title schematic-cities-heading">Города по пути</text>`;
  const cityPositions = mobile
    ? [[145, cityY], [255, cityY], [355, cityY]]
    : [[190, cityY], [410, cityY], [650, cityY]];
  passThroughCities.forEach((city, index) => {
    const [x, y] = cityPositions[index];
    markup += `<g class="schematic-city" data-city="${escapeHtml(city.id)}" aria-label="${escapeHtml(city.name)} — крупный город на пути">
      <title>${escapeHtml(city.name)} — крупный город на пути</title>
      <text x="${x}" y="${y}" text-anchor="middle" class="schematic-city-label">★ ${escapeHtml(city.name)}</text>
    </g>`;
  });
  markup += `<text x="${mobile ? 20 : 30}" y="${placesTitleY}" class="schematic-band-title">Питание / ночёвки · координаты · нажмите на точку</text>`;
  const placePositions = mobile
    ? [[55, 535], [225, 535], [55, 571], [225, 571], [55, 607], [225, 607], [55, 643], [225, 643], [55, 679], [225, 679]]
    : [[70, 530], [240, 530], [410, 530], [580, 530], [750, 530], [70, 560], [240, 560], [410, 560], [580, 560], [750, 560]];
  placeData().forEach((place, index) => {
    const point = placePositions[index] || [mobile ? 55 : 70, mobile ? 530 + index * 50 : 540];
    const [x, y] = point;
    const approximate = isApproximate(place);
    const symbol = place.coords ? (place.kind === 'meal' ? 'П' : 'Н') : '?';
    const coords = formatCoords(place.coords, 5);
    markup += `<g class="schematic-place-node ${place.kind === 'meal' ? 'is-meal' : 'is-stay'}${approximate ? ' is-approximate' : ''}${activePlace === place.id ? ' is-active' : ''}" data-place="${escapeHtml(place.id)}" role="button" tabindex="0" aria-label="${escapeHtml(place.name)}: ${escapeHtml(coords)}. ${escapeHtml(place.coordNote)}">
      <title>${escapeHtml(place.name)} · ${escapeHtml(formatCoords(place.coords))} · ${escapeHtml(place.coordNote)}</title>
      <circle cx="${x}" cy="${y}" r="11"></circle>
      <text x="${x}" y="${y + 4}" class="schematic-place-symbol">${symbol}</text>
      ${approximate ? `<text x="${x - 12}" y="${y - 12}" class="schematic-place-question">?</text>` : ''}
      <text x="${x + 17}" y="${y + 1}" class="schematic-place-label">${escapeHtml(place.short)}</text>
      <text x="${x + 17}" y="${y + 15}" class="schematic-place-coords">${escapeHtml(coords)}${approximate ? ' · примерно' : ''}</text>
    </g>`;
  });

  svg.innerHTML = markup;
  svg.querySelectorAll('.schematic-node').forEach((node) => {
    const activate = () => selectStop(Number(node.dataset.stop), false);
    node.addEventListener('click', activate);
    node.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        activate();
      }
    });
  });
  svg.querySelectorAll('.schematic-place-node').forEach((node) => {
    const activate = () => selectPlace(node.dataset.place, true);
    node.addEventListener('click', activate);
    node.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        activate();
      }
    });
  });
  const returnCaption = currentMode === 'ring' ? ` · возврат: ${getReturnOption().shortLabel}` : '';
  $('#schematic-legend').innerHTML = mobile
    ? `<span class="schematic-caption">Схема · не карта дорог${escapeHtml(returnCaption)}</span><span class="schematic-caption">П — питание · Н — ночёвка · ? — примерно</span>`
    : `<span class="schematic-caption">Схема последовательности · не карта дорог${escapeHtml(returnCaption)}</span><span class="schematic-caption">П — питание · Н — ночёвка · ? — примерно</span><span class="schematic-caption">нажмите на номер точки маршрута или название заведения</span>`;
}

function setMode(mode) {
  currentMode = mode;
  activeStop = null;
  document.querySelectorAll('.mode-button').forEach((button) => {
    const isActive = button.dataset.mode === mode;
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-pressed', String(isActive));
  });
  renderStats();
  renderReturnOptions();
  selectedNavigationVariant = mode === 'oneway'
    ? 'outbound'
    : `ring-${currentReturnOption === 'shortest' ? 'shortest' : 'fastest'}`;
  renderNavigationExport();
  if (usingSchematic) renderSchematic();
  else drawRoute();
}

function showSchematic(message) {
  usingSchematic = true;
  $('#schematic-map').classList.remove('is-hidden');
  $('#map').classList.add('is-hidden');
  $('#view-toggle').textContent = 'Карта';
  $('#view-toggle').classList.add('is-active');
  $('#view-toggle').setAttribute('aria-pressed', 'true');
  $('#map-status').innerHTML = `<span class="status-dot"></span> ${escapeHtml(message || 'Схема маршрута · локальный режим')}`;
  renderSchematic();
  renderReturnLegend();
}

function clearMap() {
  if (map) {
    try { map.remove(); } catch (error) { /* The map may be only partially initialized. */ }
  }
  map = null;
  routeLayer = null;
  placeLayer = null;
  fuelLayer = null;
  cityLayer = null;
  externalTileLayer = null;
  externalTilesFailed = false;
  markers = [];
  placeMarkers = [];
  fuelMarkers = [];
  cityMarkers = [];
  currentRoute = null;
}

function ensureMap() {
  if (map) return true;
  if (!window.L) {
    showSchematic('Карта недоступна — показана схема маршрута');
    return false;
  }
  try {
    map = L.map('map', {
      zoomControl: true,
      scrollWheelZoom: false,
      maxZoom: 14
    }).setView([55.7, 53.5], 6);

    // External tiles are optional: the local SVG remains underneath them.
    // If a tile fails, addExternalTiles() switches to that local fallback.
    map.on('click', () => {
      activeStop = null;
      activePlace = null;
      activeFuel = null;
      document.querySelectorAll('[data-fuel-card]').forEach((cardElement) => cardElement.classList.remove('is-selected'));
      renderRouteList();
      document.querySelectorAll('.place-card').forEach((card) => card.classList.remove('is-active'));
    });
    addExternalTiles();
    return true;
  } catch (error) {
    clearMap();
    showSchematic('Карта недоступна — показана схема маршрута');
    return false;
  }
}

function showMap() {
  if (externalTilesFailed && map) {
    showSchematic(tileFallbackMessage());
    return;
  }
  usingSchematic = false;
  $('#schematic-map').classList.add('is-hidden');
  $('#map').classList.remove('is-hidden');
  $('#view-toggle').textContent = 'Схема';
  $('#view-toggle').classList.remove('is-active');
  $('#view-toggle').setAttribute('aria-pressed', 'false');
  if (!ensureMap()) return;
  if (externalTilesFailed) {
    showSchematic(tileFallbackMessage());
    return;
  }
  renderReturnLegend();
  drawRoute();
  setTimeout(() => {
    if (!map || usingSchematic) return;
    map.invalidateSize();
    fitWholeRoute();
  }, 0);
}

document.querySelectorAll('.mode-button').forEach((button) => {
  button.addEventListener('click', () => setMode(button.dataset.mode));
  button.setAttribute('aria-pressed', String(button.classList.contains('is-active')));
});
const navigationRouteSelect = $('#navigation-route');
if (navigationRouteSelect) {
  navigationRouteSelect.addEventListener('change', (event) => {
    selectedNavigationVariant = event.target.value;
    renderNavigationExport();
  });
}
document.querySelectorAll('[data-fuel-filter]').forEach((button) => {
  button.addEventListener('click', () => {
    currentFuelFilter = button.dataset.fuelFilter;
    activeFuel = null;
    document.querySelectorAll('[data-fuel-filter]').forEach((filterButton) => {
      const isActive = filterButton === button;
      filterButton.classList.toggle('is-active', isActive);
      filterButton.setAttribute('aria-pressed', String(isActive));
    });
    renderFuel();
    if (!usingSchematic) {
      drawFuelMarkers();
      fitWholeRoute();
    }
  });
});
$('#fuel-list').addEventListener('click', (event) => {
  const focusButton = event.target.closest('[data-focus-fuel]');
  if (focusButton) focusFuel(focusButton.dataset.focusFuel);
});
$('#reset-map').addEventListener('click', () => {
  activeStop = null;
  activePlace = null;
  activeFuel = null;
  renderRouteList();
  document.querySelectorAll('.place-card').forEach((card) => card.classList.remove('is-active'));
  if (usingSchematic) renderSchematic();
  else fitWholeRoute();
});
$('#view-toggle').addEventListener('click', () => {
  if (usingSchematic) showMap();
  else showSchematic();
});
$('#return-options-list').addEventListener('click', (event) => {
  const button = event.target.closest('[data-return-option]');
  if (button) selectReturnOption(button.dataset.returnOption);
});
$('#local-view').addEventListener('click', () => {
  if (usingSchematic) showMap();
  if (!map || usingSchematic) return;
  setTimeout(() => {
    map.fitBounds(L.latLngBounds(stops.slice(1).map((stop) => stop.coords)), { padding: [55, 55], maxZoom: 11 });
  }, 0);
});

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (usingSchematic) renderSchematic();
  }, 100);
});

function initCostCalculator() {
  const form = $('#cost-calculator');
  if (!form) return;
  const costData = window.COST_DATA || { checked: '19.12.2026', lodging: [], food: [] };
  const mealTypes = ['breakfast', 'lunch', 'dinner'];
  const mealLabels = { breakfast: 'Завтрак', lunch: 'Обед', dinner: 'Ужин' };
  const extraKinds = ['parking', 'activity'];
  const extraLabels = { parking: 'Парковка', activity: 'Аттракцион' };
  const inputs = {
    route: $('#calc-route'),
    people: $('#calc-people'),
    days: $('#calc-days'),
    nights: $('#calc-nights'),
    consumption: $('#calc-consumption'),
    fuelPrice: $('#calc-fuel-price'),
    breakfast: $('#calc-breakfast'),
    lunch: $('#calc-lunch'),
    dinner: $('#calc-dinner'),
    lodging: $('#calc-lodging'),
    lodgingUnit: $('#calc-lodging-unit'),
    entryPerson: $('#calc-entry-person'),
    entryVehicle: $('#calc-entry-vehicle'),
    parking: $('#calc-parking'),
    activity: $('#calc-activity')
  };
  const sourceInputs = {
    breakfast: $('#calc-breakfast-source'),
    lunch: $('#calc-lunch-source'),
    dinner: $('#calc-dinner-source'),
    lodging: $('#calc-lodging-source'),
    parking: $('#calc-parking-source'),
    activity: $('#calc-activity-source')
  };
  const sourceNotes = {
    breakfast: $('#breakfast-source-note'),
    lunch: $('#lunch-source-note'),
    dinner: $('#dinner-source-note'),
    lodging: $('#lodging-source-note'),
    parking: $('#parking-source-note'),
    activity: $('#activity-source-note')
  };
  const output = {
    perPerson: $('#calc-per-person'),
    total: $('#calc-total'),
    breakdown: $('#calc-breakdown')
  };
  const money = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
  const read = (field) => Number(field.value);
  const defaultSources = {
    breakfast: 'aquarela-breakfast',
    lunch: 'samovar-lunch',
    dinner: 'aquarela-dinner',
    lodging: 'viktoriya-block',
    parking: 'none',
    activity: 'none'
  };
  const manualPrices = {
    breakfast: false, lunch: false, dinner: false, lodging: false,
    parking: false, activity: false
  };
  let applyingSource = false;

  function addBreakdown(label, value) {
    const item = document.createElement('div');
    item.className = 'calc-breakdown-item';
    const term = document.createElement('span');
    term.textContent = label;
    const amount = document.createElement('strong');
    amount.textContent = value;
    item.append(term, amount);
    output.breakdown.append(item);
  }

  function venueRecords(kind, meal = null) {
    const placeKind = kind === 'food' ? 'meal' : 'stay';
    const recordsForKind = kind === 'food'
      ? costData.food.filter((record) => record.meal === meal)
      : costData.lodging;
    const knownPlaceIds = new Set(recordsForKind.map((record) => record.placeId).filter(Boolean));
    return placeData()
      .filter((place) => place.kind === placeKind && !knownPlaceIds.has(place.id))
      .map((place) => ({
        id: `place-${meal ? `${meal}-` : ''}${place.id}`,
        placeId: place.id,
        meal,
        city: place.city,
        name: `${kind === 'food' ? 'Заведение' : 'Гостиница'}: ${place.name}`,
        value: null,
        unit: kind === 'food' ? 'meal' : 'room',
        label: 'цена не подтверждена — укажите свою',
        detail: place.price,
        note: kind === 'food'
          ? `Это заведение из справочника. Введите цену за один приём (${mealLabels[meal].toLowerCase()}) по его меню; пустое поле не учитывает этот приём.`
          : 'В справочнике нет подтверждённого тарифа для расчёта. Введите цену за номер или на человека.',
        source: place.officialLabel || 'Карточка заведения',
        url: place.officialUrl || place.sourceUrl,
        requiresValue: true
      }));
  }

  const sourceRecords = {
    lodging: [...costData.lodging, ...venueRecords('lodging')],
    // Парковка и аттракцион пока только ручные статьи: официальный тариф
    // и единица цены аттракциона не подтверждены достаточными источниками.
    parking: [],
    activity: []
  };
  mealTypes.forEach((meal) => {
    sourceRecords[meal] = [
      ...costData.food.filter((record) => record.meal === meal),
      ...venueRecords('food', meal)
    ];
  });
  function sourceLocation(record) {
    if (record.city) return record.city;
    const place = placeData().find((item) => item.id === record.placeId);
    return place ? place.city : '';
  }

  function sourceTitle(record) {
    const city = sourceLocation(record);
    return `${record.name}${city ? ` · ${city}` : ''}`;
  }

  function selectedRecord(kind) {
    return sourceRecords[kind].find((item) => item.id === sourceInputs[kind].value) || null;
  }

  function populateSourceSelect(select, records, selectedId) {
    records.forEach((record) => {
      const option = document.createElement('option');
      option.value = record.id;
      option.textContent = `${sourceTitle(record)} · ${record.label}`;
      select.append(option);
    });
    select.value = selectedId;
  }

  function renderSourceNote(kind, record) {
    const container = sourceNotes[kind];
    container.replaceChildren();
    const text = document.createElement('span');
    if (!record) {
      if (extraKinds.includes(kind)) {
        if (sourceInputs[kind].value === 'none') {
          text.textContent = `${extraLabels[kind]} не учитывается. Для расчёта можно ввести свою сумму.`;
        } else {
          text.textContent = kind === 'parking'
            ? 'Ручной расчёт парковки: введите цену за машину в сутки; она умножается на дни. Это не общий вход на маршрут. Пустое поле или 0 не добавляет расходы.'
            : 'Ручной расчёт аттракциона: введите цену за человека за одно посещение. Единицу цены нужно уточнить у оператора; это не общий вход на притёсы. Пустое поле или 0 не добавляет расходы.';
        }
      } else {
        text.textContent = kind === 'lodging'
          ? 'Своё значение: выберите гостиницу или введите цену за номер/на человека. «Ночёвка в машине» доступна в списке выше.'
          : `Своё значение для ${mealLabels[kind].toLowerCase()}: цена на человека за этот приём пищи. Пустое поле не учитывает приём.`;
      }
      container.append(text);
      return;
    }
    const manualNote = manualPrices[kind] ? ' Цена изменена вручную.' : '';
    const sourceNote = record.url ? '' : ` Источник: ${record.source}.`;
    text.textContent = `${sourceTitle(record)}: ${record.label}. ${record.detail} ${record.note}${manualNote} Проверено ${costData.checked}.${sourceNote}`;
    container.append(text);
    if (record.url) {
      const link = document.createElement('a');
      link.href = record.url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = `${record.source} ↗`;
      container.append(link);
    }
  }

  function applySource(kind) {
    const record = selectedRecord(kind);
    manualPrices[kind] = false;
    if (!record) {
      if (extraKinds.includes(kind) && sourceInputs[kind].value === 'none') {
        inputs[kind].value = 0;
      }
      renderSourceNote(kind, null);
      calculate();
      return;
    }
    applyingSource = true;
    inputs[kind].value = record.value === null || typeof record.value === 'undefined' ? '' : record.value;
    if (kind === 'lodging') inputs.lodgingUnit.value = record.unit;
    applyingSource = false;
    renderSourceNote(kind, record);
    calculate();
  }

  function calculate() {
    const people = Math.max(1, Math.round(read(inputs.people) || 1));
    const days = Math.max(1, Math.round(read(inputs.days) || 1));
    const nights = Math.max(0, Math.round(read(inputs.nights) || 0));
    const consumption = read(inputs.consumption);
    const fuelPrice = read(inputs.fuelPrice);
    const distance = read(inputs.route);
    if (!Number.isFinite(distance) || distance <= 0 || !Number.isFinite(consumption) ||
        !Number.isFinite(fuelPrice) || consumption <= 0 || fuelPrice <= 0) {
      output.perPerson.textContent = '—';
      output.total.textContent = 'Укажите положительные расход топлива и его цену.';
      output.breakdown.replaceChildren();
      return;
    }

    const lodgingSource = selectedRecord('lodging');
    const parkingSource = selectedRecord('parking');
    const activitySource = selectedRecord('activity');
    const missingMeal = mealTypes.some((meal) => {
      const record = selectedRecord(meal);
      return record && record.requiresValue && inputs[meal].value === '';
    });
    const missingLodging = lodgingSource && lodgingSource.requiresValue && inputs.lodging.value === '';
    const missingParking = parkingSource && parkingSource.requiresValue && inputs.parking.value === '';
    const missingActivity = activitySource && activitySource.requiresValue && inputs.activity.value === '';
    if (missingMeal || missingLodging || missingParking || missingActivity) {
      output.perPerson.textContent = '—';
      output.total.textContent = 'Укажите цену для выбранного заведения, парковки или аттракциона или выберите «Своё значение».';
      output.breakdown.replaceChildren();
      return;
    }

    const lodging = Math.max(0, read(inputs.lodging) || 0);
    const liters = distance / 100 * consumption;
    const fuelCost = liters * fuelPrice;
    const mealCosts = {};
    let foodCost = 0;
    mealTypes.forEach((meal) => {
      const price = Math.max(0, read(inputs[meal]) || 0);
      mealCosts[meal] = price * people * days;
      foodCost += mealCosts[meal];
    });
    const lodgingCost = inputs.lodgingUnit.value === 'person'
      ? lodging * people * nights
      : lodging * nights;
    const entryPersonPrice = Math.max(0, read(inputs.entryPerson) || 0);
    const entryVehiclePrice = Math.max(0, read(inputs.entryVehicle) || 0);
    const entryPeopleCost = entryPersonPrice * people;
    const vehicleEntryCost = entryVehiclePrice;
    const entryCost = entryPeopleCost + vehicleEntryCost;
    const parkingEnabled = sourceInputs.parking.value !== 'none';
    const activityEnabled = sourceInputs.activity.value !== 'none';
    const parkingPrice = parkingEnabled ? Math.max(0, read(inputs.parking) || 0) : 0;
    const activityPrice = activityEnabled ? Math.max(0, read(inputs.activity) || 0) : 0;
    const parkingCost = parkingPrice * days;
    const activityCost = activityPrice * people;
    const total = fuelCost + foodCost + lodgingCost + entryCost + parkingCost + activityCost;
    const perPerson = total / people;

    output.perPerson.textContent = `${money.format(Math.round(perPerson))} ₽`;
    output.total.textContent = `Всего: ${money.format(Math.round(total))} ₽ · на ${people} чел.`;
    output.breakdown.replaceChildren();
    addBreakdown('Топливо', `${liters.toLocaleString('ru-RU', { maximumFractionDigits: 1 })} л · ${money.format(Math.round(fuelCost))} ₽`);
    mealTypes.forEach((meal) => {
      const price = Math.max(0, read(inputs[meal]) || 0);
      addBreakdown(mealLabels[meal], `${money.format(price)} ₽ × ${people} чел. × ${days} дн. · ${money.format(Math.round(mealCosts[meal]))} ₽`);
    });
    const lodgingLabel = lodgingSource && lodgingSource.id === 'in-car'
      ? 'в машине'
      : inputs.lodgingUnit.value === 'person' ? 'на человека' : 'за номер';
    addBreakdown('Жильё', `${lodgingLabel} · ${money.format(Math.round(lodgingCost))} ₽ · ${nights} ноч.`);
    addBreakdown('Вход и въезд', `${people} чел. × ${money.format(entryPersonPrice)} ₽ + 1 авто × ${money.format(entryVehiclePrice)} ₽ · ${money.format(Math.round(entryCost))} ₽`);
    const parkingLabel = parkingSource
      ? (parkingSource.short || parkingSource.name)
      : parkingEnabled ? 'своё значение' : 'не учитывается';
    const activityLabel = activitySource
      ? (activitySource.short || activitySource.name)
      : activityEnabled ? 'своё значение' : 'не учитывается';
    addBreakdown('Парковка', `${parkingLabel} · ${days} дн. × ${money.format(parkingPrice)} ₽ · ${money.format(Math.round(parkingCost))} ₽`);
    addBreakdown('Аттракцион', `${activityLabel} · ${people} чел. × ${money.format(activityPrice)} ₽ · ${money.format(Math.round(activityCost))} ₽`);
  }

  mealTypes.forEach((meal) => {
    populateSourceSelect(sourceInputs[meal], sourceRecords[meal], defaultSources[meal]);
  });
  populateSourceSelect(sourceInputs.lodging, sourceRecords.lodging, defaultSources.lodging);
  extraKinds.forEach((kind) => {
    populateSourceSelect(sourceInputs[kind], sourceRecords[kind], defaultSources[kind]);
  });

  Object.entries(inputs).forEach(([key, input]) => {
    if (!['breakfast', 'lunch', 'dinner', 'lodging', 'lodgingUnit', ...extraKinds].includes(key)) {
      input.addEventListener('input', calculate);
    }
  });
  mealTypes.forEach((meal) => {
    inputs[meal].addEventListener('input', () => {
      if (!applyingSource) {
        manualPrices[meal] = true;
        renderSourceNote(meal, selectedRecord(meal));
      }
      calculate();
    });
    sourceInputs[meal].addEventListener('change', () => applySource(meal));
  });
  extraKinds.forEach((kind) => {
    inputs[kind].addEventListener('input', () => {
      if (!applyingSource) {
        if (sourceInputs[kind].value === 'none') sourceInputs[kind].value = 'custom';
        manualPrices[kind] = true;
        renderSourceNote(kind, selectedRecord(kind));
      }
      calculate();
    });
    sourceInputs[kind].addEventListener('change', () => applySource(kind));
  });
  inputs.lodging.addEventListener('input', () => {
    if (!applyingSource) {
      manualPrices.lodging = true;
      renderSourceNote('lodging', selectedRecord('lodging'));
    }
    calculate();
  });
  inputs.lodgingUnit.addEventListener('change', () => {
    if (!applyingSource) {
      sourceInputs.lodging.value = 'custom';
      manualPrices.lodging = false;
      renderSourceNote('lodging', null);
    }
    calculate();
  });
  sourceInputs.lodging.addEventListener('change', () => applySource('lodging'));
  inputs.route.addEventListener('change', () => {
    const option = inputs.route.selectedOptions[0];
    inputs.days.value = option.dataset.days;
    inputs.nights.value = option.dataset.nights;
    calculate();
  });
  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('reset', () => setTimeout(() => {
    mealTypes.forEach((meal) => {
      sourceInputs[meal].value = defaultSources[meal];
      applySource(meal);
    });
    sourceInputs.lodging.value = defaultSources.lodging;
    applySource('lodging');
    extraKinds.forEach((kind) => {
      sourceInputs[kind].value = defaultSources[kind];
      applySource(kind);
    });
    calculate();
  }, 0));

  mealTypes.forEach((meal) => applySource(meal));
  applySource('lodging');
  extraKinds.forEach((kind) => applySource(kind));
  calculate();
}

initCostCalculator();
renderStats();
renderReturnOptions();
renderRouteList();
renderFuel();
renderPlaces();
renderNavigationExport();
showSchematic();
