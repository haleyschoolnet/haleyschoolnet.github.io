const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const scoreDisplay = document.getElementById('score');
const killsDisplay = document.getElementById('kills');
const levelDisplay = document.getElementById('level');
const xpBar = document.getElementById('xp-bar');
const healthBar = document.getElementById('health-bar');
const healthText = document.getElementById('health-text');
const bossUI = document.getElementById('boss-ui');
const bossHealthBar = document.getElementById('boss-health-bar');
const bossHpText = document.getElementById('boss-hp-text');
const powerupBanner = document.getElementById('powerup-banner');
const powerupTimerWrap = document.getElementById('powerup-timer-wrap');
const powerupNameEl = document.getElementById('powerup-name');
const powerupBar = document.getElementById('powerup-bar');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over');
const finalStats = document.getElementById('final-stats');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const muteBtn = document.getElementById('mute-btn');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');

// Assets
const bananaImg = new Image();
bananaImg.src = 'banana.png';
const durexImg = new Image();
durexImg.src = 'durex.png';

// --- Web Audio API Synthesizer ---
const SoundFX = (() => {
    let audioCtx = null;
    let muted = false;
    try {
        muted = localStorage.getItem('sperm_survivor_muted') === '1';
    } catch (_) {}

    function ensureContext() {
        if (muted) return null;
        if (!audioCtx) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return null;
            audioCtx = new Ctx();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
        }
        return audioCtx;
    }

    function playTone({ freq = 440, endFreq = null, duration = 0.08, type = 'sine', gain = 0.12, delay = 0 }) {
        const ac = ensureContext();
        if (!ac) return;
        const now = ac.currentTime + delay;
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq !== null) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
        }
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(gain, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(now);
        osc.stop(now + duration + 0.01);
    }

    function updateMuteUI() {
        muteBtn.classList.toggle('muted', muted);
        iconSoundOn.style.display = muted ? 'none' : 'block';
        iconSoundOff.style.display = muted ? 'block' : 'none';
    }

    return {
        init: () => ensureContext(),
        isMuted: () => muted,
        toggleMute: () => {
            muted = !muted;
            try {
                localStorage.setItem('sperm_survivor_muted', muted ? '1' : '0');
            } catch (_) {}
            updateMuteUI();
            if (!muted) {
                ensureContext();
                playTone({ freq: 520, endFreq: 780, duration: 0.07, type: 'triangle', gain: 0.09 });
            }
        },
        syncUI: updateMuteUI,
        shoot: () => playTone({ freq: 620, endFreq: 260, duration: 0.06, type: 'triangle', gain: 0.06 }),
        hit: (ratio = 0.5) => playTone({ freq: 240 + ratio * 220, endFreq: 180, duration: 0.05, type: 'sine', gain: 0.07 }),
        pop: (isBoss = false) => {
            if (isBoss) {
                playTone({ freq: 180, endFreq: 42, duration: 0.45, type: 'sawtooth', gain: 0.18 });
                playTone({ freq: 340, endFreq: 90, duration: 0.35, type: 'square', gain: 0.12, delay: 0.05 });
            } else {
                playTone({ freq: 320, endFreq: 95, duration: 0.11, type: 'triangle', gain: 0.11 });
            }
        },
        pickup: () => {
            playTone({ freq: 523, endFreq: 659, duration: 0.08, type: 'sine', gain: 0.11 });
            playTone({ freq: 784, endFreq: 1046, duration: 0.12, type: 'sine', gain: 0.11, delay: 0.06 });
        },
        levelUp: () => {
            [523, 659, 784, 1046].forEach((f, idx) => {
                playTone({ freq: f, duration: 0.12, type: 'triangle', gain: 0.11, delay: idx * 0.06 });
            });
        },
        bossSpawn: () => {
            playTone({ freq: 150, endFreq: 110, duration: 0.25, type: 'sawtooth', gain: 0.13 });
            playTone({ freq: 110, endFreq: 75, duration: 0.35, type: 'sawtooth', gain: 0.14, delay: 0.22 });
        },
        hurt: () => playTone({ freq: 170, endFreq: 65, duration: 0.14, type: 'sawtooth', gain: 0.13 }),
        gameOver: () => {
            [340, 270, 210, 140].forEach((f, idx) => {
                playTone({ freq: f, duration: 0.18, type: 'sawtooth', gain: 0.1, delay: idx * 0.13 });
            });
        }
    };
})();

SoundFX.syncUI();
muteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    SoundFX.toggleMute();
});

// --- Game State ---
let width = 450;
let height = 760;
let dpr = 1;
let gameState = 'start'; // 'start' | 'playing' | 'over'
let score = 0;
let kills = 0;
let health = 100;
const MAX_HEALTH = 100;
let elapsedTime = 0;
let scrollY = 0;
let shakeIntensity = 0;
let currentLevel = 1;
let levelKills = 0;
let killsToNextLevel = 12;
let isBossLevel = false;

