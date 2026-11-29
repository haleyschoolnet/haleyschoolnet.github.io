const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreDisplay = document.getElementById('score');
const bestScoreDisplay = document.getElementById('best-score');
const livesDisplay = document.getElementById('lives');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over');
const startBtn = document.getElementById('start-btn');
const replayBtn = document.getElementById('replay-btn');
const muteBtn = document.getElementById('mute-btn');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');
const comboText = document.getElementById('combo-text');
const damageFlash = document.getElementById('damage-flash');

const STORAGE_BEST_KEY = 'spermNinjaBest';
const STORAGE_MUTE_KEY = 'spermNinjaMuted';
const MAX_LIVES = 3;

let width = 0;
let height = 0;
let dpr = 1;
let gameState = 'start'; // 'start' | 'playing' | 'over'
let score = 0;
let bestScore = Number(localStorage.getItem(STORAGE_BEST_KEY) || 0);
let lives = MAX_LIVES;
let elapsedTime = 0;
let spawnTimer = 0;
let slicesCount = 0;
let maxCombo = 0;

// Combo state
let comboCount = 0;
let comboWindow = 0;
let comboDisplayTimer = 0;

// Screen shake
let shakeTimer = 0;
let shakeIntensity = 0;
let flashTimer = 0;

// Assets
const bananaImg = new Image();
bananaImg.src = 'banana.png';
const durexImg = new Image();
durexImg.src = 'durex_bomb.png';

let entities = [];
let particles = [];
let slashFlashes = [];
let slicePath = [];
let isSlicing = false;
let activePointerId = null;

// --- Web Audio API Sound Engine ---
class SoundEngine {
    constructor() {
        this.ctx = null;
        this.muted = localStorage.getItem(STORAGE_MUTE_KEY) === 'true';
        this.lastSwishTime = 0;
    }

    init() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) {
                this.ctx = new AudioCtx();
            }
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
    }

    setMuted(muted) {
        this.muted = muted;
        localStorage.setItem(STORAGE_MUTE_KEY, String(muted));
    }

    _noiseBuffer(duration) {
        const sampleRate = this.ctx.sampleRate;
        const length = Math.floor(sampleRate * duration);
        const buffer = this.ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        return buffer;
    }

    playSwish(speedFactor = 1) {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;
        if (now - this.lastSwishTime < 0.09) return;
        this.lastSwishTime = now;

        const src = this.ctx.createBufferSource();
        src.buffer = this._noiseBuffer(0.11);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(900 + speedFactor * 400, now);
        filter.frequency.exponentialRampToValueAtTime(2400, now + 0.09);
        filter.Q.value = 1.8;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.11, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(now);
        src.stop(now + 0.11);
    }

    playSlice(type) {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;

        // Crisp pop/splash oscillator
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type === 'banana' ? 'triangle' : 'sine';

        if (type === 'banana') {
            osc.frequency.setValueAtTime(520, now);
            osc.frequency.exponentialRampToValueAtTime(1040, now + 0.08);
            osc.frequency.exponentialRampToValueAtTime(780, now + 0.18);
            gain.gain.setValueAtTime(0.22, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.2);
        } else {
            osc.frequency.setValueAtTime(420, now);
            osc.frequency.exponentialRampToValueAtTime(180, now + 0.11);
            gain.gain.setValueAtTime(0.18, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.12);
        }

        // Wet slice noise burst
        const noise = this.ctx.createBufferSource();
        noise.buffer = this._noiseBuffer(0.08);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 1400;
        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.12, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        noise.connect(filter);
        filter.connect(nGain);
        nGain.connect(this.ctx.destination);
        noise.start(now);
        noise.stop(now + 0.08);
    }

    playCombo(count) {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;
        const baseFreq = 523.25 * Math.pow(1.12246, Math.min(count - 2, 7));

        [1, 1.25].forEach((mult, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            const t = now + idx * 0.055;
            osc.frequency.setValueAtTime(baseFreq * mult, t);
            gain.gain.setValueAtTime(0.14, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(t);
            osc.stop(t + 0.18);
        });
    }

    playBomb() {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(32, now + 0.38);
        gain.gain.setValueAtTime(0.32, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.4);

        const noise = this.ctx.createBufferSource();
        noise.buffer = this._noiseBuffer(0.32);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(900, now);
        filter.frequency.exponentialRampToValueAtTime(160, now + 0.32);
        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.28, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        noise.connect(filter);
        filter.connect(nGain);
        nGain.connect(this.ctx.destination);
        noise.start(now);
        noise.stop(now + 0.32);
    }

    playStart() {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;
        [440, 554.37, 659.25].forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            const t = now + i * 0.05;
            osc.frequency.setValueAtTime(freq, t);
            gain.gain.setValueAtTime(0.12, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(t);
            osc.stop(t + 0.16);
        });
    }

    playGameOver() {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;
        [330, 277.18, 220].forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sawtooth';
            const t = now + i * 0.11;
            osc.frequency.setValueAtTime(freq, t);
            gain.gain.setValueAtTime(0.14, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(t);
            osc.stop(t + 0.25);
        });
    }
}

