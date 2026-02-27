import * as THREE from 'three';

// ══════════════════════════════════════════════════════════
// CONFIG — paste your OpenWeatherMap free-tier key here
// Free key: https://openweathermap.org/api
// ══════════════════════════════════════════════════════════
const CONFIG = {
    OWM_KEY: '8f2796d2b00628e3610f593cbd8611fd',        // ← your key here (leave blank for demo mode)
    UNITS: 'metric',
};

// ══════════════════════════════════════════════════════════
// THREE.JS GLOBE
// ══════════════════════════════════════════════════════════
(function initGlobe() {
    const container = document.getElementById('canvas-container');
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 1000);
    camera.position.z = 14;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    // Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.3));
    const sunLight = new THREE.DirectionalLight(0xffffff, 2.2);
    sunLight.position.set(8, 4, 6);
    scene.add(sunLight);
    const rimLight = new THREE.DirectionalLight(0x4a90d9, 0.6);
    rimLight.position.set(-8, -2, -4);
    scene.add(rimLight);

    // Earth
    const loader = new THREE.TextureLoader();
    const earthTexture = loader.load('https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg');
    const bumpTexture = loader.load('https://unpkg.com/three-globe/example/img/earth-topology.png');
    const cloudsTexture = loader.load('https://cdn.jsdelivr.net/gh/turban/Leaflet.Mask/example/img/earth-clouds.png');

    const earth = new THREE.Mesh(
        new THREE.SphereGeometry(5, 64, 64),
        new THREE.MeshPhongMaterial({ map: earthTexture, bumpMap: bumpTexture, bumpScale: 0.5, specular: new THREE.Color(0x2a5d8a), shininess: 18 })
    );
    earth.rotation.z = THREE.MathUtils.degToRad(23.5);
    scene.add(earth);

    // Fresnel atmosphere
    const atmosphere = new THREE.Mesh(
        new THREE.SphereGeometry(5.15, 64, 64),
        new THREE.ShaderMaterial({
            vertexShader: `varying float vNdotV;
void main(){vec3 vn=normalize(normalMatrix*normal);vNdotV=dot(vn,vec3(0,0,1));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
            fragmentShader: `varying float vNdotV;
void main(){float i=pow(1.-abs(vNdotV),4.5);gl_FragColor=vec4(vec3(.25,.6,1.)*i,i);}`,
            side: THREE.FrontSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
        })
    );
    scene.add(atmosphere);

    // Clouds
    const clouds = new THREE.Mesh(
        new THREE.SphereGeometry(5.05, 64, 64),
        new THREE.MeshPhongMaterial({ map: cloudsTexture, transparent: true, opacity: 0.35, depthWrite: false })
    );
    scene.add(clouds);

    // Stars
    const starPos = new Float32Array(1200 * 3);
    for (let i = 0; i < starPos.length; i++) starPos[i] = (Math.random() - 0.5) * 400;
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.25 })));

    // ── Weather layer overlay sphere ────────────────────────
    const overlayCanvas = document.createElement('canvas');
    overlayCanvas.width = overlayCanvas.height = 1024;
    const overlayTexture = new THREE.CanvasTexture(overlayCanvas);
    const overlayMesh = new THREE.Mesh(
        new THREE.SphereGeometry(5.08, 64, 64),
        new THREE.MeshBasicMaterial({ map: overlayTexture, transparent: true, opacity: 0.65, depthWrite: false })
    );
    overlayMesh.visible = false;
    scene.add(overlayMesh);

    // ── Marker sprite ───────────────────────────────────────
    let marker = null;
    function placeMarker(worldPt) {
        if (marker) scene.remove(marker);
        const mc = document.createElement('canvas');
        mc.width = mc.height = 64;
        const mctx = mc.getContext('2d');
        const g = mctx.createRadialGradient(32, 32, 2, 32, 32, 28);
        g.addColorStop(0, 'rgba(96,165,250,1)');
        g.addColorStop(0.5, 'rgba(96,165,250,0.55)');
        g.addColorStop(1, 'rgba(96,165,250,0)');
        mctx.fillStyle = g;
        mctx.fillRect(0, 0, 64, 64);
        marker = new THREE.Sprite(new THREE.SpriteMaterial({
            map: new THREE.CanvasTexture(mc), blending: THREE.AdditiveBlending, depthWrite: false,
        }));
        marker.position.copy(worldPt).normalize().multiplyScalar(5.12);
        marker.scale.setScalar(0.7);
        scene.add(marker);
    }

    // ── Drag interaction ────────────────────────────────────
    let isDragging = false;
    let prevMouse = { x: 0, y: 0 };
    let downPos = { x: 0, y: 0 };
    let vel = { x: 0, y: 0 };
    const canvas = renderer.domElement;
    canvas.style.cursor = 'grab';

    canvas.addEventListener('mousedown', (e) => {
        isDragging = true;
        prevMouse = downPos = { x: e.clientX, y: e.clientY };
        canvas.style.cursor = 'grabbing';
    });
    canvas.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        vel.y = (e.clientX - prevMouse.x) * 0.004;
        vel.x = (e.clientY - prevMouse.y) * 0.004;
        prevMouse = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener('mouseup', () => { isDragging = false; canvas.style.cursor = 'grab'; });
    canvas.addEventListener('mouseleave', () => { isDragging = false; canvas.style.cursor = 'grab'; });

    canvas.addEventListener('touchstart', (e) => {
        isDragging = true;
        prevMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    });
    canvas.addEventListener('touchmove', (e) => {
        if (!isDragging) return;
        vel.y = (e.touches[0].clientX - prevMouse.x) * 0.004;
        vel.x = (e.touches[0].clientY - prevMouse.y) * 0.004;
        prevMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchend', () => { isDragging = false; });

    // ── Raycaster click → lat/lon → weather ────────────────
    const raycaster = new THREE.Raycaster();
    const mouse2D = new THREE.Vector2();

    canvas.addEventListener('click', (e) => {
        if (Math.abs(e.clientX - downPos.x) + Math.abs(e.clientY - downPos.y) > 6) return;
        const rect = canvas.getBoundingClientRect();
        mouse2D.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        mouse2D.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(mouse2D, camera);
        const hits = raycaster.intersectObject(earth);
        if (!hits.length) return;
        const ptLocal = earth.worldToLocal(hits[0].point.clone());
        const lat = THREE.MathUtils.radToDeg(Math.asin(Math.max(-1, Math.min(1, ptLocal.y / 5))));
        const lon = THREE.MathUtils.radToDeg(Math.atan2(ptLocal.x, ptLocal.z));
        placeMarker(hits[0].point);
        fetchWeather(lat, lon);
    });

    // ── Zoom ────────────────────────────────────────────────
    const ziBtn = document.getElementById('zoom-in-btn');
    const zoBtn = document.getElementById('zoom-out-btn');
    if (ziBtn) ziBtn.addEventListener('click', () => { camera.position.z = Math.max(7, camera.position.z - 1.5); });
    if (zoBtn) zoBtn.addEventListener('click', () => { camera.position.z = Math.min(30, camera.position.z + 1.5); });
    canvas.addEventListener('wheel', (e) => {
        camera.position.z = Math.min(30, Math.max(7, camera.position.z + e.deltaY * 0.02));
        e.preventDefault();
    }, { passive: false });

    // ── Resize ──────────────────────────────────────────────
    new ResizeObserver(() => {
        camera.aspect = container.clientWidth / container.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(container.clientWidth, container.clientHeight);
    }).observe(container);

    // ── Animate ─────────────────────────────────────────────
    (function animate() {
        requestAnimationFrame(animate);
        if (!isDragging) {
            vel.x *= 0.92; vel.y *= 0.92;
        } else {
            [earth, clouds, atmosphere, overlayMesh].forEach(m => {
                m.rotation.x += vel.x; m.rotation.y += vel.y;
            });
        }
        renderer.render(scene, camera);
    })();

    // ── Expose layer loader ─────────────────────────────────
    window.MAPEO = window.MAPEO || {};
    window.MAPEO.loadLayer = async function (layerKey) {
        if (!layerKey) { overlayMesh.visible = false; return; }
        if (!CONFIG.OWM_KEY) { showToast('Ajoutez votre clé OWM dans CONFIG.OWM_KEY', 'warning'); return; }
        const loaderEl = document.getElementById('layer-loader');
        if (loaderEl) { loaderEl.textContent = 'Chargement…'; loaderEl.classList.add('visible'); }
        const tpr = 4, tileSize = 256, size = 1024;
        overlayCanvas.width = overlayCanvas.height = size;
        const ctx = overlayCanvas.getContext('2d');
        ctx.clearRect(0, 0, size, size);
        await Promise.all(
            Array.from({ length: tpr * tpr }, (_, i) => {
                const tx = i % tpr, ty = Math.floor(i / tpr);
                return new Promise(res => {
                    const img = new Image(); img.crossOrigin = 'anonymous';
                    img.onload = () => { ctx.drawImage(img, tx * tileSize, ty * tileSize, tileSize, tileSize); res(); };
                    img.onerror = res;
                    img.src = `https://tile.openweathermap.org/map/${layerKey}/2/${tx}/${ty}.png?appid=${CONFIG.OWM_KEY}`;
                });
            })
        );
        overlayTexture.needsUpdate = true;
        overlayMesh.visible = true;
        if (loaderEl) loaderEl.classList.remove('visible');
    };
})();


