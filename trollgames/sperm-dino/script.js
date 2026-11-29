const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const gameContainer = document.getElementById('game-container');
const scoreElement = document.getElementById('score');
const highScoreElement = document.getElementById('high-score');
const speedBadge = document.getElementById('speed-badge');
const finalScoreElement = document.getElementById('final-score');
const finalHighScoreElement = document.getElementById('final-high-score');
const newBestBadge = document.getElementById('new-best-badge');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const muteBtn = document.getElementById('mute-btn');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');
const bgLayer = document.getElementById('background-layer');
const deathMsgElement = document.getElementById('death-msg');

// Physics & gameplay constants (calibrated to 60 FPS, scaled by dt60)
const GRAVITY = 0.72;
const FAST_FALL_GRAVITY = 1.85;
const JUMP_FORCE = -14.2;
const GROUND_Y_OFFSET = 52;
const INITIAL_SPEED = 7.2;
const MAX_SPEED = 18.0;
const SPEED_INCREMENT = 0.0014;

// Game state
let gameRunning = false;
let isGameOverState = false;
let viewWidth = 800;
let viewHeight = 400;
let groundY = 348;

let score = 0;
let highScore = Number(localStorage.getItem('spermDinoHighScore')) || 0;
let lastMilestone = 0;
let speed = INITIAL_SPEED;
let bgOffset = 0;
let groundDashOffset = 0;
let tailPhase = 0;
let lastFrameTime = 0;
let distanceSinceLastObstacle = 0;
let nextObstacleGap = 420;
let shakeIntensity = 0;
let impactFlash = 0;

const sperm = {
    x: 64,
    y: 0,
    width: 56,
    height: 38,
    duckHeight: 20,
    vy: 0,
    isJumping: false,
    isDucking: false,
    scaleX: 1,
    scaleY: 1
};

let obstacles = [];
let particles = [];
let floatingTexts = [];
let ambientSpores = [];

// Assets
const condomImg = new Image();
condomImg.src = 'assets/condom.png';

// --- Web Audio API Synthesizer ---
let audioCtx = null;
let isMuted = localStorage.getItem('spermDinoMuted') === 'true';

function initAudio() {
    if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
            audioCtx = new AudioContextClass();
        }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
    }
}

function updateMuteUI() {
    iconSoundOn.style.display = isMuted ? 'none' : 'block';
    iconSoundOff.style.display = isMuted ? 'block' : 'none';
    muteBtn.classList.toggle('muted', isMuted);
    muteBtn.setAttribute('aria-pressed', String(isMuted));
}

function toggleMute() {
    isMuted = !isMuted;
    localStorage.setItem('spermDinoMuted', String(isMuted));
    updateMuteUI();
    if (!isMuted) {
        initAudio();
        playTone(587.33, 783.99, 0.09, 'sine', 0.12);
    }
}

