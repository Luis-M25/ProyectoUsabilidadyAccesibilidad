const elFrom = document.getElementById('from');
const elTo = document.getElementById('to');
const elDepartAt = document.getElementById('departAt');
const elBtn = document.getElementById('btn');
const elErr = document.getElementById('error');
const elResults = document.getElementById('results');
const elSummary = document.getElementById('summary');

const elChatLog = document.getElementById('chatLog');
const elChatInput = document.getElementById('chatInput');
const elChatSend = document.getElementById('chatSend');

const CHAT_CONV_KEY = 'ihcChatConversationId';
function getConversationId() {
  return localStorage.getItem(CHAT_CONV_KEY) || '';
}

function setConversationId(id) {
  if (!id) return;
  localStorage.setItem(CHAT_CONV_KEY, id);
}

const map = L.map('map').setView([0, 0], 2);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors',
}).addTo(map);

let routeLine = null;
let markers = [];

function invalidateMapSoon() {
  // Leaflet needs a tick after layout changes.
  setTimeout(() => {
    try {
      map.invalidateSize();
    } catch {
      // ignore
    }
  }, 220);
}

function setLoading(isLoading) {
  elBtn.disabled = isLoading;
  elBtn.textContent = isLoading ? 'Calculando...' : 'Predecir';
}

function showError(message) {
  elErr.hidden = !message;
  elErr.textContent = message || '';
}

function addChatMessage(role, text) {
  if (!elChatLog) return;
  const row = document.createElement('div');
  row.className = `msg ${role}`;
  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.textContent = text;
  row.appendChild(bubble);
  elChatLog.appendChild(row);
  elChatLog.scrollTop = elChatLog.scrollHeight;
}

function fmtSeconds(sec) {
  if (typeof sec !== 'number' || !Number.isFinite(sec)) return '-';
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}h ${m}m`;
}

function fmtCoverage(r) {
  if (!r) return '-';
  if (r.hasTrafficCoverage === true) return 'Sí';
  if (r.hasTrafficCoverage === false) return 'No';
  return '-';
}

function clearMap() {
  if (routeLine) {
    routeLine.remove();
    routeLine = null;
  }
  for (const mk of markers) mk.remove();
  markers = [];
}

function drawRoute(points, from, to) {
  clearMap();

  if (Array.isArray(points) && points.length >= 2) {
    routeLine = L.polyline(points, { color: '#2563eb', weight: 5 }).addTo(map);
    map.fitBounds(routeLine.getBounds(), { padding: [24, 24] });
  }

  if (from) {
    markers.push(L.marker([from.lat, from.lon]).addTo(map).bindPopup(`Origen: ${from.label}`));
  }
  if (to) {
    markers.push(L.marker([to.lat, to.lon]).addTo(map).bindPopup(`Destino: ${to.label}`));
  }

  invalidateMapSoon();
}

function renderResults(payload) {
  const { provider, from, to, baseDepartAt, routes } = payload;

  elSummary.textContent = `Proveedor: ${provider || '-'} | De: ${from.label} → A: ${to.label}. Base departAt: ${baseDepartAt}`;

  const rows = routes
    .slice()
    .sort((a, b) => a.offsetMin - b.offsetMin)
    .map((r) => {
      return `
        <tr>
          <td>+${r.offsetMin} min</td>
          <td>${fmtSeconds(r.travelTimeInSeconds)}</td>
          <td>${fmtSeconds(r.derivedTrafficDelayInSeconds ?? r.trafficDelayInSeconds)}</td>
          <td>${fmtCoverage(r)}</td>
          <td class="muted">${r.departAt}</td>
        </tr>
      `;
    })
    .join('');

  elResults.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Salida</th>
          <th>Tiempo</th>
          <th>Delay tráfico</th>
          <th>Tráfico?</th>
          <th>departAt</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="muted" style="margin-top:10px;">
      Esto no entrena un modelo ML aún: consulta el proveedor configurado (Azure Maps o Google) para estimar tiempos con diferentes horas de salida.
    </div>
  `;

  // Dibuja la ruta del caso base (offset 0)
  const base = routes.find((r) => r.offsetMin === 0) || routes[0];
  drawRoute(base.points, from, to);

  if (provider === 'azure' && base.hasTrafficCoverage === false) {
    showError(
      'Azure Maps devolvió 0 metros con cobertura de tráfico para esta ruta (trafficLengthInMeters=0).\n' +
        'En ese caso es normal que el delay salga 0: la ruta se calcula con tiempos “sin tráfico”.\n' +
        'Prueba con un trayecto dentro de una ciudad grande o una zona con cobertura de tráfico.'
    );
  }

  if (provider === 'google' && base.hasTrafficCoverage !== true) {
    showError(
      'Google Directions no devolvió el campo duration_in_traffic para esta ruta/hora.\n' +
        'En ese caso solo veremos duration (sin tráfico).'
    );
  }
}

