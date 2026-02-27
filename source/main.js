import * as THREE from 'three';

// ══════════════════════════════════════════════════════════
// THREE.JS GLOBE
// ══════════════════════════════════════════════════════════
(function initGlobe() {
    const container = document.getElementById('canvas-container');
    if (!container) return;

    // ── Scene ──────────────────────────────────────────────
    const scene = new THREE.Scene();

    // ── Camera ─────────────────────────────────────────────
    const camera = new THREE.PerspectiveCamera(
        45,
        container.clientWidth / container.clientHeight,
        0.1,
        1000
    );
    camera.position.z = 14;

    // ── Renderer ───────────────────────────────────────────
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setClearColor(0x000000, 0); // transparent background
    container.appendChild(renderer.domElement);

    // ── Lighting ───────────────────────────────────────────
    // Ambient: soft fill light
    const ambient = new THREE.AmbientLight(0xffffff, 0.3);
    scene.add(ambient);

    // Directional: sun-like light from the right
    const sunLight = new THREE.DirectionalLight(0xffffff, 2.2);
    sunLight.position.set(8, 4, 6);
    scene.add(sunLight);

    // Soft blue rim light from the left
    const rimLight = new THREE.DirectionalLight(0x4a90d9, 0.6);
    rimLight.position.set(-8, -2, -4);
    scene.add(rimLight);

    // ── Earth Sphere ───────────────────────────────────────
    const geometry = new THREE.SphereGeometry(5, 64, 64);

    const loader = new THREE.TextureLoader();

    // High-res Blue Marble texture (NASA / unpkg mirror)
    const earthTexture = loader.load(
        'https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg'
    );

    // Bump map for surface relief
    const bumpTexture = loader.load(
        'https://unpkg.com/three-globe/example/img/earth-topology.png'
    );

    // Specular-like cloud layer
    const cloudsTexture = loader.load(
        'https://cdn.jsdelivr.net/gh/turban/Leaflet.Mask/example/img/earth-clouds.png'
    );

    const material = new THREE.MeshPhongMaterial({
        map: earthTexture,
        bumpMap: bumpTexture,
        bumpScale: 0.5,
        specular: new THREE.Color(0x2a5d8a),
        shininess: 18,
    });

    const earth = new THREE.Mesh(geometry, material);
    // Tilt the globe slightly like the real Earth (~23.5°)
    earth.rotation.z = THREE.MathUtils.degToRad(23.5);
    scene.add(earth);

    // ── Atmosphere glow – Fresnel GLSL shader ──────────────
    //
    // Ghost sphere: 1% larger than the Earth.
    // The vertex shader passes vNdotV (view · normal) to the fragment.
    // The fragment shader uses the Fresnel equation:
    //   power = pow(1 - dot(viewDir, normal), exponent)
    // making the edge bright blue and the centre invisible.
    // AdditiveBlending means the colour *adds* to whatever is behind:
    // the result glows like real atmospheric scattering.

    const atmoGeo = new THREE.SphereGeometry(5.15, 64, 64);
    const atmoMat = new THREE.ShaderMaterial({
        vertexShader: /* glsl */`
            varying float vNdotV;
            void main() {
                // Transform normal into view (camera) space
                vec3 viewNormal   = normalize(normalMatrix * normal);
                // Camera looks along -Z in view space
                vec3 viewDir      = vec3(0.0, 0.0, 1.0);
                // Fresnel: 0 at the centre, 1 at the silhouette edge
                vNdotV = dot(viewNormal, viewDir);
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: /* glsl */`
            varying float vNdotV;
            void main() {
                // Higher exponent → thinner, sharper glow ring
                float intensity = pow(1.0 - abs(vNdotV), 4.5);
                // Rich sky-blue atmosphere colour
                vec3  glowColor = vec3(0.25, 0.60, 1.0);
                gl_FragColor = vec4(glowColor * intensity, intensity);
            }
        `,
        side: THREE.FrontSide,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
    });
    const atmosphere = new THREE.Mesh(atmoGeo, atmoMat);
    scene.add(atmosphere);

    // ── Cloud layer ────────────────────────────────────────
    const cloudGeo = new THREE.SphereGeometry(5.05, 64, 64);
    const cloudMat = new THREE.MeshPhongMaterial({
        map: cloudsTexture,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
    });
    const clouds = new THREE.Mesh(cloudGeo, cloudMat);
    scene.add(clouds);

    // ── Stars background ───────────────────────────────────
    const starCount = 1200;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount * 3; i++) {
        starPositions[i] = (Math.random() - 0.5) * 400;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.25 });
    scene.add(new THREE.Points(starGeo, starMat));

    // ── Mouse drag interaction ──────────────────────────────
    let isDragging = false;
    let prevMouse = { x: 0, y: 0 };
    let rotationVelocity = { x: 0, y: 0 };

    const canvas = renderer.domElement;

    canvas.addEventListener('mousedown', (e) => {
        isDragging = true;
        prevMouse = { x: e.clientX, y: e.clientY };
        canvas.style.cursor = 'grabbing';
    });
    canvas.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        const dx = e.clientX - prevMouse.x;
        const dy = e.clientY - prevMouse.y;
        rotationVelocity.y = dx * 0.004;
        rotationVelocity.x = dy * 0.004;
        prevMouse = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener('mouseup', () => { isDragging = false; canvas.style.cursor = 'grab'; });
    canvas.addEventListener('mouseleave', () => { isDragging = false; canvas.style.cursor = 'grab'; });
    canvas.style.cursor = 'grab';

    // Touch support
    canvas.addEventListener('touchstart', (e) => {
        isDragging = true;
        prevMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    });
    canvas.addEventListener('touchmove', (e) => {
        if (!isDragging) return;
        const dx = e.touches[0].clientX - prevMouse.x;
        const dy = e.touches[0].clientY - prevMouse.y;
        rotationVelocity.y = dx * 0.004;
        rotationVelocity.x = dy * 0.004;
        prevMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchend', () => { isDragging = false; });

    // ── Zoom buttons ───────────────────────────────────────
    const zoomIn = document.getElementById('zoom-in-btn');
    const zoomOut = document.getElementById('zoom-out-btn');
    if (zoomIn) zoomIn.addEventListener('click', () => { camera.position.z = Math.max(7, camera.position.z - 1.5); });
    if (zoomOut) zoomOut.addEventListener('click', () => { camera.position.z = Math.min(30, camera.position.z + 1.5); });

    // Mouse-wheel zoom
    canvas.addEventListener('wheel', (e) => {
        camera.position.z = Math.min(30, Math.max(7, camera.position.z + e.deltaY * 0.02));
        e.preventDefault();
    }, { passive: false });

    // ── Resize handler ─────────────────────────────────────
    const resizeObserver = new ResizeObserver(() => {
        const w = container.clientWidth;
        const h = container.clientHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // ── Animation loop ─────────────────────────────────────
    function animate() {
        requestAnimationFrame(animate);

        if (!isDragging) {
            // Auto-rotate slowly
            // earth.rotation.y += 0.0008;
            // clouds.rotation.y += 0.0009;
            // atmosphere.rotation.y += 0.0008;
            // Dampen user velocity
            rotationVelocity.x *= 0.92;
            rotationVelocity.y *= 0.92;
        } else {
            earth.rotation.x += rotationVelocity.x;
            earth.rotation.y += rotationVelocity.y;
            clouds.rotation.x += rotationVelocity.x;
            clouds.rotation.y += rotationVelocity.y;
            atmosphere.rotation.x += rotationVelocity.x;
            atmosphere.rotation.y += rotationVelocity.y;
        }

        renderer.render(scene, camera);
    }
    animate();
})();


// ══════════════════════════════════════════════════════════
// Custom Overlay Scrollbar for the right panel
// ══════════════════════════════════════════════════════════
(function () {
    const panel = document.getElementById('right-panel');
    const track = document.getElementById('custom-scrollbar-track');
    const thumb = document.getElementById('custom-scrollbar-thumb');

    let hideTimer = null;
    let isDragging = false;
    let dragStartY = 0;
    let dragStartScrollTop = 0;

    // ── Compute thumb height and position ──────────────────
    function updateThumb() {
        const trackH = track.clientHeight;
        const scrollH = panel.scrollHeight;
        const clientH = panel.clientHeight;
        if (scrollH <= clientH) {
            thumb.style.height = '0';
            return;
        }

        const thumbH = Math.max(28, (clientH / scrollH) * trackH);
        const thumbT = (panel.scrollTop / (scrollH - clientH)) * (trackH - thumbH);

        thumb.style.height = thumbH + 'px';
        thumb.style.top = thumbT + 'px';
    }

    // ── Show / hide logic ──────────────────────────────────
    function showScrollbar() {
        track.classList.remove('sb-fading');
        track.classList.add('sb-visible');
    }

    function scheduleHide() {
        clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
            track.classList.add('sb-fading');
            track.addEventListener('transitionend', () => {
                track.classList.remove('sb-visible', 'sb-fading');
            }, { once: true });
        }, 10000); // 10s inactivity
    }

    function onActivity() {
        showScrollbar();
        updateThumb();
        scheduleHide();
    }

    // ── Listeners ─────────────────────────────────────────
    panel.addEventListener('scroll', onActivity);
    panel.addEventListener('mousemove', onActivity);

    // Also trigger on parent wrapper mousemove (covers gap between cards)
    panel.parentElement.addEventListener('mousemove', onActivity);

    // ── Draggable thumb ───────────────────────────────────
    thumb.addEventListener('mousedown', (e) => {
        isDragging = true;
        dragStartY = e.clientY;
        dragStartScrollTop = panel.scrollTop;
        document.body.style.userSelect = 'none';
        e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        const trackH = track.clientHeight;
        const scrollH = panel.scrollHeight;
        const clientH = panel.clientHeight;
        const thumbH = parseFloat(thumb.style.height) || 0;
        const dy = e.clientY - dragStartY;
        const ratio = (scrollH - clientH) / (trackH - thumbH);
        panel.scrollTop = dragStartScrollTop + dy * ratio;
        updateThumb();
    });

    document.addEventListener('mouseup', () => {
        if (isDragging) {
            isDragging = false;
            document.body.style.userSelect = '';
            scheduleHide();
        }
    });

    // ── Initial compute ───────────────────────────────────
    updateThumb();
    window.addEventListener('resize', updateThumb);
})();

// ══════════════════════════════════════════════════════════
// Hourly forecast logic (Now -> End of day + 2)
// ══════════════════════════════════════════════════════════
(function () {
    const container = document.getElementById('hourly-forecast-container');
    const icons = ['☀️', '🌤️', '⛅', '🌥️', '☁️', '🌦️', '🌧️', '⛈️', '🌩️', '⛅'];

    // Calculate ranges
    const now = new Date();
    // Start at current hour
    const startHour = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), 0, 0);

    // End at midnight (23:59:59) of the day AFTER tomorrow (today + 2 days)
    const endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2, 23, 59, 59);

    // Generate data points
    let current = new Date(startHour);
    const hourlyData = [];

    // Base temperature around 25, oscillating by time of day
    while (current <= endDate) {
        const h = current.getHours();
        const isNow = current.getTime() === startHour.getTime();
        let label = isNow ? 'Now' : h + ':00';

        // Add day label for midnight to help user orientation
        if (h === 0 && !isNow) {
            const days = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
            label = days[current.getDay()];
        }

        // Mock temp: cooler at night, warmer in afternoon
        const hourOffset = Math.abs(h - 14); // Dist from 2pm
        const temp = Math.round(28 - (hourOffset * 0.6) + (Math.random() * 2 - 1));

        // Choose icon based loosely on time
        let iconIdx = Math.floor(Math.random() * icons.length);
        if (h > 19 || h < 6) iconIdx = 4; // darker clouds at night for mock sake

        hourlyData.push({
            time: label,
            temp: temp,
            icon: icons[iconIdx],
            isNow: isNow,
            isMidnight: h === 0
        });

        // Increment by 1 hour
        current.setHours(current.getHours() + 1);
    }

    // Render
    hourlyData.forEach(d => {
        const el = document.createElement('div');
        el.className = 'hour-card flex-shrink-0 flex flex-col items-center gap-1 pt-3 pb-2 rounded-xl cursor-pointer w-[64px] border-r border-gray-100 last:border-r-0';
        if (d.isNow) {
            el.classList.add('bg-blue-50/50'); // subtle highlight for 'Now'
        }

        const timeClass = d.isNow || d.isMidnight ? 'text-blue-600 font-semibold' : 'text-gray-500';

        el.innerHTML = `
            <span class="hour-icon text-2xl">${d.icon}</span>
            <span class="${timeClass} text-xs mt-1" style="line-height:1;">${d.time}</span>
            <span class="text-gray-800 font-bold text-sm leading-tight">${d.temp}°</span>
        `;
        container.appendChild(el);
    });

    // Hide webkit scrollbar on hourly-forecast-container
    const style = document.createElement('style');
    style.textContent = '#hourly-forecast-container::-webkit-scrollbar { display: none; }';
    document.head.appendChild(style);
})();

// ─── 8-day forecast data (today = 27 Feb 2026) ───
const forecastDays = [
    { label: 'Aujourd\'hui', condition: '☀️', cond: 'Ensoleillé', max: 28, min: 19 },
    { label: '28/02', condition: '🌦️', cond: 'Pluie', max: 25, min: 17 },
    { label: '01/03', condition: '🌧️', cond: 'Pluie battante', max: 22, min: 16 },
    { label: '02/03', condition: '🌥️', cond: 'Nuageux', max: 24, min: 18 },
    { label: '03/03', condition: '🌦️', cond: 'Bruine', max: 23, min: 15 },
    { label: '04/03', condition: '⛅', cond: 'Partiellement nuageux', max: 26, min: 18 },
    { label: '05/03', condition: '☀️', cond: 'Clair', max: 30, min: 20 },
    { label: '06/03', condition: '🌩️', cond: 'Orageux', max: 21, min: 14 },
];

// ─── Build condition + date label cells ───
const labelsContainer = document.getElementById('forecast-labels');
forecastDays.forEach(d => {
    const cell = document.createElement('div');
    cell.className = 'flex flex-col items-center gap-0.5';
    cell.innerHTML = `
      <span style="font-size:1.25rem;line-height:1.4;">${d.condition}</span>
      <span style="font-size:0.6rem;color:#6b7280;white-space:nowrap;text-align:center;line-height:1.2;">${d.cond}</span>
      <span style="font-size:0.6rem;color:#9ca3af;font-weight:600;">${d.label}</span>
    `;
    labelsContainer.appendChild(cell);
});

// ─── Chart.js line chart ───
const ctx = document.getElementById('forecastChart').getContext('2d');

// Gradient fills
const gradMax = ctx.createLinearGradient(0, 0, 0, 130);
gradMax.addColorStop(0, 'rgba(251,146,60,0.35)');
gradMax.addColorStop(1, 'rgba(251,146,60,0)');

const gradMin = ctx.createLinearGradient(0, 0, 0, 130);
gradMin.addColorStop(0, 'rgba(96,165,250,0.30)');
gradMin.addColorStop(1, 'rgba(96,165,250,0)');

new Chart(ctx, {
    type: 'line',
    data: {
        labels: forecastDays.map(d => d.label),
        datasets: [
            {
                label: 'Max °C',
                data: forecastDays.map(d => d.max),
                borderColor: '#fb923c',
                backgroundColor: gradMax,
                borderWidth: 2.5,
                pointRadius: 5,
                pointBackgroundColor: '#fff',
                pointBorderColor: '#fb923c',
                pointBorderWidth: 2,
                pointHoverRadius: 7,
                tension: 0.4,
                fill: true,
            },
            {
                label: 'Min °C',
                data: forecastDays.map(d => d.min),
                borderColor: '#60a5fa',
                backgroundColor: gradMin,
                borderWidth: 2.5,
                pointRadius: 5,
                pointBackgroundColor: '#fff',
                pointBorderColor: '#60a5fa',
                pointBorderWidth: 2,
                pointHoverRadius: 7,
                tension: 0.4,
                fill: true,
            },
        ],
    },
    options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: '#1e293b',
                titleColor: '#94a3b8',
                bodyColor: '#f8fafc',
                padding: 10,
                cornerRadius: 10,
                callbacks: {
                    title: (items) => forecastDays[items[0].dataIndex].label,
                    label: (item) => ` ${item.dataset.label}: ${item.raw}°C`,
                },
            },
        },
        scales: {
            x: { display: false },
            y: { display: false, min: 8, max: 36 },
        },
    },
});

// Hide webkit scrollbar on forecast-scroll
const style = document.createElement('style');
style.textContent = '#forecast-scroll::-webkit-scrollbar { display: none; }';
document.head.appendChild(style);