const sfx = new SoundEngine();

function updateMuteUI() {
    muteBtn.classList.toggle('muted', sfx.muted);
    iconSoundOn.style.display = sfx.muted ? 'none' : 'block';
    iconSoundOff.style.display = sfx.muted ? 'block' : 'none';
}
updateMuteUI();

muteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx.init();
    sfx.setMuted(!sfx.muted);
    updateMuteUI();
});

// --- HUD Helpers ---
function renderLives() {
    const safeLives = Math.max(0, Math.min(MAX_LIVES, lives));
    let html = '';
    for (let i = 0; i < MAX_LIVES; i++) {
        const lostClass = i >= safeLives ? 'lost' : '';
        html += `<svg class="heart-icon ${lostClass}" viewBox="0 0 24 24" fill="#ff4d4d" aria-hidden="true">
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
        </svg>`;
    }
    livesDisplay.innerHTML = html;
}

function updateScoreUI(pop = false) {
    scoreDisplay.textContent = '$' + score.toLocaleString();
    if (score > bestScore) {
        bestScore = score;
        localStorage.setItem(STORAGE_BEST_KEY, String(bestScore));
    }
    bestScoreDisplay.textContent = '$' + bestScore.toLocaleString();
    if (pop) {
        scoreDisplay.classList.remove('pop');
        void scoreDisplay.offsetWidth;
        scoreDisplay.classList.add('pop');
    }
}

function showCombo(count, bonus, x, y) {
    comboText.textContent = `${count}x COMBO! +$${bonus}`;
    const clampedX = Math.max(110, Math.min(width - 110, x));
    const clampedY = Math.max(90, Math.min(height - 90, y - 45));
    comboText.style.left = `${clampedX}px`;
    comboText.style.top = `${clampedY}px`;
    comboText.classList.add('show');
    comboDisplayTimer = 0.75;
}

function triggerShake(intensity, duration) {
    shakeIntensity = Math.max(shakeIntensity, intensity);
    shakeTimer = Math.max(shakeTimer, duration);
}

function triggerDamageFlash() {
    damageFlash.classList.add('active');
    flashTimer = 0.16;
}

// --- Resize & DPR ---
function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// --- Controls (Pointer Events for unified mouse + touch) ---
function getCanvasPos(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
        x: clientX - rect.left,
        y: clientY - rect.top
    };
}

function startSlice(x, y) {
    isSlicing = true;
    slicePath = [{ x, y, life: 1.0 }];
}

function moveSlice(x, y) {
    if (!isSlicing) return;
    const prev = slicePath[slicePath.length - 1];
    if (prev) {
        const dist = Math.hypot(x - prev.x, y - prev.y);
        if (dist < 2) return;
        if (dist > 18 && gameState === 'playing') {
            sfx.playSwish(Math.min(2, dist / 45));
            if (Math.random() < 0.45) {
                particles.push({
                    x, y,
                    vx: (Math.random() - 0.5) * 90,
                    vy: (Math.random() - 0.5) * 90,
                    life: 0.35,
                    maxLife: 0.35,
                    color: '#ffe875',
                    size: 2.5 + Math.random() * 2,
                    isSpark: true
                });
            }
        }
    }
    slicePath.push({ x, y, life: 1.0 });
    if (slicePath.length > 14) slicePath.shift();
}

function endSlice() {
    isSlicing = false;
    activePointerId = null;
}

canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    sfx.init();
    activePointerId = e.pointerId;
    const pos = getCanvasPos(e.clientX, e.clientY);
    startSlice(pos.x, pos.y);
});

window.addEventListener('pointermove', (e) => {
    if (!isSlicing || (activePointerId !== null && e.pointerId !== activePointerId)) return;
    const pos = getCanvasPos(e.clientX, e.clientY);
    moveSlice(pos.x, pos.y);
});

window.addEventListener('pointerup', (e) => {
    if (activePointerId === null || e.pointerId === activePointerId) {
        endSlice();
    }
});

window.addEventListener('pointercancel', endSlice);

function startGame() {
    sfx.init();
    sfx.playStart();
    score = 0;
    lives = MAX_LIVES;
    elapsedTime = 0;
    spawnTimer = 0.25;
    slicesCount = 0;
    maxCombo = 0;
    comboCount = 0;
    comboWindow = 0;
    comboDisplayTimer = 0;
    shakeTimer = 0;
    shakeIntensity = 0;
    entities = [];
    particles = [];
    slashFlashes = [];
    slicePath = [];
    comboText.classList.remove('show');

    updateScoreUI(false);
    renderLives();

    startScreen.style.display = 'none';
    gameOverScreen.style.display = 'none';
    gameState = 'playing';
}

startBtn.addEventListener('click', startGame);
replayBtn.addEventListener('click', startGame);

// Initialize HUD on load
renderLives();
updateScoreUI(false);