let spawnTimer = 0;
let pickupTimer = 0;
let bannerTimer = 0;
let lastFrameTime = performance.now();

const keys = { left: false, right: false };

const POWERUP_DURATION = {
    banana: 8.0,
    durex: 7.0,
    chili: 8.0,
    coffee: 7.0
};

const POWERUP_LABELS = {
    banana: 'BANANA SPREAD',
    durex: 'DUREX SHIELD',
    chili: 'CHILI TRAIL',
    coffee: 'COFFEE HYPER',
    diaper: 'DIAPER NUKE',
    life: 'MILK +30 HP'
};

const player = {
    x: 225,
    y: 650,
    targetX: 225,
    vx: 0,
    size: 19,
    tail: [],
    powerup: null,
    powerupTime: 0,
    powerupMaxTime: 1,
    fireTimer: 0,
    invulnTimer: 0,
    hitFlash: 0
};

let enemies = [];
let bullets = [];
let enemyOrbs = [];
let pickups = [];
let particles = [];
let shockwaves = [];
let floatingTexts = [];
let trails = [];
let bgBubbles = [];

function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
}

function initBgBubbles() {
    bgBubbles = [];
    for (let i = 0; i < 28; i++) {
        bgBubbles.push({
            x: Math.random() * width,
            y: Math.random() * height,
            r: 1.5 + Math.random() * 4,
            speed: 18 + Math.random() * 35,
            alpha: 0.06 + Math.random() * 0.14
        });
    }
}

function resize() {
    const parent = canvas.parentElement;
    const prevWidth = width || parent.clientWidth;
    width = parent.clientWidth;
    height = parent.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (gameState === 'start') {
        player.x = width / 2;
        player.targetX = width / 2;
    } else {
        const ratio = prevWidth > 0 ? player.x / prevWidth : 0.5;
        player.x = clamp(ratio * width, player.size + 6, width - player.size - 6);
        player.targetX = clamp(player.targetX, player.size + 6, width - player.size - 6);
    }
    player.y = height - 105;

    if (bgBubbles.length === 0) initBgBubbles();
}

window.addEventListener('resize', resize);
resize();

// --- Input Handling ---
function setTargetFromClientX(clientX) {
    if (gameState !== 'playing') return;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    player.targetX = clamp(x, player.size + 8, width - player.size - 8);
}

canvas.addEventListener('mousemove', (e) => setTargetFromClientX(e.clientX));
canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length > 0) setTargetFromClientX(e.touches[0].clientX);
}, { passive: true });
canvas.addEventListener('touchmove', (e) => {
    if (gameState === 'playing') e.preventDefault();
    if (e.touches.length > 0) setTargetFromClientX(e.touches[0].clientX);
}, { passive: false });

window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
});
window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
});

// --- Helpers ---
function drawAspectImage(img, x, y, maxSize) {
    if (!img.complete || img.naturalWidth === 0) return false;
    const aspect = img.naturalWidth / img.naturalHeight;
    let w = maxSize;
    let h = maxSize;
    if (aspect > 1) {
        h = maxSize / aspect;
    } else {
        w = maxSize * aspect;
    }
    ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
    return true;
}

function showBanner(text, duration = 1.6) {
    powerupBanner.textContent = text;
    powerupBanner.classList.add('show');
    bannerTimer = duration;
}

function updateHUD() {
    scoreDisplay.textContent = score.toLocaleString();
    killsDisplay.textContent = kills;
    levelDisplay.textContent = currentLevel;
    const xpPct = isBossLevel ? 100 : clamp((levelKills / killsToNextLevel) * 100, 0, 100);
    xpBar.style.width = xpPct + '%';

    const hpPct = clamp((health / MAX_HEALTH) * 100, 0, 100);
    healthBar.style.width = hpPct + '%';
    healthText.textContent = Math.ceil(Math.max(0, health));
}

function addFloatingText(x, y, text, color = '#ffffff', size = 14) {
    if (floatingTexts.length > 40) floatingTexts.shift();
    floatingTexts.push({
        x,
        y,
        vy: -55,
        text,
        color,
        size,
        life: 0.75,
        maxLife: 0.75
    });
}

function addShockwave(x, y, maxRadius, color = '#ffd700') {
    shockwaves.push({
        x,
        y,
        radius: 8,
        maxRadius,
        color,
        life: 0.35,
        maxLife: 0.35
    });
}

