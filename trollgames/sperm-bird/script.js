const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');
const highScoreElement = document.getElementById('high-score');
const finalScoreElement = document.getElementById('final-score');
const finalHighScoreElement = document.getElementById('final-high-score');
const deathMsgEl = document.getElementById('death-msg');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const muteBtn = document.getElementById('mute-btn');
const bgLayer = document.getElementById('background-layer');

// Balanced Flappy Constants (normalized to 60fps via dt)
const GRAVITY = 0.42;
const JUMP_STRENGTH = -7.6;
const PIPE_SPEED = 3.2;
const PIPE_SPAWN_MS = 1750;
const PIPE_WIDTH = 82;
const PIPE_GAP = 168;
const BIRD_RADIUS = 16;

let tailPhase = 0;
let gameRunning = false;
let score = 0;
let highScore = Number(localStorage.getItem('spermBirdHighScore')) || 0;
let muted = false;
let audioCtx = null;

const bird = {
    x: 110,
    y: 300,
    vy: 0,
    rotation: 0
};

let pipes = [];
let pills = [];
let particles = [];
let floatingTexts = [];
let lastPipeTime = 0;
let lastFrameTime = 0;
let bgOffset = 0;
let screenShake = 0;

// Assets
const condomImg = new Image();
condomImg.src = 'assets/condom.png';
const pillImg = new Image();
pillImg.src = 'assets/pill.png';

highScoreElement.textContent = highScore;

// Web Audio API SFX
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

function resize() {
    const container = canvas.parentElement;
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
    bird.x = Math.min(130, canvas.width * 0.26);
    if (!gameRunning) bird.y = canvas.height / 2;
}

window.addEventListener('resize', resize);
resize();

function jump() {
    if (!gameRunning) return;
    bird.vy = JUMP_STRENGTH;
    playTone(340, 0.09, 'triangle', 0.06, 560);

    for (let i = 0; i < 8; i++) {
        particles.push({
            x: bird.x - 10,
            y: bird.y,
            size: Math.random() * 4 + 2,
            vx: -Math.random() * 3 - 1.5,
            vy: (Math.random() - 0.5) * 3.5,
            life: 1.0,
            color: '#ffffff'
        });
    }
}

// Input Listeners
window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        if (gameRunning) {
            jump();
        } else if (startScreen.style.display !== 'none' || gameOverScreen.style.display !== 'none') {
            startGame();
        }
    }
});

canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    jump();
}, { passive: false });

canvas.addEventListener('mousedown', jump);
startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);
muteBtn.addEventListener('click', () => {
    muted = !muted;
    muteBtn.textContent = muted ? '🔇' : '🔊';
});

function startGame() {
    gameRunning = true;
    score = 0;
    scoreElement.textContent = score;
    bird.y = canvas.height / 2;
    bird.vy = 0;
    bird.rotation = 0;
    pipes = [];
    pills = [];
    particles = [];
    floatingTexts = [];
    screenShake = 0;
    lastPipeTime = performance.now() - 800;
    lastFrameTime = performance.now();
    startScreen.style.display = 'none';
    gameOverScreen.style.display = 'none';
    requestAnimationFrame(update);
}

const deathMessages = [
    "Blocked by Durex! MISSION FAILED.",
    "The wall was too thick!",
    "No entry today!",
    "Safe sex in action!",
    "Terminated by latex!",
    "Access denied!"
];

function triggerGameOver() {
    gameRunning = false;
    screenShake = 10;
    playTone(220, 0.25, 'sawtooth', 0.07, 85);

    const msg = deathMessages[Math.floor(Math.random() * deathMessages.length)];
    deathMsgEl.textContent = msg;

    if (score > highScore) {
        highScore = score;
        localStorage.setItem('spermBirdHighScore', highScore);
    }
    highScoreElement.textContent = highScore;
    finalScoreElement.textContent = score;
    finalHighScoreElement.textContent = highScore;
    gameOverScreen.style.display = 'flex';
}