// --- Geometry Helper: Segment to Point Distance ---
function distToSegment(p1, p2, cx, cy) {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(cx - p1.x, cy - p1.y);
    let t = ((cx - p1.x) * dx + (cy - p1.y) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const projX = p1.x + t * dx;
    const projY = p1.y + t * dy;
    return Math.hypot(cx - projX, cy - projY);
}

// --- Procedural Sperm Drawing ---
function drawSperm(ctx, size, timeOffset, isHalf = false, side = 1) {
    ctx.save();
    if (isHalf) {
        ctx.beginPath();
        if (side === 1) ctx.rect(-size * 1.4, -size * 1.4, size * 1.4, size * 4.5);
        else ctx.rect(0, -size * 1.4, size * 1.4, size * 4.5);
        ctx.clip();
    }

    const headGrad = ctx.createRadialGradient(-size * 0.1, -size * 0.1, 2, 0, 0, size * 0.52);
    headGrad.addColorStop(0, '#ffffff');
    headGrad.addColorStop(0.35, '#eef2f6');
    headGrad.addColorStop(1, '#98a2b3');

    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, size / 2.2, size / 1.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.arc(-size / 7, -size / 4, size / 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(size / 5, -size / 5, size / 6, 0, Math.PI * 2); ctx.fill();

    // Pupils
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-size / 7, -size / 4, size / 25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(size / 5, -size / 5, size / 18, 0, Math.PI * 2); ctx.fill();

    // Mouth
    ctx.strokeStyle = 'rgba(17, 24, 39, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, size / 6, size / 8, 0.4, Math.PI - 0.4); ctx.stroke();

    // Tapered Wiggling Tail
    if (!isHalf) {
        ctx.lineCap = 'round';
        const segments = 14;
        for (let i = 0; i < segments; i++) {
            const wag = Math.sin(elapsedTime * 15 + i * 0.5 + timeOffset) * (size / 4 * (i / segments));
            const y = size / 3 + i * (size / 5.2);
            const nextWag = Math.sin(elapsedTime * 15 + (i + 1) * 0.5 + timeOffset) * (size / 4 * ((i + 1) / segments));
            const nextY = size / 3 + (i + 1) * (size / 5.2);

            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = Math.max(1.5, (size / 4) * (1 - i / segments));
            ctx.beginPath();
            ctx.moveTo(wag, y);
            ctx.lineTo(nextWag, nextY);
            ctx.stroke();
        }
    }
    ctx.restore();
}

// --- Aspect-Ratio Safe Sprite Helper ---
function drawAspectSprite(img, baseSize) {
    if (!img.complete || img.naturalWidth === 0) return;
    const aspect = img.naturalWidth / img.naturalHeight;
    let drawW = baseSize;
    let drawH = baseSize;
    if (aspect >= 1) {
        drawH = baseSize / aspect;
    } else {
        drawW = baseSize * aspect;
    }
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
}

// --- Entities ---
class Entity {
    constructor(forcedType = null) {
        const baseScale = Math.max(44, Math.min(62, Math.min(width, height) * 0.085));
        this.size = baseScale;

        this.x = width * (0.14 + Math.random() * 0.72);
        this.y = height + this.size * 1.5;

        // Calibrated gravity & apex to viewport height (delta-time in seconds)
        this.gravity = Math.max(680, Math.min(1150, height * 1.25));
        const targetApex = height * (0.64 + Math.random() * 0.24);
        this.vy = -Math.sqrt(2 * this.gravity * targetApex);

        // Aim slightly inward so edge spawns arc across the center
        const centerBias = (width * 0.5 - this.x) * (0.35 + Math.random() * 0.35);
        this.vx = centerBias + (Math.random() - 0.5) * Math.min(180, width * 0.22);

        this.rotation = Math.atan2(this.vy, this.vx) + Math.PI / 2;
        this.rotSpeed = (Math.random() > 0.5 ? 1 : -1) * (2.2 + Math.random() * 2.2);

        if (forcedType) {
            this.type = forcedType;
        } else {
            const bombChance = Math.min(0.42, 0.28 + score / 45000);
            const rand = Math.random();
            if (rand < bombChance) this.type = 'durex';
            else if (rand < bombChance + 0.11) this.type = 'banana';
            else this.type = 'sperm';
        }

        this.isSliced = false;
        this.sliceAngle = 0;
        this.sliceLife = 1.0;
        this.splitOffset = 0;
        this.splitSpin = 0;
        this.fireAccum = 0;
        this.timeOffset = Math.random() * 100;
    }

    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.vy += this.gravity * dt;

        if (!this.isSliced) {
            if (this.type === 'sperm') {
                this.rotation = Math.atan2(this.vy, this.vx) + Math.PI / 2;
            } else {
                this.rotation += this.rotSpeed * dt;
            }

            if (this.type === 'durex') {
                this.fireAccum += dt;
                if (this.fireAccum >= 0.032) {
                    this.fireAccum = 0;
                    createFireParticle(this.x, this.y - this.size * 0.35);
                }
            }
        } else {
            this.splitOffset += 125 * dt;
            this.splitSpin += 2.6 * dt;
            this.sliceLife -= dt * 1.45;
            if (this.sliceLife <= 0) return true;
        }

        if (this.y > height + this.size * 3.5 && this.vy > 0) return true;
        return false;
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);

        if (!this.isSliced) {
            ctx.rotate(this.rotation);
            if (this.type === 'durex') {
                drawAspectSprite(durexImg, this.size * 1.65);
            } else if (this.type === 'banana') {
                drawAspectSprite(bananaImg, this.size * 1.6);
            } else {
                drawSperm(ctx, this.size, this.timeOffset);
            }
        } else {
            ctx.globalAlpha = Math.max(0, this.sliceLife);
            ctx.rotate(this.sliceAngle);

            const drawHalf = (side) => {
                ctx.save();
                const dir = side === 1 ? -1 : 1;
                ctx.translate(dir * (10 + this.splitOffset), 0);
                ctx.rotate(dir * this.splitSpin);

                ctx.beginPath();
                if (side === 1) ctx.rect(-this.size * 2, -this.size * 2, this.size * 2, this.size * 4);
                else ctx.rect(0, -this.size * 2, this.size * 2, this.size * 4);
                ctx.clip();

                ctx.rotate(this.rotation - this.sliceAngle);
                if (this.type === 'sperm') {
                    drawSperm(ctx, this.size, this.timeOffset, true, side);
                } else if (this.type === 'banana') {
                    drawAspectSprite(bananaImg, this.size * 1.6);
                } else {
                    drawAspectSprite(durexImg, this.size * 1.65);
                }
                ctx.restore();
            };

            drawHalf(1);
            drawHalf(2);
        }

        ctx.restore();
    }

    checkSlice(p1, p2) {
        if (this.isSliced) return false;
        const hitRadius = this.type === 'sperm' ? this.size * 0.72 : this.size * 0.82;

        if (distToSegment(p1, p2, this.x, this.y) < hitRadius) {
            this.setSlice(p1, p2);
            return true;
        }

        if (this.type === 'sperm') {
            const cosR = Math.cos(this.rotation);
            const sinR = Math.sin(this.rotation);
            for (let i = 2; i < 14; i += 2) {
                const wag = Math.sin(elapsedTime * 15 + i * 0.5 + this.timeOffset) * (this.size / 4 * (i / 14));
                const ty = this.size / 3 + i * (this.size / 5.2);
                const worldX = this.x + (wag * cosR - ty * sinR);
                const worldY = this.y + (wag * sinR + ty * cosR);
                if (distToSegment(p1, p2, worldX, worldY) < this.size * 0.34) {
                    this.setSlice(p1, p2);
                    return true;
                }
            }
        }
        return false;
    }

    setSlice(p1, p2) {
        this.isSliced = true;
        this.sliceAngle = Math.atan2(p2.y - p1.y, p2.x - p1.x) + Math.PI / 2;
        this.vx *= 0.35;
        this.vy = Math.min(this.vy * 0.25, 40);
        this.sliceLife = 1.0;
    }
}