// ══════════════════════════════════════════════════════════
// WEATHER API
// ══════════════════════════════════════════════════════════
async function fetchWeather(lat, lon) {
    document.getElementById('city-name').textContent = '…';
    document.getElementById('city-country').textContent = '';
    document.getElementById('city-temp').textContent = '—';

    if (!CONFIG.OWM_KEY) {
        showToast('Mode démo – ajoutez une clé OWM dans CONFIG.OWM_KEY', 'info');
        document.getElementById('city-name').textContent = 'Lubumbashi';
        document.getElementById('city-country').textContent = 'DRC';
        document.getElementById('city-temp').textContent = '28';
        return;
    }
    try {
        const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}&units=${CONFIG.UNITS}&appid=${CONFIG.OWM_KEY}`;
        const data = await (await fetch(url)).json();
        if (data.cod && data.cod !== 200) throw new Error(data.message);
        updateWeatherPanel(data);
    } catch (err) {
        showToast(`Erreur API : ${err.message}`, 'error');
        document.getElementById('city-name').textContent = 'Lubumbashi';
        document.getElementById('city-country').textContent = 'DRC';
        document.getElementById('city-temp').textContent = '28';
    }
}

function updateWeatherPanel(data) {
    const now = new Date();
    const days = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
    const date = `${now.getDate()} ${now.toLocaleString('fr', { month: 'short' })}`;
    const temp = Math.round(data.main.temp);
    const wind = Math.round(data.wind.speed * 3.6);   // m/s → km/h
    const icon = owmIconToEmoji(data.weather[0].icon);
    const label = data.weather[0].description.toUpperCase();

    document.getElementById('city-name').textContent = data.name;
    document.getElementById('city-country').textContent = data.sys.country;
    document.getElementById('city-day').textContent = days[now.getDay()];
    document.getElementById('city-date').textContent = date;
    document.getElementById('city-temp').textContent = temp;
    document.getElementById('city-icon').textContent = icon;
    document.getElementById('city-label').textContent = label;
    document.getElementById('city-humidity').textContent = `${data.main.humidity}%`;
    document.getElementById('city-wind').textContent = `${wind} km/h`;

    // Auto-generate smart alerts
    const alerts = [];
    if (temp > 38) alerts.push({ event: 'Canicule', description: `Température extrême : ${temp}°C.`, severity: 'severe' });
    if (wind > 54) alerts.push({ event: 'Vent violent', description: `Rafales à ${wind} km/h.`, severity: 'severe' });
    if (data.weather[0].main === 'Thunderstorm') alerts.push({ event: 'Orage', description: 'Orages actifs sur la zone.', severity: 'extreme' });
    showAlerts(alerts);

    // Phase 2 hooks
    window.MAPEO = window.MAPEO || {};
    window.MAPEO.lastData = data;
    buildAnalysis(data);
    saveToHistory(data);
    buildHistoryCard();
}

function owmIconToEmoji(icon) {
    const map = { '01': '☀️', '02': '⛅', '03': '☁️', '04': '☁️', '09': '🌧️', '10': '🌦️', '11': '⛈️', '13': '❄️', '50': '🌫️' };
    return map[icon.slice(0, 2)] || '🌡️';
}


// ══════════════════════════════════════════════════════════
// ANALYSE AUTOMATIQUE
// ══════════════════════════════════════════════════════════
function buildAnalysis(data) {
    const temp = Math.round(data.main.temp);
    const hum = data.main.humidity;
    const wind = Math.round(data.wind.speed * 3.6);
    const clouds = data.clouds?.all ?? 50;
    const vis = (data.visibility ?? 10000) / 1000;

    // Comfort index (0-100)
    const comfort = Math.max(0, Math.min(100, Math.round(100 - Math.abs(temp - 22) * 2.5 - hum / 5)));
    const comfortColor = comfort >= 70 ? '#22c55e' : comfort >= 45 ? '#f59e0b' : '#ef4444';
    const comfortLabel = comfort >= 70 ? 'Confortable' : comfort >= 45 ? 'Acceptable' : 'Inconfortable';

    // Feels-like label
    let feelsLabel;
    if (temp > 27 && hum > 40) {
        const hi = -8.78 + 1.611 * temp + 2.338 * hum - 0.146 * temp * hum - 0.0123 * temp * temp - 0.0164 * hum * hum;
        feelsLabel = `☉ Ressenti ${Math.round(hi)}°C (chaleur humide)`;
    } else if (temp < 10) {
        const v016 = Math.pow(Math.max(wind / 3.6, 0.01), 0.16);
        const wc = 13.12 + 0.6215 * temp - 11.37 * v016 + 0.3965 * temp * v016;
        feelsLabel = `💨 Ressenti ${Math.round(wc)}°C (refroidissement)`;
    } else {
        feelsLabel = `🌡️ Ressenti ${Math.round(data.main.feels_like)}°C`;
    }

    // UV risk
    const hour = new Date().getHours();
    const solar = (hour >= 10 && hour <= 16) ? 1 : 0.4;
    const uvIdx = Math.round(solar * (1 - clouds / 100) * 8);
    const uvColor = uvIdx <= 2 ? '#22c55e' : uvIdx <= 5 ? '#f59e0b' : uvIdx <= 7 ? '#f97316' : '#ef4444';
    const uvLabel = uvIdx <= 2 ? '☀️ UV Faible' : uvIdx <= 5 ? '🟡 UV Modéré' : uvIdx <= 7 ? '🟠 UV Élevé' : '🔴 UV Extrême';

    // Air quality from visibility
    const aqColor = vis >= 5 ? '#22c55e' : vis >= 2 ? '#f59e0b' : '#ef4444';
    const aqLabel = vis >= 5 ? '🟢 Air bon' : vis >= 2 ? '🟡 Air moyen' : '🔴 Air médiocre';

    // Verdict
    let verdict;
    const cond = data.weather[0].main;
    if (cond === 'Thunderstorm') verdict = 'Orages actifs. Restez à l’abri et évitez les zones ouvertes.';
    else if (cond === 'Rain' || cond === 'Drizzle') verdict = 'Précipitations prévues. Prévoyez un imperméable.';
    else if (temp > 35) verdict = 'Chaleur intense. Hydratez-vous, évitez l’exposition prolongée.';
    else if (wind > 40) verdict = 'Vents forts. Prudence en extérieur, attachez les objets légers.';
    else if (comfort >= 70 && uvIdx <= 5) verdict = 'Conditions agréables. Idéal pour une activité extérieure.';
    else verdict = 'Conditions neutres. Habillez-vous selon vos préférences.';

    // Build/update DOM
    let el = document.getElementById('analysis-card');
    if (!el) {
        el = document.createElement('div');
        el.id = 'analysis-card';
        el.className = 'analysis-card bg-white rounded-2xl shadow-sm flex-shrink-0 overflow-hidden';
        const panel = document.getElementById('right-panel');
        const weatherCard = panel.querySelector('.weather-card');
        weatherCard?.after(el);
    }
    el.innerHTML = `
        <div class="flex items-center gap-2 px-4 pt-3 pb-2 border-b border-gray-100">
            <span>🧠</span>
            <span class="text-gray-700 text-sm font-semibold">Analyse météo</span>
            <span class="ml-auto text-xs font-bold" style="color:${comfortColor}">${comfortLabel}</span>
        </div>
        <div class="px-4 py-3 flex flex-col gap-2">
            <div>
                <div class="flex justify-between mb-1">
                    <span class="text-xs text-gray-500">Indice de confort</span>
                    <span class="text-xs font-bold text-gray-700">${comfort}/100</span>
                </div>
                <div style="height:6px;border-radius:3px;background:#f3f4f6;overflow:hidden">
                    <div style="height:100%;border-radius:3px;background:${comfortColor};width:0%;transition:width .9s ease" class="gauge-bar" data-w="${comfort}"></div>
                </div>
            </div>
            <div class="flex flex-wrap gap-1.5">
                <span class="analysis-pill" style="background:${comfortColor}1a;color:${comfortColor};border:1px solid ${comfortColor}44">${feelsLabel}</span>
                <span class="analysis-pill" style="background:${uvColor}1a;color:${uvColor};border:1px solid ${uvColor}44">${uvLabel}</span>
                <span class="analysis-pill" style="background:${aqColor}1a;color:${aqColor};border:1px solid ${aqColor}44">${aqLabel}</span>
            </div>
            <p class="text-xs text-gray-500 italic leading-relaxed">${verdict}</p>
        </div>
    `;
    // Animate gauge bar after paint
    requestAnimationFrame(() => {
        const bar = el.querySelector('.gauge-bar');
        if (bar) bar.style.width = bar.dataset.w + '%';
    });
}


// ══════════════════════════════════════════════════════════
// HISTORIQUE & COMPARAISON
// ══════════════════════════════════════════════════════════
const MAX_HIST = 8;

function saveToHistory(data) {
    const entry = {
        city: data.name, country: data.sys.country,
        temp: Math.round(data.main.temp), hum: data.main.humidity,
        wind: Math.round(data.wind.speed * 3.6),
        condition: owmIconToEmoji(data.weather[0].icon),
        desc: data.weather[0].description,
        ts: Date.now(), lat: data.coord.lat, lon: data.coord.lon,
    };
    let hist = JSON.parse(localStorage.getItem('mapeo-history') || '[]');
    hist = hist.filter(h => h.city !== entry.city || (Date.now() - h.ts) > 300000);
    hist.unshift(entry);
    localStorage.setItem('mapeo-history', JSON.stringify(hist.slice(0, MAX_HIST)));
}

function buildHistoryCard() {
    const hist = JSON.parse(localStorage.getItem('mapeo-history') || '[]');
    if (hist.length < 2) return; // show only when >1 entry
    let el = document.getElementById('history-card');
    if (!el) {
        el = document.createElement('div');
        el.id = 'history-card';
        el.className = 'bg-white rounded-2xl shadow-sm flex-shrink-0 overflow-hidden';
        document.getElementById('right-panel').appendChild(el);
    }
    el.innerHTML = `
        <div class="flex items-center px-4 pt-3 pb-0 border-b border-gray-100" style="gap:12px">
            <span class="text-sm font-semibold text-gray-700">📍 Historique</span>
            <div class="flex gap-3 ml-1">
                <button class="hist-tab hist-tab-active" data-tab="list">Liste</button>
                <button class="hist-tab" data-tab="chart">Comparaison</button>
            </div>
            <button id="clear-hist-btn" class="ml-auto text-gray-400 hover:text-red-400 text-base font-bold transition-colors" title="Effacer">&#x2715;</button>
        </div>
        <div id="history-content" class="px-3 py-2"></div>
    `;
    el.querySelectorAll('.hist-tab').forEach(btn => {
        btn.addEventListener('click', () => {
            el.querySelectorAll('.hist-tab').forEach(b => b.classList.remove('hist-tab-active'));
            btn.classList.add('hist-tab-active');
            btn.dataset.tab === 'list' ? renderHistoryList(hist) : renderHistoryChart(hist);
        });
    });
    el.querySelector('#clear-hist-btn').addEventListener('click', () => {
        localStorage.removeItem('mapeo-history');
        el.remove();
    });
    renderHistoryList(hist);
}

function renderHistoryList(hist) {
    const cont = document.getElementById('history-content');
    if (!cont) return;
    const ago = ts => { const m = Math.floor((Date.now() - ts) / 60000); return m < 1 ? 'maintenant' : m < 60 ? `${m} min` : `${Math.floor(m / 60)}h`; };
    cont.innerHTML = hist.map(h => `
        <div class="history-row">
            <span style="font-size:1.2rem;width:22px;text-align:center">${h.condition}</span>
            <div style="flex:1;min-width:0">
                <div class="text-sm font-semibold text-gray-800" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${h.city}, ${h.country}</div>
                <div class="text-xs text-gray-400">${ago(h.ts)} · ${h.desc}</div>
            </div>
            <div class="text-right flex-shrink-0">
                <div class="text-sm font-bold text-gray-700">${h.temp}°C</div>
                <div class="text-xs text-gray-400">${h.hum}% hum.</div>
            </div>
        </div>
    `).join('');
}

let _histChart = null;
function renderHistoryChart(hist) {
    const cont = document.getElementById('history-content');
    if (!cont) return;
    cont.innerHTML = '<div style="height:160px;padding:8px 0"><canvas id="hist-chart"></canvas></div>';
    const temps = hist.map(h => h.temp);
    const maxT = Math.max(...temps), minT = Math.min(...temps);
    const colors = temps.map(t => t === maxT ? '#ef4444' : t === minT ? '#60a5fa' : '#94a3b8');
    if (_histChart) { _histChart.destroy(); _histChart = null; }
    _histChart = new Chart(document.getElementById('hist-chart').getContext('2d'), {
        type: 'bar',
        data: { labels: hist.map(h => h.city), datasets: [{ label: '°C', data: temps, backgroundColor: colors, borderRadius: 5, borderSkipped: false }] },
        options: {
            indexAxis: 'y', responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false }, tooltip: { callbacks: { label: i => ` ${i.raw}°C · ${hist[i.dataIndex].hum}% hum.` } } },
            scales: { x: { display: false }, y: { ticks: { font: { size: 11 }, color: '#6b7280' }, grid: { display: false } } },
        },
    });
}


// ══════════════════════════════════════════════════════════
// EXPORTS
// ══════════════════════════════════════════════════════════
function initExportMenu() {
    const card = document.querySelector('.weather-card');
    if (!card || document.getElementById('export-btn-wrap')) return;
    const wrap = document.createElement('div');
    wrap.id = 'export-btn-wrap';
    wrap.style.cssText = 'position:absolute;top:10px;right:10px;z-index:20';
    wrap.innerHTML = `
        <button id="export-toggle" style="background:rgba(255,255,255,.18);border:none;color:#fff;font-size:.68rem;font-weight:700;padding:3px 9px;border-radius:6px;cursor:pointer;letter-spacing:.03em;display:flex;align-items:center;gap:3px">
            ⬇ Export
        </button>
        <div id="export-menu" style="display:none;position:absolute;top:30px;right:0;background:#1e293b;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.4);padding:4px;min-width:115px;z-index:100">
            <button class="export-item" data-fmt="csv">📄 CSV</button>
            <button class="export-item" data-fmt="json">📦 JSON</button>
            <button class="export-item" data-fmt="pdf">🖨 PDF</button>
        </div>
    `;
    card.appendChild(wrap);
    const toggle = wrap.querySelector('#export-toggle');
    const menu = wrap.querySelector('#export-menu');
    toggle.addEventListener('click', e => { e.stopPropagation(); menu.style.display = menu.style.display === 'none' ? 'block' : 'none'; });
    document.addEventListener('click', () => { if (menu) menu.style.display = 'none'; });
    wrap.querySelectorAll('.export-item').forEach(btn => {
        btn.addEventListener('click', e => {
            e.stopPropagation();
            menu.style.display = 'none';
            ({ csv: exportCSV, json: exportJSON, pdf: exportPDF })[btn.dataset.fmt]?.();
        });
    });
}

function _dl(content, name, mime) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type: mime }));
    a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1200);
}

function exportCSV() {
    const d = window.MAPEO?.lastData;
    if (!d) { showToast('Chargez une ville d’abord', 'warning'); return; }
    const headers = 'Ville,Pays,Lat,Lon,Temp_C,Ressenti_C,Hum_%,Vent_kmh,Condition,Visibilite_km,Export_UTC';
    const row = [
        d.name, d.sys.country, d.coord.lat, d.coord.lon,
        Math.round(d.main.temp), Math.round(d.main.feels_like), d.main.humidity,
        Math.round(d.wind.speed * 3.6), `"${d.weather[0].description}"`,
        ((d.visibility ?? 10000) / 1000).toFixed(1), new Date().toISOString()
    ].join(',');
    _dl(`${headers}\n${row}`, `MAPEO_${d.name}_${Date.now()}.csv`, 'text/csv');
    showToast('CSV téléchargé ✓', 'success');
}

function exportJSON() {
    const d = window.MAPEO?.lastData;
    if (!d) { showToast('Chargez une ville d’abord', 'warning'); return; }
    const payload = {
        exportedAt: new Date().toISOString(), source: 'MAPEO / OpenWeatherMap',
        city: d.name, country: d.sys.country, coordinates: d.coord,
        temperature: { current: Math.round(d.main.temp), feelsLike: Math.round(d.main.feels_like), min: Math.round(d.main.temp_min), max: Math.round(d.main.temp_max) },
        humidity_pct: d.main.humidity, wind: { speed_kmh: Math.round(d.wind.speed * 3.6), direction_deg: d.wind.deg },
        condition: d.weather[0].description, visibility_km: ((d.visibility ?? 10000) / 1000),
    };
    _dl(JSON.stringify(payload, null, 2), `MAPEO_${d.name}_${Date.now()}.json`, 'application/json');
    showToast('JSON téléchargé ✓', 'success');
}

function exportPDF() { window.print(); }


// ══════════════════════════════════════════════════════════
// ALERTS
// ══════════════════════════════════════════════════════════
function showAlerts(alerts) {
    const tray = document.getElementById('alert-tray');
    if (!tray) return;
    tray.innerHTML = '';
    const sevIcon = { extreme: '🔴', severe: '🟠', moderate: '🟡', info: '🔵' };
    const sevLabel = { extreme: 'Extrême', severe: 'Sévère', moderate: 'Modéré', info: 'Info' };
    alerts.forEach(al => {
        const sev = ['extreme', 'severe', 'moderate', 'info'].includes(al.severity?.toLowerCase()) ? al.severity.toLowerCase() : 'info';
        const card = document.createElement('div');
        card.className = `alert-card ${sev}`;
        card.innerHTML = `
            <span>${sevIcon[sev]}</span>
            <div style="flex:1">
                <strong>${al.event}</strong>
                <span style="background:#ef4444;color:#fff;font-size:.6rem;border-radius:6px;padding:1px 5px;margin-left:6px;font-weight:700">${sevLabel[sev]}</span>
                <div style="margin-top:2px;opacity:.85">${al.description || ''}</div>
            </div>
            <button onclick="this.closest('.alert-card').style.cssText='opacity:0;transform:translateY(-4px);pointer-events:none';setTimeout(()=>this.closest('.alert-card')?.remove(),300)"
                style="background:none;border:none;cursor:pointer;opacity:.45;font-size:1rem;flex-shrink:0;padding:0 2px">×</button>
        `;
        tray.appendChild(card);
    });
}

function showToast(msg, type = 'info') {
    const colors = { info: '#3b82f6', warning: '#f59e0b', error: '#ef4444', success: '#10b981' };
    const t = document.createElement('div');
    t.style.cssText = `position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:${colors[type] || colors.info};color:#fff;padding:10px 20px;border-radius:10px;font-size:.8rem;font-weight:600;z-index:9999;box-shadow:0 4px 20px rgba(0,0,0,.3);animation:toastIn .3s ease`;
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(() => t.remove(), 300); }, 3500);
}