function createExplosion(x, y, isBoss = false, color = '#4ade80') {
    shakeIntensity = Math.max(shakeIntensity, isBoss ? 14 : 5);
    addShockwave(x, y, isBoss ? 140 : 48, isBoss ? '#ff5252' : color);
    const count = isBoss ? 48 : 14;
    for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (isBoss ? 90 : 55) + Math.random() * (isBoss ? 240 : 140);
        particles.push({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            r: (isBoss ? 3.5 : 2.2) + Math.random() * 4,
            color: i % 3 === 0 ? '#ffffff' : (isBoss ? '#ff6b6b' : color),
            life: 0.45 + Math.random() * 0.35,
            maxLife: 0.8
        });
    }
    if (particles.length > 180) particles.splice(0, particles.length - 180);
}

// --- Entities ---
class Enemy {
    constructor(variant = 'normal', bossData = null) {
        this.isBoss = !!bossData;
        this.variant = bossData ? 'boss' : variant;
        this.baseRadius = this.isBoss ? 46 : (variant === 'tank' ? 25 : (variant === 'runner' ? 15 : 19));
        this.x = this.isBoss ? width / 2 : (Math.random() * (width - 64) + 32);
        this.y = this.isBoss ? -70 : -40;

        if (this.isBoss) {
            this.hp = bossData.hp;
            this.maxHp = bossData.hp;
            this.speed = bossData.speed;
            this.strafeDir = Math.random() < 0.5 ? -1 : 1;
            this.attackTimer = 1.6;
            this.color = '#ef4444';
        } else if (variant === 'runner') {
            this.hp = 1 + Math.floor(currentLevel / 5);
            this.maxHp = this.hp;
            this.speed = 115 + Math.random() * 45 + currentLevel * 4;
            this.color = '#a3e635';
        } else if (variant === 'tank') {
            this.hp = 5 + Math.floor(currentLevel * 0.7);
            this.maxHp = this.hp;
            this.speed = 46 + Math.random() * 18 + currentLevel * 1.8;
            this.color = '#38bdf8';
        } else {
            this.hp = 2 + Math.floor(currentLevel / 3);
            this.maxHp = this.hp;
            this.speed = 68 + Math.random() * 38 + currentLevel * 3;
            this.color = '#2ecc71';
        }

        this.pregnantScale = 1.0;
        this.hitFlash = 0;
        this.burnCooldown = 0;
        this.durexCooldown = 0;
        this.wobblePhase = Math.random() * Math.PI * 2;
        this.isDead = false;
    }

    getRadius() {
        return this.baseRadius * this.pregnantScale;
    }

    takeDamage(amount, hitX, hitY) {
        this.hp -= amount;
        this.hitFlash = 0.1;
        const maxScale = this.isBoss ? 1.28 : 1.55;
        const dmgRatio = clamp(1 - this.hp / this.maxHp, 0, 1);
        this.pregnantScale = 1 + dmgRatio * (maxScale - 1);

        if (this.isBoss) {
            bossHealthBar.style.width = clamp((this.hp / this.maxHp) * 100, 0, 100) + '%';
            bossHpText.textContent = `${Math.max(0, Math.ceil(this.hp))} / ${this.maxHp}`;
        }

        SoundFX.hit(dmgRatio);
        if (hitX !== undefined && hitY !== undefined) {
            for (let k = 0; k < 3; k++) {
                particles.push({
                    x: hitX,
                    y: hitY,
                    vx: (Math.random() - 0.5) * 110,
                    vy: (Math.random() - 0.5) * 110,
                    r: 2 + Math.random() * 2,
                    color: '#ffffff',
                    life: 0.22,
                    maxLife: 0.22
                });
            }
        }
    }