function playTone(startFreq, endFreq, duration, type = 'sine', volume = 0.15, delay = 0) {
    if (isMuted || !audioCtx) return;
    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    if (endFreq !== startFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
}

function playJumpSound() {
    playTone(260, 620, 0.14, 'triangle', 0.16);
}

function playLandSound() {
    playTone(140, 65, 0.08, 'sine', 0.12);
}

function playDuckSound() {
    playTone(320, 150, 0.07, 'sine', 0.08);
}

function playMilestoneSound() {
    playTone(523.25, 523.25, 0.09, 'triangle', 0.14, 0);
    playTone(659.25, 659.25, 0.09, 'triangle', 0.14, 0.08);
    playTone(783.99, 1046.5, 0.16, 'triangle', 0.15, 0.16);
}

function playGameOverSound() {
    playTone(280, 90, 0.25, 'sawtooth', 0.16, 0);
    playTone(180, 55, 0.35, 'square', 0.12, 0.12);
}

updateMuteUI();
highScoreElement.textContent = String(Math.floor(highScore)).padStart(5, '0');

// --- Sizing & Ambient ---
function initAmbientSpores() {
    ambientSpores = [];
    for (let i = 0; i < 18; i++) {
        ambientSpores.push({
            x: Math.random() * viewWidth,
            y: Math.random() * groundY,
            r: Math.random() * 2.2 + 0.8,
            speedFactor: Math.random() * 0.35 + 0.15,
            alpha: Math.random() * 0.35 + 0.1
        });
    }
}

function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewWidth = gameContainer.clientWidth || 800;
    viewHeight = gameContainer.clientHeight || 400;
    canvas.width = Math.floor(viewWidth * dpr);
    canvas.height = Math.floor(viewHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    groundY = viewHeight - GROUND_Y_OFFSET;
    sperm.x = Math.max(44, Math.min(72, viewWidth * 0.09));
    if (!sperm.isJumping) {
        const h = sperm.isDucking ? sperm.duckHeight : sperm.height;
        sperm.y = groundY - h;
    }
    if (ambientSpores.length === 0) initAmbientSpores();
}

window.addEventListener('resize', resize);
resize();

// --- Input Handling ---
function setDucking(active) {
    if (!gameRunning) return;
    if (active && !sperm.isDucking) {
        sperm.isDucking = true;
        playDuckSound();
        if (!sperm.isJumping) {
            sperm.y = groundY - sperm.duckHeight;
        }
    } else if (!active && sperm.isDucking) {
        sperm.isDucking = false;
        if (!sperm.isJumping) {
            sperm.y = groundY - sperm.height;
        }
    }
}

function jump() {
    initAudio();
    if (!gameRunning) return;
    if (!sperm.isJumping) {
        sperm.isDucking = false;
        sperm.vy = JUMP_FORCE;
        sperm.isJumping = true;
        sperm.scaleX = 0.82;
        sperm.scaleY = 1.22;
        playJumpSound();
        createBurst(sperm.x + 24, groundY - 4, 12, '#00f2ff');
    }
}

window.addEventListener('keydown', e => {
    if (e.code === 'KeyM') {
        toggleMute();
        return;
    }

    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (!gameRunning) {
            if (startScreen.style.display !== 'none' || gameOverScreen.style.display !== 'none') {
                startGame();
            }
            return;
        }
        jump();
    } else if (e.code === 'Enter' && !gameRunning) {
        e.preventDefault();
        startGame();
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        setDucking(true);
    }
});

window.addEventListener('keyup', e => {
    if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        setDucking(false);
    }
});

// Touch / Swipe Controls (tap = jump, swipe down = duck)
let touchStartY = 0;
let touchDidSwipeDuck = false;

gameContainer.addEventListener('touchstart', e => {
    if (e.target.closest('button')) return;
    e.preventDefault();
    initAudio();
    if (!gameRunning) return;
    touchStartY = e.touches[0].clientY;
    touchDidSwipeDuck = false;
}, { passive: false });

gameContainer.addEventListener('touchmove', e => {
    if (!gameRunning || e.target.closest('button')) return;
    e.preventDefault();
    const dy = e.touches[0].clientY - touchStartY;
    if (dy > 24 && !touchDidSwipeDuck) {
        touchDidSwipeDuck = true;
        setDucking(true);
    }
}, { passive: false });

gameContainer.addEventListener('touchend', e => {
    if (e.target.closest('button')) return;
    if (!gameRunning) return;
    if (touchDidSwipeDuck) {
        setDucking(false);
        touchDidSwipeDuck = false;
    } else {
        jump();
    }
});

gameContainer.addEventListener('touchcancel', () => {
    touchDidSwipeDuck = false;
    setDucking(false);
});

canvas.addEventListener('mousedown', e => {
    if (e.button === 0 && gameRunning) {
        initAudio();
        jump();
    }
});

muteBtn.addEventListener('click', e => {
    e.stopPropagation();
    toggleMute();
});
startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);

document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
        lastFrameTime = performance.now();
    }
});

// --- Game Lifecycle ---
function startGame() {
    initAudio();
    gameRunning = true;
    isGameOverState = false;
    score = 0;
    lastMilestone = 0;
    speed = INITIAL_SPEED;
    obstacles = [];
    particles = [];
    floatingTexts = [];
    shakeIntensity = 0;
    impactFlash = 0;
    distanceSinceLastObstacle = 0;
    nextObstacleGap = 380;

    sperm.isJumping = false;
    sperm.isDucking = false;
    sperm.vy = 0;
    sperm.scaleX = 1;
    sperm.scaleY = 1;
    sperm.y = groundY - sperm.height;

    scoreElement.textContent = '00000';
    speedBadge.textContent = '1.0x';
    newBestBadge.style.display = 'none';
    startScreen.style.display = 'none';
    gameOverScreen.style.display = 'none';

    lastFrameTime = performance.now();
    requestAnimationFrame(loop);
}

