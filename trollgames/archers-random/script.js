const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const playerHealthBar = document.getElementById('player-health');
const playerHpText = document.getElementById('player-hp-text');
const enemyHealthBar = document.getElementById('enemy-total-health');
const enemyHpText = document.getElementById('enemy-hp-text');
const enemyCountDisplay = document.getElementById('enemy-count');
const scoreVal = document.getElementById('score-val');
const messageToast = document.getElementById('message-toast');
const controlsHint = document.getElementById('controls-hint');

const gameOverScreen = document.getElementById('game-over');
const winnerEmoji = document.getElementById('winner-emoji');
const winnerText = document.getElementById('winner-text');
const statsText = document.getElementById('stats-text');
const btnPlayAgain = document.getElementById('btn-play-again');
const btnMute = document.getElementById('btn-mute');
const btnRestart = document.getElementById('btn-restart');

// Load Assets
const bananaImg = new Image();
bananaImg.src = 'chuoi....png';
const durexImg = new Image();
durexImg.src = 'durex.png';

// Config
let width = 1000, height = 600;
const gravity = 0.08;
const groundH = 72;

// Audio (Web Audio API)
let muted = false;
let audioCtx = null;
function playTone(freq, dur, type = 'sine', vol = 0.06, slideTo = null) {
    if (muted) return;
    if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) audioCtx = new Ctx();
    }
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + dur);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
}

// State
let gameState = 'playing';
let playerHealth = 100;
let score = 0;
let screenShake = 0;
let toastTimer = null;
let dragStart = { x: 0, y: 0 };
let currentDrag = { x: 0, y: 0 };
let isDragging = false;
let hasShotOnce = false;

let projectiles = [];
let particles = [];
let floatingTexts = [];
let stars = [];
let buildings = [];

const player = { x: 110, y: 0, color: '#22d3ee', recoil: 0, hitFlash: 0 };
let enemies = [];
const ENEMY_COUNT = 3;

const playerHitMsgs = [
    "100% PREGNANT! 🤰", "TWO LINES! ||", "CONGRATS MAMA! 🤱",
    "DIAPER DEBT +$999k", "EMOTIONAL DAMAGE! 😭", "BULLSEYE! 🎯",
    "KNOCKED UP! 🚩", "BUN IN THE OVEN! 🍞", "WHO'S THE DADDY? 🤔"
];

const enemyTaunts = [
    "SKILL ISSUE! 🤡", "L + RATIO + NOOB", "EASY CLAP!",
    "STAY MAD, BRO!", "SAFE AND SECURE! 🛡️", "PROTECTION DEPLOYED!"
];

function initScenery() {
    stars = Array.from({ length: 55 }, () => ({
        x: Math.random() * width,
        y: Math.random() * (height - groundH - 80),
        r: 0.8 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2
    }));
    buildings = [];
    let bx = 0;
    while (bx < width + 80) {
        const bw = 45 + Math.random() * 65;
        const bh = 60 + Math.random() * 150;
        buildings.push({ x: bx, w: bw, h: bh });
        bx += bw + 6;
    }
}

function resize() {
    const dpr = window.devicePixelRatio || 1;
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const floorY = height - groundH;
    player.x = Math.max(85, Math.min(140, width * 0.12));
    player.y = floorY;

    if (enemies.length === 0) {
        spawnEnemies();
    } else {
        enemies.forEach((e, idx) => {
            e.y = floorY;
            e.x = width - 100 - idx * Math.min(115, width * 0.12);
        });
    }
    initScenery();
}

function spawnEnemies() {
    enemies = [];
    const floorY = height - groundH;
    const spacing = Math.min(115, Math.max(70, width * 0.12));
    for (let i = 0; i < ENEMY_COUNT; i++) {
        enemies.push({
            id: i,
            x: width - 95 - i * spacing,
            y: floorY,
            hp: 100,
            color: '#f472b6',
            hitFlash: 0,
            recoil: 0,
            nextShot: Date.now() + 1200 + Math.random() * 2200
        });
    }
}

function resetGame() {
    gameState = 'playing';
    playerHealth = 100;
    score = 0;
    projectiles = [];
    particles = [];
    floatingTexts = [];
    player.recoil = 0;
    player.hitFlash = 0;
    spawnEnemies();

    playerHealthBar.style.width = '100%';
    playerHpText.textContent = '100 HP';
    scoreVal.textContent = '0';
    updateEnemyHUD();
    gameOverScreen.classList.add('hidden');
}

