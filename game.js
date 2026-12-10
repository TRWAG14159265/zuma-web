/* Zuma Temple Web Edition — Smooth Spline Tracks, Gap Pull-Back Chains, Power-Ups & iPhone Touch */

(() => {
  const WORLD_W = 400;
  const WORLD_H = 540;
  const R = 14.5;
  const D = R * 2;
  const SHOT_SPEED = 780;
  const STORAGE_BEST = 'zuma_temple_best_v1';

  // 6 Vibrant Aztec Gemstone Marbles
  const COLORS = [
    { name: 'ruby',    main: '#ff2e55', light: '#ffb3c1', dark: '#8c0d28', glow: 'rgba(255,46,85,0.6)' },
    { name: 'azure',   main: '#0ea5e9', light: '#bae6fd', dark: '#0c4a6e', glow: 'rgba(14,165,233,0.6)' },
    { name: 'jade',    main: '#10d978', light: '#a7f3d0', dark: '#065f3b', glow: 'rgba(16,217,120,0.6)' },
    { name: 'amber',   main: '#ffd000', light: '#fef08a', dark: '#946200', glow: 'rgba(255,208,0,0.6)' },
    { name: 'amethyst',main: '#b44cff', light: '#e9d5ff', dark: '#521088', glow: 'rgba(180,76,255,0.6)' },
    { name: 'coral',   main: '#ff7b1c', light: '#fed7aa', dark: '#8f2e00', glow: 'rgba(255,123,28,0.6)' }
  ];

  // 3 Handcrafted Temple Tracks (control points for Catmull-Rom splines, verified frog clearance)
  const TRACK_DEFS = [
    {
      name: '太陽神殿螺旋',
      frog: { x: 200, y: 278 },
      points: [
        [24, -18], [32, 120], [34, 340], [42, 470],
        [120, 506], [260, 506], [358, 470], [366, 330],
        [364, 150], [348, 54], [250, 34], [130, 38],
        [82, 88], [80, 260], [86, 412], [160, 448],
        [266, 444], [316, 392], [316, 230], [308, 128],
        [244, 102], [186, 108]
      ]
    },
    {
      name: '羽蛇神波浪',
      frog: { x: 200, y: 452 },
      points: [
        [-16, 48], [100, 48], [260, 50], [352, 62],
        [362, 104], [344, 136], [240, 140], [110, 142],
        [44, 154], [38, 194], [54, 224], [150, 230],
        [280, 232], [354, 246], [360, 286], [340, 318],
        [230, 322], [110, 326], [52, 348], [58, 418]
      ]
    },
    {
      name: '雙翼黃金迷宮',
      frog: { x: 200, y: 266 },
      points: [
        [374, -18], [364, 140], [358, 380], [336, 486],
        [220, 506], [88, 492], [36, 420], [34, 230],
        [42, 74], [128, 36], [268, 38], [314, 96],
        [308, 280], [298, 404], [218, 434], [114, 416],
        [92, 330], [92, 168], [136, 110], [218, 114]
      ]
    }
  ];

  // Uniform arc-length Catmull-Rom spline builder
  function buildTrack(def) {
    const pts = def.points;
    const raw = [];
    const segSteps = 28;

    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];

      for (let s = 0; s < segSteps; s++) {
        const t = s / segSteps;
        const t2 = t * t;
        const t3 = t2 * t;
        const x = 0.5 * (
          2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3
        );
        const y = 0.5 * (
          2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3
        );
        raw.push({ x, y });
      }
    }
    raw.push({ x: pts[pts.length - 1][0], y: pts[pts.length - 1][1] });

    // Resample uniformly every 1.0 logical pixel
    const samples = [{ x: raw[0].x, y: raw[0].y, angle: 0 }];
    let accum = 0;
    for (let i = 1; i < raw.length; i++) {
      const prev = raw[i - 1];
      const cur = raw[i];
      const segLen = Math.hypot(cur.x - prev.x, cur.y - prev.y);
      if (segLen < 0.0001) continue;
      let d = 1.0 - accum;
      while (d <= segLen) {
        const u = d / segLen;
        samples.push({
          x: prev.x + (cur.x - prev.x) * u,
          y: prev.y + (cur.y - prev.y) * u,
          angle: Math.atan2(cur.y - prev.y, cur.x - prev.x)
        });
        d += 1.0;
      }
      accum = segLen - (d - 1.0);
    }

    // Smooth tangents
    for (let i = 0; i < samples.length; i++) {
      const a = samples[Math.max(0, i - 3)];
      const b = samples[Math.min(samples.length - 1, i + 3)];
      samples[i].angle = Math.atan2(b.y - a.y, b.x - a.x);
    }

    return {
      name: def.name,
      frog: def.frog,
      samples,
      length: samples.length - 1
    };
  }

  function sampleTrack(track, dist) {
    const clamped = Math.max(0, Math.min(track.length, dist));
    const idx = Math.floor(clamped);
    const frac = clamped - idx;
    const a = track.samples[idx];
    const b = track.samples[Math.min(track.length, idx + 1)];
    return {
      x: a.x + (b.x - a.x) * frac,
      y: a.y + (b.y - a.y) * frac,
      angle: a.angle
    };
  }

  // DOM
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const boardFrame = document.getElementById('boardFrame');
  const calloutLayer = document.getElementById('calloutLayer');

  const scoreVal = document.getElementById('scoreVal');
  const stageVal = document.getElementById('stageVal');
  const bestVal = document.getElementById('bestVal');
  const zumaFill = document.getElementById('zumaFill');
  const zumaText = document.getElementById('zumaText');
  const tipText = document.getElementById('tipText');

  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlayDesc = document.getElementById('overlayDesc');
  const resultBox = document.getElementById('resultBox');
  const resScore = document.getElementById('resScore');
  const resChain = document.getElementById('resChain');
  const resStage = document.getElementById('resStage');

  const btnPlay = document.getElementById('btnPlay');
  const btnMusic = document.getElementById('btnMusic');
  const btnSound = document.getElementById('btnSound');
  const btnRestart = document.getElementById('btnRestart');
  const btnSwap = document.getElementById('btnSwap');

  const audio = new window.ZumaAudio();

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = Math.max(200, Math.round(rect.width * dpr));
    const h = Math.max(270, Math.round(rect.height * dpr));
    canvas.width = w;
    canvas.height = h;
    ctx.setTransform(w / WORLD_W, 0, 0, h / WORLD_H, 0, 0);
  }

  // Game State
  let state = 'idle'; // 'idle' | 'playing' | 'gameover'
  let stage = 1;
  let track = buildTrack(TRACK_DEFS[0]);
  let colorCount = 4;
  let baseSpeed = 42; // px per sec

  let score = 0;
  let stageScore = 0;
  let zumaTarget = 1800;
  let zumaFull = false;
  let bestScore = Number(localStorage.getItem(STORAGE_BEST) || 0);
  let maxChain = 1;

  let chain = []; // sorted ascending by dist: { id, dist, color, power, popScale, chainLevel }
  let nextMarbleId = 1;
  let introRollTimer = 0;
  let reverseTimer = 0;
  let slowTimer = 0;
  let pendingSpawnColors = [];

  let frogAngle = -Math.PI / 2;
  let frogRecoil = 0;
  let curColor = 0;
  let nextColor = 1;
  let isAiming = false;
  let activeShots = []; // { x, y, vx, vy, color }

  // Bonus Coin
  let bonusCoin = null; // { x, y, timer }
  let coinSpawnTimer = 14;

  // VFX
  let particles = [];
  let rings = [];
  let popups = [];
  let clock = 0;

  function syncAudioButtons() {
    btnMusic.classList.toggle('active', audio.musicEnabled);
    btnMusic.classList.toggle('muted', !audio.musicEnabled);
    btnSound.textContent = audio.sfxEnabled ? '🔊' : '🔇';
    btnSound.classList.toggle('active', audio.sfxEnabled);
    btnSound.classList.toggle('muted', !audio.sfxEnabled);
  }

  function updateHUD() {
    scoreVal.textContent = score.toLocaleString();
    stageVal.textContent = stage;
    if (score > bestScore) {
      bestScore = score;
      try { localStorage.setItem(STORAGE_BEST, String(bestScore)); } catch (_) {}
    }
    bestVal.textContent = bestScore.toLocaleString();

    const pct = Math.min(100, Math.round((stageScore / zumaTarget) * 100));
    zumaFill.style.width = `${pct}%`;
    zumaFill.classList.toggle('full', zumaFull);
    zumaText.textContent = zumaFull ? 'ZUMA! 清場!' : `ZUMA ${pct}%`;
  }

  function showCallout(text, color = '#fde047') {
    const el = document.createElement('div');
    el.className = 'callout';
    el.textContent = text;
    el.style.color = color;
    calloutLayer.appendChild(el);
    setTimeout(() => el.remove(), 1020);
  }

  function triggerShake() {
    boardFrame.classList.remove('shake');
    void boardFrame.offsetWidth;
    boardFrame.classList.add('shake');
    setTimeout(() => boardFrame.classList.remove('shake'), 100);
  }

  function getActiveColorPool() {
    const set = new Set();
    for (const m of chain) set.add(m.color);
    if (set.size > 0) return Array.from(set);
    return Array.from({ length: colorCount }, (_, i) => i);
  }

  function pickChainColor() {
    // Classic Zuma clumpiness: 48% chance to repeat previous marble color for fun runs
    if (chain.length > 0 && Math.random() < 0.48) {
      return chain[0].color;
    }
    return Math.floor(Math.random() * colorCount);
  }

  function makeMarble(dist, color) {
    let power = null;
    if (Math.random() < 0.085) {
      const r = Math.random();
      power = r < 0.42 ? 'bomb' : r < 0.72 ? 'reverse' : 'slow';
    }
    return {
      id: nextMarbleId++,
      dist,
      color,
      power,
      popScale: 1,
      chainLevel: 0
    };
  }

  function pickShooterColor() {
    const pool = getActiveColorPool();
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function loadStage(stageNum) {
    stage = stageNum;
    const def = TRACK_DEFS[(stage - 1) % TRACK_DEFS.length];
    track = buildTrack(def);
    colorCount = Math.min(COLORS.length, 4 + Math.floor((stage - 1) / 2));
    baseSpeed = 38 + Math.min(34, (stage - 1) * 6.5);
    stageScore = 0;
    zumaTarget = 1600 + (stage - 1) * 700;
    zumaFull = false;

    chain = [];
    activeShots = [];
    reverseTimer = 0;
    slowTimer = 0;
    bonusCoin = null;
    coinSpawnTimer = 11;
    introRollTimer = 2.0; // rapid initial roll-in

    // Seed initial lead marble at entrance
    chain.push(makeMarble(0, Math.floor(Math.random() * colorCount)));
    curColor = Math.floor(Math.random() * colorCount);
    nextColor = Math.floor(Math.random() * colorCount);

    boardFrame.classList.remove('danger-glow');
    updateHUD();
    showCallout(`第 ${stage} 關・${track.name}`, '#fde047');
  }

  function startGame() {
    audio.unlock();
    score = 0;
    maxChain = 1;
    particles = [];
    rings = [];
    popups = [];
    state = 'playing';
    overlay.classList.remove('visible');
    loadStage(1);
    audio.setMood('chill');
  }

  function triggerGameOver() {
    state = 'gameover';
    activeShots = [];
    boardFrame.classList.remove('danger-glow');
    audio.setMood('none');
    audio.gameOver();
    updateHUD();

    overlayTitle.textContent = '被黃金骷髏吞噬了！';
    overlayDesc.textContent = '彩球已經滾進神殿終點，再挑戰一次更高連鎖吧！';
    resScore.textContent = score.toLocaleString();
    resChain.textContent = `x${maxChain}`;
    resStage.textContent = `LV.${stage}`;
    resultBox.classList.remove('hidden');
    btnPlay.textContent = '再次挑戰';
    overlay.classList.add('visible');
  }

  function swapFrogColors() {
    if (state !== 'playing') return;
    [curColor, nextColor] = [nextColor, curColor];
    audio.swap();
  }

  function shootMarble() {
    if (state !== 'playing') return;
    // Limit simultaneous shots to 2 for snappy feel
    if (activeShots.length >= 2) return;

    const fx = track.frog.x;
    const fy = track.frog.y;
    const startDist = 26;
    activeShots.push({
      x: fx + Math.cos(frogAngle) * startDist,
      y: fy + Math.sin(frogAngle) * startDist,
      vx: Math.cos(frogAngle) * SHOT_SPEED,
      vy: Math.sin(frogAngle) * SHOT_SPEED,
      color: curColor
    });
    frogRecoil = 1;
    audio.shoot();

    curColor = nextColor;
    nextColor = pickShooterColor();
  }

  function spawnPopFX(x, y, colorIdx, big = false) {
    const col = COLORS[colorIdx]?.main || '#fde047';
    const light = COLORS[colorIdx]?.light || '#ffffff';
    const cnt = big ? 18 : 8;
    for (let i = 0; i < cnt; i++) {
      const a = (Math.PI * 2 * i) / cnt + Math.random() * 0.5;
      const spd = (big ? 90 : 60) + Math.random() * (big ? 190 : 130);
      particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: (big ? 4 : 2.5) + Math.random() * 3.5,
        color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? light : col,
        life: 1
      });
    }
    rings.push({
      x, y,
      r: R * 0.4,
      maxR: big ? 84 : R * 2.1,
      color: big ? '#fde047' : light,
      life: 1
    });
  }

  function addScore(pts, x, y, labelColor = '#fde047') {
    score += pts;
    stageScore += pts;
    if (!zumaFull && stageScore >= zumaTarget) {
      zumaFull = true;
      showCallout('✨ ZUMA! 停止出球・清空全場！', '#34d399');
    }
    popups.push({
      x: Math.max(40, Math.min(WORLD_W - 40, x)),
      y: Math.max(36, Math.min(WORLD_H - 36, y)),
      text: `+${pts}`,
      color: labelColor,
      life: 1
    });
    updateHUD();
  }

  function triggerPowerUp(power, x, y) {
    if (power === 'bomb') {
      audio.bomb();
      triggerShake();
      spawnPopFX(x, y, 3, true);
      showCallout('💣 炸彈爆破！', '#fb923c');
      const blasted = [];
      for (let i = chain.length - 1; i >= 0; i--) {
        const p = sampleTrack(track, chain[i].dist);
        if (Math.hypot(p.x - x, p.y - y) <= 82) {
          blasted.push({ idx: i, p, m: chain[i] });
        }
      }
      for (const b of blasted) {
        spawnPopFX(b.p.x, b.p.y, b.m.color, false);
        chain.splice(b.idx, 1);
      }
      if (blasted.length > 0) {
        addScore(blasted.length * 80, x, y, '#fb923c');
      }
    } else if (power === 'reverse') {
      reverseTimer = 1.65;
      audio.reverse();
      showCallout('⏪ 球鏈倒車！', '#67e8f9');
    } else if (power === 'slow') {
      slowTimer = 5.0;
      audio.slow();
      showCallout('❄️ 緩速魔法！', '#bae6fd');
    }
  }

  function resolveMatchAt(idx, chainNum = 1) {
    if (idx < 0 || idx >= chain.length) return false;
    const targetColor = chain[idx].color;

    // Expand left and right across contiguous (touching) same-color marbles
    let left = idx;
    while (
      left > 0 &&
      chain[left - 1].color === targetColor &&
      chain[left].dist - chain[left - 1].dist <= D + 3.5
    ) {
      left--;
    }

    let right = idx;
    while (
      right < chain.length - 1 &&
      chain[right + 1].color === targetColor &&
      chain[right + 1].dist - chain[right].dist <= D + 3.5
    ) {
      right++;
    }

    const count = right - left + 1;
    if (count < 3) return false;

    if (chainNum > maxChain) maxChain = chainNum;

    // Collect positions & powers before removing
    let sumX = 0;
    let sumY = 0;
    const powersToFire = [];
    for (let k = left; k <= right; k++) {
      const m = chain[k];
      const pos = sampleTrack(track, m.dist);
      sumX += pos.x;
      sumY += pos.y;
      spawnPopFX(pos.x, pos.y, m.color, false);
      if (m.power) powersToFire.push({ power: m.power, x: pos.x, y: pos.y });
    }

    // Remove matched marbles
    chain.splice(left, count);

    // Mark the facing marble on the front side with chainLevel so if pull-back completes, it escalates combo!
    if (left > 0 && left < chain.length && chain[left - 1].color === chain[left].color) {
      chain[left].chainLevel = chainNum;
    }

    audio.match(chainNum);
    const cx = sumX / count;
    const cy = sumY / count;
    const pts = Math.round((count * 100 + Math.max(0, count - 3) * 60) * chainNum);
    addScore(pts, cx, cy, chainNum >= 2 ? '#fde047' : '#67e8f9');

    if (chainNum >= 2) {
      triggerShake();
      showCallout(`🔥 CHAIN ×${chainNum}！`, chainNum >= 3 ? '#f472b6' : '#fde047');
    }

    // Execute triggered power-ups
    for (const pf of powersToFire) {
      triggerPowerUp(pf.power, pf.x, pf.y);
    }

    // Refresh shooter colors if a color was completely eliminated
    const pool = getActiveColorPool();
    if (chain.length > 0) {
      if (!pool.includes(curColor)) curColor = pickShooterColor();
      if (!pool.includes(nextColor)) nextColor = pickShooterColor();
    }

    return true;
  }

  function insertShotMarble(shot, hitIdx) {
    const hitMarble = chain[hitIdx];
    const hitPos = sampleTrack(track, hitMarble.dist);
    const tx = Math.cos(hitPos.angle);
    const ty = Math.sin(hitPos.angle);
    const vx = shot.x - hitPos.x;
    const vy = shot.y - hitPos.y;
    const dot = vx * tx + vy * ty;

    let insertIdx;
    let newDist;
    if (dot >= 0) {
      insertIdx = hitIdx + 1;
      newDist = hitMarble.dist + D * 0.52;
    } else {
      insertIdx = hitIdx;
      newDist = Math.max(0, hitMarble.dist - D * 0.52);
    }

    const inserted = {
      id: nextMarbleId++,
      dist: newDist,
      color: shot.color,
      power: null,
      popScale: 1.25,
      chainLevel: 0
    };

    chain.splice(insertIdx, 0, inserted);

    // Resolve immediate spacing from insertIdx forward
    if (insertIdx > 0 && chain[insertIdx].dist - chain[insertIdx - 1].dist < D) {
      chain[insertIdx].dist = chain[insertIdx - 1].dist + D;
    }
    for (let k = insertIdx; k < chain.length - 1; k++) {
      if (chain[k + 1].dist - chain[k].dist < D) {
        chain[k + 1].dist = chain[k].dist + D;
      }
    }

    audio.clack();
    resolveMatchAt(insertIdx, 1);
  }

  function spawnBonusCoin() {
    // Pick a spot away from the frog and edges
    for (let attempt = 0; attempt < 20; attempt++) {
      const x = 60 + Math.random() * (WORLD_W - 120);
      const y = 70 + Math.random() * (WORLD_H - 140);
      if (Math.hypot(x - track.frog.x, y - track.frog.y) < 75) continue;
      bonusCoin = { x, y, timer: 8.5 };
      return;
    }
  }

  function update(dt) {
    clock += dt;

    if (frogRecoil > 0) frogRecoil = Math.max(0, frogRecoil - dt * 8);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt * 2.1;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      rings[i].life -= dt * 2.5;
      if (rings[i].life <= 0) rings.splice(i, 1);
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      popups[i].y -= 44 * dt;
      popups[i].life -= dt * 1.2;
      if (popups[i].life <= 0) popups.splice(i, 1);
    }

    if (state !== 'playing') return;

    if (introRollTimer > 0) introRollTimer = Math.max(0, introRollTimer - dt);
    if (reverseTimer > 0) reverseTimer = Math.max(0, reverseTimer - dt);
    if (slowTimer > 0) slowTimer = Math.max(0, slowTimer - dt);

    // Bonus coin timer
    if (bonusCoin) {
      bonusCoin.timer -= dt;
      if (bonusCoin.timer <= 0) bonusCoin = null;
    } else {
      coinSpawnTimer -= dt;
      if (coinSpawnTimer <= 0) {
        spawnBonusCoin();
        coinSpawnTimer = 15 + Math.random() * 8;
      }
    }

    // 1. Update marble chain motion
    if (chain.length === 0) {
      if (zumaFull) {
        // STAGE CLEAR!
        audio.stageClear();
        score += 1000;
        updateHUD();
        loadStage(stage + 1);
        return;
      } else {
        chain.push(makeMarble(0, Math.floor(Math.random() * colorCount)));
      }
    }

    const speedMult = introRollTimer > 0 ? 3.2 : slowTimer > 0 ? 0.35 : 1.0;

    if (reverseTimer > 0) {
      // Pull entire chain backward safely
      const revStep = 145 * dt;
      for (const m of chain) {
        m.dist = Math.max(0, m.dist - revStep);
      }
    } else if (!zumaFull) {
      // Advance tail marble & keep spawning behind it
      chain[0].dist += baseSpeed * speedMult * dt;
      while (chain[0].dist >= D) {
        const newM = makeMarble(chain[0].dist - D, pickChainColor());
        chain.unshift(newM);
      }
    } else {
      // After ZUMA bar full, gentle slow forward creep on back-most marble so tension remains
      chain[0].dist += baseSpeed * 0.55 * speedMult * dt;
    }

    // 2. Push contiguous marbles forward so none overlap
    for (let i = 0; i < chain.length - 1; i++) {
      if (chain[i + 1].dist - chain[i].dist < D) {
        chain[i + 1].dist = chain[i].dist + D;
      }
    }

    // 3. Classic Zuma Gap Pull-Back Attraction!
    for (let i = chain.length - 2; i >= 0; i--) {
      const gap = chain[i + 1].dist - chain[i].dist;
      if (gap > D + 0.5 && chain[i].color === chain[i + 1].color) {
        // Find contiguous sub-segment starting at i + 1
        let segEnd = i + 1;
        while (segEnd < chain.length - 1 && chain[segEnd + 1].dist - chain[segEnd].dist <= D + 1.5) {
          segEnd++;
        }
        const pullStep = Math.min(gap - D, 295 * dt);
        for (let k = i + 1; k <= segEnd; k++) {
          chain[k].dist -= pullStep;
        }
        // Check if gap just snapped shut!
        if (chain[i + 1].dist - chain[i].dist <= D + 0.8) {
          chain[i + 1].dist = chain[i].dist + D;
          audio.clack();
          const nextChainLevel = (chain[i + 1].chainLevel || 1) + 1;
          chain[i + 1].chainLevel = 0;
          resolveMatchAt(i, nextChainLevel);
          break; // handle one chain snap cleanly per frame
        }
      }
    }

    // Scale pop recovery
    for (const m of chain) {
      if (m.popScale !== 1) {
        m.popScale += (1 - m.popScale) * Math.min(1, dt * 14);
        if (Math.abs(m.popScale - 1) < 0.01) m.popScale = 1;
      }
    }

    // 4. Update Flying Shots & Detect Collisions
    for (let s = activeShots.length - 1; s >= 0; s--) {
      const shot = activeShots[s];
      const subSteps = 3;
      let removed = false;

      for (let step = 0; step < subSteps && !removed; step++) {
        shot.x += shot.vx * (dt / subSteps);
        shot.y += shot.vy * (dt / subSteps);

        // Bonus Coin hit check
        if (bonusCoin && Math.hypot(shot.x - bonusCoin.x, shot.y - bonusCoin.y) <= R + 16) {
          audio.coin();
          spawnPopFX(bonusCoin.x, bonusCoin.y, 3, true);
          addScore(500, bonusCoin.x, bonusCoin.y, '#fde047');
          showCallout('🪙 黃金寶幣 +500！', '#fde047');
          bonusCoin = null;
        }

        // Check marble chain hit
        let hitIdx = -1;
        let closestD = Infinity;
        for (let i = 0; i < chain.length; i++) {
          const pos = sampleTrack(track, chain[i].dist);
          const d = Math.hypot(shot.x - pos.x, shot.y - pos.y);
          if (d <= D * 0.94 && d < closestD) {
            closestD = d;
            hitIdx = i;
          }
        }

        if (hitIdx !== -1) {
          activeShots.splice(s, 1);
          insertShotMarble(shot, hitIdx);
          removed = true;
          break;
        }

        // Out of bounds
        if (shot.x < -30 || shot.x > WORLD_W + 30 || shot.y < -30 || shot.y > WORLD_H + 30) {
          activeShots.splice(s, 1);
          removed = true;
          break;
        }
      }
    }

    // 5. Golden Skull Danger & Game Over Check
    if (chain.length > 0) {
      const leadDist = chain[chain.length - 1].dist;
      const dangerRatio = leadDist / track.length;

      if (leadDist >= track.length) {
        triggerGameOver();
        return;
      }

      const isDanger = dangerRatio >= 0.76;
      boardFrame.classList.toggle('danger-glow', isDanger);
      audio.setMood(isDanger ? 'urgent' : 'chill');
      tipText.textContent = isDanger
        ? '💀 警戒！彩球快進黃金骷髏嘴了！'
        : slowTimer > 0
          ? '❄️ 緩速魔法生效中！'
          : '點擊青蛙也可換球・拖曳瞄準放開發射';
    }
  }

  /* ==================== Temple, Frog, Skull & Marble Renderer ==================== */

  function drawMarble(x, y, colorIdx, power = null, scale = 1, radius = R) {
    const rad = radius * scale;
    if (rad <= 1) return;
    const style = COLORS[colorIdx] || COLORS[0];

    ctx.save();
    ctx.translate(x, y);

    // Subtle shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.arc(2, 3, rad, 0, Math.PI * 2);
    ctx.fill();

    // Glossy Gemstone Sphere
    const g = ctx.createRadialGradient(-rad * 0.32, -rad * 0.34, rad * 0.08, 0, 0, rad);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.24, style.light);
    g.addColorStop(0.62, style.main);
    g.addColorStop(1, style.dark);

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();

    // Rim highlight
    ctx.strokeStyle = power ? '#fde047' : 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = power ? 2.2 : 1.1;
    ctx.stroke();

    // Aztec inner ring motif
    if (!power) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, rad * 0.56, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Specular shine
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.beginPath();
    ctx.ellipse(-rad * 0.3, -rad * 0.32, rad * 0.26, rad * 0.13, -0.55, 0, Math.PI * 2);
    ctx.fill();

    // Power-up Rune Emblem
    if (power) {
      const pulse = 1 + Math.sin(clock * 10) * 0.12;
      ctx.scale(pulse, pulse);
      ctx.font = `${Math.round(rad * 1.15)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const icon = power === 'bomb' ? '💣' : power === 'reverse' ? '⏪' : '❄️';
      ctx.fillText(icon, 0, 1);
    }

    ctx.restore();
  }

  function drawGoldenSkull(x, y, dangerRatio) {
    const open = dangerRatio > 0.7 ? Math.min(1, (dangerRatio - 0.7) / 0.25) : 0;
    const pulse = open > 0 ? 1 + Math.sin(clock * 12) * 0.08 : 1;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);

    // Dark vortex pit behind skull
    const pit = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
    pit.addColorStop(0, '#000000');
    pit.addColorStop(0.7, open > 0 ? 'rgba(239, 68, 68, 0.7)' : 'rgba(180, 83, 9, 0.45)');
    pit.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = pit;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();

    // Golden Skull plate
    const g = ctx.createRadialGradient(-4, -6, 3, 0, 0, 21);
    g.addColorStop(0, '#fef08a');
    g.addColorStop(0.55, '#eab308');
    g.addColorStop(1, '#854d0e');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#fef9c3';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -2, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing eyes
    ctx.fillStyle = open > 0 ? '#ff2e55' : '#1c1917';
    ctx.beginPath();
    ctx.arc(-6.5, -5, 4.2, 0, Math.PI * 2);
    ctx.arc(6.5, -5, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Jaw / Mouth opens when marbles approach!
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.ellipse(0, 7, 8 + open * 3, 3.5 + open * 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawAztecFrog() {
    const { x, y } = track.frog;
    ctx.save();
    ctx.translate(x, y);

    // Pedestal glowing altar ring
    const altar = ctx.createRadialGradient(0, 0, 12, 0, 0, 40);
    altar.addColorStop(0, 'rgba(251, 191, 36, 0.3)');
    altar.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = altar;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(frogAngle + Math.PI / 2);
    const recoilShift = frogRecoil * 5;
    ctx.translate(0, recoilShift);

    // Stone Frog Body
    const bodyGrad = ctx.createRadialGradient(-6, -6, 4, 0, 2, 30);
    bodyGrad.addColorStop(0, '#fde047');
    bodyGrad.addColorStop(0.45, '#ca8a04');
    bodyGrad.addColorStop(1, '#713f12');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 4, 27, 25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Carved jade crown markings
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(0, 2, 13, 0, Math.PI * 2);
    ctx.fill();

    // Back slot showing NEXT marble color!
    drawMarble(0, 14, nextColor, null, 0.62, R);

    // Big Expressive Frog Eyes
    for (const ex of [-14, 14]) {
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#713f12';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex, -10, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.arc(ex, -12, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Current Loaded Marble in Frog's Mouth (top front)
    drawMarble(0, -23, curColor, null, 0.92, R);

    ctx.restore();
  }

  function render() {
    // Rich Jungle Temple Stone Background
    const bg = ctx.createRadialGradient(track.frog.x, track.frog.y, 20, WORLD_W / 2, WORLD_H / 2, 360);
    bg.addColorStop(0, '#16382d');
    bg.addColorStop(0.55, '#0d221b');
    bg.addColorStop(1, '#07130f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Subtle stone grid carving texture
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 40; x < WORLD_W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_H);
      ctx.stroke();
    }
    for (let y = 40; y < WORLD_H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_W, y);
      ctx.stroke();
    }

    // Carved Stone Track Groove
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer golden bevel border
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.34)';
    ctx.lineWidth = D + 8;
    ctx.beginPath();
    track.samples.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else if (idx % 4 === 0 || idx === track.samples.length - 1) ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();

    // Inner deep stone trough
    ctx.strokeStyle = '#07110e';
    ctx.lineWidth = D + 2;
    ctx.stroke();

    // Center subtle golden runner line
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.16)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 12]);
    ctx.stroke();
    ctx.restore();

    // Golden Skull at Track End
    const endPt = track.samples[track.length];
    const leadRatio = chain.length > 0 ? chain[chain.length - 1].dist / track.length : 0;
    drawGoldenSkull(endPt.x, endPt.y, leadRatio);

    // Aiming Sightline Laser
    if (state === 'playing') {
      const col = COLORS[curColor]?.light || '#fde047';
      ctx.save();
      ctx.strokeStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 8;
      ctx.lineWidth = isAiming ? 2.4 : 1.5;
      ctx.globalAlpha = isAiming ? 0.78 : 0.32;
      ctx.setLineDash([6, 9]);
      ctx.lineDashOffset = -clock * 55;
      ctx.beginPath();
      ctx.moveTo(track.frog.x + Math.cos(frogAngle) * 34, track.frog.y + Math.sin(frogAngle) * 34);
      ctx.lineTo(track.frog.x + Math.cos(frogAngle) * 280, track.frog.y + Math.sin(frogAngle) * 280);
      ctx.stroke();
      ctx.restore();
    }

    // Bonus Floating Golden Coin
    if (bonusCoin) {
      const bob = Math.sin(clock * 6) * 3;
      const scaleX = Math.max(0.25, Math.abs(Math.cos(clock * 3.5)));
      ctx.save();
      ctx.translate(bonusCoin.x, bonusCoin.y + bob);
      ctx.scale(scaleX, 1);
      ctx.fillStyle = '#fde047';
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 14;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#92400e';
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', 0, 1);
      ctx.restore();
    }

    // Marble Chain
    for (const m of chain) {
      const pos = sampleTrack(track, m.dist);
      drawMarble(pos.x, pos.y, m.color, m.power, m.popScale, R);
    }

    // Flying Shots
    for (const s of activeShots) {
      drawMarble(s.x, s.y, s.color, null, 1, R);
    }

    // Stone Frog Totem
    drawAztecFrog();

    // Shockwave Rings
    for (const rg of rings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, rg.life);
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 3.5 * rg.life;
      const cr = rg.r + (rg.maxR - rg.r) * (1 - rg.life);
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, cr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Sparkle Particles
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating +SCORE popups
    for (const pop of popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pop.life);
      ctx.font = '900 17px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = pop.color;
      ctx.shadowColor = 'rgba(0,0,0,0.9)';
      ctx.shadowBlur = 7;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }

  /* ==================== Touch & Mouse Input ==================== */

  function clientToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * WORLD_W,
      y: ((clientY - rect.top) / rect.height) * WORLD_H
    };
  }

  function aimAt(wx, wy) {
    frogAngle = Math.atan2(wy - track.frog.y, wx - track.frog.x);
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'playing') return;
    e.preventDefault();
    audio.unlock();
    const pt = clientToWorld(e.clientX, e.clientY);

    // Tap directly on the Stone Frog -> Swap current & next marble!
    if (Math.hypot(pt.x - track.frog.x, pt.y - track.frog.y) <= 34) {
      swapFrogColors();
      return;
    }

    isAiming = true;
    canvas.setPointerCapture?.(e.pointerId);
    aimAt(pt.x, pt.y);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (state !== 'playing') return;
    if (isAiming || e.pointerType === 'mouse') {
      const pt = clientToWorld(e.clientX, e.clientY);
      if (Math.hypot(pt.x - track.frog.x, pt.y - track.frog.y) > 10) {
        aimAt(pt.x, pt.y);
      }
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!isAiming || state !== 'playing') return;
    e.preventDefault();
    isAiming = false;
    const pt = clientToWorld(e.clientX, e.clientY);
    if (Math.hypot(pt.x - track.frog.x, pt.y - track.frog.y) > 10) {
      aimAt(pt.x, pt.y);
    }
    shootMarble();
  });

  canvas.addEventListener('pointercancel', () => {
    isAiming = false;
  });

  canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  // Spacebar swap on desktop
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && state === 'playing') {
      e.preventDefault();
      swapFrogColors();
    }
  });

  // Buttons
  btnPlay.addEventListener('click', startGame);
  btnRestart.addEventListener('click', startGame);
  btnSwap.addEventListener('click', swapFrogColors);

  btnMusic.addEventListener('click', () => {
    audio.toggleMusic();
    syncAudioButtons();
  });

  btnSound.addEventListener('click', () => {
    audio.toggleSfx();
    syncAudioButtons();
  });

  // Init
  resizeCanvas();
  syncAudioButtons();
  updateHUD();

  window.addEventListener('resize', resizeCanvas);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(resizeCanvas).observe(boardFrame);
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