// ══════════════════════════════════════════════════════════
// INSTITUTION MODE
// ══════════════════════════════════════════════════════════
function initInstitutionMode() {
    const btn = document.getElementById('institution-btn');
    if (!btn) return;
    if (localStorage.getItem('mapeo-institution') === '1') {
        document.body.classList.add('institution');
        btn.classList.add('active');
    }
    btn.addEventListener('click', () => {
        const on = document.body.classList.toggle('institution');
        btn.classList.toggle('active', on);
        localStorage.setItem('mapeo-institution', on ? '1' : '0');
    });
}


// ══════════════════════════════════════════════════════════
// LAYER TOOLBAR
// ══════════════════════════════════════════════════════════
function initLayerToolbar() {
    const toolbar = document.getElementById('layer-toolbar');
    if (!toolbar) return;
    let activeKey = null;
    toolbar.querySelectorAll('.layer-btn[data-layer]').forEach(btn => {
        btn.addEventListener('click', () => {
            const key = btn.dataset.layer || null;
            if (key && key === activeKey) {
                activeKey = null;
                toolbar.querySelectorAll('.layer-btn').forEach(b => b.classList.remove('active'));
                window.MAPEO?.loadLayer(null);
                return;
            }
            activeKey = key;
            toolbar.querySelectorAll('.layer-btn').forEach(b => b.classList.remove('active'));
            if (key) btn.classList.add('active');
            window.MAPEO?.loadLayer(key);
        });
    });
}


