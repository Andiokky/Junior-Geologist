const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

let soundOn = true;
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function beep(freq = 600, dur = 0.08, type = 'square', vol = 0.08) {
  if (!soundOn) return;
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.value = vol;
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + dur);
}

function playPlaneSound() {
  if (!soundOn) return;
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(140, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(260, audioCtx.currentTime + 0.6);
  osc.frequency.exponentialRampToValueAtTime(180, audioCtx.currentTime + 1.5);
  gain.gain.setValueAtTime(0.03, audioCtx.currentTime);
  gain.gain.linearRampToValueAtTime(0.05, audioCtx.currentTime + 0.7);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 1.6);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 1.65);
}

function speak(text) {
  if (!soundOn || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'id-ID';
  u.rate = 1.0;
  u.pitch = 1.1;
  window.speechSynthesis.speak(u);
}

const ZONES = [
  {
    id: 'na', name: 'Amerika Utara', x: 22, y: 38, icon: '🦖',
    ground: '#c87d55', dirt: '#a35d3b',
    items: [
      { id: 'trex', name: 'Tengkorak T-Rex', icon: '🦖', rarity: 'legendaris', fact: 'Raja dinosaurus berhasil ditemukan! Ayo kita pajang di museum!' },
      { id: 'megalodon', name: 'Gigi Megalodon', icon: '🦈', rarity: 'jarang', fact: 'Gigi ini sebesar telapak tangan orang dewasa! Bayangkan sebesar apa hiunya!' }
    ]
  },
  {
    id: 'sa', name: 'Amerika Selatan', x: 31, y: 66, icon: '💜',
    ground: '#5d9e59', dirt: '#467a42',
    items: [
      { id: 'amethyst', name: 'Ametis (Geode)', icon: '🔮', rarity: 'jarang', fact: 'Luarnya batu biasa yang kusam, tapi saat diketok... tadaa! Isinya kristal ungu cantik!' },
      { id: 'tourmaline', name: 'Turmalin Semangka', icon: '🍉', rarity: 'langka', fact: 'Wow! Batu ini punya warna persis seperti potongan buah semangka!' }
    ]
  },
  {
    id: 'eu', name: 'Eropa', x: 52, y: 32, icon: '🐚',
    ground: '#6ea862', dirt: '#8d7b60',
    items: [
      { id: 'amber', name: 'Amber', icon: '🟠', rarity: 'jarang', fact: 'Getah pohon lengket ini mengeras dan mengawetkan serangga kecil seperti kapsul waktu!' },
      { id: 'ammonite', name: 'Kerang Ammonite', icon: '🐚', rarity: 'biasa', fact: 'Ini rumah nenek moyang cumi-cumi yang hidup jutaan tahun lalu!' }
    ]
  },
  {
    id: 'af', name: 'Afrika', x: 55, y: 58, icon: '💎',
    ground: '#d4a657', dirt: '#a87d39',
    items: [
      { id: 'diamond', name: 'Berlian', icon: '💎', rarity: 'legendaris', fact: 'Selamat! Kamu menemukan batu paling keras di seluruh Bumi!' },
      { id: 'quartz', name: 'Kuarsa Bening', icon: '🧊', rarity: 'biasa', fact: 'Kelihatannya seperti es batu, tapi ini batu asli yang tidak bisa meleleh!' }
    ]
  },
  {
    id: 'as', name: 'Asia / Indonesia', x: 75, y: 46, icon: '🌋',
    ground: '#5c8c53', dirt: '#6d584b',
    items: [
      { id: 'obsidian', name: 'Obsidian', icon: '🖤', rarity: 'jarang', fact: 'Batu ini terbuat dari lava gunung berapi yang mendingin super cepat!' },
      { id: 'pyrite', name: 'Pirit (Emas Palsu)', icon: '🟨', rarity: 'biasa', fact: 'Hati-hati ketipu! Ini sering disebut Emas Palsu karena kilaunya mirip emas!' }
    ]
  },
  {
    id: 'au', name: 'Australia', x: 82, y: 74, icon: '🌈',
    ground: '#d97a41', dirt: '#b05b2a',
    items: [
      { id: 'opal', name: 'Opal Pelangi', icon: '🌈', rarity: 'langka', fact: 'Lihat kilaunya! Batu ajaib ini menyimpan warna pelangi di dalamnya.' },
      { id: 'dinoegg', name: 'Telur Dinosaurus', icon: '🥚', rarity: 'langka', fact: 'Pelan-pelan pakai kuas ya! Ini telur dinosaurus yang sudah membatu.' }
    ]
  }
];

const ALL_ITEMS = ZONES.flatMap(z => z.items);
const collected = new Set();

let scene = 'map';
let lastZone = ZONES.find(z => z.id === 'as');
let currentZone = null;
let currentItem = null;
let phase = 'detect';
let activeTool = 'detector';

let pointer = { x: 240, y: 135, down: false };
let target = { x: 240, y: 145 };
let lastBeep = 0;

let rockHits = 0;
const MAX_ROCK_HITS = 4;
let shake = 0;

let flight = {
  fromX: 0, fromY: 0, toX: 0, toY: 0, ctrlX: 0, ctrlY: 0,
  progress: 0, destZone: null, clouds: []
};

const dirtCanvas = document.createElement('canvas');
dirtCanvas.width = 160;
dirtCanvas.height = 160;
const dirtCtx = dirtCanvas.getContext('2d');
let cleanRatio = 0;
let lensProgress = 0;
let particles = [];

const mapPins = document.getElementById('map-pins');
const toolbar = document.getElementById('toolbar');
const btnHome = document.getElementById('btn-home');
const btnSound = document.getElementById('btn-sound');
const btnMuseum = document.getElementById('btn-museum');
const badgeNew = document.getElementById('badge-new');
const banner = document.getElementById('banner');
const modalReward = document.getElementById('modal-reward');
const modalMuseum = document.getElementById('modal-museum');

function renderPins() {
  mapPins.innerHTML = '';
  ZONES.forEach(z => {
    const pin = document.createElement('button');
    pin.className = 'pin' + (lastZone && lastZone.id === z.id ? ' current' : '');
    pin.style.left = z.x + '%';
    pin.style.top = z.y + '%';
    const stars = z.items.map(it => collected.has(it.id) ? '⭐' : '⚫').join('');
    pin.innerHTML = `<span class="pin-icon">${z.icon}</span><span class="pin-stars">${stars}</span>`;
    pin.onclick = () => startFlight(z);
    mapPins.appendChild(pin);
  });
}

function setTool(t) {
  activeTool = t;
  document.querySelectorAll('.tool-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.tool === t);
  });
}

