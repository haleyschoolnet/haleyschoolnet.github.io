/**
 * Sperm Surfer: Canal Run
 * Biological endless runner with delta-time physics, responsive controls,
 * procedural Web Audio SFX, and upgraded canvas effects.
 */

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreVal = document.getElementById('score-val');
const distanceVal = document.getElementById('distance-val');
const finalScoreVal = document.getElementById('final-score-val');
const finalDistanceVal = document.getElementById('final-distance-val');
const highScoreVal = document.getElementById('high-score');
const gameOverMsg = document.getElementById('game-over-msg');
const menuOverlay = document.getElementById('menu-overlay');
const gameOverOverlay = document.getElementById('game-over');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const muteBtn = document.getElementById('mute-btn');

// Assets
const ASSETS = {
    condom: new Image(),
    pill: new Image()
};
ASSETS.condom.src = 'condom.png';
ASSETS.pill.src = 'pill.png';

// Delta-time normalized configuration (units in px, seconds)
const CONFIG = {
    gravity: 2350,          // px/s^2
    jumpVelocity: 820,      // px/s upward
    fastFallVelocity: -950, // px/s downward
    slideDuration: 0.62,    // seconds
    baseSpeed: 330,         // px/s
    maxSpeed: 820,          // px/s
    speedIncrease: 8.5,     // px/s^2
    laneLerpRate: 18,       // exponential smoothing rate
    chaserRecovery: 18,     // px/s
    invulnDuration: 0.55    // seconds
};

let viewWidth = 450;
let viewHeight = 800;
let laneWidth = 100;
let dpr = 1;

let gameState = 'MENU';
let score = 0;
let highScore = parseInt(localStorage.getItem('spermSurferHighScore'), 10) || 0;
let isMuted = localStorage.getItem('spermSurferMuted') === 'true';
let lastTime = performance.now();
let animTime = 0;

// Web Audio API Synthesizer
const SoundFX = (() => {
    let audioCtx = null;

    function ensureContext() {
        if (isMuted) return null;
        if (!audioCtx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return null;
            audioCtx = new AudioCtx();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
        }
        return audioCtx;
    }

    function playTone(freqStart, freqEnd, duration, type = 'sine', gainPeak = 0.14, delay = 0) {
        const ac = ensureContext();
        if (!ac) return;
        const now = ac.currentTime + delay;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freqStart, now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
    }

    function playNoise(duration, gainPeak = 0.12, filterFreq = 600) {
        const ac = ensureContext();
        if (!ac) return;
        const bufferSize = Math.max(1, Math.floor(ac.sampleRate * duration));
        const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        const source = ac.createBufferSource();
        source.buffer = buffer;

        const filter = ac.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(filterFreq, ac.currentTime);

        const gain = ac.createGain();
        gain.gain.setValueAtTime(gainPeak, ac.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + duration);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(ac.destination);
        source.start();
    }

    return {
        unlock: ensureContext,
        jump() {
            playTone(260, 580, 0.16, 'triangle', 0.14);
        },
        slide() {
            playTone(320, 130, 0.15, 'sine', 0.11);
            playNoise(0.1, 0.05, 900);
        },
        lane() {
            playTone(420, 520, 0.06, 'sine', 0.07);
        },
        coin(streak = 0) {
            const base = 660 + Math.min(streak, 10) * 28;
            playTone(base, base * 1.25, 0.08, 'sine', 0.11, 0);
            playTone(base * 1.5, base * 1.6, 0.11, 'sine', 0.1, 0.05);
        },
        hit() {
            playTone(150, 45, 0.24, 'sawtooth', 0.18);
            playNoise(0.22, 0.16, 480);
        },
        start() {
            playTone(330, 440, 0.1, 'triangle', 0.12, 0);
            playTone(440, 660, 0.14, 'triangle', 0.12, 0.07);
        },
        gameOver() {
            playTone(320, 220, 0.18, 'sawtooth', 0.13, 0);
            playTone(220, 110, 0.35, 'sawtooth', 0.14, 0.16);
        }
    };
})();