function spawnPipe() {
    const minH = 70;
    const maxH = Math.max(minH + 20, canvas.height - PIPE_GAP - minH);
    const topHeight = Math.random() * (maxH - minH) + minH;

    pipes.push({
        x: canvas.width + 20,
        topHeight,
        passed: false
    });

    // 35% chance to spawn a bonus pill inside the gap
    if (Math.random() < 0.35) {
        pills.push({
            x: canvas.width + 20 + PIPE_WIDTH / 2,
            y: topHeight + PIPE_GAP / 2,
            r: 18,
            collected: false
        });
    }
}

function drawPipe(x, y, w, h, isTop) {
    if (h <= 0) return;

    // Sleek neon-pink latex column
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#9d174d');
    grad.addColorStop(0.35, '#f43f5e');
    grad.addColorStop(0.7, '#be185d');
    grad.addColorStop(1, '#831843');

    ctx.fillStyle = grad;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;

    const capH = 26;
    const capPad = 6;

    if (isTop) {
        ctx.fillRect(x, 0, w, Math.max(0, h - capH));
        ctx.strokeRect(x, -2, w, Math.max(0, h - capH + 2));
        // Cap
        ctx.beginPath();
        ctx.roundRect(x - capPad, h - capH, w + capPad * 2, capH, 8);
        ctx.fill();
        ctx.stroke();
    } else {
        ctx.fillRect(x, y + capH, w, Math.max(0, h - capH));
        ctx.strokeRect(x, y + capH, w, Math.max(0, h - capH + 2));
        // Cap
        ctx.beginPath();
        ctx.roundRect(x - capPad, y, w + capPad * 2, capH, 8);
        ctx.fill();
        ctx.stroke();
    }

    // Crisp un-stretched condom emblem near the cap
    if (condomImg.complete && condomImg.naturalWidth > 0 && h > 64) {
        const iconSize = 42;
        const iconY = isTop ? h - capH - iconSize - 8 : y + capH + 8;
        ctx.drawImage(condomImg, x + (w - iconSize) / 2, iconY, iconSize, iconSize);
    }
}