async function predict() {
  showError('');
  elResults.innerHTML = '';
  elSummary.textContent = '';

  const from = elFrom.value.trim();
  const to = elTo.value.trim();
  const departAt = elDepartAt.value.trim();

  if (!from || !to) {
    showError('Escribe origen y destino.');
    return;
  }

  const params = new URLSearchParams({ from, to });
  if (departAt) params.set('departAt', departAt);

  setLoading(true);
  try {
    const resp = await fetch(`/api/predict-trip?${params.toString()}`);
    const data = await resp.json();

    if (!resp.ok) {
      throw new Error(data?.error || `HTTP ${resp.status}`);
    }

    renderResults(data);
  } catch (e) {
    showError(String(e?.message || e));
  } finally {
    setLoading(false);
  }
}

elBtn.addEventListener('click', predict);

window.addEventListener('resize', invalidateMapSoon);
window.addEventListener('ihc:layout', invalidateMapSoon);

async function sendChat() {
  const message = (elChatInput?.value || '').trim();
  if (!message) return;
  showError('');

  addChatMessage('user', message);
  elChatInput.value = '';
  elChatSend.disabled = true;
  try {
    const resp = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, conversationId: getConversationId() || undefined }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data?.error || `HTTP ${resp.status}`);
    }

    if (data.conversationId) setConversationId(data.conversationId);

    if (data.replyText) {
      addChatMessage('bot', data.replyText);
    }

    // If server returned a full prediction payload, reuse existing renderer.
    if (data.routes && data.from && data.to) {
      renderResults(data);
      // Keep form in sync for convenience
      elFrom.value = data?.parsed?.fromText || elFrom.value;
      elTo.value = data?.parsed?.toText || elTo.value;
      if (data.baseDepartAt) elDepartAt.value = data.baseDepartAt;
    }
  } catch (e) {
    const msg = String(e?.message || e);
    addChatMessage('bot', `Error: ${msg}`);
    showError(msg);
  } finally {
    elChatSend.disabled = false;
  }
}

elChatSend?.addEventListener('click', sendChat);
elChatInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') sendChat();
});

// defaults de ejemplo
elFrom.value = 'Quito';
elTo.value = 'Latacunga';

if (elChatLog) {
  addChatMessage(
    'bot',
    'Dime: “Estoy en <origen> y quiero ir a <destino> <día> a las <hora>”.\n' +
      'Ej: Estoy en Montecristi y quiero ir a ULEAM mañana a las 14:00'
  );
}
// Botón flotante de accesibilidad - Scroll a sección
const a11yFloatingBtn = document.getElementById('a11yFloatingButton');

if (a11yFloatingBtn) {
  a11yFloatingBtn.addEventListener('click', () => {
    const a11ySection = document.getElementById('section-accessibility');
    if (a11ySection) {
      a11ySection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    a11yFloatingBtn.classList.remove('pulse');
  });

  // Efecto de pulso inicial para llamar la atención (solo la primera vez)
  const hasSeenA11yButton = localStorage.getItem('hasSeenA11yButton');
  if (!hasSeenA11yButton) {
    setTimeout(() => {
      a11yFloatingBtn.classList.add('pulse');
      localStorage.setItem('hasSeenA11yButton', 'true');
      // Quitar el pulso después de 6 segundos
      setTimeout(() => {
        a11yFloatingBtn.classList.remove('pulse');
      }, 6000);
    }, 1000);
  }
}

// Sistema de Columnas de Accesibilidad (reemplaza tabs)
// Las columnas ahora se muestran todas simultáneamente, no se necesita JavaScript para tabs