    update(dt) {
        this.wobblePhase += dt * (this.variant === 'runner' ? 9 : 5);
        if (this.hitFlash > 0) this.hitFlash -= dt;
        if (this.burnCooldown > 0) this.burnCooldown -= dt;
        if (this.durexCooldown > 0) this.durexCooldown -= dt;

        if (this.isBoss) {
            const targetY = 115;
            if (this.y < targetY) {
                this.y = Math.min(targetY, this.y + 85 * dt);
            } else {
                const margin = this.getRadius() + 14;
                this.x += this.strafeDir * this.speed * dt;
                if (this.x <= margin) {
                    this.x = margin;
                    this.strafeDir = 1;
                } else if (this.x >= width - margin) {
                    this.x = width - margin;
                    this.strafeDir = -1;
                }
                this.attackTimer -= dt;
                if (this.attackTimer <= 0) {
                    this.attackTimer = Math.max(0.85, 1.8 - currentLevel * 0.03);
                    // Fire 3-way hazard orbs toward player area
                    const baseAngle = Math.atan2(player.y - this.y, player.x - this.x);
                    [-0.25, 0, 0.25].forEach((offset) => {
                        const a = baseAngle + offset;
                        enemyOrbs.push({
                            x: this.x,
                            y: this.y + this.getRadius() * 0.5,
                            vx: Math.cos(a) * 185,
                            vy: Math.sin(a) * 185,
                            r: 7
                        });
                    });
                }
            }
        } else {
            this.y += this.speed * dt;
            if (this.variant === 'runner') {
                this.x += Math.sin(this.wobblePhase) * 45 * dt;
                this.x = clamp(this.x, 22, width - 22);
            }
            if (this.y > height + 70) {
                this.isDead = true;
            }
        }
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        const wobble = Math.sin(this.wobblePhase) * 0.05;
        ctx.scale(this.pregnantScale * (1 + wobble), this.pregnantScale * (1 - wobble));

        const r = this.baseRadius;
        const dmgRatio = clamp(1 - this.hp / this.maxHp, 0, 1);

        // Outer glow
        ctx.beginPath();
        ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
        ctx.fillStyle = this.isBoss ? 'rgba(239, 68, 68, 0.18)' : 'rgba(46, 204, 113, 0.14)';
        ctx.fill();

        // Zombie body / belly
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = this.hitFlash > 0 ? '#ffffff' : (this.isBoss ? '#7f1d1d' : '#14532d');
        ctx.fill();
        ctx.lineWidth = this.isBoss ? 4 : 2.5;
        ctx.strokeStyle = this.hitFlash > 0 ? '#ffffff' : this.color;
        ctx.stroke();

        // Pregnant swelling belly indicator
        if (dmgRatio > 0) {
            ctx.beginPath();
            ctx.arc(0, r * 0.18, r * (0.25 + dmgRatio * 0.55), 0, Math.PI * 2);
            ctx.fillStyle = `rgba(251, 113, 133, ${0.35 + dmgRatio * 0.45})`;
            ctx.fill();
        }

        // Zombie eyes
        const eyeY = -r * 0.25;
        const eyeX = r * 0.34;
        const eyeR = this.isBoss ? 7 : 3.4;
        ctx.fillStyle = this.isBoss ? '#fde047' : '#fef08a';
        ctx.beginPath();
        ctx.arc(-eyeX, eyeY, eyeR, 0, Math.PI * 2);
        ctx.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#090d16';
        ctx.beginPath();
        ctx.arc(-eyeX, eyeY + 0.5, eyeR * 0.45, 0, Math.PI * 2);
        ctx.arc(eyeX, eyeY + 0.5, eyeR * 0.45, 0, Math.PI * 2);
        ctx.fill();

        // Mouth
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = this.isBoss ? 3 : 1.8;
        ctx.beginPath();
        ctx.arc(0, r * 0.1, r * 0.25, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();

        // Mini HP bar for tanks
        if (!this.isBoss && this.maxHp > 2 && this.hp < this.maxHp) {
            const bw = r * 1.6;
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.fillRect(-bw / 2, -r - 9, bw, 4);
            ctx.fillStyle = '#4ade80';
            ctx.fillRect(-bw / 2, -r - 9, bw * (this.hp / this.maxHp), 4);
        }

        ctx.restore();
    }
}

class Pickup {
    constructor() {
        this.x = Math.random() * (width - 68) + 34;
        this.y = -36;
        this.r = 20;
        this.speed = 115;
        this.bobPhase = Math.random() * Math.PI * 2;
        const types = ['banana', 'durex', 'chili', 'diaper', 'coffee', 'life'];
        this.type = types[Math.floor(Math.random() * types.length)];
    }

    update(dt) {
        this.y += this.speed * dt;
        this.bobPhase += dt * 4.5;
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y + Math.sin(this.bobPhase) * 3);

        // Glowing pickup ring
        const ringColors = {
            banana: '#fde047',
            durex: '#60a5fa',
            chili: '#f97316',
            diaper: '#e879f9',
            coffee: '#fbbf24',
            life: '#4ade80'
        };
        const col = ringColors[this.type] || '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 21, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = col;
        ctx.stroke();