const deathMessages = [
    'Blocked by Durex! MISSION FAILED.',
    'Latex wall detected!',
    'Safe sex prevents high scores!',
    'Access denied!',
    'Terminated by protection!',
    'You hit the barrier!'
];

function triggerGameOver() {
    gameRunning = false;
    isGameOverState = true;
    shakeIntensity = 14;
    impactFlash = 0.65;
    playGameOverSound();
    createBurst(sperm.x + sperm.width * 0.6, sperm.y + 16, 28, '#ff0055');
    createBurst(sperm.x + sperm.width * 0.6, sperm.y + 16, 16, '#00f2ff');

    const finalScore = Math.floor(score);
    let isNewBest = false;
    if (finalScore > highScore) {
        highScore = finalScore;
        localStorage.setItem('spermDinoHighScore', String(highScore));
        isNewBest = true;
    }

    deathMsgElement.textContent = deathMessages[Math.floor(Math.random() * deathMessages.length)];
    scoreElement.textContent = String(finalScore).padStart(5, '0');
    highScoreElement.textContent = String(Math.floor(highScore)).padStart(5, '0');
    finalScoreElement.textContent = String(finalScore);
    finalHighScoreElement.textContent = String(Math.floor(highScore));
    newBestBadge.style.display = isNewBest ? 'inline-block' : 'none';

    // Run a few frames of shake/particle animation before/while overlay appears
    setTimeout(() => {
        if (isGameOverState) {
            gameOverScreen.style.display = 'flex';
        }
    }, 260);
    requestAnimationFrame(loop);
}

// --- Spawning & Particles ---
function spawnObstacle() {
    const roll = Math.random();
    let obs;

    if (roll > 0.76 && score > 250) {
        // Flying horizontal barrier: bottom at groundY - 30 so ducking passes underneath
        const size = 62;
        obs = {
            x: viewWidth + 20,
            y: groundY - 30 - size,
            width: size,
            height: size,
            count: 1,
            type: 'air',
            bobPhase: Math.random() * Math.PI * 2
        };
    } else if (roll > 0.45 && score > 100) {
        // Double 1:1 barrier side-by-side (never stretched)
        const unit = 60;
        const overlap = 8;
        obs = {
            x: viewWidth + 20,
            y: groundY - unit,
            width: unit * 2 - overlap,
            height: unit,
            unitSize: unit,
            overlap,
            count: 2,
            type: 'ground'
        };
    } else {
        // Single 1:1 ground barrier
        const size = Math.random() > 0.5 ? 74 : 62;
        obs = {
            x: viewWidth + 20,
            y: groundY - size,
            width: size,
            height: size,
            count: 1,
            type: 'ground'
        };
    }

    obstacles.push(obs);

    // Fair minimum gap that scales with speed
    const minGap = Math.max(260, 340 + speed * 14);
    const maxGap = minGap + 240;
    nextObstacleGap = minGap + Math.random() * (maxGap - minGap);
    distanceSinceLastObstacle = 0;
}

function createBurst(x, y, count, color = '#ffffff') {
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const spd = Math.random() * 4.5 + 1.2;
        particles.push({
            x,
            y,
            vx: Math.cos(angle) * spd,
            vy: Math.sin(angle) * spd - 1.0,
            life: 1.0,
            decay: 0.024 + Math.random() * 0.02,
            size: Math.random() * 3.5 + 1.8,
            color
        });
    }
}

function createTrailParticle() {
    if (Math.random() > 0.45) return;
    const h = sperm.isDucking ? sperm.duckHeight : sperm.height;
    particles.push({
        x: sperm.x - 16,
        y: sperm.y + h * 0.55 + (Math.random() - 0.5) * 10,
        vx: -speed * 0.35 - Math.random() * 1.5,
        vy: (Math.random() - 0.5) * 0.6,
        life: 0.75,
        decay: 0.035,
        size: Math.random() * 2.4 + 1.2,
        color: Math.random() > 0.35 ? '#ffffff' : '#00f2ff'
    });
}