// ══════════════════════════════════════════════════════════
// Custom Overlay Scrollbar for the right panel
// ══════════════════════════════════════════════════════════
(function () {
    const panel = document.getElementById('right-panel');
    const track = document.getElementById('custom-scrollbar-track');
    const thumb = document.getElementById('custom-scrollbar-thumb');
    let hideTimer = null, isDragging = false, dragStartY = 0, dragStartScrollTop = 0;

    function updateThumb() {
        const trackH = track.clientHeight, scrollH = panel.scrollHeight, clientH = panel.clientHeight;
        if (scrollH <= clientH) { thumb.style.height = '0'; return; }
        const thumbH = Math.max(28, (clientH / scrollH) * trackH);
        thumb.style.height = thumbH + 'px';
        thumb.style.top = ((panel.scrollTop / (scrollH - clientH)) * (trackH - thumbH)) + 'px';
    }
    function showSB() { track.classList.remove('sb-fading'); track.classList.add('sb-visible'); }
    function scheduleHide() {
        clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
            track.classList.add('sb-fading');
            track.addEventListener('transitionend', () => track.classList.remove('sb-visible', 'sb-fading'), { once: true });
        }, 10000);
    }
    function onActivity() { showSB(); updateThumb(); scheduleHide(); }

    panel.addEventListener('scroll', onActivity);
    panel.addEventListener('mousemove', onActivity);
    panel.parentElement.addEventListener('mousemove', onActivity);

    thumb.addEventListener('mousedown', (e) => {
        isDragging = true; dragStartY = e.clientY; dragStartScrollTop = panel.scrollTop;
        document.body.style.userSelect = 'none'; e.preventDefault();
    });
    document.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        const trackH = track.clientHeight, scrollH = panel.scrollHeight, clientH = panel.clientHeight;
        const thumbH = parseFloat(thumb.style.height) || 0;
        panel.scrollTop = dragStartScrollTop + (e.clientY - dragStartY) * (scrollH - clientH) / (trackH - thumbH);
        updateThumb();
    });
    document.addEventListener('mouseup', () => {
        if (isDragging) { isDragging = false; document.body.style.userSelect = ''; scheduleHide(); }
    });
    updateThumb();
    window.addEventListener('resize', updateThumb);
})();