function updateMuteUI() {
    muteBtn.classList.toggle('muted', isMuted);
    muteBtn.innerHTML = isMuted
        ? '<i class="fa-solid fa-volume-xmark"></i>'
        : '<i class="fa-solid fa-volume-high"></i>';
    muteBtn.title = isMuted ? 'Unmute Sound (M)' : 'Mute Sound (M)';
}

function toggleMute() {
    isMuted = !isMuted;
    localStorage.setItem('spermSurferMuted', String(isMuted));
    updateMuteUI();
    if (!isMuted) SoundFX.unlock();
}

muteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleMute();
});
updateMuteUI();

// Ambient background bubbles
function createAmbientBubbles(count = 22) {
    const bubbles = [];
    for (let i = 0; i < count; i++) {
        bubbles.push({
            x: Math.random() * viewWidth,
            y: Math.random() * viewHeight,
            r: 2 + Math.random() * 6,
            speedFactor: 0.25 + Math.random() * 0.55,
            alpha: 0.08 + Math.random() * 0.18
        });
    }
    return bubbles;
}

function createInitialGameData() {
    const startX = getLaneX(1);
    return {
        player: {
            lane: 1,
            x: startX,
            targetX: startX,
            jumpHeight: 0,
            vz: 0,
            isJumping: false,
            isSliding: false,
            slideTimer: 0,
            invulnTimer: 0,
            scaleX: 1,
            scaleY: 1,
            coinStreak: 0
        },
        obstacles: [],
        coins: [],
        particles: [],
        floatingTexts: [],
        speedLines: [],
        ambientBubbles: createAmbientBubbles(24),
        distance: 0,
        nextObstacleDist: 260,
        nextCoinDist: 120,
        speed: CONFIG.baseSpeed,
        canalCurve: 0,
        shakeTime: 0,
        shakeIntensity: 0,
        hitFlash: 0,
        chaser: {
            y: 145,
            targetY: 145,
            x: startX
        }
    };
}

let gameData = createInitialGameData();
highScoreVal.innerText = `Record: ${highScore}`;

function getGroundY() {
    return viewHeight - Math.max(135, Math.min(175, viewHeight * 0.2));
}

function getLaneX(lane) {
    const center = viewWidth / 2;
    return center + (lane - 1) * laneWidth;
}