function updateHints() {
  document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('hint'));
  const mapTool = { detect: 'detector', hammer: 'hammer', brush: 'brush', lens: 'lens' }[phase];
  if (mapTool) {
    const btn = document.querySelector(`.tool-btn[data-tool="${mapTool}"]`);
    if (btn) btn.classList.add('hint');
  }
}

function startFlight(destZone) {
  if (lastZone && lastZone.id === destZone.id) {
    startZone(destZone);
    return;
  }
  scene = 'fly';
  flight.fromX = (lastZone.x / 100) * canvas.width;
  flight.fromY = (lastZone.y / 100) * canvas.height;
  flight.toX = (destZone.x / 100) * canvas.width;
  flight.toY = (destZone.y / 100) * canvas.height;
  flight.ctrlX = (flight.fromX + flight.toX) / 2;
  flight.ctrlY = Math.min(flight.fromY, flight.toY) - 55;
  flight.progress = 0;
  flight.destZone = destZone;
  flight.clouds = [];

  mapPins.classList.add('hidden');
  banner.textContent = `TERBANG KE ${destZone.name.toUpperCase()}...`;
  playPlaneSound();
}

function startZone(zone) {
  lastZone = zone;
  currentZone = zone;
  const uncol = zone.items.filter(it => !collected.has(it.id));
  currentItem = uncol.length ? uncol[0] : zone.items[Math.floor(Math.random() * zone.items.length)];

  scene = 'dig';
  phase = 'detect';
  setTool('detector');
  updateHints();

  target.x = 120 + Math.random() * 240;
  target.y = 95 + Math.random() * 90;
  rockHits = 0;
  lensProgress = 0;
  cleanRatio = 0;
  particles = [];

  dirtCtx.clearRect(0, 0, 160, 160);
  dirtCtx.fillStyle = '#8d6e63';
  dirtCtx.beginPath();
  dirtCtx.arc(80, 80, 62, 0, Math.PI * 2);
  dirtCtx.fill();
  dirtCtx.fillStyle = '#6d4c41';
  for (let i = 0; i < 60; i++) {
    dirtCtx.fillRect(25 + Math.random() * 110, 25 + Math.random() * 110, 6, 6);
  }

  mapPins.classList.add('hidden');
  toolbar.classList.remove('hidden');
  btnHome.classList.remove('hidden');
  banner.textContent = `${zone.name.toUpperCase()} • CARI DENGAN DETEKTOR`;
}