// ══════════════════════════════════════════════════════════
// Hourly forecast (Now → End of day + 2)
// ══════════════════════════════════════════════════════════
(function () {
    const container = document.getElementById('hourly-forecast-container');
    const icons = ['☀️', '🌤️', '⛅', '🌥️', '☁️', '🌦️', '🌧️', '⛈️', '🌩️', '⛅'];
    const now = new Date();
    const startHour = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), 0, 0);
    const endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2, 23, 59, 59);
    let current = new Date(startHour);
    const data = [];

    while (current <= endDate) {
        const h = current.getHours(), isNow = current.getTime() === startHour.getTime();
        let label = isNow ? 'Now' : h + ':00';
        if (h === 0 && !isNow) label = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'][current.getDay()];
        const temp = Math.round(28 - Math.abs(h - 14) * 0.6 + (Math.random() * 2 - 1));
        let iconIdx = Math.floor(Math.random() * icons.length);
        if (h > 19 || h < 6) iconIdx = 4;
        data.push({ label, temp, icon: icons[iconIdx], isNow, isMidnight: h === 0 });
        current.setHours(current.getHours() + 1);
    }

    data.forEach(d => {
        const el = document.createElement('div');
        el.className = 'hour-card flex-shrink-0 flex flex-col items-center gap-1 pt-3 pb-2 rounded-xl cursor-pointer w-[64px] border-r border-gray-100 last:border-r-0';
        if (d.isNow) el.classList.add('bg-blue-50/50');
        const tc = d.isNow || d.isMidnight ? 'text-blue-600 font-semibold' : 'text-gray-500';
        el.innerHTML = `
            <span class="hour-icon text-2xl">${d.icon}</span>
            <span class="${tc} text-xs mt-1" style="line-height:1">${d.label}</span>
            <span class="text-gray-800 font-bold text-sm leading-tight">${d.temp}°</span>
        `;
        container.appendChild(el);
    });

    const s = document.createElement('style');
    s.textContent = '#hourly-forecast-container::-webkit-scrollbar{display:none}';
    document.head.appendChild(s);
})();