        if (this.type === 'banana') {
            drawAspectImage(bananaImg, 0, 0, 30);
        } else if (this.type === 'durex') {
            drawAspectImage(durexImg, 0, 0, 30);
        } else if (this.type === 'chili') {
            // Vector flame / chili
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.moveTo(0, -11);
            ctx.quadraticCurveTo(10, -2, 6, 8);
            ctx.quadraticCurveTo(0, 13, -6, 8);
            ctx.quadraticCurveTo(-10, -2, 0, -11);
            ctx.fill();
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.arc(0, 4, 4, 0, Math.PI * 2);
            ctx.fill();
        } else if (this.type === 'coffee') {
            // Vector coffee cup + bolt
            ctx.fillStyle = '#d97706';
            ctx.fillRect(-7, -4, 13, 12);
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(7, 2, 4, -Math.PI / 2, Math.PI / 2);
            ctx.stroke();
            ctx.fillStyle = '#fef3c7';
            ctx.fillRect(-7, -6, 13, 3);
        } else if (this.type === 'diaper') {
            // Vector nuke star
            ctx.fillStyle = '#e879f9';
            ctx.beginPath();
            for (let i = 0; i < 8; i++) {
                const a = (i * Math.PI) / 4;
                const rad = i % 2 === 0 ? 11 : 5;
                const px = Math.cos(a) * rad;
                const py = Math.sin(a) * rad;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
        } else if (this.type === 'life') {
            // Vector plus/heart heal
            ctx.fillStyle = '#4ade80';
            ctx.fillRect(-3, -9, 6, 18);
            ctx.fillRect(-9, -3, 18, 6);
        }

        ctx.restore();
    }
}

// --- Core Game Logic ---
function spawnBullet(x, y, vx, vy) {
    if (bullets.length > 100) return;
    bullets.push({ x, y, vx, vy, r: 5.5 });
}

function nextLevel() {
    currentLevel++;
    levelKills = 0;
    killsToNextLevel = 12 + currentLevel * 6;
    isBossLevel = false;
    bossUI.style.display = 'none';

    SoundFX.levelUp();
    showBanner(`LEVEL ${currentLevel}!`, 1.5);
    addFloatingText(player.x, player.y - 35, 'LEVEL UP!', '#5eead4', 18);

    if (currentLevel % 5 === 0) {
        isBossLevel = true;
        const bossHp = 50 + currentLevel * 18;
        enemies.push(new Enemy('boss', { hp: bossHp, speed: 95 + currentLevel * 2 }));
        bossUI.style.display = 'block';
        bossHealthBar.style.width = '100%';
        bossHpText.textContent = `${bossHp} / ${bossHp}`;
        SoundFX.bossSpawn();
        showBanner(`BOSS WAVE - LEVEL ${currentLevel}!`, 2.2);
    }
    updateHUD();
}

function handleEnemyKilled(e) {
    createExplosion(e.x, e.y, e.isBoss, e.color);
    SoundFX.pop(e.isBoss);

    const pts = e.isBoss ? 5000 : (e.variant === 'tank' ? 250 : 100);
    score += pts;
    kills++;
    addFloatingText(e.x, e.y - 10, e.isBoss ? `BOSS POP! +${pts}` : `+${pts}`, e.isBoss ? '#ffd700' : '#a7f3d0', e.isBoss ? 18 : 13);

    if (e.isBoss) {
        nextLevel();
    } else if (!isBossLevel) {
        levelKills++;
        if (levelKills >= killsToNextLevel) {
            nextLevel();
        }
    }
    updateHUD();
}

function resetGame() {
    score = 0;
    kills = 0;
    health = MAX_HEALTH;
    elapsedTime = 0;
    scrollY = 0;
    shakeIntensity = 0;
    currentLevel = 1;
    levelKills = 0;
    killsToNextLevel = 12;
    isBossLevel = false;
    spawnTimer = 0;
    pickupTimer = 0;
    bannerTimer = 0;

    enemies = [];
    bullets = [];
    enemyOrbs = [];
    pickups = [];
    particles = [];
    shockwaves = [];
    floatingTexts = [];
    trails = [];

    player.x = width / 2;
    player.targetX = width / 2;
    player.y = height - 105;
    player.tail = [];
    player.powerup = null;
    player.powerupTime = 0;
    player.fireTimer = 0;
    player.invulnTimer = 0;
    player.hitFlash = 0;

    bossUI.style.display = 'none';
    powerupTimerWrap.style.display = 'none';
    powerupBanner.classList.remove('show');
    gameOverScreen.style.display = 'none';
    updateHUD();
}

function startGame() {
    SoundFX.init();
    resetGame();
    startScreen.style.display = 'none';
    gameState = 'playing';
    lastFrameTime = performance.now();
}

function endGame() {
    gameState = 'over';
    SoundFX.gameOver();
    let best = score;
    try {
        const prevBest = parseInt(localStorage.getItem('sperm_survivor_best') || '0', 10);
        best = Math.max(prevBest, score);
        localStorage.setItem('sperm_survivor_best', String(best));
    } catch (_) {}

    finalStats.innerHTML =
        `Score: <strong>${score.toLocaleString()}</strong><br>` +
        `Kills: <strong>${kills}</strong><br>` +
        `Level Reached: <strong>${currentLevel}</strong><br>` +
        `Best Score: <strong>${best.toLocaleString()}</strong>`;
    gameOverScreen.style.display = 'flex';
}

startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);