function goMap() {
  scene = 'map';
  mapPins.classList.remove('hidden');
  toolbar.classList.add('hidden');
  btnHome.classList.add('hidden');
  banner.textContent = 'PETA DUNIA • PILIH LOKASI';
  renderPins();
}

btnHome.onclick = goMap;
btnSound.onclick = () => {
  soundOn = !soundOn;
  btnSound.textContent = soundOn ? '🔊' : '🔇';
};

document.querySelectorAll('.tool-btn').forEach(btn => {
  btn.onclick = () => {
    setTool(btn.dataset.tool);
    beep(500, 0.05);
  };
});

btnMuseum.onclick = () => {
  badgeNew.classList.add('hidden');
  const grid = document.getElementById('museum-grid');
  grid.innerHTML = '';
  ALL_ITEMS.forEach(it => {
    const unlocked = collected.has(it.id);
    const div = document.createElement('div');
    div.className = 'slot ' + (unlocked ? '' : 'locked');
    div.innerHTML = `<span class="slot-icon">${it.icon}</span><div>${unlocked ? it.name : '???'}</div>`;
    if (unlocked) div.onclick = () => speak(it.name + '. ' + it.fact);
    grid.appendChild(div);
  });
  modalMuseum.classList.remove('hidden');
};
document.getElementById('btn-mus-close').onclick = () => modalMuseum.classList.add('hidden');

document.getElementById('btn-rew-ok').onclick = () => {
  modalReward.classList.add('hidden');
  goMap();
};

function showReward() {
  collected.add(currentItem.id);
  badgeNew.classList.remove('hidden');
  const r = document.getElementById('rew-rarity');
  r.textContent = currentItem.rarity.toUpperCase();
  r.className = 'rarity r-' + currentItem.rarity;
  document.getElementById('rew-icon').textContent = currentItem.icon;
  document.getElementById('rew-name').textContent = currentItem.name.toUpperCase();
  document.getElementById('rew-fact').textContent = currentItem.fact;
  modalReward.classList.remove('hidden');
  beep(523, 0.1); setTimeout(() => beep(659, 0.1), 100); setTimeout(() => beep(784, 0.2), 200);
  speak(`${currentItem.name}! ${currentItem.fact}`);
}

function spawnParticles(x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 4,
      vy: (Math.random() - 0.8) * 4,
      life: 25 + Math.random() * 15,
      color,
      size: 3 + Math.random() * 3
    });
  }
}

function getPos(e) {
  const rect = canvas.getBoundingClientRect();
  const cx = (e.touches ? e.touches[0].clientX : e.clientX);
  const cy = (e.touches ? e.touches[0].clientY : e.clientY);
  return {
    x: ((cx - rect.left) / rect.width) * canvas.width,
    y: ((cy - rect.top) / rect.height) * canvas.height
  };
}