// ══════════════════════════════════════════════════════════
// 8-day forecast chart
// ══════════════════════════════════════════════════════════
const forecastDays = [
    { label: "Aujourd'hui", condition: '☀️', cond: 'Ensoleillé', max: 28, min: 19 },
    { label: '28/02', condition: '🌦️', cond: 'Pluie', max: 25, min: 17 },
    { label: '01/03', condition: '🌧️', cond: 'Pluie battante', max: 22, min: 16 },
    { label: '02/03', condition: '🌥️', cond: 'Nuageux', max: 24, min: 18 },
    { label: '03/03', condition: '🌦️', cond: 'Bruine', max: 23, min: 15 },
    { label: '04/03', condition: '⛅', cond: 'Partiellement nuageux', max: 26, min: 18 },
    { label: '05/03', condition: '☀️', cond: 'Clair', max: 30, min: 20 },
    { label: '06/03', condition: '🌩️', cond: 'Orageux', max: 21, min: 14 },
];

const labelsContainer = document.getElementById('forecast-labels');
forecastDays.forEach(d => {
    const cell = document.createElement('div');
    cell.className = 'flex flex-col items-center gap-0.5';
    cell.innerHTML = `
        <span style="font-size:1.25rem;line-height:1.4">${d.condition}</span>
        <span style="font-size:.6rem;color:#6b7280;white-space:nowrap;text-align:center;line-height:1.2">${d.cond}</span>
        <span style="font-size:.6rem;color:#9ca3af;font-weight:600">${d.label}</span>
    `;
    labelsContainer.appendChild(cell);
});