// --- Update ---
function update(dt) {
    if (gameState !== 'playing') return;

    elapsedTime += dt;
    scrollY += 160 * dt;
    if (shakeIntensity > 0) {
        shakeIntensity = Math.max(0, shakeIntensity - 28 * dt);
    }
    if (player.invulnTimer > 0) player.invulnTimer -= dt;
    if (player.hitFlash > 0) player.hitFlash -= dt;

    if (bannerTimer > 0) {
        bannerTimer -= dt;
        if (bannerTimer <= 0) powerupBanner.classList.remove('show');
    }

    // Background bubbles
    for (let i = 0; i < bgBubbles.length; i++) {
        const b = bgBubbles[i];
        b.y += b.speed * dt;
        if (b.y > height + 10) {
            b.y = -10;
            b.x = Math.random() * width;
        }
    }

    // Keyboard movement
    const keySpeed = 420;
    if (keys.left) player.targetX -= keySpeed * dt;
    if (keys.right) player.targetX += keySpeed * dt;
    player.targetX = clamp(player.targetX, player.size + 8, width - player.size - 8);

    // Frame-rate independent exponential smoothing
    const smoothFactor = 1 - Math.exp(-15 * dt);
    player.x += (player.targetX - player.x) * smoothFactor;

    // Tail history
    player.tail.unshift({ x: player.x, y: player.y });
    if (player.tail.length > 16) player.tail.pop();

    // Auto-shooting (Vampire Survivors style)
    const fireInterval = player.powerup === 'coffee' ? 0.085 : 0.23;
    player.fireTimer += dt;
    while (player.fireTimer >= fireInterval) {
        player.fireTimer -= fireInterval;
        SoundFX.shoot();
        if (player.powerup === 'banana') {
            spawnBullet(player.x - 14, player.y - 10, 0, -680);
            spawnBullet(player.x + 14, player.y - 10, 0, -680);
            spawnBullet(player.x - 4, player.y - 8, -170, -640);
            spawnBullet(player.x + 4, player.y - 8, 170, -640);
        } else {
            spawnBullet(player.x, player.y - 14, 0, -680);
        }
    }

    // Bullets
    for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y < -40 || b.y > height + 40 || b.x < -40 || b.x > width + 40) {
            bullets.splice(i, 1);
        }
    }

    // Enemy hazard orbs (from Boss)
    for (let i = enemyOrbs.length - 1; i >= 0; i--) {
        const o = enemyOrbs[i];
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        if (o.y > height + 30 || o.x < -30 || o.x > width + 30) {
            enemyOrbs.splice(i, 1);
            continue;
        }
        if (Math.hypot(o.x - player.x, o.y - player.y) < o.r + player.size * 0.8) {
            enemyOrbs.splice(i, 1);
            if (player.powerup !== 'durex' && player.invulnTimer <= 0) {
                health -= 14;
                player.invulnTimer = 0.45;
                player.hitFlash = 0.2;
                shakeIntensity = Math.max(shakeIntensity, 8);
                SoundFX.hurt();
                updateHUD();
                if (health <= 0) {
                    endGame();
                    return;
                }
            }
        }
    }

    // Chili fire trail
    if (player.powerup === 'chili') {
        if (trails.length === 0 || Math.hypot(trails[trails.length - 1].x - player.x, trails[trails.length - 1].y - player.y) > 14) {
            trails.push({ x: player.x, y: player.y + 8, r: 22, life: 1.0 });
        }
    }
    for (let i = trails.length - 1; i >= 0; i--) {
        trails[i].life -= 0.75 * dt;
        if (trails[i].life <= 0) trails.splice(i, 1);
    }

    // Enemy Spawning
    if (!isBossLevel) {
        const spawnInterval = Math.max(0.24, 0.72 - currentLevel * 0.032);
        spawnTimer += dt;
        while (spawnTimer >= spawnInterval) {
            spawnTimer -= spawnInterval;
            let variant = 'normal';
            const roll = Math.random();
            if (currentLevel >= 4 && roll < 0.16) variant = 'tank';
            else if (currentLevel >= 2 && roll < 0.42) variant = 'runner';
            enemies.push(new Enemy(variant));

            if (currentLevel > 3 && Math.random() > 0.65) {
                enemies.push(new Enemy(Math.random() < 0.35 ? 'runner' : 'normal'));
            }
        }
    }

    // Pickup Spawning
    pickupTimer += dt;
    if (pickupTimer >= 5.2) {
        pickupTimer = 0;
        pickups.push(new Pickup());
    }

    // Enemies Update & Collisions
    for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        e.update(dt);
        const eRadius = e.getRadius();

        // 1) Bullet collisions
        for (let j = bullets.length - 1; j >= 0; j--) {
            const b = bullets[j];
            if (Math.hypot(e.x - b.x, e.y - b.y) < eRadius + b.r) {
                bullets.splice(j, 1);
                e.takeDamage(1, b.x, b.y);
                if (e.hp <= 0) break;
            }
        }

        // 2) Chili fire trail collisions
        if (e.hp > 0 && e.burnCooldown <= 0) {
            for (let t = 0; t < trails.length; t++) {
                const tr = trails[t];
                if (Math.hypot(e.x - tr.x, e.y - tr.y) < eRadius + tr.r) {
                    e.takeDamage(1, e.x, e.y);
                    e.burnCooldown = 0.28;
                    break;
                }
            }
        }

        // 3) Player collision
        if (e.hp > 0) {
            const shieldRadius = player.powerup === 'durex' ? 40 : player.size * 0.9;
            if (Math.hypot(e.x - player.x, e.y - player.y) < eRadius + shieldRadius) {
                if (player.powerup === 'durex') {
                    if (e.isBoss) {
                        if (e.durexCooldown <= 0) {
                            e.takeDamage(6, e.x, e.y);
                            e.durexCooldown = 0.25;
                            shakeIntensity = Math.max(shakeIntensity, 6);
                        }
                    } else {
                        e.hp = 0;
                    }
                } else if (player.invulnTimer <= 0) {
                    health -= e.isBoss ? 22 : 16;
                    player.invulnTimer = 0.5;
                    player.hitFlash = 0.22;
                    shakeIntensity = Math.max(shakeIntensity, 9);
                    SoundFX.hurt();
                    updateHUD();
                    if (health <= 0) {
                        endGame();
                        return;
                    }
                }
            }
        }

        if (e.hp <= 0) {
            enemies.splice(i, 1);
            handleEnemyKilled(e);
            continue;
        }

        if (e.isDead) {
            enemies.splice(i, 1);
        }
    }

    // Pickups
    for (let i = pickups.length - 1; i >= 0; i--) {
        const p = pickups[i];
        p.update(dt);
        if (Math.hypot(p.x - player.x, p.y - player.y) < p.r + player.size + 8) {
            SoundFX.pickup();
            const label = POWERUP_LABELS[p.type] || p.type.toUpperCase();
            showBanner(label + '!', 1.4);
            addFloatingText(p.x, p.y - 12, label, '#ffd700', 14);

            if (p.type === 'life') {
                health = Math.min(MAX_HEALTH, health + 30);
                updateHUD();
            } else if (p.type === 'diaper') {
                createExplosion(width / 2, height / 2, true, '#e879f9');
                SoundFX.pop(true);
                for (let k = enemies.length - 1; k >= 0; k--) {
                    const en = enemies[k];
                    if (en.isBoss) {
                        en.takeDamage(20, en.x, en.y);
                        if (en.hp <= 0) {
                            enemies.splice(k, 1);
                            handleEnemyKilled(en);
                        }
                    } else {
                        enemies.splice(k, 1);
                        handleEnemyKilled(en);
                    }
                }
                enemyOrbs = [];
            } else {
                player.powerup = p.type;
                player.powerupMaxTime = POWERUP_DURATION[p.type] || 7.0;
                player.powerupTime = player.powerupMaxTime;
                powerupNameEl.textContent = label;
                powerupTimerWrap.style.display = 'block';
            }
            pickups.splice(i, 1);
        } else if (p.y > height + 60) {
            pickups.splice(i, 1);
        }
    }

    // Active Powerup Timer
    if (player.powerup) {
        player.powerupTime -= dt;
        const pct = clamp((player.powerupTime / player.powerupMaxTime) * 100, 0, 100);
        powerupBar.style.width = pct + '%';
        if (player.powerupTime <= 0) {
            player.powerup = null;
            powerupTimerWrap.style.display = 'none';
        }
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.exp(-3.5 * dt);
        pt.vy *= Math.exp(-3.5 * dt);
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
    }

    // Shockwaves
    for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.life -= dt;
        const progress = 1 - clamp(sw.life / sw.maxLife, 0, 1);
        sw.radius = 8 + (sw.maxRadius - 8) * progress;
        if (sw.life <= 0) shockwaves.splice(i, 1);
    }

    // Floating Texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.y += ft.vy * dt;
        ft.life -= dt;
        if (ft.life <= 0) floatingTexts.splice(i, 1);
    }
}