function handleMove(e) {
  const p = getPos(e);
  pointer.x = p.x;
  pointer.y = p.y;

  if (scene === 'dig' && phase === 'brush' && activeTool === 'brush' && pointer.down) {
    const lx = pointer.x - (240 - 80);
    const ly = pointer.y - (140 - 80);
    dirtCtx.globalCompositeOperation = 'destination-out';
    dirtCtx.beginPath();
    dirtCtx.arc(lx, ly, 16, 0, Math.PI * 2);
    dirtCtx.fill();
    dirtCtx.globalCompositeOperation = 'source-over';

    if (Math.random() < 0.35) {
      spawnParticles(pointer.x, pointer.y, '#bcaaa4', 2);
      beep(200 + Math.random() * 80, 0.03, 'triangle', 0.04);
    }

    const img = dirtCtx.getImageData(0, 0, 160, 160).data;
    let solid = 0;
    for (let i = 3; i < img.length; i += 16) {
      if (img[i] > 100) solid++;
    }
    cleanRatio = 1 - (solid / 1000);
    if (cleanRatio > 0.78) {
      dirtCtx.clearRect(0, 0, 160, 160);
      phase = 'lens';
      setTool('lens');
      updateHints();
      banner.textContent = 'PERIKSA DENGAN KACA PEMBESAR!';
      beep(880, 0.15);
    }
  }
}

function handleDown(e) {
  const p = getPos(e);
  pointer.x = p.x;
  pointer.y = p.y;
  pointer.down = true;
  if (audioCtx.state === 'suspended') audioCtx.resume();

  if (scene !== 'dig') return;

  if (phase === 'detect' && activeTool === 'detector') {
    const d = Math.hypot(pointer.x - target.x, pointer.y - target.y);
    if (d < 42) {
      phase = 'hammer';
      setTool('hammer');
      updateHints();
      banner.textContent = 'PECAHKAN BATU DENGAN PALU!';
      spawnParticles(target.x, target.y, '#ffeb3b', 14);
      beep(900, 0.18);
    }
  } else if (phase === 'hammer' && activeTool === 'hammer') {
    const d = Math.hypot(pointer.x - 240, pointer.y - 140);
    if (d < 70) {
      rockHits++;
      shake = 6;
      beep(150 + rockHits * 40, 0.08, 'square');
      spawnParticles(240, 140, '#9e9e9e', 10);
      if (rockHits >= MAX_ROCK_HITS) {
        phase = 'brush';
        setTool('brush');
        updateHints();
        banner.textContent = 'GOSOK DEBU DENGAN KUAS!';
        spawnParticles(240, 140, '#ffd54f', 18);
        beep(700, 0.15);
      }
    }
  }
}

function handleUp() { pointer.down = false; }

canvas.addEventListener('pointerdown', handleDown);
canvas.addEventListener('pointermove', handleMove);
window.addEventListener('pointerup', handleUp);

function drawWorldMap(t) {
  ctx.fillStyle = '#4fc3f7';
  ctx.fillRect(0, 0, 480, 270);
  ctx.fillStyle = '#81d4fa';
  for (let i = 0; i < 18; i++) {
    const wx = ((i * 57 + t * 8) % 480);
    const wy = (i * 31) % 240 + 15;
    ctx.fillRect(wx, wy, 14, 3);
  }
  ctx.fillStyle = '#81c784';
  ctx.fillRect(55, 65, 95, 55); ctx.fillRect(75, 120, 50, 25);
  ctx.fillStyle = '#c87d55'; ctx.fillRect(75, 85, 55, 30);
  ctx.fillStyle = '#66bb6a'; ctx.fillRect(125, 150, 50, 65); ctx.fillRect(135, 215, 25, 20);
  ctx.fillStyle = '#81c784'; ctx.fillRect(225, 65, 55, 38);
  ctx.fillStyle = '#e0be78'; ctx.fillRect(225, 110, 75, 75); ctx.fillRect(245, 185, 35, 25);
  ctx.fillStyle = '#7cb342'; ctx.fillRect(285, 60, 125, 70);
  ctx.fillRect(335, 138, 30, 10); ctx.fillRect(365, 142, 22, 8);
  ctx.fillStyle = '#d97a41'; ctx.fillRect(365, 175, 60, 40);
}