function drawBird() {
    ctx.save();
    ctx.translate(bird.x, bird.y);
    ctx.rotate(bird.rotation);

    // Organic tapering tail
    tailPhase += 0.22;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    let prevX = -10;
    let prevY = 0;
    for (let j = 1; j <= 18; j++) {
        const xOff = -10 - j * 2.5;
        const yOff = Math.sin(tailPhase + j * 0.4) * (j * 0.45);
        ctx.beginPath();
        ctx.lineWidth = Math.max(1.5, 9 * (1 - j / 19));
        ctx.moveTo(prevX, prevY);
        ctx.lineTo(xOff, yOff);
        ctx.stroke();
        prevX = xOff;
        prevY = yOff;
    }

    // Head with soft glow
    ctx.save();
    ctx.shadowBlur = 16;
    ctx.shadowColor = 'rgba(0, 242, 255, 0.55)';
    const headGrad = ctx.createRadialGradient(4, -5, 2, 0, 0, 20);
    headGrad.addColorStop(0, '#ffffff');
    headGrad.addColorStop(0.75, '#e2e8f0');
    headGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 19, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Proper upright eyes & mischievous smirk
    ctx.fillStyle = '#0f172a';
    // Left eye & Right eye
    ctx.beginPath();
    ctx.arc(4, -5, 2.5, 0, Math.PI * 2);
    ctx.arc(12, -5, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Angry/cheeky eyebrows
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(1, -9); ctx.lineTo(6, -7);
    ctx.moveTo(15, -9); ctx.lineTo(10, -7);
    ctx.stroke();

    // Smirk
    ctx.beginPath();
    ctx.arc(8, 1, 5, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    ctx.restore();
}

function update(timestamp) {
    if (!gameRunning) return;

    const dtMs = Math.min(34, timestamp - (lastFrameTime || timestamp));
    lastFrameTime = timestamp;
    const dt = dtMs / 16.6667; // 1.0 at 60fps

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    if (screenShake > 0) {
        ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
        screenShake *= 0.85;
    }

    // Parallax background
    bgOffset -= 0.6 * dt;
    bgLayer.style.backgroundPosition = `${bgOffset}px 0`;

    // Bird physics
    bird.vy += GRAVITY * dt;
    bird.y += bird.vy * dt;
    bird.rotation = Math.min(Math.PI / 3.5, Math.max(-Math.PI / 4, bird.vy * 0.08));

    // Ceiling & floor check
    if (bird.y + BIRD_RADIUS > canvas.height || bird.y - BIRD_RADIUS < 0) {
        ctx.restore();
        triggerGameOver();
        return;
    }

    // Spawn pipes
    if (timestamp - lastPipeTime > PIPE_SPAWN_MS) {
        spawnPipe();
        lastPipeTime = timestamp;
    }

    // Update & draw pipes
    const speedBoost = 1 + Math.min(0.45, score * 0.01);
    for (let i = pipes.length - 1; i >= 0; i--) {
        const p = pipes[i];
        p.x -= PIPE_SPEED * speedBoost * dt;

        drawPipe(p.x, 0, PIPE_WIDTH, p.topHeight, true);
        const bottomY = p.topHeight + PIPE_GAP;
        drawPipe(p.x, bottomY, PIPE_WIDTH, canvas.height - bottomY, false);

        if (!p.passed && p.x + PIPE_WIDTH < bird.x) {
            p.passed = true;
            score++;
            scoreElement.textContent = score;
            playTone(660, 0.08, 'sine', 0.05, 880);
        }

        // Accurate circle-vs-rect collision
        const hitX = bird.x + BIRD_RADIUS - 3 > p.x && bird.x - BIRD_RADIUS + 3 < p.x + PIPE_WIDTH;
        const hitY = bird.y - BIRD_RADIUS + 3 < p.topHeight || bird.y + BIRD_RADIUS - 3 > bottomY;
        if (hitX && hitY) {
            ctx.restore();
            triggerGameOver();
            return;
        }

        if (p.x + PIPE_WIDTH < -20) {
            pipes.splice(i, 1);
        }
    }

    // Bonus Pills
    for (let i = pills.length - 1; i >= 0; i--) {
        const pl = pills[i];
        pl.x -= PIPE_SPEED * speedBoost * dt;
        const bobY = pl.y + Math.sin(timestamp * 0.006 + i) * 6;

        if (!pl.collected && Math.hypot(bird.x - pl.x, bird.y - bobY) < BIRD_RADIUS + pl.r) {
            pl.collected = true;
            score += 3;
            scoreElement.textContent = score;
            playTone(784, 0.14, 'triangle', 0.07, 1175);
            floatingTexts.push({ x: pl.x, y: bobY - 12, text: '+3 BONUS!', life: 1.0 });
            for (let k = 0; k < 12; k++) {
                particles.push({
                    x: pl.x, y: bobY,
                    vx: (Math.random() - 0.5) * 6,
                    vy: (Math.random() - 0.5) * 6,
                    size: 3.5,
                    life: 1.0,
                    color: '#00f2ff'
                });
            }
            pills.splice(i, 1);
            continue;
        }

        if (pillImg.complete && pillImg.naturalWidth > 0) {
            ctx.save();
            ctx.shadowBlur = 14;
            ctx.shadowColor = '#00f2ff';
            ctx.drawImage(pillImg, pl.x - 18, bobY - 18, 36, 36);
            ctx.restore();
        }

        if (pl.x < -40) pills.splice(i, 1);
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= 0.025 * dt;
        if (pt.life <= 0) {
            particles.splice(i, 1);
            continue;
        }
        ctx.globalAlpha = pt.life;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Bird
    drawBird();

    // Floating Texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.y -= 1.2 * dt;
        ft.life -= 0.02 * dt;
        if (ft.life <= 0) {
            floatingTexts.splice(i, 1);
            continue;
        }
        ctx.save();
        ctx.globalAlpha = ft.life;
        ctx.font = '900 18px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#00f2ff';
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
    }

    ctx.restore();
    requestAnimationFrame(update);
}