// --- Spawning & Particles ---
function spawnWave() {
    const maxBatch = Math.min(4, 1 + Math.floor(score / 8000));
    const count = 1 + Math.floor(Math.random() * maxBatch);
    for (let i = 0; i < count; i++) {
        entities.push(new Entity());
    }
}

function createSplatter(x, y, color = '#ffffff', text = '', labelColor = '#ffd700') {
    const count = 24;
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 120 + Math.random() * 380;
        particles.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 60,
            life: 0.7 + Math.random() * 0.3,
            maxLife: 1.0,
            color,
            size: 4 + Math.random() * 7
        });
    }
    if (text) {
        particles.push({
            x,
            y: y - 16,
            vx: 0,
            vy: -95,
            life: 1.1,
            maxLife: 1.1,
            color: labelColor,
            size: 24,
            label: text
        });
    }
}

function createSlashFlash(p1, p2, color) {
    const cx = (p1.x + p2.x) * 0.5;
    const cy = (p1.y + p2.y) * 0.5;
    const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    slashFlashes.push({
        x: cx,
        y: cy,
        angle,
        length: Math.max(90, Math.min(180, Math.hypot(p2.x - p1.x, p2.y - p1.y) * 2.5)),
        life: 0.18,
        maxLife: 0.18,
        color
    });
}

function createFireParticle(x, y) {
    particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 70,
        vy: -70 - Math.random() * 110,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color: Math.random() > 0.45 ? '#ff5722' : '#ffd700',
        size: 3 + Math.random() * 4.5,
        isFire: true
    });
}

// --- Main Update Loop ---
function update(dt) {
    // Decay trail even outside active slice
    for (let i = slicePath.length - 1; i >= 0; i--) {
        slicePath[i].life -= dt * 6.0;
        if (slicePath[i].life <= 0) slicePath.splice(i, 1);
    }

    if (shakeTimer > 0) {
        shakeTimer = Math.max(0, shakeTimer - dt);
        if (shakeTimer === 0) shakeIntensity = 0;
    }

    if (flashTimer > 0) {
        flashTimer = Math.max(0, flashTimer - dt);
        if (flashTimer === 0) damageFlash.classList.remove('active');
    }

    if (comboDisplayTimer > 0) {
        comboDisplayTimer -= dt;
        if (comboDisplayTimer <= 0) comboText.classList.remove('show');
    }

    if (gameState !== 'playing') return;

    elapsedTime += dt;

    if (comboWindow > 0) {
        comboWindow -= dt;
        if (comboWindow <= 0) comboCount = 0;
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
        spawnWave();
        const minInterval = Math.max(0.45, 0.95 - score / 40000);
        spawnTimer = minInterval + Math.random() * 0.35;
    }

    for (let i = entities.length - 1; i >= 0; i--) {
        const entity = entities[i];
        if (entity.update(dt)) {
            entities.splice(i, 1);
            continue;
        }

        if (isSlicing && slicePath.length > 1) {
            const p1 = slicePath[slicePath.length - 2];
            const p2 = slicePath[slicePath.length - 1];
            if (entity.checkSlice(p1, p2)) {
                if (entity.type === 'durex') {
                    lives = Math.max(0, lives - 1);
                    comboCount = 0;
                    comboWindow = 0;
                    renderLives();
                    score = Math.max(0, score - 500);
                    updateScoreUI(true);
                    createSplatter(entity.x, entity.y, '#ff4d4d', 'OUCH! -$500', '#ff5252');
                    createSlashFlash(p1, p2, '#ff4d4d');
                    triggerShake(14, 0.32);
                    triggerDamageFlash();
                    sfx.playBomb();
                    if (lives <= 0) {
                        endGame();
                        return;
                    }
                } else {
                    const reward = entity.type === 'banana' ? 1000 : 200;
                    slicesCount++;
                    comboCount++;
                    comboWindow = 0.32;
                    if (comboCount > maxCombo) maxCombo = comboCount;

                    let totalGain = reward;
                    if (comboCount >= 2) {
                        const bonus = comboCount * 100;
                        totalGain += bonus;
                        showCombo(comboCount, bonus, entity.x, entity.y);
                        sfx.playCombo(comboCount);
                    }

                    score += totalGain;
                    updateScoreUI(true);

                    const splashColor = entity.type === 'banana' ? '#ffd700' : '#ffffff';
                    createSplatter(entity.x, entity.y, splashColor, `+$${reward}`, entity.type === 'banana' ? '#ffe14d' : '#ffffff');
                    createSlashFlash(p1, p2, splashColor);
                    sfx.playSlice(entity.type);
                    if (entity.type === 'banana') triggerShake(5, 0.14);
                }
            }
        }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (!p.isFire && !p.label && !p.isSpark) {
            p.vy += 680 * dt;
        }
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = slashFlashes.length - 1; i >= 0; i--) {
        slashFlashes[i].life -= dt;
        if (slashFlashes[i].life <= 0) slashFlashes.splice(i, 1);
    }
}