function getQuadPoint(p0, p1, p2, u) {
  const inv = 1 - u;
  return inv * inv * p0 + 2 * inv * u * p1 + u * u * p2;
}

function drawPixelPlane(x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(-10, 12, 20, 4);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-10, -3, 18, 6);
  ctx.fillStyle = '#e53935';
  ctx.fillRect(8, -2, 4, 4);
  ctx.fillStyle = '#ffc107';
  ctx.fillRect(-2, -11, 6, 22);
  ctx.fillStyle = '#e53935';
  ctx.fillRect(-12, -7, 4, 14);
  ctx.fillStyle = '#29b6f6';
  ctx.fillRect(2, -2, 4, 4);
  ctx.restore();
}

function drawFlightScene(t) {
  drawWorldMap(t);
  ctx.strokeStyle = '#fff8e1';
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(flight.fromX, flight.fromY);
  ctx.quadraticCurveTo(flight.ctrlX, flight.ctrlY, flight.toX, flight.toY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#ff9800';
  ctx.fillRect(flight.fromX - 4, flight.fromY - 4, 8, 8);
  ctx.fillStyle = '#4caf50';
  ctx.fillRect(flight.toX - 5, flight.toY - 5, 10, 10);

  flight.progress += 0.011;
  const u = Math.min(1, flight.progress);
  const px = getQuadPoint(flight.fromX, flight.ctrlX, flight.toX, u);
  const py = getQuadPoint(flight.fromY, flight.ctrlY, flight.toY, u);
  const uNext = Math.min(1, u + 0.02);
  const nx = getQuadPoint(flight.fromX, flight.ctrlX, flight.toX, uNext);
  const ny = getQuadPoint(flight.fromY, flight.ctrlY, flight.toY, uNext);
  const angle = Math.atan2(ny - py, nx - px);

  if (Math.random() < 0.45) {
    flight.clouds.push({ x: px, y: py, size: 5, life: 22 });
  }
  flight.clouds.forEach((c, i) => {
    c.life--;
    ctx.fillStyle = `rgba(255,255,255,${c.life / 22})`;
    ctx.fillRect(c.x - c.size / 2, c.y - c.size / 2, c.size, c.size);
    if (c.life <= 0) flight.clouds.splice(i, 1);
  });

  drawPixelPlane(px, py, angle);

  if (flight.progress >= 1.05) {
    startZone(flight.destZone);
  }
}

function drawCharacter(x, y, t, happy = false) {
  const bob = happy ? -Math.abs(Math.sin(t * 10)) * 8 : Math.sin(t * 5) * 2;
  const yy = y + bob;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(x - 10, y + 18, 20, 5);
  ctx.fillStyle = '#4e342e';
  ctx.fillRect(x - 8, yy + 12, 6, 6);
  ctx.fillRect(x + 2, yy + 12, 6, 6);
  ctx.fillStyle = '#ff9800';
  ctx.fillRect(x - 9, yy, 18, 12);
  ctx.fillStyle = '#ffcc80';
  ctx.fillRect(x - 8, yy - 12, 16, 12);
  ctx.fillStyle = '#3e2723';
  ctx.fillRect(x - 5, yy - 8, 3, 3);
  ctx.fillRect(x + 2, yy - 8, 3, 3);
  ctx.fillStyle = '#ffeb3b';
  ctx.fillRect(x - 10, yy - 18, 20, 7);
  ctx.fillRect(x - 12, yy - 12, 24, 3);
  ctx.fillStyle = '#fffde7';
  ctx.fillRect(x - 2, yy - 17, 5, 4);
}

function drawDigScene(t) {
  ctx.fillStyle = currentZone.ground;
  ctx.fillRect(0, 0, 480, 270);
  ctx.fillStyle = currentZone.dirt;
  for (let i = 0; i < 30; i++) {
    ctx.fillRect((i * 73) % 470, (i * 41) % 260, 8, 6);
  }

  if (phase === 'detect') {
    const d = Math.hypot(pointer.x - target.x, pointer.y - target.y);
    const interval = Math.max(120, d * 3.5);
    if (d < 160 && performance.now() - lastBeep > interval && activeTool === 'detector') {
      beep(d < 42 ? 980 : d < 90 ? 660 : 420, 0.05, 'sine', 0.06);
      lastBeep = performance.now();
    }

    if (d < 48) {
      ctx.fillStyle = `rgba(255, 235, 59, ${0.4 + Math.sin(t * 12) * 0.25})`;
      ctx.beginPath(); ctx.arc(target.x, target.y, 26, 0, Math.PI * 2); ctx.fill();
    }

    drawCharacter(Math.max(40, pointer.x - 30), Math.max(70, pointer.y), t);

    if (activeTool === 'detector') {
      const col = d < 42 ? '#4caf50' : d < 90 ? '#ffc107' : '#29b6f6';
      ctx.strokeStyle = col;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(pointer.x, pointer.y, 18 + Math.sin(t * 10) * 3, 0, Math.PI * 2); ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#5d4037';
    ctx.beginPath(); ctx.arc(240, 140, 82, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#795548';
    ctx.beginPath(); ctx.arc(240, 140, 72, 0, Math.PI * 2); ctx.fill();

    ctx.font = '72px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(currentItem.icon, 240, 142);

    if (phase === 'hammer') {
      ctx.fillStyle = '#9e9e9e';
      ctx.beginPath(); ctx.arc(240, 140, 56, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#757575';
      ctx.fillRect(210, 110, 20, 20); ctx.fillRect(245, 145, 22, 18);
      ctx.strokeStyle = '#212121';
      ctx.lineWidth = 4;
      for (let i = 0; i < rockHits; i++) {
        ctx.beginPath();
        ctx.moveTo(240, 140);
        ctx.lineTo(240 + Math.cos(i * 1.6) * 48, 140 + Math.sin(i * 1.6) * 48);
        ctx.stroke();
      }
    } else if (phase === 'brush') {
      ctx.drawImage(dirtCanvas, 240 - 80, 140 - 80);
    } else if (phase === 'lens') {
      ctx.fillStyle = `rgba(255, 235, 59, ${0.5 + Math.sin(t * 10) * 0.3})`;
      ctx.beginPath(); ctx.arc(240 - 38, 110, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(240 + 40, 165, 6, 0, Math.PI * 2); ctx.fill();

      if (activeTool === 'lens') {
        const d = Math.hypot(pointer.x - 240, pointer.y - 140);
        if (d < 55) {
          lensProgress += 0.022;
          if (lensProgress >= 1) {
            phase = 'done';
            showReward();
          }
        } else {
          lensProgress = Math.max(0, lensProgress - 0.01);
        }

        ctx.strokeStyle = '#3e2723';
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(pointer.x, pointer.y, 34, 0, Math.PI * 2); ctx.stroke();

        if (lensProgress > 0) {
          ctx.strokeStyle = '#4caf50';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(pointer.x, pointer.y, 38, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lensProgress);
          ctx.stroke();
        }
      }
    }

    drawCharacter(78, 170, t, phase === 'done');
  }

  particles.forEach((p, i) => {
    p.x += p.vx; p.y += p.vy; p.vy += 0.15; p.life--;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
    if (p.life <= 0) particles.splice(i, 1);
  });
}

function loop(ts) {
  const t = ts / 1000;
  ctx.save();
  if (shake > 0) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    shake *= 0.8;
  }

  if (scene === 'map') drawWorldMap(t);
  else if (scene === 'fly') drawFlightScene(t);
  else drawDigScene(t);

  ctx.restore();
  requestAnimationFrame(loop);
}

renderPins();
requestAnimationFrame(loop);