function resize() {
    viewWidth = window.innerWidth > 500 ? 460 : window.innerWidth;
    viewHeight = window.innerHeight;
    laneWidth = Math.min(112, Math.floor(viewWidth / 3.55));
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(viewWidth * dpr);
    canvas.height = Math.floor(viewHeight * dpr);
    canvas.style.width = `${viewWidth}px`;
    canvas.style.height = `${viewHeight}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (gameData && gameData.player) {
        gameData.player.targetX = getLaneX(gameData.player.lane);
        if (gameState !== 'PLAYING') {
            gameData.player.x = gameData.player.targetX;
            gameData.chaser.x = gameData.player.targetX;
        }
    }
}

window.addEventListener('resize', resize);
resize();
gameData = createInitialGameData();

// Keyboard Input
window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();

    if (key === 'm') {
        toggleMute();
        return;
    }

    if (gameState !== 'PLAYING') {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
            e.preventDefault();
            resetGame();
        }
        return;
    }

    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(key)) {
        e.preventDefault();
    }

    if (key === 'arrowleft' || key === 'a') moveLane(-1);
    else if (key === 'arrowright' || key === 'd') moveLane(1);
    else if (key === 'arrowup' || key === 'w' || key === ' ') jump();
    else if (key === 'arrowdown' || key === 's') slide();
});

// Responsive Touch / Swipe Input
let touchStartX = 0;
let touchStartY = 0;
let touchHandled = false;

canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 0) return;
    SoundFX.unlock();
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    touchHandled = false;
}, { passive: true });

canvas.addEventListener('touchmove', (e) => {
    if (gameState !== 'PLAYING' || touchHandled || e.touches.length === 0) return;
    e.preventDefault();
    const dx = e.touches[0].clientX - touchStartX;
    const dy = e.touches[0].clientY - touchStartY;
    const threshold = 26;

    if (Math.abs(dx) > threshold || Math.abs(dy) > threshold) {
        touchHandled = true;
        if (Math.abs(dx) > Math.abs(dy)) {
            moveLane(dx > 0 ? 1 : -1);
        } else {
            if (dy < 0) jump();
            else slide();
        }
    }
}, { passive: false });

canvas.addEventListener('touchend', (e) => {
    if (gameState !== 'PLAYING' || touchHandled || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    const threshold = 24;

    if (Math.abs(dx) > Math.abs(dy)) {
        if (dx > threshold) moveLane(1);
        else if (dx < -threshold) moveLane(-1);
    } else {
        if (dy < -threshold) jump();
        else if (dy > threshold) slide();
    }
}, { passive: true });

function moveLane(dir) {
    const nextLane = Math.max(0, Math.min(2, gameData.player.lane + dir));
    if (nextLane === gameData.player.lane) return;
    gameData.player.lane = nextLane;
    gameData.player.targetX = getLaneX(nextLane);
    SoundFX.lane();

    // Subtle whoosh particles on lane switch
    const groundY = getGroundY();
    const py = groundY - gameData.player.jumpHeight;
    spawnParticles(gameData.player.x + gameData.canalCurve, py, '#6d8df7', 5, 110);
}

function jump() {
    const p = gameData.player;
    if (!p.isJumping) {
        p.isSliding = false;
        p.slideTimer = 0;
        p.isJumping = true;
        p.vz = CONFIG.jumpVelocity;
        p.scaleX = 0.78;
        p.scaleY = 1.28;
        SoundFX.jump();
        spawnParticles(p.x + gameData.canalCurve, getGroundY(), '#ffffff', 7, 130);
    }
}

function slide() {
    const p = gameData.player;
    if (!p.isJumping) {
        if (!p.isSliding) {
            SoundFX.slide();
        }
        p.isSliding = true;
        p.slideTimer = CONFIG.slideDuration;
        p.scaleX = 1.35;
        p.scaleY = 0.65;
    } else {
        // Fast fall
        p.vz = Math.min(p.vz, CONFIG.fastFallVelocity);
        SoundFX.slide();
    }
}

function spawnObstacle() {
    const lane = Math.floor(Math.random() * 3);
    const type = Math.random() > 0.42 ? 'CONDOM' : 'PILL';
    const size = Math.min(88, laneWidth * 0.82);

    gameData.obstacles.push({
        lane,
        y: -size,
        type,
        size,
        hit: false,
        vx: 0,
        vy: 0,
        rot: 0,
        vRot: 0,
        alpha: 1
    });

    // Occasionally spawn a second obstacle in another lane at higher speeds
    if (gameData.speed > 470 && Math.random() < 0.28) {
        const otherLane = (lane + 1 + Math.floor(Math.random() * 2)) % 3;
        const otherType = Math.random() > 0.5 ? 'CONDOM' : 'PILL';
        gameData.obstacles.push({
            lane: otherLane,
            y: -size,
            type: otherType,
            size,
            hit: false,
            vx: 0,
            vy: 0,
            rot: 0,
            vRot: 0,
            alpha: 1
        });
    }
}

function spawnCoin() {
    const lane = Math.floor(Math.random() * 3);
    gameData.coins.push({
        lane,
        y: -40,
        collected: false,
        pulseOffset: Math.random() * Math.PI * 2
    });
}

function spawnParticles(x, y, color, count = 10, maxSpeed = 240) {
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const spd = (0.25 + Math.random() * 0.75) * maxSpeed;
        gameData.particles.push({
            x,
            y,
            vx: Math.cos(angle) * spd,
            vy: Math.sin(angle) * spd,
            radius: 2 + Math.random() * 3.5,
            alpha: 1,
            decay: 1.4 + Math.random() * 1.1,
            color
        });
    }
}

function addFloatingText(x, y, text, color = '#ffc400') {
    gameData.floatingTexts.push({
        x,
        y,
        text,
        color,
        alpha: 1,
        vy: -70
    });
}

function triggerShake(intensity = 10, duration = 0.28) {
    gameData.shakeIntensity = Math.max(gameData.shakeIntensity, intensity);
    gameData.shakeTime = Math.max(gameData.shakeTime, duration);
}

function update(dt) {
    animTime += dt;

    // Update ambient background bubbles even on menu/game over
    for (let i = 0; i < gameData.ambientBubbles.length; i++) {
        const b = gameData.ambientBubbles[i];
        const moveSpd = gameState === 'PLAYING' ? gameData.speed * b.speedFactor : 45 * b.speedFactor;
        b.y += moveSpd * dt;
        if (b.y > viewHeight + 20) {
            b.y = -20;
            b.x = Math.random() * viewWidth;
        }
    }

    if (gameState !== 'PLAYING') {
        gameData.canalCurve = Math.sin(animTime * 1.1) * 18;
        return;
    }

    const p = gameData.player;
    const groundY = getGroundY();

    // Smooth lane interpolation (frame-rate independent)
    const laneAlpha = 1 - Math.exp(-CONFIG.laneLerpRate * dt);
    p.x += (p.targetX - p.x) * laneAlpha;

    // Squash & stretch recovery
    const scaleAlpha = 1 - Math.exp(-12 * dt);
    p.scaleX += (1 - p.scaleX) * scaleAlpha;
    p.scaleY += (1 - p.scaleY) * scaleAlpha;

    // Jump physics
    if (p.isJumping) {
        p.jumpHeight += p.vz * dt;
        p.vz -= CONFIG.gravity * dt;

        if (p.jumpHeight <= 0) {
            p.jumpHeight = 0;
            p.isJumping = false;
            p.vz = 0;
            p.scaleX = 1.24;
            p.scaleY = 0.78;
            spawnParticles(p.x + gameData.canalCurve, groundY, 'rgba(255,255,255,0.8)', 6, 120);
        }
    }

    // Slide timer & trail
    if (p.isSliding) {
        p.slideTimer -= dt;
        if (Math.random() < 0.45) {
            spawnParticles(p.x + gameData.canalCurve, groundY + 6, 'rgba(105, 240, 174, 0.7)', 1, 60);
        }
        if (p.slideTimer <= 0) {
            p.isSliding = false;
            p.slideTimer = 0;
        }
    }

    if (p.invulnTimer > 0) {
        p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    }

    // World speed & distance
    gameData.speed = Math.min(CONFIG.maxSpeed, gameData.speed + CONFIG.speedIncrease * dt);
    const frameDist = gameData.speed * dt;
    gameData.distance += frameDist;
    distanceVal.innerText = `${Math.floor(gameData.distance / 15)}m`;

    // Spawning
    if (gameData.distance >= gameData.nextObstacleDist) {
        spawnObstacle();
        const minGap = Math.max(185, 290 - (gameData.speed - CONFIG.baseSpeed) * 0.14);
        gameData.nextObstacleDist = gameData.distance + minGap + Math.random() * 90;
    }

    if (gameData.distance >= gameData.nextCoinDist) {
        spawnCoin();
        gameData.nextCoinDist = gameData.distance + 85 + Math.random() * 45;
    }

    // Speed lines
    const speedRatio = (gameData.speed - CONFIG.baseSpeed) / (CONFIG.maxSpeed - CONFIG.baseSpeed);
    if (Math.random() < 0.25 + speedRatio * 0.55) {
        const onLeft = Math.random() < 0.5;
        gameData.speedLines.push({
            x: onLeft ? Math.random() * 28 : viewWidth - Math.random() * 28,
            y: -40,
            len: 28 + Math.random() * 45 + speedRatio * 35,
            alpha: 0.14 + speedRatio * 0.28
        });
    }
    for (let i = gameData.speedLines.length - 1; i >= 0; i--) {
        const sl = gameData.speedLines[i];
        sl.y += gameData.speed * 1.65 * dt;
        if (sl.y > viewHeight + 60) {
            gameData.speedLines.splice(i, 1);
        }
    }

    // Update Obstacles (backwards loop for safe removal)
    for (let i = gameData.obstacles.length - 1; i >= 0; i--) {
        const obs = gameData.obstacles[i];

        if (obs.hit) {
            obs.y += obs.vy * dt;
            obs.vy += 900 * dt;
            obs.rot += obs.vRot * dt;
            obs.alpha -= 2.2 * dt;
            if (obs.alpha <= 0 || obs.y > viewHeight + 120) {
                gameData.obstacles.splice(i, 1);
            }
            continue;
        }

        obs.y += gameData.speed * dt;
        const ox = getLaneX(obs.lane);
        const horizOverlap = Math.abs(ox - p.x) < laneWidth * 0.42;
        const vertOverlap = Math.abs(obs.y - groundY) < 34;

        if (horizOverlap && vertOverlap && p.invulnTimer <= 0) {
            let hit = false;
            if (obs.type === 'CONDOM') {
                if (p.jumpHeight < 34) hit = true;
            } else if (obs.type === 'PILL') {
                if (!p.isSliding) hit = true;
            }

            if (hit) {
                obs.hit = true;
                obs.vy = -260;
                obs.vRot = (Math.random() < 0.5 ? -1 : 1) * 7;
                p.invulnTimer = CONFIG.invulnDuration;
                p.coinStreak = 0;

                gameData.chaser.targetY = Math.max(20, gameData.chaser.targetY - 58);
                gameData.hitFlash = 0.45;
                triggerShake(11, 0.3);
                SoundFX.hit();
                spawnParticles(ox + gameData.canalCurve, obs.y, '#ff5252', 16, 300);

                if (gameData.chaser.targetY <= 30) {
                    gameOver();
                    return;
                }
            }
        }

        if (obs.y > viewHeight + 120) {
            gameData.obstacles.splice(i, 1);
        }
    }

    // Update Coins (backwards loop)
    for (let i = gameData.coins.length - 1; i >= 0; i--) {
        const coin = gameData.coins[i];
        coin.y += gameData.speed * dt;

        const cx = getLaneX(coin.lane);
        const playerVisualY = groundY - p.jumpHeight;
        if (!coin.collected && Math.abs(cx - p.x) < laneWidth * 0.46 && Math.abs(coin.y - playerVisualY) < 48) {
            coin.collected = true;
            score++;
            p.coinStreak++;
            scoreVal.innerText = score;
            SoundFX.coin(p.coinStreak);
            const drawX = cx + gameData.canalCurve;
            spawnParticles(drawX, coin.y, '#ffc400', 11, 220);
            addFloatingText(drawX, coin.y - 12, '+1', '#ffc400');
            gameData.coins.splice(i, 1);
            continue;
        }

        if (coin.y > viewHeight + 60) {
            gameData.coins.splice(i, 1);
        }
    }

    // Chaser Logic
    gameData.chaser.targetY = Math.min(145, gameData.chaser.targetY + CONFIG.chaserRecovery * dt);
    const chaserAlpha = 1 - Math.exp(-8 * dt);
    gameData.chaser.y += (gameData.chaser.targetY - gameData.chaser.y) * chaserAlpha;
    gameData.chaser.x += (p.x - gameData.chaser.x) * chaserAlpha;

    // Canal curve effect
    gameData.canalCurve = Math.sin(gameData.distance / 420) * 26;

    // Screen shake & flash decay
    if (gameData.shakeTime > 0) {
        gameData.shakeTime = Math.max(0, gameData.shakeTime - dt);
        if (gameData.shakeTime === 0) gameData.shakeIntensity = 0;
    }
    if (gameData.hitFlash > 0) {
        gameData.hitFlash = Math.max(0, gameData.hitFlash - dt * 1.8);
    }

    // Particles
    for (let i = gameData.particles.length - 1; i >= 0; i--) {
        const pt = gameData.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.alpha -= pt.decay * dt;
        if (pt.alpha <= 0) gameData.particles.splice(i, 1);
    }

    // Floating texts
    for (let i = gameData.floatingTexts.length - 1; i >= 0; i--) {
        const ft = gameData.floatingTexts[i];
        ft.y += ft.vy * dt;
        ft.alpha -= 1.6 * dt;
        if (ft.alpha <= 0) gameData.floatingTexts.splice(i, 1);
    }
}

function draw() {
    ctx.save();

    // Apply screen shake
    if (gameData.shakeTime > 0) {
        const mag = gameData.shakeIntensity * (gameData.shakeTime / 0.3);
        const sx = (Math.random() - 0.5) * mag * 2;
        const sy = (Math.random() - 0.5) * mag * 2;
        ctx.translate(sx, sy);
    }

    ctx.clearRect(-20, -20, viewWidth + 40, viewHeight + 40);

    drawCanal();
    drawLanes();
    drawSpeedLines();
    drawCoins();
    drawObstacles();
    drawChaser();
    drawPlayer();
    drawParticlesAndTexts();
    drawDangerVignette();

    ctx.restore();
}

function drawCanal() {
    // Deep biological gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, viewHeight);
    bgGrad.addColorStop(0, '#0f1322');
    bgGrad.addColorStop(0.5, '#17132a');
    bgGrad.addColorStop(1, '#101420');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, viewWidth, viewHeight);

    // Organic pulsing membrane walls
    const pulse = Math.sin(animTime * 2.2) * 0.15 + 0.85;
    ctx.strokeStyle = `rgba(195, 58, 145, ${0.14 * pulse})`;
    ctx.lineWidth = 44;
    ctx.beginPath();
    ctx.moveTo(14 + gameData.canalCurve * 0.5, 0);
    ctx.bezierCurveTo(
        38 + gameData.canalCurve, viewHeight * 0.35,
        -10 + gameData.canalCurve, viewHeight * 0.7,
        14 + gameData.canalCurve * 0.5, viewHeight
    );
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(viewWidth - 14 + gameData.canalCurve * 0.5, 0);
    ctx.bezierCurveTo(
        viewWidth - 38 + gameData.canalCurve, viewHeight * 0.35,
        viewWidth + 10 + gameData.canalCurve, viewHeight * 0.7,
        viewWidth - 14 + gameData.canalCurve * 0.5, viewHeight
    );
    ctx.stroke();

    // Ambient floating micro-bubbles
    for (let i = 0; i < gameData.ambientBubbles.length; i++) {
        const b = gameData.ambientBubbles[i];
        ctx.fillStyle = `rgba(140, 175, 255, ${b.alpha})`;
        ctx.beginPath();
        ctx.arc(b.x + gameData.canalCurve * 0.3, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
    }
}

function drawLanes() {
    const leftEdge = viewWidth / 2 - 1.5 * laneWidth + gameData.canalCurve;

    // Subtle track surface
    ctx.fillStyle = 'rgba(74, 110, 224, 0.05)';
    ctx.fillRect(leftEdge, 0, laneWidth * 3, viewHeight);

    // Outer lane borders
    ctx.strokeStyle = 'rgba(74, 110, 224, 0.32)';
    ctx.lineWidth = 2.5;
    for (const i of [0, 3]) {
        const x = leftEdge + i * laneWidth;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, viewHeight);
        ctx.stroke();
    }

    // Inner dashed scrolling lane dividers
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 165, 255, 0.28)';
    ctx.lineWidth = 2;
    ctx.setLineDash([22, 26]);
    ctx.lineDashOffset = -(gameData.distance % 48);
    for (const i of [1, 2]) {
        const x = leftEdge + i * laneWidth;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, viewHeight);
        ctx.stroke();
    }
    ctx.restore();
}

function drawSpeedLines() {
    ctx.save();
    ctx.strokeStyle = '#9bb8ff';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < gameData.speedLines.length; i++) {
        const sl = gameData.speedLines[i];
        ctx.globalAlpha = sl.alpha;
        ctx.beginPath();
        ctx.moveTo(sl.x, sl.y);
        ctx.lineTo(sl.x, sl.y + sl.len);
        ctx.stroke();
    }
    ctx.restore();
}

function drawCoins() {
    for (let i = 0; i < gameData.coins.length; i++) {
        const coin = gameData.coins[i];
        if (coin.collected) continue;
        const x = getLaneX(coin.lane) + gameData.canalCurve;
        const bob = Math.sin(animTime * 5 + coin.pulseOffset) * 3;
        const y = coin.y + bob;

        ctx.save();
        ctx.fillStyle = '#ffc400';
        ctx.shadowBlur = 16;
        ctx.shadowColor = '#ffc400';
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fill();

        // Inner shine
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff7cc';
        ctx.beginPath();
        ctx.arc(x - 3, y - 3, 3.2, 0, Math.PI * 2);
        ctx.fill();

        // DNA spiral ring
        const angle = animTime * 4 + coin.pulseOffset;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(x, y, 15, angle, angle + Math.PI * 0.65);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y, 15, angle + Math.PI, angle + Math.PI * 1.65);
        ctx.stroke();
        ctx.restore();
    }
}

function drawImageAspect(img, cx, cy, maxSize) {
    if (!img.complete || img.naturalWidth === 0) return;
    const aspect = img.naturalWidth / img.naturalHeight;
    let w = maxSize;
    let h = maxSize;
    if (aspect > 1) h = maxSize / aspect;
    else w = maxSize * aspect;
    ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
}

function drawObstacles() {
    for (let i = 0; i < gameData.obstacles.length; i++) {
        const obs = gameData.obstacles[i];
        const x = getLaneX(obs.lane) + gameData.canalCurve;

        ctx.save();
        ctx.globalAlpha = obs.alpha;

        if (obs.type === 'CONDOM') {
            // Ground shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.beginPath();
            ctx.ellipse(x, obs.y + obs.size * 0.34, obs.size * 0.36, 9, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.translate(x, obs.y);
            ctx.rotate(obs.rot);
            ctx.shadowBlur = 18;
            ctx.shadowColor = 'rgba(255, 82, 82, 0.55)';
            drawImageAspect(ASSETS.condom, 0, 0, obs.size);
        } else {
            // Overhead PILL obstacle: ground shadow + floating sprite so "slide under" is clear
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.beginPath();
            ctx.ellipse(x, obs.y + obs.size * 0.34, obs.size * 0.36, 9, 0, 0, Math.PI * 2);
            ctx.fill();

            // Overhead laser/gate bar
            ctx.strokeStyle = 'rgba(105, 240, 174, 0.55)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(x - obs.size * 0.48, obs.y - 18);
            ctx.lineTo(x + obs.size * 0.48, obs.y - 18);
            ctx.stroke();

            const hover = Math.sin(animTime * 6 + obs.y * 0.02) * 3;
            ctx.translate(x, obs.y - 18 + hover);
            ctx.rotate(obs.rot);
            ctx.shadowBlur = 18;
            ctx.shadowColor = 'rgba(74, 110, 224, 0.6)';
            drawImageAspect(ASSETS.pill, 0, 0, obs.size);
        }

        ctx.restore();
    }
}

function drawPlayer() {
    const p = gameData.player;
    const groundY = getGroundY();
    const px = p.x + gameData.canalCurve;
    const py = groundY - p.jumpHeight;

    // Blink during brief post-hit invulnerability
    if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0) {
        return;
    }

    // Ground shadow (shrinks as player jumps higher)
    const shadowScale = Math.max(0.35, 1 - p.jumpHeight / 170);
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${0.42 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(px, groundY + 14, 22 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(px, py);

    // Slight bank/tilt when switching lanes
    const tilt = Math.max(-0.28, Math.min(0.28, (p.targetX - p.x) * 0.004));
    ctx.rotate(-Math.PI / 2 + tilt);

    // Squash & stretch + slide pose
    const slideScaleX = p.isSliding ? 0.62 : 1;
    const slideScaleY = p.isSliding ? 1.32 : 1;
    ctx.scale(p.scaleX * slideScaleX, p.scaleY * slideScaleY);

    // Wavy tail
    const tailWave1 = Math.sin(animTime * 18) * 11;
    const tailWave2 = Math.cos(animTime * 18) * 8;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.shadowBlur = 12;
    ctx.shadowColor = 'rgba(130, 175, 255, 0.55)';
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.bezierCurveTo(-24, tailWave1, -38, -tailWave2, -56, tailWave1 * 0.5);
    ctx.stroke();

    // Head
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Cool Sunglasses
    ctx.fillStyle = '#111520';
    roundRect(ctx, 5, -13, 12, 9, 2.5);
    roundRect(ctx, 5, 3, 12, 9, 2.5);
    ctx.fillRect(9, -4, 4, 7);

    // Lens glint
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillRect(7, -11, 3, 5);
    ctx.fillRect(7, 5, 3, 5);

    ctx.restore();
}

function drawChaser() {
    const groundY = getGroundY();
    const cx = gameData.chaser.x + gameData.canalCurve;
    const cy = groundY + gameData.chaser.y;
    const wobble = Math.sin(animTime * 8) * 2.5;

    ctx.save();
    ctx.translate(cx, cy + wobble);

    // Outer bubbly aura
    ctx.fillStyle = 'rgba(105, 240, 174, 0.2)';
    ctx.beginPath();
    ctx.arc(0, 0, 52 + Math.sin(animTime * 6) * 3, 0, Math.PI * 2);
    ctx.fill();

    // Angry Soap Bubble Body
    ctx.fillStyle = '#69f0ae';
    ctx.shadowBlur = 28;
    ctx.shadowColor = '#69f0ae';
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Bubble highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(-16, -22, 8, 0, Math.PI * 2);
    ctx.fill();

    // Angry Eyes
    const pupilOffset = Math.sin(animTime * 10) * 2.5;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-14, -8, 9.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(14, -8, 9.5, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#e53935';
    ctx.beginPath(); ctx.arc(-14 + pupilOffset, -9, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(14 + pupilOffset, -9, 4.2, 0, Math.PI * 2); ctx.fill();

    // Mad eyebrows
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-24, -22); ctx.lineTo(-5, -14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(24, -22); ctx.lineTo(5, -14); ctx.stroke();

    ctx.restore();
}

function drawParticlesAndTexts() {
    ctx.save();
    for (let i = 0; i < gameData.particles.length; i++) {
        const pt = gameData.particles[i];
        ctx.globalAlpha = Math.max(0, pt.alpha);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.font = '800 16px Outfit, sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < gameData.floatingTexts.length; i++) {
        const ft = gameData.floatingTexts[i];
        ctx.globalAlpha = Math.max(0, ft.alpha);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
}

function drawDangerVignette() {
    const chaserProximity = Math.max(0, 1 - (gameData.chaser.y - 30) / 115);
    const alpha = Math.max(gameData.hitFlash, chaserProximity * 0.25);
    if (alpha <= 0.01) return;

    const grad = ctx.createRadialGradient(
        viewWidth / 2, viewHeight / 2, viewWidth * 0.25,
        viewWidth / 2, viewHeight / 2, viewHeight * 0.7
    );
    grad.addColorStop(0, 'rgba(255, 50, 50, 0)');
    grad.addColorStop(1, `rgba(255, 50, 50, ${Math.min(0.55, alpha)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewWidth, viewHeight);
}

function roundRect(context, x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.lineTo(x + width - radius, y);
    context.quadraticCurveTo(x + width, y, x + width, y + radius);
    context.lineTo(x + width, y + height - radius);
    context.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    context.lineTo(x + radius, y + height);
    context.quadraticCurveTo(x, y + height, x, y + height - radius);
    context.lineTo(x, y + radius);
    context.quadraticCurveTo(x, y, x + radius, y);
    context.closePath();
    context.fill();
}

function gameLoop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    update(dt);
    draw();
    requestAnimationFrame(gameLoop);
}

function gameOver() {
    gameState = 'OVER';
    SoundFX.gameOver();
    gameOverOverlay.style.display = 'flex';
    finalScoreVal.innerText = score;
    finalDistanceVal.innerText = `${Math.floor(gameData.distance / 15)}m`;

    if (score > highScore) {
        highScore = score;
        localStorage.setItem('spermSurferHighScore', String(highScore));
        highScoreVal.innerText = `New Record: ${highScore}`;
        gameOverMsg.innerText = 'New High Score! Almost made it!';
    } else {
        gameOverMsg.innerText = 'The mission failed... Try again!';
    }
}

function resetGame() {
    SoundFX.unlock();
    SoundFX.start();
    score = 0;
    scoreVal.innerText = '0';
    distanceVal.innerText = '0m';
    highScoreVal.innerText = `Record: ${highScore}`;
    gameData = createInitialGameData();
    gameState = 'PLAYING';
    menuOverlay.style.display = 'none';
    gameOverOverlay.style.display = 'none';
}

startBtn.addEventListener('click', resetGame);
restartBtn.addEventListener('click', resetGame);

// Kickstart the game engine
requestAnimationFrame((t) => {
    lastTime = t;
    gameLoop(t);
});