// --- Render Loop ---
function draw() {
    ctx.clearRect(0, 0, width, height);

    ctx.save();
    if (shakeTimer > 0) {
        const sx = (Math.random() - 0.5) * shakeIntensity * 2;
        const sy = (Math.random() - 0.5) * shakeIntensity * 2;
        ctx.translate(sx, sy);
    }

    // Entities
    for (let i = 0; i < entities.length; i++) {
        entities[i].draw();
    }

    // Slash flashes
    for (let i = 0; i < slashFlashes.length; i++) {
        const s = slashFlashes[i];
        const alpha = Math.max(0, s.life / s.maxLife);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#ffffff';
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 16;
        ctx.lineWidth = 4 * alpha;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-s.length / 2, 0);
        ctx.lineTo(s.length / 2, 0);
        ctx.stroke();
        ctx.restore();
    }

    // Particles
    for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
        ctx.globalAlpha = alpha;
        if (p.label) {
            ctx.font = `900 ${p.size}px Outfit, sans-serif`;
            ctx.textAlign = 'center';
            ctx.lineWidth = 4;
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
            ctx.strokeText(p.label, p.x, p.y);
            ctx.fillStyle = p.color;
            ctx.fillText(p.label, p.x, p.y);
        } else {
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, Math.max(0.5, p.size * alpha), 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.globalAlpha = 1.0;

    // Tapered Katana Slice Trail
    if (slicePath.length > 1) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < slicePath.length; i++) {
            const p0 = slicePath[i - 1];
            const p1 = slicePath[i];
            const ratio = i / slicePath.length;
            const alpha = Math.max(0, Math.min(1, p1.life));

            // Outer gold glow
            ctx.strokeStyle = `rgba(255, 215, 0, ${0.75 * alpha})`;
            ctx.lineWidth = 14 * ratio * alpha;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();

            // Inner white blade core
            ctx.strokeStyle = `rgba(255, 255, 255, ${0.95 * alpha})`;
            ctx.lineWidth = 5 * ratio * alpha;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
        }
    }

    ctx.restore();
}

function endGame() {
    gameState = 'over';
    isSlicing = false;
    sfx.playGameOver();
    document.getElementById('final-score').textContent = '$' + score.toLocaleString();
    document.getElementById('final-best').textContent = '$' + bestScore.toLocaleString();
    document.getElementById('final-slices').textContent = String(slicesCount);
    document.getElementById('final-combo').textContent = `${maxCombo}x`;
    gameOverScreen.style.display = 'flex';
}

let lastTimestamp = performance.now();
function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTimestamp) / 1000));
    lastTimestamp = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