function addFloatingText(text, x, y, color = '#00f2ff') {
    floatingTexts.push({
        text,
        x,
        y,
        vy: -1.3,
        life: 1.0,
        color
    });
}

// --- Rendering Helpers ---
function drawGroundAndTrack() {
    // Subtle glow under track
    const groundGrad = ctx.createLinearGradient(0, groundY, 0, viewHeight);
    groundGrad.addColorStop(0, 'rgba(255, 0, 85, 0.22)');
    groundGrad.addColorStop(1, 'rgba(10, 0, 6, 0.95)');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, groundY, viewWidth, viewHeight - groundY);

    // Neon track line
    ctx.strokeStyle = 'rgba(0, 242, 255, 0.75)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(viewWidth, groundY);
    ctx.stroke();

    // Scrolling speed dashes below the ground line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 2;
    const dashStep = 48;
    const startX = -(groundDashOffset % dashStep);
    ctx.beginPath();
    for (let x = startX; x < viewWidth; x += dashStep) {
        ctx.moveTo(x, groundY + 12);
        ctx.lineTo(x + 20, groundY + 12);
        ctx.moveTo(x + 24, groundY + 26);
        ctx.lineTo(x + 36, groundY + 26);
    }
    ctx.stroke();
}

function drawObstacle(o) {
    ctx.save();
    if (!condomImg.complete || condomImg.naturalWidth === 0) {
        ctx.fillStyle = '#ff0055';
        ctx.fillRect(o.x, o.y, o.width, o.height);
        ctx.restore();
        return;
    }

    if (o.type === 'air') {
        const bobY = Math.sin(o.bobPhase) * 3;
        ctx.translate(o.x + o.width / 2, o.y + o.height / 2 + bobY);
        ctx.rotate(Math.PI / 2);
        ctx.shadowColor = 'rgba(255, 0, 85, 0.55)';
        ctx.shadowBlur = 12;
        ctx.drawImage(condomImg, -o.width / 2, -o.height / 2, o.width, o.height);
    } else if (o.count === 2) {
        ctx.shadowColor = 'rgba(255, 0, 85, 0.4)';
        ctx.shadowBlur = 10;
        ctx.drawImage(condomImg, o.x, o.y, o.unitSize, o.unitSize);
        ctx.drawImage(condomImg, o.x + o.unitSize - o.overlap, o.y, o.unitSize, o.unitSize);
    } else {
        ctx.shadowColor = 'rgba(255, 0, 85, 0.4)';
        ctx.shadowBlur = 10;
        ctx.drawImage(condomImg, o.x, o.y, o.width, o.height);
    }
    ctx.restore();
}