const ctx = document.getElementById('forecastChart').getContext('2d');
const gMax = ctx.createLinearGradient(0, 0, 0, 130);
gMax.addColorStop(0, 'rgba(251,146,60,.35)'); gMax.addColorStop(1, 'rgba(251,146,60,0)');
const gMin = ctx.createLinearGradient(0, 0, 0, 130);
gMin.addColorStop(0, 'rgba(96,165,250,.3)'); gMin.addColorStop(1, 'rgba(96,165,250,0)');

new Chart(ctx, {
    type: 'line',
    data: {
        labels: forecastDays.map(d => d.label),
        datasets: [
            { label: 'Max °C', data: forecastDays.map(d => d.max), borderColor: '#fb923c', backgroundColor: gMax, borderWidth: 2.5, pointRadius: 5, pointBackgroundColor: '#fff', pointBorderColor: '#fb923c', pointBorderWidth: 2, pointHoverRadius: 7, tension: .4, fill: true },
            { label: 'Min °C', data: forecastDays.map(d => d.min), borderColor: '#60a5fa', backgroundColor: gMin, borderWidth: 2.5, pointRadius: 5, pointBackgroundColor: '#fff', pointBorderColor: '#60a5fa', pointBorderWidth: 2, pointHoverRadius: 7, tension: .4, fill: true },
        ],
    },
    options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: '#1e293b', titleColor: '#94a3b8', bodyColor: '#f8fafc', padding: 10, cornerRadius: 10,
                callbacks: {
                    title: items => forecastDays[items[0].dataIndex].label,
                    label: item => ` ${item.dataset.label}: ${item.raw}°C`,
                },
            },
        },
        scales: { x: { display: false }, y: { display: false, min: 8, max: 36 } },
    },
});

const styleEl = document.createElement('style');
styleEl.textContent = '#forecast-scroll::-webkit-scrollbar{display:none}';
document.head.appendChild(styleEl);


// ══════════════════════════════════════════════════════════
// INIT
// ══════════════════════════════════════════════════════════
initInstitutionMode();
initLayerToolbar();
initExportMenu();
// Rebuild history card from localStorage on page load
buildHistoryCard();

// Demo alert on load (no API key required)
showAlerts([{
    event: 'Bienvenue sur MAPEO',
    description: 'Cliquez sur le globe pour charger la météo locale. Ajoutez votre clé OWM dans CONFIG.OWM_KEY.',
    severity: 'info',
}]);
