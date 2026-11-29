// Chibi Leaders: World Troll War
// RTS Node-Conquest Game (HTML5 Canvas + Web Audio API)

(() => {
    const LOGICAL_W = 1000;
    const LOGICAL_H = 600;

    // --- Factions & Skins ---
    const COIN_HTML = '<span class="coin-badge">$</span>';
    const SKINS = [
        { id: "gold",   name: "Capt. Seed",  img: "assets/leader_gold.png",   color: "#3b82f6", glow: "rgba(59,130,246,0.5)",  unitIcon: "⚡", cost: 0 },
        { id: "red",    name: "Sir Sperm",   img: "assets/leader_red.png",    color: "#ef4444", glow: "rgba(239,68,68,0.5)",   unitIcon: "🔥", cost: 150 },
        { id: "green",  name: "Dr. Tadpole", img: "assets/leader_green.png",  color: "#10b981", glow: "rgba(16,185,129,0.5)",  unitIcon: "💥", cost: 250 },
        { id: "purple", name: "Ninja Seed",  img: "assets/leader_purple.png", color: "#a855f7", glow: "rgba(168,85,247,0.5)",  unitIcon: "⭐", cost: 400 }
    ];

    const AI_COLORS = {
        1: { color: "#ef4444", glow: "rgba(239,68,68,0.45)",  skinId: "red",    unitIcon: "🔥" },
        2: { color: "#10b981", glow: "rgba(16,185,129,0.45)", skinId: "green",  unitIcon: "💥" },
        3: { color: "#a855f7", glow: "rgba(168,85,247,0.45)", skinId: "purple", unitIcon: "⭐" }
    };

    const TROLL_QUOTES_WIN = [
        "First to the Egg! World domination!",
        "Fastest swimmers in the galaxy!",
        "Outswam every single rival!",
        "GG EZ. 100% fertilization rate!",
        "They never stood a chance!"
    ];

    const TROLL_QUOTES_LOSE = [
        "Blocked by latex! Recount!",
        "My tail cramped up, doesn't count!",
        "Swam into a dead end... sad!",
        "They ganged up on my squad!"
    ];

    const CAPTURE_QUOTES = [
        "SWARMED!", "MINE NOW!", "OUTSWAM!", "YOINK!", "GG EZ!", "TURBO!", "CLAIMED!", "SPLASH!"
    ];

    // --- 10 Handcrafted Levels ---
    // owner: 0 = player, -1 = neutral, 1..3 = AI factions
    const LEVELS = [
        {
            name: "1. Backyard Skirmish",
            reward: 80,
            aiInterval: 2.2,
            bases: [
                { x: 180, y: 300, owner: 0, troops: 20, r: 38, cap: 80, rate: 1.4 },
                { x: 500, y: 180, owner: -1, troops: 8, r: 30, cap: 60, rate: 1.0 },
                { x: 500, y: 420, owner: -1, troops: 8, r: 30, cap: 60, rate: 1.0 },
                { x: 820, y: 300, owner: 1, troops: 18, r: 38, cap: 80, rate: 1.2 }
            ]
        },
        {
            name: "2. Three-Way Trouble",
            reward: 100,
            aiInterval: 2.0,
            bases: [
                { x: 160, y: 300, owner: 0, troops: 24, r: 38, cap: 85, rate: 1.4 },
                { x: 420, y: 150, owner: -1, troops: 12, r: 32, cap: 65, rate: 1.1 },
                { x: 420, y: 450, owner: -1, troops: 12, r: 32, cap: 65, rate: 1.1 },
                { x: 640, y: 300, owner: -1, troops: 18, r: 36, cap: 90, rate: 1.4 },
                { x: 850, y: 160, owner: 1, troops: 20, r: 36, cap: 80, rate: 1.25 },
                { x: 850, y: 440, owner: 2, troops: 20, r: 36, cap: 80, rate: 1.25 }
            ]
        },
        {
            name: "3. The Gold Rush",
            reward: 120,
            aiInterval: 1.85,
            bases: [
                { x: 150, y: 160, owner: 0, troops: 22, r: 36, cap: 80, rate: 1.4 },
                { x: 150, y: 440, owner: -1, troops: 10, r: 30, cap: 60, rate: 1.0 },
                { x: 500, y: 300, owner: -1, troops: 25, r: 46, cap: 130, rate: 2.2 },
                { x: 500, y: 110, owner: -1, troops: 10, r: 28, cap: 55, rate: 1.0 },
                { x: 500, y: 490, owner: -1, troops: 10, r: 28, cap: 55, rate: 1.0 },
                { x: 850, y: 160, owner: 1, troops: 22, r: 36, cap: 85, rate: 1.35 },
                { x: 850, y: 440, owner: 2, troops: 22, r: 36, cap: 85, rate: 1.35 }
            ]
        },
        {
            name: "4. Twin Bridges",
            reward: 140,
            aiInterval: 1.75,
            bases: [
                { x: 140, y: 300, owner: 0, troops: 28, r: 40, cap: 95, rate: 1.5 },
                { x: 340, y: 170, owner: -1, troops: 14, r: 32, cap: 70, rate: 1.2 },
                { x: 340, y: 430, owner: -1, troops: 14, r: 32, cap: 70, rate: 1.2 },
                { x: 660, y: 170, owner: -1, troops: 16, r: 32, cap: 70, rate: 1.2 },
                { x: 660, y: 430, owner: -1, troops: 16, r: 32, cap: 70, rate: 1.2 },
                { x: 860, y: 150, owner: 1, troops: 24, r: 38, cap: 90, rate: 1.4 },
                { x: 860, y: 450, owner: 3, troops: 24, r: 38, cap: 90, rate: 1.4 }
            ]
        },
        {
            name: "5. Four Corners Chaos",
            reward: 160,
            aiInterval: 1.65,
            bases: [
                { x: 150, y: 130, owner: 0, troops: 26, r: 38, cap: 90, rate: 1.5 },
                { x: 850, y: 130, owner: 1, troops: 26, r: 38, cap: 90, rate: 1.4 },
                { x: 150, y: 470, owner: 2, troops: 26, r: 38, cap: 90, rate: 1.4 },
                { x: 850, y: 470, owner: 3, troops: 26, r: 38, cap: 90, rate: 1.4 },
                { x: 500, y: 300, owner: -1, troops: 30, r: 46, cap: 140, rate: 2.3 },
                { x: 320, y: 300, owner: -1, troops: 12, r: 30, cap: 65, rate: 1.1 },
                { x: 680, y: 300, owner: -1, troops: 12, r: 30, cap: 65, rate: 1.1 }
            ]
        },
        {
            name: "6. Ring of Fire",
            reward: 180,
            aiInterval: 1.55,
            bases: [
                { x: 500, y: 300, owner: 0, troops: 32, r: 42, cap: 110, rate: 1.7 },
                { x: 500, y: 110, owner: -1, troops: 14, r: 30, cap: 65, rate: 1.2 },
                { x: 500, y: 490, owner: -1, troops: 14, r: 30, cap: 65, rate: 1.2 },
                { x: 240, y: 160, owner: 1, troops: 22, r: 36, cap: 85, rate: 1.35 },
                { x: 760, y: 160, owner: 2, troops: 22, r: 36, cap: 85, rate: 1.35 },
                { x: 240, y: 440, owner: 3, troops: 22, r: 36, cap: 85, rate: 1.35 },
                { x: 760, y: 440, owner: -1, troops: 18, r: 34, cap: 80, rate: 1.3 }
            ]
        },
        {
            name: "7. Border Wall",
            reward: 200,
            aiInterval: 1.45,
            bases: [
                { x: 140, y: 170, owner: 0, troops: 25, r: 36, cap: 85, rate: 1.45 },
                { x: 140, y: 430, owner: 0, troops: 25, r: 36, cap: 85, rate: 1.45 },
                { x: 470, y: 120, owner: -1, troops: 22, r: 33, cap: 75, rate: 1.3 },
                { x: 470, y: 300, owner: -1, troops: 28, r: 40, cap: 110, rate: 1.8 },
                { x: 470, y: 480, owner: -1, troops: 22, r: 33, cap: 75, rate: 1.3 },
                { x: 840, y: 170, owner: 1, troops: 30, r: 38, cap: 95, rate: 1.5 },
                { x: 840, y: 430, owner: 2, troops: 30, r: 38, cap: 95, rate: 1.5 }
            ]
        },
        {
            name: "8. Island Hopping",
            reward: 230,
            aiInterval: 1.4,
            bases: [
                { x: 130, y: 300, owner: 0, troops: 30, r: 40, cap: 100, rate: 1.6 },
                { x: 310, y: 140, owner: -1, troops: 15, r: 30, cap: 65, rate: 1.1 },
                { x: 310, y: 460, owner: -1, troops: 15, r: 30, cap: 65, rate: 1.1 },
                { x: 500, y: 300, owner: 3, troops: 28, r: 42, cap: 120, rate: 1.75 },
                { x: 690, y: 140, owner: -1, troops: 18, r: 32, cap: 75, rate: 1.2 },
                { x: 690, y: 460, owner: -1, troops: 18, r: 32, cap: 75, rate: 1.2 },
                { x: 870, y: 180, owner: 1, troops: 26, r: 36, cap: 95, rate: 1.5 },
                { x: 870, y: 420, owner: 2, troops: 26, r: 36, cap: 95, rate: 1.5 }
            ]
        },
        {
            name: "9. Superpower Showdown",
            reward: 260,
            aiInterval: 1.3,
            bases: [
                { x: 140, y: 150, owner: 0, troops: 28, r: 38, cap: 95, rate: 1.5 },
                { x: 140, y: 450, owner: -1, troops: 16, r: 32, cap: 70, rate: 1.2 },
                { x: 360, y: 300, owner: -1, troops: 22, r: 38, cap: 100, rate: 1.6 },
                { x: 640, y: 300, owner: -1, troops: 22, r: 38, cap: 100, rate: 1.6 },
                { x: 500, y: 110, owner: 1, troops: 32, r: 38, cap: 100, rate: 1.6 },
                { x: 500, y: 490, owner: 2, troops: 32, r: 38, cap: 100, rate: 1.6 },
                { x: 860, y: 300, owner: 3, troops: 38, r: 44, cap: 130, rate: 1.9 }
            ]
        },
        {
            name: "10. World Troll War Finale",
            reward: 350,
            aiInterval: 1.2,
            bases: [
                { x: 130, y: 300, owner: 0, troops: 34, r: 40, cap: 110, rate: 1.65 },
                { x: 310, y: 140, owner: -1, troops: 20, r: 32, cap: 75, rate: 1.3 },
                { x: 310, y: 460, owner: -1, troops: 20, r: 32, cap: 75, rate: 1.3 },
                { x: 500, y: 300, owner: -1, troops: 40, r: 48, cap: 160, rate: 2.5 },
                { x: 500, y: 100, owner: 1, troops: 30, r: 36, cap: 95, rate: 1.6 },
                { x: 500, y: 500, owner: 2, troops: 30, r: 36, cap: 95, rate: 1.6 },
                { x: 700, y: 160, owner: -1, troops: 22, r: 32, cap: 80, rate: 1.3 },
                { x: 700, y: 440, owner: -1, troops: 22, r: 32, cap: 80, rate: 1.3 },
                { x: 870, y: 300, owner: 3, troops: 42, r: 44, cap: 140, rate: 2.0 }
            ]
        }
    ];

    // --- Persistent Save State ---
    const SAVE_KEY = "chibi_world_war_save_v1";
    let save = {
        level: 0,
        gold: 100,
        skin: "gold",
        unlockedSkins: ["gold"],
        upgrades: { spawn: 0, start: 0, speed: 0 }
    };
    try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) save = { ...save, ...JSON.parse(raw) };
    } catch (e) {}

    function persist() {
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
    }

    // --- Web Audio API Sound Effects ---
    let muted = false;
    let audioCtx = null;
    function getAudio() {
        if (muted) return null;
        if (!audioCtx) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx) audioCtx = new Ctx();
        }
        if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
        return audioCtx;
    }

    function playTone(freq, dur, type = "sine", vol = 0.08, slideTo = null) {
        const ctx = getAudio();
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
        gain.gain.setValueAtTime(vol, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + dur);
    }

    function sfxLaunch() { playTone(320, 0.11, "triangle", 0.07, 560); }
    function sfxCapture() { playTone(440, 0.12, "square", 0.06, 660); setTimeout(() => playTone(660, 0.16, "triangle", 0.07, 880), 80); }
    function sfxWin() {
        [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, 0.22, "triangle", 0.09), i * 95));
    }
    function sfxLose() {
        [330, 293, 261, 196].forEach((f, i) => setTimeout(() => playTone(f, 0.25, "sawtooth", 0.06), i * 140));
    }

    // --- Load Images ---
    const images = {};
    SKINS.forEach(s => {
        const im = new Image();
        im.src = s.img;
        images[s.id] = im;
    });

    // --- DOM Elements ---
    const canvas = document.getElementById("game-canvas");
    const ctx = canvas.getContext("2d");
    const hudLevel = document.getElementById("hud-level");
    const hudGold = document.getElementById("hud-gold");
    const balanceBar = document.getElementById("balance-bar");
    const tutorialHint = document.getElementById("tutorial-hint");

    const endModal = document.getElementById("end-modal");
    const endEmoji = document.getElementById("end-emoji");
    const endTitle = document.getElementById("end-title");
    const endQuote = document.getElementById("end-quote");
    const endRewardBox = document.getElementById("end-reward-box");
    const endReward = document.getElementById("end-reward");
    const btnEndNext = document.getElementById("btn-end-next");
    const btnEndShop = document.getElementById("btn-end-shop");

    const shopModal = document.getElementById("shop-modal");
    const shopGold = document.getElementById("shop-gold");
    const upgradeList = document.getElementById("upgrade-list");
    const skinList = document.getElementById("skin-list");
    const helpModal = document.getElementById("help-modal");

    // --- Game State ---
    let bases = [];
    let units = [];
    let particles = [];
    let bubbles = [];
    let gameOver = false;
    let aiTimer = 0;
    let lastTime = 0;
    let dragSources = [];
    let pointerPos = { x: 0, y: 0 };
    let isDragging = false;
    let hasMovedOnce = false;

    function getPlayerSkin() {
        return SKINS.find(s => s.id === save.skin) || SKINS[0];
    }

    function getFactionVisual(owner) {
        if (owner === -1) return { color: "#64748b", glow: "rgba(100,116,139,0.35)", skinId: null, unitIcon: "⚪" };
        if (owner === 0) {
            const sk = getPlayerSkin();
            return { color: sk.color, glow: sk.glow, skinId: sk.id, unitIcon: sk.unitIcon };
        }
        return AI_COLORS[owner] || AI_COLORS[1];
    }

    function loadLevel(idx) {
        const lvlIdx = Math.max(0, Math.min(idx, LEVELS.length - 1));
        const lvl = LEVELS[lvlIdx];
        const startBonus = save.upgrades.start * 5;
        const spawnBonus = 1 + save.upgrades.spawn * 0.15;

        bases = lvl.bases.map((b, i) => ({
            id: i,
            x: b.x,
            y: b.y,
            owner: b.owner,
            troops: b.owner === 0 ? b.troops + startBonus : b.troops,
            r: b.r,
            cap: b.cap + (b.owner === 0 ? save.upgrades.start * 10 : 0),
            rate: b.rate * (b.owner === 0 ? spawnBonus : 1),
            baseRate: b.rate,
            shake: 0,
            pulse: 0
        }));

        units = [];
        particles = [];
        bubbles = [];
        dragSources = [];
        isDragging = false;
        gameOver = false;
        aiTimer = 0;

        hudLevel.textContent = `${lvlIdx + 1} / ${LEVELS.length}`;
        hudGold.textContent = save.gold;
        endModal.classList.add("hidden");
        if (lvlIdx === 0 && !hasMovedOnce) tutorialHint.classList.remove("hidden");
        else tutorialHint.classList.add("hidden");
    }

    // --- Canvas Resize & Coordinate Mapping ---
    let scale = 1, offsetX = 0, offsetY = 0;
    function resizeCanvas() {
        const rect = canvas.parentElement.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        scale = Math.min(rect.width / LOGICAL_W, rect.height / LOGICAL_H);
        offsetX = (rect.width - LOGICAL_W * scale) / 2;
        offsetY = (rect.height - LOGICAL_H * scale) / 2;
    }
    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();

    function toLogical(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: (clientX - rect.left - offsetX) / scale,
            y: (clientY - rect.top - offsetY) / scale
        };
    }

    function findBaseAt(x, y, pad = 10) {
        return bases.find(b => Math.hypot(b.x - x, b.y - y) <= b.r + pad);
    }

    // --- Input Handling (Mouse + Touch) ---
    function onPointerDown(clientX, clientY) {
        if (gameOver) return;
        const p = toLogical(clientX, clientY);
        pointerPos = p;
        const hit = findBaseAt(p.x, p.y, 12);
        if (hit && hit.owner === 0) {
            isDragging = true;
            dragSources = [hit];
        }
    }

    function onPointerMove(clientX, clientY) {
        if (!isDragging) return;
        const p = toLogical(clientX, clientY);
        pointerPos = p;
        const hit = findBaseAt(p.x, p.y, 8);
        if (hit && hit.owner === 0 && !dragSources.includes(hit)) {
            dragSources.push(hit);
        }
    }

    function onPointerUp(clientX, clientY) {
        if (!isDragging) return;
        const p = toLogical(clientX, clientY);
        const target = findBaseAt(p.x, p.y, 16);
        if (target) {
            let launched = false;
            dragSources.forEach(src => {
                if (src !== target && src.owner === 0 && src.troops >= 2) {
                    sendTroops(src, target);
                    launched = true;
                }
            });
            if (launched) {
                sfxLaunch();
                hasMovedOnce = true;
                tutorialHint.classList.add("hidden");
            }
        }
        isDragging = false;
        dragSources = [];
    }

    canvas.addEventListener("mousedown", e => onPointerDown(e.clientX, e.clientY));
    window.addEventListener("mousemove", e => onPointerMove(e.clientX, e.clientY));
    window.addEventListener("mouseup", e => onPointerUp(e.clientX, e.clientY));

    canvas.addEventListener("touchstart", e => {
        if (e.touches.length > 0) {
            e.preventDefault();
            onPointerDown(e.touches[0].clientX, e.touches[0].clientY);
        }
    }, { passive: false });
    window.addEventListener("touchmove", e => {
        if (isDragging && e.touches.length > 0) {
            onPointerMove(e.touches[0].clientX, e.touches[0].clientY);
        }
    }, { passive: false });
    window.addEventListener("touchend", e => {
        if (isDragging && e.changedTouches.length > 0) {
            onPointerUp(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
        }
    });

    // --- Combat & Movement ---
    function sendTroops(src, dst) {
        const count = Math.floor(src.troops * 0.5);
        if (count < 1) return;
        src.troops -= count;
        src.pulse = 1;

        const speedBoost = src.owner === 0 ? (1 + save.upgrades.speed * 0.14) : 1;
        const angle = Math.atan2(dst.y - src.y, dst.x - src.x);
        const perpX = -Math.sin(angle);
        const perpY = Math.cos(angle);

        for (let i = 0; i < count; i++) {
            const lane = ((i % 3) - 1) * 7;
            const delay = Math.floor(i / 3) * 0.06;
            units.push({
                owner: src.owner,
                x: src.x + Math.cos(angle) * (src.r * 0.7) + perpX * lane,
                y: src.y + Math.sin(angle) * (src.r * 0.7) + perpY * lane,
                dst,
                speed: 145 * speedBoost,
                delay,
                icon: getFactionVisual(src.owner).unitIcon,
                color: getFactionVisual(src.owner).color
            });
        }
    }

    function spawnParticles(x, y, color, count = 14) {
        for (let i = 0; i < count; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = 50 + Math.random() * 140;
            particles.push({
                x, y,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp,
                life: 0.5 + Math.random() * 0.3,
                maxLife: 0.8,
                color,
                size: 3 + Math.random() * 4
            });
        }
    }

    function spawnBubble(x, y, text, color = "#fbbf24") {
        bubbles.push({ x, y: y - 48, text, color, life: 1.4 });
    }

    // --- AI Logic ---
    function runAI() {
        const factions = [...new Set(bases.filter(b => b.owner > 0).map(b => b.owner))];
        factions.forEach(fac => {
            const myBases = bases.filter(b => b.owner === fac && b.troops >= 10);
            if (!myBases.length) return;
            // Pick strongest base
            myBases.sort((a, b) => b.troops - a.troops);
            const src = myBases[0];

            // Score potential targets
            const targets = bases.filter(b => b !== src && b.owner !== fac);
            if (!targets.length) return;

            let best = null;
            let bestScore = -Infinity;
            targets.forEach(t => {
                const dist = Math.hypot(t.x - src.x, t.y - src.y);
                const needed = t.troops + (t.owner >= 0 ? dist * 0.025 : 0);
                if (src.troops * 0.55 > needed) {
                    const score = (t.owner === -1 ? 40 : 60) - needed - dist * 0.06;
                    if (score > bestScore) {
                        bestScore = score;
                        best = t;
                    }
                }
            });

            if (best) sendTroops(src, best);
        });
    }

    // --- Update Loop ---
    function update(dt) {
        if (gameOver) return;

        // 1. Regenerate troops
        const spawnBonus = 1 + save.upgrades.spawn * 0.15;
        bases.forEach(b => {
            if (b.owner >= 0) {
                const effRate = b.baseRate * (b.owner === 0 ? spawnBonus : 1);
                if (b.troops < b.cap) {
                    b.troops = Math.min(b.cap, b.troops + effRate * dt);
                }
            }
            if (b.shake > 0) b.shake = Math.max(0, b.shake - dt * 3);
            if (b.pulse > 0) b.pulse = Math.max(0, b.pulse - dt * 3);
        });

        // 2. Move units
        for (let i = units.length - 1; i >= 0; i--) {
            const u = units[i];
            if (u.delay > 0) {
                u.delay -= dt;
                continue;
            }
            const dx = u.dst.x - u.x;
            const dy = u.dst.y - u.y;
            const dist = Math.hypot(dx, dy);
            if (dist <= u.dst.r * 0.75) {
                // Impact!
                const t = u.dst;
                if (t.owner === u.owner) {
                    t.troops = Math.min(t.cap * 1.5, t.troops + 1);
                } else {
                    t.troops -= 1;
                    t.shake = 0.6;
                    if (t.troops < 0) {
                        t.owner = u.owner;
                        t.troops = Math.abs(t.troops);
                        t.pulse = 1;
                        const vis = getFactionVisual(t.owner);
                        spawnParticles(t.x, t.y, vis.color, 18);
                        if (t.owner === 0) {
                            sfxCapture();
                            spawnBubble(t.x, t.y, CAPTURE_QUOTES[Math.floor(Math.random() * CAPTURE_QUOTES.length)], "#fbbf24");
                        } else {
                            spawnBubble(t.x, t.y, "OOF!", "#ef4444");
                        }
                    }
                }
                units.splice(i, 1);
            } else {
                u.x += (dx / dist) * u.speed * dt;
                u.y += (dy / dist) * u.speed * dt;
            }
        }

        // 3. Particles & Bubbles
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.life -= dt;
            if (p.life <= 0) particles.splice(i, 1);
        }
        for (let i = bubbles.length - 1; i >= 0; i--) {
            const b = bubbles[i];
            b.y -= 24 * dt;
            b.life -= dt;
            if (b.life <= 0) bubbles.splice(i, 1);
        }

        // 4. AI Tick
        aiTimer += dt;
        const lvl = LEVELS[save.level] || LEVELS[0];
        if (aiTimer >= lvl.aiInterval) {
            aiTimer = 0;
            runAI();
        }

        // 5. Update Dominance Bar & Win/Lose Check
        updateDominanceAndCheckEnd();
    }

    function updateDominanceAndCheckEnd() {
        const totals = {};
        let grandTotal = 0;
        bases.forEach(b => {
            if (b.owner >= 0) {
                totals[b.owner] = (totals[b.owner] || 0) + b.troops;
                grandTotal += b.troops;
            }
        });
        units.forEach(u => {
            totals[u.owner] = (totals[u.owner] || 0) + 1;
            grandTotal += 1;
        });

        if (grandTotal > 0) {
            balanceBar.innerHTML = Object.keys(totals)
                .sort((a, b) => a - b)
                .map(own => {
                    const pct = (totals[own] / grandTotal) * 100;
                    const col = getFactionVisual(Number(own)).color;
                    return `<div class="balance-seg" style="width:${pct}%; background:${col}"></div>`;
                }).join("");
        }

        const playerAlive = (totals[0] || 0) > 0;
        const enemyAlive = Object.keys(totals).some(k => Number(k) > 0 && totals[k] > 0);

        if (!playerAlive) {
            triggerEnd(false);
        } else if (!enemyAlive) {
            triggerEnd(true);
        }
    }

    function triggerEnd(won) {
        gameOver = true;
        const lvl = LEVELS[save.level] || LEVELS[0];
        if (won) {
            sfxWin();
            save.gold += lvl.reward;
            const isLast = save.level >= LEVELS.length - 1;
            if (!isLast) save.level += 1;
            persist();
            hudGold.textContent = save.gold;

            endEmoji.textContent = "🏆";
            endTitle.textContent = isLast ? "WORLD CONQUERED!" : "TOTAL VICTORY!";
            endTitle.style.color = "#22c55e";
            endQuote.textContent = `"${TROLL_QUOTES_WIN[Math.floor(Math.random() * TROLL_QUOTES_WIN.length)]}"`;
            endRewardBox.style.display = "inline-flex";
            endReward.innerHTML = `+${lvl.reward} ${COIN_HTML}`;
            btnEndNext.textContent = isLast ? "Play Again 🔄" : "Next Level ▶";
            btnEndNext.onclick = () => {
                if (isLast) save.level = 0;
                persist();
                loadLevel(save.level);
            };
        } else {
            sfxLose();
            endEmoji.textContent = "🤡";
            endTitle.textContent = "TROLLED & DEFEATED!";
            endTitle.style.color = "#ef4444";
            endQuote.textContent = `"${TROLL_QUOTES_LOSE[Math.floor(Math.random() * TROLL_QUOTES_LOSE.length)]}"`;
            endRewardBox.style.display = "none";
            btnEndNext.textContent = "Retry Level 🔄";
            btnEndNext.onclick = () => loadLevel(save.level);
        }
        endModal.classList.remove("hidden");
    }

    // --- Render Loop ---
    function draw() {
        const rect = canvas.parentElement.getBoundingClientRect();
        ctx.clearRect(0, 0, rect.width, rect.height);

        ctx.save();
        ctx.translate(offsetX, offsetY);
        ctx.scale(scale, scale);

        // Subtle tactical grid
        ctx.strokeStyle = "rgba(148, 163, 184, 0.06)";
        ctx.lineWidth = 1;
        for (let gx = 0; gx <= LOGICAL_W; gx += 50) {
            ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, LOGICAL_H); ctx.stroke();
        }
        for (let gy = 0; gy <= LOGICAL_H; gy += 50) {
            ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(LOGICAL_W, gy); ctx.stroke();
        }

        // Dragging Lines
        if (isDragging && dragSources.length > 0) {
            const target = findBaseAt(pointerPos.x, pointerPos.y, 16);
            const endX = target ? target.x : pointerPos.x;
            const endY = target ? target.y : pointerPos.y;
            const playerCol = getPlayerSkin().color;

            dragSources.forEach(src => {
                ctx.save();
                ctx.strokeStyle = playerCol;
                ctx.lineWidth = 4;
                ctx.setLineDash([10, 8]);
                ctx.beginPath();
                ctx.moveTo(src.x, src.y);
                ctx.lineTo(endX, endY);
                ctx.stroke();
                ctx.restore();
            });
        }

        // Marching Units
        units.forEach(u => {
            if (u.delay > 0) return;
            ctx.save();
            ctx.fillStyle = u.color;
            ctx.beginPath();
            ctx.arc(u.x, u.y, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.font = "12px sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(u.icon, u.x, u.y + 1);
            ctx.restore();
        });

        // Strongest base crown check
        let maxTroops = 0;
        let kingId = -1;
        bases.forEach(b => {
            if (b.owner >= 0 && b.troops > maxTroops) {
                maxTroops = b.troops;
                kingId = b.id;
            }
        });

        // Bases (Chibi Leaders)
        bases.forEach(b => {
            const vis = getFactionVisual(b.owner);
            const shakeX = b.shake > 0 ? (Math.random() - 0.5) * 6 * b.shake : 0;
            const shakeY = b.shake > 0 ? (Math.random() - 0.5) * 6 * b.shake : 0;
            const r = b.r + b.pulse * 5;
            const bx = b.x + shakeX;
            const by = b.y + shakeY;

            // Selection ring
            if (dragSources.includes(b)) {
                ctx.beginPath();
                ctx.arc(bx, by, r + 9, 0, Math.PI * 2);
                ctx.strokeStyle = "#fbbf24";
                ctx.lineWidth = 3;
                ctx.stroke();
            }

            // Glow
            ctx.save();
            ctx.shadowColor = vis.glow;
            ctx.shadowBlur = 18;
            ctx.beginPath();
            ctx.arc(bx, by, r, 0, Math.PI * 2);
            ctx.fillStyle = vis.color;
            ctx.fill();
            ctx.restore();

            // Chibi Portrait clipped inside circle
            const img = vis.skinId ? images[vis.skinId] : null;
            if (img && img.complete && img.naturalWidth > 0) {
                ctx.save();
                ctx.beginPath();
                ctx.arc(bx, by, r - 3, 0, Math.PI * 2);
                ctx.clip();
                ctx.drawImage(img, bx - r + 3, by - r + 3, (r - 3) * 2, (r - 3) * 2);
                ctx.restore();
            } else {
                ctx.beginPath();
                ctx.arc(bx, by, r - 3, 0, Math.PI * 2);
                ctx.fillStyle = vis.color;
                ctx.fill();
            }

            // Border
            ctx.beginPath();
            ctx.arc(bx, by, r, 0, Math.PI * 2);
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 3;
            ctx.stroke();

            // Crown for strongest base
            if (b.id === kingId && maxTroops >= 15) {
                ctx.font = "18px sans-serif";
                ctx.textAlign = "center";
                ctx.fillText("👑", bx, by - r - 8);
            }

            // Sweat drop if under attack & low troops
            if (b.shake > 0.2 && b.troops < 10) {
                ctx.font = "16px sans-serif";
                ctx.fillText("💦", bx + r - 4, by - r + 8);
            }

            // Troop Count Badge
            const countText = Math.floor(b.troops).toString();
            ctx.save();
            ctx.fillStyle = "rgba(11, 16, 32, 0.88)";
            ctx.strokeStyle = vis.color;
            ctx.lineWidth = 2;
            const bw = 38, bh = 22;
            ctx.beginPath();
            ctx.roundRect(bx - bw / 2, by + r - 10, bw, bh, 8);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = "#ffffff";
            ctx.font = "800 13px Outfit, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(countText, bx, by + r + 1);
            ctx.restore();
        });

        // Particles
        particles.forEach(p => {
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.globalAlpha = 1;

        // Troll Bubbles
        bubbles.forEach(b => {
            ctx.save();
            ctx.globalAlpha = Math.min(1, b.life);
            ctx.font = "900 16px Outfit, sans-serif";
            ctx.textAlign = "center";
            ctx.strokeStyle = "#0b1020";
            ctx.lineWidth = 4;
            ctx.strokeText(b.text, b.x, b.y);
            ctx.fillStyle = b.color;
            ctx.fillText(b.text, b.x, b.y);
            ctx.restore();
        });

        ctx.restore();
    }

    function loop(ts) {
        if (!lastTime) lastTime = ts;
        const dt = Math.min(0.05, (ts - lastTime) / 1000);
        lastTime = ts;
        update(dt);
        draw();
        requestAnimationFrame(loop);
    }

    // --- Shop Logic ---
    const UPGRADE_DEFS = [
        { key: "spawn", name: "Spawn Rate", icon: "⚡", baseCost: 60 },
        { key: "start", name: "Start Army", icon: "⚔️", baseCost: 70 },
        { key: "speed", name: "March Speed", icon: "🚀", baseCost: 65 }
    ];

    function renderShop() {
        shopGold.textContent = save.gold;
        hudGold.textContent = save.gold;

        upgradeList.innerHTML = UPGRADE_DEFS.map(u => {
            const lv = save.upgrades[u.key] || 0;
            const cost = u.baseCost + lv * 50;
            const maxed = lv >= 6;
            const canBuy = !maxed && save.gold >= cost;
            return `
                <div class="upgrade-item">
                    <div style="font-size:22px">${u.icon}</div>
                    <div class="u-name">${u.name}</div>
                    <div class="u-lv">Lv. ${lv} / 6</div>
                    <button data-up="${u.key}" ${canBuy ? "" : "disabled"}>
                        ${maxed ? "MAXED" : `${cost} ${COIN_HTML}`}
                    </button>
                </div>
            `;
        }).join("");

        upgradeList.querySelectorAll("button[data-up]").forEach(btn => {
            btn.onclick = () => {
                const key = btn.dataset.up;
                const def = UPGRADE_DEFS.find(d => d.key === key);
                const lv = save.upgrades[key] || 0;
                const cost = def.baseCost + lv * 50;
                if (lv < 6 && save.gold >= cost) {
                    save.gold -= cost;
                    save.upgrades[key] = lv + 1;
                    persist();
                    playTone(700, 0.14, "sine", 0.08, 950);
                    renderShop();
                }
            };
        });

        skinList.innerHTML = SKINS.map(s => {
            const unlocked = save.unlockedSkins.includes(s.id);
            const active = save.skin === s.id;
            return `
                <div class="skin-card ${active ? "active" : ""}" data-skin="${s.id}">
                    <img src="${s.img}" alt="${s.name}">
                    <div class="s-name">${s.name}</div>
                    <div class="s-status">${active ? "EQUIPPED" : unlocked ? "Select" : `${s.cost} ${COIN_HTML}`}</div>
                </div>
            `;
        }).join("");

        skinList.querySelectorAll(".skin-card").forEach(card => {
            card.onclick = () => {
                const sk = SKINS.find(s => s.id === card.dataset.skin);
                if (!sk) return;
                if (save.unlockedSkins.includes(sk.id)) {
                    save.skin = sk.id;
                    persist();
                    playTone(550, 0.1, "triangle", 0.07);
                    renderShop();
                } else if (save.gold >= sk.cost) {
                    save.gold -= sk.cost;
                    save.unlockedSkins.push(sk.id);
                    save.skin = sk.id;
                    persist();
                    sfxCapture();
                    renderShop();
                }
            };
        });
    }

    // --- HUD Buttons ---
    document.getElementById("btn-shop").onclick = () => { renderShop(); shopModal.classList.remove("hidden"); };
    btnEndShop.onclick = () => { renderShop(); shopModal.classList.remove("hidden"); };
    document.getElementById("btn-close-shop").onclick = () => shopModal.classList.add("hidden");
    document.getElementById("btn-restart").onclick = () => loadLevel(save.level);
    document.getElementById("btn-help").onclick = () => helpModal.classList.remove("hidden");
    document.getElementById("btn-close-help").onclick = () => helpModal.classList.add("hidden");
    document.getElementById("btn-mute").onclick = (e) => {
        muted = !muted;
        e.currentTarget.textContent = muted ? "🔇" : "🔊";
    };

    // --- Start ---
    loadLevel(save.level);
    requestAnimationFrame(loop);
})();