function drawSperm() {
    const isDuck = sperm.isDucking;
    const currentH = isDuck ? sperm.duckHeight : sperm.height;
    const centerX = sperm.x + sperm.width * 0.52;
    const centerY = sperm.y + currentH * 0.5;

    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.scale(sperm.scaleX, sperm.scaleY);

    // Tapered undulating tail starting cleanly at back of head
    const headRx = isDuck ? 23 : 19;
    const headRy = isDuck ? 9.5 : 14.5;
    const tailStartX = -headRx + 4;
    const segments = 16;
    const segLen = 2.6;

    for (let i = 0; i < segments; i++) {
        const t1 = i / segments;
        const t2 = (i + 1) / segments;
        const x1 = tailStartX - i * segLen;
        const x2 = tailStartX - (i + 1) * segLen;
        const amp1 = (isDuck ? 3.5 : 6.5) * t1;
        const amp2 = (isDuck ? 3.5 : 6.5) * t2;
        const y1 = Math.sin(tailPhase - i * 0.45) * amp1;
        const y2 = Math.sin(tailPhase - (i + 1) * 0.45) * amp2;

        ctx.strokeStyle = `rgba(255, 255, 255, ${1 - t1 * 0.45})`;
        ctx.lineWidth = Math.max(1.2, (isDuck ? 4.2 : 5.5) * (1 - t1 * 0.8));
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
    }

    // Glossy Head
    ctx.shadowColor = 'rgba(0, 242, 255, 0.35)';
    ctx.shadowBlur = 10;
    const headGrad = ctx.createRadialGradient(-4, -5, 2, 0, 0, headRx + 2);
    headGrad.addColorStop(0, '#ffffff');
    headGrad.addColorStop(0.7, '#eef6ff');
    headGrad.addColorStop(1, '#b8c6db');
    ctx.fillStyle = headGrad;

    ctx.beginPath();
    ctx.ellipse(0, 0, headRx, headRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Expressive Cartoon Face (facing right)
    const eyeX = headRx * 0.35;
    const eyeY = isDuck ? -1.5 : -3;

    if (isGameOverState) {
        // Dizzy X eye on game over
        ctx.strokeStyle = '#1a0010';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(eyeX - 3.5, eyeY - 3.5);
        ctx.lineTo(eyeX + 3.5, eyeY + 3.5);
        ctx.moveTo(eyeX + 3.5, eyeY - 3.5);
        ctx.lineTo(eyeX - 3.5, eyeY + 3.5);
        ctx.stroke();

        // Wavy shocked mouth
        ctx.beginPath();
        ctx.arc(headRx * 0.32, eyeY + 7, 3, 0, Math.PI * 2);
        ctx.stroke();
    } else {
        // Eye white + pupil + catchlight
        ctx.fillStyle = '#111118';
        ctx.beginPath();
        if (isDuck) {
            // Determined squint
            ctx.ellipse(eyeX, eyeY, 4.2, 2.2, 0, 0, Math.PI * 2);
        } else {
            ctx.arc(eyeX, eyeY, 4, 0, Math.PI * 2);
        }
        ctx.fill();

        // Catchlight
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(eyeX + 1.3, eyeY - 1.2, 1.3, 0, Math.PI * 2);
        ctx.fill();

        // Mischievous angled brow
        ctx.strokeStyle = '#111118';
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(eyeX - 4.5, eyeY - 5);
        ctx.lineTo(eyeX + 4.5, eyeY - 3);
        ctx.stroke();

        // Cheeky smile
        ctx.beginPath();
        if (sperm.isJumping) {
            ctx.arc(headRx * 0.3, eyeY + 6.5, 3.2, 0, Math.PI);
        } else {
            ctx.arc(headRx * 0.25, eyeY + 4.5, 4.5, 0.1 * Math.PI, 0.85 * Math.PI);
        }
        ctx.stroke();
    }

    ctx.restore();
}

// --- Main Loop ---
function loop(timestamp) {
    if (!lastFrameTime) lastFrameTime = timestamp;
    const rawDt = (timestamp - lastFrameTime) / 1000;
    lastFrameTime = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    const dt60 = dt * 60;

    ctx.clearRect(0, 0, viewWidth, viewHeight);

    ctx.save();
    if (shakeIntensity > 0.2) {
        const sx = (Math.random() - 0.5) * shakeIntensity;
        const sy = (Math.random() - 0.5) * shakeIntensity;
        ctx.translate(sx, sy);
        shakeIntensity *= Math.pow(0.84, dt60);
    } else {
        shakeIntensity = 0;
    }

    // Ambient spores
    for (let i = 0; i < ambientSpores.length; i++) {
        const s = ambientSpores[i];
        if (gameRunning) {
            s.x -= speed * s.speedFactor * dt60;
            if (s.x < -5) {
                s.x = viewWidth + 5;
                s.y = Math.random() * groundY;
            }
        }
        ctx.fillStyle = `rgba(255, 255, 255, ${s.alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
    }

    if (gameRunning) {
        // Speed & Score
        speed = Math.min(MAX_SPEED, speed + SPEED_INCREMENT * dt60);
        score += speed * 0.1 * dt60;
        const flooredScore = Math.floor(score);
        scoreElement.textContent = String(flooredScore).padStart(5, '0');
        speedBadge.textContent = `${(speed / INITIAL_SPEED).toFixed(1)}x`;

        // Milestone celebration every 100 points
        const currentMilestone = Math.floor(flooredScore / 100);
        if (currentMilestone > lastMilestone && flooredScore >= 100) {
            lastMilestone = currentMilestone;
            playMilestoneSound();
            addFloatingText(`${currentMilestone * 100}!`, sperm.x + 30, sperm.y - 12, '#00f2ff');
            createBurst(sperm.x + 28, sperm.y + 10, 14, '#00f2ff');
        }

        // Parallax background & track
        bgOffset -= speed * 0.25 * dt60;
        bgLayer.style.backgroundPosition = `${bgOffset}px 0`;
        groundDashOffset += speed * dt60;

        // Sperm squash-and-stretch recovery
        sperm.scaleX += (1 - sperm.scaleX) * Math.min(1, 0.18 * dt60);
        sperm.scaleY += (1 - sperm.scaleY) * Math.min(1, 0.18 * dt60);

        // Sperm Physics
        if (sperm.isJumping) {
            const g = sperm.isDucking ? FAST_FALL_GRAVITY : GRAVITY;
            sperm.vy += g * dt60;
            sperm.y += sperm.vy * dt60;

            const targetHeight = sperm.isDucking ? sperm.duckHeight : sperm.height;
            if (sperm.y >= groundY - targetHeight) {
                sperm.y = groundY - targetHeight;
                sperm.vy = 0;
                sperm.isJumping = false;
                sperm.scaleX = 1.2;
                sperm.scaleY = 0.82;
                playLandSound();
                createBurst(sperm.x + 24, groundY - 2, 7, '#ffffff');
            }
        }

        tailPhase += (0.22 + speed * 0.04) * dt60;
        createTrailParticle();

        // Spawn Obstacles by distance traveled
        distanceSinceLastObstacle += speed * dt60;
        if (distanceSinceLastObstacle >= nextObstacleGap) {
            spawnObstacle();
        }

        // Player hitbox (tightly aligned with visual head)
        const currentH = sperm.isDucking ? sperm.duckHeight : sperm.height;
        const px = sperm.x + 12;
        const py = sperm.y + 4;
        const pw = sperm.width - 20;
        const ph = currentH - 6;

        // Update Obstacles & Check Collisions
        for (let i = obstacles.length - 1; i >= 0; i--) {
            const o = obstacles[i];
            o.x -= speed * dt60;
            if (o.type === 'air') {
                o.bobPhase += 0.08 * dt60;
            }

            // Proportional hitbox padding for 1:1 condom sprite
            const padX = Math.max(10, o.width * 0.16);
            const padY = Math.max(8, o.height * 0.14);
            const ox = o.x + padX;
            const oy = o.y + padY;
            const ow = o.width - padX * 2;
            const oh = o.height - padY * 2;

            if (px < ox + ow && px + pw > ox && py < oy + oh && py + ph > oy) {
                drawGroundAndTrack();
                for (let j = 0; j < obstacles.length; j++) drawObstacle(obstacles[j]);
                triggerGameOver();
                ctx.restore();
                return;
            }

            if (o.x + o.width < -20) {
                obstacles.splice(i, 1);
            }
        }
    }

    drawGroundAndTrack();

    for (let i = 0; i < obstacles.length; i++) {
        drawObstacle(obstacles[i]);
    }

    // Update & Draw Particles
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt60;
        p.y += p.vy * dt60;
        p.life -= p.decay * dt60;
        if (p.life <= 0) {
            particles.splice(i, 1);
            continue;
        }
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    drawSperm();

    // Floating Milestone Popups
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.y += ft.vy * dt60;
        ft.life -= 0.022 * dt60;
        if (ft.life <= 0) {
            floatingTexts.splice(i, 1);
            continue;
        }
        ctx.globalAlpha = Math.max(0, ft.life);
        ctx.font = '900 18px Outfit, sans-serif';
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    // Impact Flash
    if (impactFlash > 0.01) {
        ctx.fillStyle = `rgba(255, 0, 85, ${impactFlash})`;
        ctx.fillRect(0, 0, viewWidth, viewHeight);
        impactFlash *= Math.pow(0.82, dt60);
    }

    ctx.restore();

    if (gameRunning || shakeIntensity > 0.2 || particles.length > 0 || impactFlash > 0.01) {
        requestAnimationFrame(loop);
    }
}