// --- Draw ---
function draw() {
    ctx.save();

    if (shakeIntensity > 0.2) {
        const sx = (Math.random() - 0.5) * shakeIntensity * 2;
        const sy = (Math.random() - 0.5) * shakeIntensity * 2;
        ctx.translate(sx, sy);
    }

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#090d16');
    bgGrad.addColorStop(1, '#10192b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle scrolling grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.045)';
    ctx.lineWidth = 1;
    const gS = 56;
    const off = scrollY % gS;
    for (let x = 0; x < width; x += gS) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
    }
    for (let y = off; y < height; y += gS) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
    }

    // Parallax bubbles
    for (let i = 0; i < bgBubbles.length; i++) {
        const b = bgBubbles[i];
        ctx.fillStyle = `rgba(125, 211, 252, ${b.alpha})`;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
    }

    // Chili fire trails
    for (let i = 0; i < trails.length; i++) {
        const t = trails[i];
        ctx.save();
        ctx.globalAlpha = clamp(t.life, 0, 1) * 0.75;
        const grad = ctx.createRadialGradient(t.x, t.y, 2, t.x, t.y, t.r);
        grad.addColorStop(0, '#fde047');
        grad.addColorStop(0.5, '#f97316');
        grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // Shockwaves
    for (let i = 0; i < shockwaves.length; i++) {
        const sw = shockwaves[i];
        ctx.save();
        ctx.globalAlpha = clamp(sw.life / sw.maxLife, 0, 1) * 0.7;
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }

    // Pickups & Enemies
    for (let i = 0; i < pickups.length; i++) pickups[i].draw();
    for (let i = 0; i < enemies.length; i++) enemies[i].draw();

    // Enemy hazard orbs
    for (let i = 0; i < enemyOrbs.length; i++) {
        const o = enemyOrbs[i];
        ctx.fillStyle = '#ff5252';
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r * 0.45, 0, Math.PI * 2);
        ctx.fill();
    }

    // Bullets (glowing seed projectiles)
    for (let i = 0; i < bullets.length; i++) {
        const b = bullets[i];
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.beginPath();
        ctx.ellipse(b.x, b.y + 7, 3, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
    }

    // Player Tail
    if (player.tail.length > 1) {
        ctx.lineCap = 'round';
        for (let i = 0; i < player.tail.length - 1; i++) {
            const p1 = player.tail[i];
            const p2 = player.tail[i + 1];
            const osc1 = Math.sin(elapsedTime * 14 + i * 0.55) * 6;
            const osc2 = Math.sin(elapsedTime * 14 + (i + 1) * 0.55) * 6;
            const ratio = 1 - i / player.tail.length;
            ctx.strokeStyle = player.hitFlash > 0 ? '#fca5a5' : `rgba(255, 255, 255, ${0.35 + ratio * 0.65})`;
            ctx.lineWidth = Math.max(1.5, 11 * ratio);
            ctx.beginPath();
            ctx.moveTo(p1.x + osc1, p1.y + i * 4.5);
            ctx.lineTo(p2.x + osc2, p2.y + (i + 1) * 4.5);
            ctx.stroke();
        }
    }

    // Player Head
    ctx.save();
    ctx.translate(player.x, player.y);
    if (player.invulnTimer > 0 && Math.floor(elapsedTime * 20) % 2 === 0) {
        ctx.globalAlpha = 0.55;
    }

    if (player.powerup === 'durex') {
        // Shield aura + aspect-preserved durex.png
        ctx.beginPath();
        ctx.arc(0, 0, 40, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(96, 165, 250, 0.2)';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#60a5fa';
        ctx.stroke();
        drawAspectImage(durexImg, 0, 0, 68);
    } else {
        // Glow
        if (player.powerup === 'coffee' || player.powerup === 'chili') {
            ctx.beginPath();
            ctx.arc(0, 0, 27, 0, Math.PI * 2);
            ctx.fillStyle = player.powerup === 'chili' ? 'rgba(249, 115, 22, 0.28)' : 'rgba(251, 191, 36, 0.28)';
            ctx.fill();
        }

        // Sperm head
        ctx.fillStyle = player.hitFlash > 0 ? '#fca5a5' : '#ffffff';
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, 20, 0, 0, Math.PI * 2);
        ctx.fill();

        // Eyes
        ctx.fillStyle = '#090d16';
        ctx.beginPath();
        ctx.arc(-5.5, -5, 3, 0, Math.PI * 2);
        ctx.arc(5.5, -5, 3, 0, Math.PI * 2);
        ctx.fill();

        // Determined eyebrows
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-9, -9);
        ctx.lineTo(-3, -7);
        ctx.moveTo(9, -9);
        ctx.lineTo(3, -7);
        ctx.stroke();

        if (player.powerup === 'banana') {
            drawAspectImage(bananaImg, 0, -34, 42);
        }
    }
    ctx.restore();

    // Particles
    for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        ctx.save();
        ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // Floating Texts
    ctx.textAlign = 'center';
    for (let i = 0; i < floatingTexts.length; i++) {
        const ft = floatingTexts[i];
        ctx.save();
        ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
        ctx.font = `900 ${ft.size}px 'Outfit', 'Segoe UI', sans-serif`;
        ctx.fillStyle = '#000000';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
    }

    ctx.restore();
}

function loop(now) {
    const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
    lastFrameTime = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
}

updateHUD();
requestAnimationFrame(loop);