function showToast(text) {
    messageToast.textContent = text;
    messageToast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => messageToast.classList.add('hidden'), 1800);
}

function showFloatingText(x, y, text, color, isBig = false) {
    floatingTexts.push({ x, y, text, color, life: 1.0, vy: -1.1, isBig });
}

function createParticles(x, y, color, n = 16) {
    for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 2 + Math.random() * 6;
        particles.push({
            x, y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 1,
            life: 1.0,
            size: 2.5 + Math.random() * 3.5,
            color
        });
    }
}

function createBabyParticles(x, y) {
    for (let i = 0; i < 6; i++) {
        particles.push({
            x, y,
            vx: (Math.random() - 0.5) * 8,
            vy: -5 - Math.random() * 5,
            life: 1.4,
            color: '#fff',
            isBaby: true
        });
    }
}

// --- Character Drawing ---
function drawCharacter(x, y, color, aimAngle = 0, isEnemy = false, hp = 100, recoil = 0, hitFlash = 0) {
    if (hp <= 0) return;
    ctx.save();
    ctx.translate(x, y);

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isEnemy) {
        const sc = 1 + (1 - hp / 100) * 0.35;
        ctx.scale(-sc, sc);
    }

    const strokeCol = hitFlash > 0 ? '#ffffff' : color;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const bob = Math.sin(Date.now() * 0.005 + x) * 2;

    // Legs
    ctx.beginPath();
    ctx.moveTo(0, -24 + bob);
    ctx.lineTo(-10, 0);
    ctx.moveTo(0, -24 + bob);
    ctx.lineTo(10, 0);
    ctx.stroke();

    // Body / Dress
    if (isEnemy) {
        ctx.fillStyle = hitFlash > 0 ? 'rgba(255,255,255,0.7)' : 'rgba(244, 114, 182, 0.35)';
        ctx.beginPath();
        ctx.moveTo(0, -56 + bob);
        ctx.lineTo(-15, -16 + bob);
        ctx.lineTo(15, -16 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Pregnancy belly
        const preg = Math.max(0, 1 - hp / 100);
        if (preg > 0.05) {
            ctx.fillStyle = '#fbcfe8';
            ctx.beginPath();
            ctx.arc(6, -30 + bob, preg * 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
    } else {
        ctx.beginPath();
        ctx.moveTo(0, -56 + bob);
        ctx.lineTo(0, -24 + bob);
        ctx.stroke();
    }

    // Head
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, -68 + bob, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hair / Headband
    if (isEnemy) {
        ctx.beginPath();
        ctx.moveTo(-11, -74 + bob);
        ctx.lineTo(-17, -50 + bob);
        ctx.moveTo(11, -74 + bob);
        ctx.lineTo(16, -52 + bob);
        ctx.stroke();
    } else {
        // Cool headband
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-12, -72 + bob);
        ctx.lineTo(12, -72 + bob);
        ctx.stroke();
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 4;
    }

    // Eyes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(4, -68 + bob, 2.3, 0, Math.PI * 2);
    ctx.fill();

    // Floating mini HP bar above character
    ctx.save();
    if (isEnemy) ctx.scale(-1, 1);
    const barW = 46;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.beginPath();
    ctx.roundRect(-barW / 2, -96 + bob, barW, 7, 4);
    ctx.fill();
    ctx.fillStyle = hp > 35 ? '#22c55e' : '#ef4444';
    ctx.beginPath();
    ctx.roundRect(-barW / 2 + 1, -95 + bob, Math.max(0, (barW - 2) * (hp / 100)), 5, 3);
    ctx.fill();
    ctx.restore();

    // Arm & Weapon
    ctx.translate(0, -46 + bob);
    ctx.rotate(aimAngle);
    const kick = -recoil * 7;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(20 + kick, 0);
    ctx.stroke();

    if (!isEnemy) {
        if (bananaImg.complete && bananaImg.naturalWidth > 0) {
            ctx.drawImage(bananaImg, 8 + kick, -22, 54, 44);
        }
    } else {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(20 + kick, 0, 20, -Math.PI / 2.2, Math.PI / 2.2);
        ctx.stroke();
    }

    ctx.restore();
}

// --- Projectiles ---
class Projectile {
    constructor(x, y, vx, vy, owner, type) {
        this.x = x; this.y = y; this.vx = vx; this.vy = vy;
        this.owner = owner;
        this.type = type;
        this.angle = Math.atan2(vy, vx);
        this.active = true;
        this.trail = [];
    }

    update() {
        this.trail.push({ x: this.x, y: this.y });
        if (this.trail.length > 10) this.trail.shift();

        this.x += this.vx;
        this.vy += gravity;
        this.y += this.vy;
        this.angle = Math.atan2(this.vy, this.vx);

        if (this.owner === 'player') {
            for (const e of enemies) {
                if (e.hp > 0 && Math.hypot(this.x - e.x, this.y - (e.y - 45)) < 34) {
                    this.onHit(e);
                    this.active = false;
                    break;
                }
            }
        } else {
            if (Math.hypot(this.x - player.x, this.y - (player.y - 45)) < 32) {
                this.onHit(player);
                this.active = false;
            }
        }

        if (this.y > height - groundH || this.x < -120 || this.x > width + 120) {
            if (this.y > height - groundH) {
                createParticles(this.x, height - groundH, '#94a3b8', 6);
            }
            this.active = false;
        }
    }

    onHit(target) {
        const dmg = (this.type === 'sperm' ? 42 : 24) + Math.random() * 14;
        screenShake = 8;
        playTone(180, 0.14, 'sawtooth', 0.08, 70);

        if (this.owner === 'player') {
            target.hp = Math.max(0, target.hp - dmg);
            target.hitFlash = 1;
            score += Math.floor(dmg * 2);
            scoreVal.textContent = score;
            createParticles(this.x, this.y, '#fbbf24', 18);

            const msg = playerHitMsgs[Math.floor(Math.random() * playerHitMsgs.length)];
            showFloatingText(target.x, target.y - 115, msg, '#fbbf24', true);
            showToast('YOU: ' + msg);

            if (target.hp <= 0) {
                createParticles(target.x, target.y - 45, '#ffffff', 35);
                createBabyParticles(target.x, target.y - 45);
                showFloatingText(target.x, target.y - 145, "BABY DELIVERED! 👶", '#f472b6', true);
                playTone(523, 0.14, 'triangle', 0.08, 880);
            }
        } else {
            playerHealth = Math.max(0, playerHealth - dmg);
            player.hitFlash = 1;
            playerHealthBar.style.width = playerHealth + '%';
            playerHpText.textContent = Math.ceil(playerHealth) + ' HP';
            createParticles(this.x, this.y, '#22d3ee', 18);

            const msg = enemyTaunts[Math.floor(Math.random() * enemyTaunts.length)];
            showFloatingText(player.x, player.y - 115, msg, '#ef4444', true);
            showToast('ENEMY: ' + msg);
        }

        updateEnemyHUD();
        if (playerHealth <= 0) endGame(false);
        else if (enemies.every(e => e.hp <= 0)) endGame(true);
    }

    draw() {
        // Trail
        for (let i = 0; i < this.trail.length; i++) {
            const pt = this.trail[i];
            ctx.fillStyle = this.owner === 'player'
                ? `rgba(34, 211, 238, ${(i / this.trail.length) * 0.4})`
                : `rgba(244, 114, 182, ${(i / this.trail.length) * 0.4})`;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, (i / this.trail.length) * 5, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);

        if (this.type === 'sperm') {
            ctx.fillStyle = '#ffffff';
            ctx.shadowColor = '#22d3ee';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc(10, 0, 9, 0, Math.PI * 2);
            ctx.fill();

            ctx.beginPath();
            ctx.lineWidth = 4;
            ctx.strokeStyle = '#ffffff';
            ctx.lineCap = 'round';
            ctx.moveTo(2, 0);
            for (let i = 0; i < 32; i++) {
                ctx.lineTo(-i, Math.sin(i * 0.18 + Date.now() * 0.02) * (i * 0.16));
            }
            ctx.stroke();
        } else {
            ctx.rotate(-this.angle * 0.75);
            if (durexImg.complete && durexImg.naturalWidth > 0) {
                ctx.drawImage(durexImg, -36, -22, 72, 44);
            } else {
                ctx.fillStyle = '#f472b6';
                ctx.fillRect(-14, -10, 28, 20);
            }
        }
        ctx.restore();
    }
}

function updateEnemyHUD() {
    const aliveCount = enemies.filter(e => e.hp > 0).length;
    const totalHP = enemies.reduce((sum, e) => sum + e.hp, 0);
    const maxHP = ENEMY_COUNT * 100;
    enemyCountDisplay.textContent = `ENEMIES: ${aliveCount}`;
    enemyHpText.textContent = `${Math.ceil(totalHP)} HP`;
    enemyHealthBar.style.width = (totalHP / maxHP * 100) + '%';
}

function endGame(win) {
    gameState = 'gameOver';
    const kos = enemies.filter(e => e.hp <= 0).length;
    if (win) {
        winnerEmoji.textContent = '🏆';
        winnerText.textContent = 'CONGRATS DADDY! 👑';
        winnerText.style.color = '#fbbf24';
        statsText.innerHTML = `You defeated all <b>${ENEMY_COUNT}</b> rivals!<br>Final Score: <b>${score}</b>`;
        [523, 659, 784].forEach((f, i) => setTimeout(() => playTone(f, 0.2, 'triangle', 0.08), i * 100));
    } else {
        winnerEmoji.textContent = '🤡';
        winnerText.textContent = 'ALIMONY DEBTOR! 😭';
        winnerText.style.color = '#ef4444';
        statsText.innerHTML = `You knocked out <b>${kos}</b> rivals before falling.<br>Final Score: <b>${score}</b>`;
        [330, 261, 196].forEach((f, i) => setTimeout(() => playTone(f, 0.22, 'sawtooth', 0.06), i * 120));
    }
    gameOverScreen.classList.remove('hidden');
}

// --- Input ---
function onStart(x, y) {
    if (gameState !== 'playing') return;
    dragStart = { x, y };
    currentDrag = { x, y };
    isDragging = true;
}

function onMove(x, y) {
    if (isDragging) currentDrag = { x, y };
}

function onEnd(x, y) {
    if (!isDragging) return;
    isDragging = false;
    const dx = dragStart.x - x;
    const dy = dragStart.y - y;
    const power = Math.min(Math.hypot(dx, dy) * 0.085, 18);
    const angle = Math.atan2(dy, dx);

    if (power > 2.5) {
        const vx = Math.cos(angle) * power;
        const vy = Math.sin(angle) * power;
        projectiles.push(new Projectile(player.x + 15, player.y - 46, vx, vy, 'player', 'sperm'));
        player.recoil = 1;
        playTone(300, 0.1, 'triangle', 0.07, 580);
        if (!hasShotOnce) {
            hasShotOnce = true;
            controlsHint.classList.add('hidden');
        }
    }
}

canvas.addEventListener('mousedown', e => onStart(e.clientX, e.clientY));
window.addEventListener('mousemove', e => onMove(e.clientX, e.clientY));
window.addEventListener('mouseup', e => onEnd(e.clientX, e.clientY));

canvas.addEventListener('touchstart', e => {
    if (e.touches.length > 0) {
        e.preventDefault();
        onStart(e.touches[0].clientX, e.touches[0].clientY);
    }
}, { passive: false });
window.addEventListener('touchmove', e => {
    if (isDragging && e.touches.length > 0) {
        onMove(e.touches[0].clientX, e.touches[0].clientY);
    }
}, { passive: false });
window.addEventListener('touchend', e => {
    if (isDragging && e.changedTouches.length > 0) {
        onEnd(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
    }
});

// --- Enemy AI ---
function enemyBehavior() {
    const now = Date.now();
    enemies.forEach(e => {
        if (e.hp > 0 && now > e.nextShot) {
            const dx = player.x - e.x;
            const randVy = -4.0 - Math.random() * 5.0;
            const t = (2 * -randVy) / gravity;
            const vx = (dx / t) + (Math.random() * 2.4 - 1.2);
            projectiles.push(new Projectile(e.x - 15, e.y - 46, vx, randVy, 'enemy', 'condom'));
            e.recoil = 1;
            e.nextShot = now + 1800 + Math.random() * 2400;
        }
    });
}

// --- Background Drawing ---
function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#090d1a');
    sky.addColorStop(0.65, '#17254a');
    sky.addColorStop(1, '#1e293b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Stars
    const t = Date.now() * 0.002;
    stars.forEach(s => {
        ctx.fillStyle = `rgba(255, 255, 255, ${0.3 + 0.5 * Math.abs(Math.sin(t + s.phase))})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
    });

    // City Silhouette
    const floorY = height - groundH;
    ctx.fillStyle = 'rgba(11, 16, 33, 0.7)';
    buildings.forEach(b => {
        ctx.fillRect(b.x, floorY - b.h, b.w, b.h);
    });

    // Ground
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, floorY, width, groundH);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, floorY, width, 6);
}

// --- Main Loop ---
function loop() {
    ctx.save();
    if (screenShake > 0) {
        ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
        screenShake *= 0.85;
        if (screenShake < 0.4) screenShake = 0;
    }

    drawBackground();

    // Update timers
    if (player.recoil > 0) player.recoil = Math.max(0, player.recoil - 0.08);
    if (player.hitFlash > 0) player.hitFlash = Math.max(0, player.hitFlash - 0.1);
    enemies.forEach(e => {
        if (e.recoil > 0) e.recoil = Math.max(0, e.recoil - 0.08);
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - 0.1);
    });

    // Aim angle
    let pAngle = -0.25;
    if (isDragging) {
        pAngle = Math.atan2(dragStart.y - currentDrag.y, dragStart.x - currentDrag.x);
    }

    // Characters
    drawCharacter(player.x, player.y, player.color, pAngle, false, playerHealth, player.recoil, player.hitFlash);
    enemies.forEach(e => drawCharacter(e.x, e.y, e.color, -0.35, true, e.hp, e.recoil, e.hitFlash));

    // Projectiles
    projectiles = projectiles.filter(p => p.active);
    projectiles.forEach(p => { p.update(); p.draw(); });

    if (gameState === 'playing') enemyBehavior();

    // Aiming Trajectory Dots
    if (isDragging) {
        const dx = dragStart.x - currentDrag.x;
        const dy = dragStart.y - currentDrag.y;
        const pwr = Math.min(Math.hypot(dx, dy) * 0.085, 18);
        const ang = Math.atan2(dy, dx);
        let tx = player.x + 15, ty = player.y - 46;
        let tvx = Math.cos(ang) * pwr, tvy = Math.sin(ang) * pwr;

        for (let i = 0; i < 45; i++) {
            tx += tvx * 2;
            tvy += gravity * 2;
            ty += tvy * 2;
            if (ty > height - groundH) break;
            ctx.fillStyle = `rgba(251, 191, 36, ${Math.max(0.1, 1 - i / 45)})`;
            ctx.beginPath();
            ctx.arc(tx, ty, 3.2 - i * 0.04, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // Particles
    particles = particles.filter(p => (p.life -= 0.02) > 0);
    particles.forEach(p => {
        p.x += p.vx; p.y += p.vy;
        if (p.isBaby) {
            p.vy += gravity * 2;
            ctx.font = '22px sans-serif';
            ctx.fillText('👶', p.x, p.y);
        } else {
            ctx.globalAlpha = Math.max(0, p.life);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size || 3, 0, Math.PI * 2);
            ctx.fill();
        }
    });
    ctx.globalAlpha = 1;

    // Floating Combat Text
    floatingTexts = floatingTexts.filter(t => (t.life -= 0.016) > 0);
    floatingTexts.forEach(t => {
        t.y += t.vy;
        ctx.save();
        ctx.globalAlpha = Math.max(0, t.life);
        ctx.font = t.isBig ? '900 24px Outfit, sans-serif' : '700 16px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#090d1a';
        ctx.lineWidth = 4;
        ctx.strokeText(t.text, t.x, t.y);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, t.y);
        ctx.restore();
    });

    ctx.restore();
    requestAnimationFrame(loop);
}

// Controls
btnPlayAgain.onclick = resetGame;
btnRestart.onclick = resetGame;
btnMute.onclick = () => {
    muted = !muted;
    btnMute.textContent = muted ? '🔇' : '🔊';
};

window.addEventListener('resize', resize);
resize();
loop();
