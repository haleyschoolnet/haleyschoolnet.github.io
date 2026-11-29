// Egg.io: Sperm Battle Royale (1P/2P Split-Screen + Classic & PUBG Zone Modes)
(() => {
    const canvas = document.getElementById("gameCanvas");
    const ctx = canvas.getContext("2d");

    const modeLabelEl = document.getElementById("mode-label");
    const timerValEl = document.getElementById("timer-val");
    const p1ScoreEl = document.getElementById("p1-score");
    const p2HudPill = document.getElementById("p2-hud-pill");
    const p2ScoreEl = document.getElementById("p2-score");
    const lbListEl = document.getElementById("lb-list");
    const zoneWarningEl = document.getElementById("zone-warning");

    const startModal = document.getElementById("start-modal");
    const controlsNoteEl = document.getElementById("controls-note");
    const btnStart = document.getElementById("btn-start");
    const endModal = document.getElementById("end-modal");
    const endTitle = document.getElementById("end-title");
    const endSub = document.getElementById("end-sub");
    const endStats = document.getElementById("end-stats");
    const btnAgain = document.getElementById("btn-again");
    const btnEndMenu = document.getElementById("btn-end-menu");
    const btnMenu = document.getElementById("btn-menu");

    const btnMute = document.getElementById("btn-mute");
    const iconOn = document.getElementById("icon-on");
    const iconOff = document.getElementById("icon-off");

    // --- Audio (Web Audio API) ---
    let muted = localStorage.getItem("eggIoMuted") === "1";
    let audioCtx = null;
    function syncMute() {
        iconOn.style.display = muted ? "none" : "block";
        iconOff.style.display = muted ? "block" : "none";
    }
    syncMute();

    function playTone(freq, dur, type = "sine", vol = 0.05, slideTo = null) {
        if (muted) return;
        if (!audioCtx) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx) audioCtx = new Ctx();
        }
        if (!audioCtx) return;
        if (audioCtx.state === "suspended") audioCtx.resume();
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

    // --- Background Sprite ---
    const bgImg = new Image();
    bgImg.src = "assets/bg_canal.png";

    // --- Menu Selections ---
    let cfg = { players: 1, mode: "classic", diff: "normal" };

    function bindOptRow(rowId, key) {
        const row = document.getElementById(rowId);
        row.querySelectorAll(".opt-btn").forEach(btn => {
            btn.onclick = () => {
                row.querySelectorAll(".opt-btn").forEach(b => b.classList.remove("active"));
                btn.classList.add("active");
                cfg[key] = key === "players" ? Number(btn.dataset.val) : btn.dataset.val;
                controlsNoteEl.textContent = cfg.players === 2
                    ? "P1: WASD  |  P2: Arrow Keys (Split-Screen)"
                    : "1P: Mouse / Touch / WASD";
            };
        });
    }
    bindOptRow("opt-players", "players");
    bindOptRow("opt-mode", "mode");
    bindOptRow("opt-diff", "diff");

    // --- Sperm Varieties (Funny & Expressive!) ---
    const SPERM_TYPES = [
        { kind: "weak",   label: "Weak",   rx: 10, ry: 6,  pts: 10,  grow: 0.7, speed: 35,  color: "#94a3b8", weight: 24 },
        { kind: "sad",    label: "Sad",    rx: 13, ry: 9,  pts: 18,  grow: 1.0, speed: 45,  color: "#60a5fa", weight: 20 },
        { kind: "happy",  label: "Happy",  rx: 14, ry: 10, pts: 24,  grow: 1.2, speed: 70,  color: "#fde047", weight: 22 },
        { kind: "strong", label: "Buff",   rx: 17, ry: 12, pts: 42,  grow: 1.8, speed: 95,  color: "#22d3ee", weight: 15 },
        { kind: "fat",    label: "Chonky", rx: 24, ry: 20, pts: 85,  grow: 3.4, speed: 30,  color: "#f472b6", weight: 11 },
        { kind: "hero",   label: "Hero!",  rx: 18, ry: 13, pts: 140, grow: 4.5, speed: 150, color: "#ef4444", weight: 8 }
    ];

    const BOT_PROFILES = [
        { name: "Eggzilla",   shell: "#fb7185" },
        { name: "GoldenYolk", shell: "#fbbf24" },
        { name: "Omelette",   shell: "#f97316" },
        { name: "Scrambled",  shell: "#a3e635" },
        { name: "HardBoiled", shell: "#e879f9" },
        { name: "SunnySide",  shell: "#38bdf8" }
    ];

    const DIFF_SETTINGS = {
        easy:   { botSpeed: 0.78, aiInterval: 1.1, huntPlayer: 0.15 },
        normal: { botSpeed: 0.96, aiInterval: 0.65, huntPlayer: 0.45 },
        hard:   { botSpeed: 1.14, aiInterval: 0.35, huntPlayer: 0.80 }
    };

    const MAP_SIZE = 2400;
    const CLASSIC_TIME = 90;

    // --- State ---
    let width = 900, height = 600;
    let running = false;
    let gameOver = false;
    let timeLeft = CLASSIC_TIME;
    let eggs = [];
    let sperms = [];
    let floatTexts = [];
    let particles = [];
    let safeZone = { x: MAP_SIZE / 2, y: MAP_SIZE / 2, r: MAP_SIZE * 0.72, targetR: 220, shrinkRate: 14 };
    let cams = [
        { x: MAP_SIZE / 2, y: MAP_SIZE / 2, zoom: 1 },
        { x: MAP_SIZE / 2, y: MAP_SIZE / 2, zoom: 1 }
    ];
    let pointer = { active: false, x: 0, y: 0 };
    let keys = {};
    let lastTime = 0;

    function resize() {
        const rect = canvas.parentElement.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        width = rect.width;
        height = rect.height;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener("resize", resize);
    resize();

    function pickSpermType() {
        const total = SPERM_TYPES.reduce((s, t) => s + t.weight, 0);
        let r = Math.random() * total;
        for (const t of SPERM_TYPES) {
            r -= t.weight;
            if (r <= 0) return t;
        }
        return SPERM_TYPES[0];
    }

    function spawnSperm(insideZone = false) {
        const t = pickSpermType();
        let x, y;
        if (insideZone && cfg.mode === "royale") {
            const a = Math.random() * Math.PI * 2;
            const d = Math.random() * Math.max(80, safeZone.r - 40);
            x = Math.max(40, Math.min(MAP_SIZE - 40, safeZone.x + Math.cos(a) * d));
            y = Math.max(40, Math.min(MAP_SIZE - 40, safeZone.y + Math.sin(a) * d));
        } else {
            x = 60 + Math.random() * (MAP_SIZE - 120);
            y = 60 + Math.random() * (MAP_SIZE - 120);
        }
        const angle = Math.random() * Math.PI * 2;
        sperms.push({
            ...t,
            x, y,
            vx: Math.cos(angle) * t.speed,
            vy: Math.sin(angle) * t.speed,
            angle,
            phase: Math.random() * 6,
            turnTimer: 1 + Math.random() * 2.5
        });
    }

    function makeEgg(name, shell, control) {
        return {
            name,
            shell,
            control, // "p1", "p2", "bot"
            x: 240 + Math.random() * (MAP_SIZE - 480),
            y: 240 + Math.random() * (MAP_SIZE - 480),
            r: 26,
            score: 0,
            vx: 0,
            vy: 0,
            alive: true,
            respawnTimer: 0,
            aiTarget: null,
            aiTimer: 0,
            wobble: Math.random() * 6
        };
    }

    function startMatch() {
        running = true;
        gameOver = false;
        timeLeft = CLASSIC_TIME;
        sperms = [];
        floatTexts = [];
        particles = [];
        startModal.classList.add("hidden");
        endModal.classList.add("hidden");
        zoneWarningEl.classList.add("hidden");

        safeZone = {
            x: MAP_SIZE * (0.35 + Math.random() * 0.3),
            y: MAP_SIZE * (0.35 + Math.random() * 0.3),
            r: MAP_SIZE * 0.72,
            targetR: 180,
            shrinkRate: 13
        };

        eggs = [makeEgg("P1", "#22d3ee", "p1")];
        if (cfg.players === 2) {
            eggs.push(makeEgg("P2", "#c084fc", "p2"));
            p2HudPill.classList.remove("hidden");
        } else {
            p2HudPill.classList.add("hidden");
        }

        const botCount = cfg.players === 2 ? 5 : 6;
        for (let i = 0; i < botCount; i++) {
            const bp = BOT_PROFILES[i % BOT_PROFILES.length];
            eggs.push(makeEgg(bp.name, bp.shell, "bot"));
        }

        for (let i = 0; i < 160; i++) spawnSperm(false);

        modeLabelEl.textContent = cfg.mode === "royale" ? "ALIVE" : "TIME";
        cams[0] = { x: eggs[0].x, y: eggs[0].y, zoom: 1 };
        if (cfg.players === 2) cams[1] = { x: eggs[1].x, y: eggs[1].y, zoom: 1 };
        updateHud();
    }

    function spawnParticles(x, y, color, count = 12) {
        for (let i = 0; i < count; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = 50 + Math.random() * 140;
            particles.push({
                x, y,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp,
                life: 0.45 + Math.random() * 0.25,
                maxLife: 0.7,
                r: 3 + Math.random() * 4,
                color
            });
        }
    }

    function updateHud() {
        if (cfg.mode === "royale") {
            const aliveCount = eggs.filter(e => e.alive).length;
            timerValEl.textContent = `${aliveCount} / ${eggs.length}`;
        } else {
            const m = Math.floor(timeLeft / 60);
            const s = Math.floor(timeLeft % 60);
            timerValEl.textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
        }

        p1ScoreEl.textContent = eggs[0] ? eggs[0].score : 0;
        if (cfg.players === 2 && eggs[1]) p2ScoreEl.textContent = eggs[1].score;

        const sorted = [...eggs].sort((a, b) => (b.alive - a.alive) || (b.score - a.score));
        lbListEl.innerHTML = sorted.slice(0, 6).map((e, i) => {
            const cls = `${e.control === "p1" ? "p1" : e.control === "p2" ? "p2" : ""} ${!e.alive ? "dead" : ""}`;
            return `<div class="lb-row ${cls}"><span>#${i + 1} ${e.name}</span><span>${e.score}</span></div>`;
        }).join("");
    }

    function endMatch(title, sub) {
        gameOver = true;
        running = false;
        zoneWarningEl.classList.add("hidden");
        endTitle.textContent = title;
        endSub.textContent = sub;
        const p1 = eggs[0];
        const p2 = cfg.players === 2 ? eggs[1] : null;
        endStats.textContent = p2
            ? `P1 Score: ${p1.score}  |  P2 Score: ${p2.score}`
            : `Final Score: ${p1.score}  |  Egg Size: ${Math.floor(p1.r * 2)}px`;
        endModal.classList.remove("hidden");
        [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, 0.2, "triangle", 0.08), i * 95));
    }

    function updateBotAI(b, dt) {
        const ds = DIFF_SETTINGS[cfg.diff];
        b.aiTimer -= dt;
        if (b.aiTimer <= 0 || !b.aiTarget) {
            b.aiTimer = ds.aiInterval * (0.7 + Math.random() * 0.6);

            // 1. Stay inside Safe Zone in Royale mode!
            if (cfg.mode === "royale" && Math.hypot(b.x - safeZone.x, b.y - safeZone.y) > safeZone.r - 45) {
                b.aiTarget = { x: safeZone.x, y: safeZone.y };
            } else {
                // 2. Flee bigger eggs nearby
                let threat = null;
                for (const other of eggs) {
                    if (other !== b && other.alive && other.r > b.r * 1.15 && Math.hypot(other.x - b.x, other.y - b.y) < 250) {
                        threat = other;
                        break;
                    }
                }
                if (threat) {
                    b.aiTarget = { x: b.x + (b.x - threat.x), y: b.y + (b.y - threat.y) };
                } else if (Math.random() < ds.huntPlayer) {
                    // 3. Hunt smaller eggs or best sperm
                    let prey = null, bestD = 360;
                    for (const other of eggs) {
                        if (other !== b && other.alive && b.r > other.r * 1.18) {
                            const d = Math.hypot(other.x - b.x, other.y - b.y);
                            if (d < bestD) { bestD = d; prey = other; }
                        }
                    }
                    if (prey) {
                        b.aiTarget = { x: prey.x, y: prey.y };
                    } else {
                        let bestS = null, sDist = Infinity;
                        for (let i = 0; i < 16; i++) {
                            const sp = sperms[Math.floor(Math.random() * sperms.length)];
                            if (!sp) continue;
                            const d = Math.hypot(sp.x - b.x, sp.y - b.y) / (sp.pts * 0.05 + 1);
                            if (d < sDist) { sDist = d; bestS = sp; }
                        }
                        b.aiTarget = bestS || { x: safeZone.x, y: safeZone.y };
                    }
                } else {
                    const sp = sperms[Math.floor(Math.random() * sperms.length)];
                    b.aiTarget = sp || { x: Math.random() * MAP_SIZE, y: Math.random() * MAP_SIZE };
                }
            }
        }

        const dx = b.aiTarget.x - b.x;
        const dy = b.aiTarget.y - b.y;
        const dist = Math.hypot(dx, dy) || 1;
        const spd = Math.max(125, 225 - b.r * 0.35) * ds.botSpeed;
        b.vx = (dx / dist) * spd;
        b.vy = (dy / dist) * spd;
    }

    function update(dt) {
        if (!running || gameOver) return;

        // Mode Timer / Safe Zone
        if (cfg.mode === "classic") {
            timeLeft = Math.max(0, timeLeft - dt);
            if (timeLeft <= 0) {
                const sorted = [...eggs].sort((a, b) => b.score - a.score);
                endMatch(`${sorted[0].name} WINS!`, `Time's up! Top Egg Score: ${sorted[0].score}`);
                return;
            }
        } else {
            if (safeZone.r > safeZone.targetR) {
                safeZone.r = Math.max(safeZone.targetR, safeZone.r - safeZone.shrinkRate * dt);
            }
        }

        // Move Sperms
        for (const s of sperms) {
            s.phase += dt * (s.speed * 0.18 + 6);
            s.turnTimer -= dt;
            if (s.turnTimer <= 0) {
                s.turnTimer = 1 + Math.random() * 2;
                s.angle += (Math.random() - 0.5) * 1.4;
                s.vx = Math.cos(s.angle) * s.speed;
                s.vy = Math.sin(s.angle) * s.speed;
            }
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            if (s.x < 40 || s.x > MAP_SIZE - 40) { s.vx *= -1; s.angle = Math.atan2(s.vy, s.vx); }
            if (s.y < 40 || s.y > MAP_SIZE - 40) { s.vy *= -1; s.angle = Math.atan2(s.vy, s.vx); }
        }

        // Player Controls & Bots
        let anyHumanOutZone = false;
        eggs.forEach(e => {
            e.wobble += dt * 5;
            if (!e.alive) {
                if (cfg.mode === "classic") {
                    e.respawnTimer -= dt;
                    if (e.respawnTimer <= 0) {
                        e.alive = true;
                        e.r = Math.max(24, e.r * 0.72);
                        e.x = 240 + Math.random() * (MAP_SIZE - 480);
                        e.y = 240 + Math.random() * (MAP_SIZE - 480);
                    }
                }
                return;
            }

            const maxSpd = Math.max(145, 245 - e.r * 0.35);
            if (e.control === "p1") {
                let mx = 0, my = 0;
                if (keys["KeyW"] || (cfg.players === 1 && keys["ArrowUp"])) my -= 1;
                if (keys["KeyS"] || (cfg.players === 1 && keys["ArrowDown"])) my += 1;
                if (keys["KeyA"] || (cfg.players === 1 && keys["ArrowLeft"])) mx -= 1;
                if (keys["KeyD"] || (cfg.players === 1 && keys["ArrowRight"])) mx += 1;

                if (mx !== 0 || my !== 0) {
                    const len = Math.hypot(mx, my);
                    e.vx = (mx / len) * maxSpd;
                    e.vy = (my / len) * maxSpd;
                } else if (cfg.players === 1 && pointer.active) {
                    const dx = pointer.x - width / 2;
                    const dy = pointer.y - height / 2;
                    const d = Math.hypot(dx, dy);
                    if (d > 10) {
                        const f = Math.min(1, d / 100);
                        e.vx = (dx / d) * maxSpd * f;
                        e.vy = (dy / d) * maxSpd * f;
                    } else {
                        e.vx *= 0.8; e.vy *= 0.8;
                    }
                } else {
                    e.vx *= 0.82; e.vy *= 0.82;
                }
            } else if (e.control === "p2") {
                let mx = 0, my = 0;
                if (keys["ArrowUp"]) my -= 1;
                if (keys["ArrowDown"]) my += 1;
                if (keys["ArrowLeft"]) mx -= 1;
                if (keys["ArrowRight"]) mx += 1;
                if (mx !== 0 || my !== 0) {
                    const len = Math.hypot(mx, my);
                    e.vx = (mx / len) * maxSpd;
                    e.vy = (my / len) * maxSpd;
                } else {
                    e.vx *= 0.82; e.vy *= 0.82;
                }
            } else {
                updateBotAI(e, dt);
            }

            e.x = Math.max(e.r, Math.min(MAP_SIZE - e.r, e.x + e.vx * dt));
            e.y = Math.max(e.r, Math.min(MAP_SIZE - e.r, e.y + e.vy * dt));

            // PUBG Zone Damage
            if (cfg.mode === "royale") {
                const distFromSafe = Math.hypot(e.x - safeZone.x, e.y - safeZone.y);
                if (distFromSafe > safeZone.r) {
                    e.r -= 8.5 * dt;
                    if (e.control === "p1" || e.control === "p2") anyHumanOutZone = true;
                    if (e.r < 14) {
                        e.alive = false;
                        spawnParticles(e.x, e.y, "#ef4444", 18);
                    }
                }
            }
        });

        zoneWarningEl.classList.toggle("hidden", !anyHumanOutZone);

        // Eat Sperms
        for (let i = sperms.length - 1; i >= 0; i--) {
            const s = sperms[i];
            for (const e of eggs) {
                if (!e.alive) continue;
                if (Math.hypot(e.x - s.x, e.y - s.y) < e.r + s.rx * 0.6) {
                    e.score += s.pts;
                    e.r = Math.min(180, e.r + s.grow * (28 / e.r));
                    spawnParticles(s.x, s.y, s.color, 7);
                    if (e.control !== "bot") {
                        playTone(s.kind === "hero" ? 660 : 440, 0.08, "triangle", 0.05, 780);
                        floatTexts.push({ x: s.x, y: s.y - 12, text: `+${s.pts} ${s.label}`, color: s.color, life: 0.75 });
                    }
                    sperms.splice(i, 1);
                    spawnSperm(true);
                    break;
                }
            }
        }

        // Egg vs Egg eating
        for (let i = 0; i < eggs.length; i++) {
            const a = eggs[i];
            if (!a.alive) continue;
            for (let j = 0; j < eggs.length; j++) {
                if (i === j) continue;
                const b = eggs[j];
                if (!b.alive) continue;
                if (a.r > b.r * 1.18 && Math.hypot(a.x - b.x, a.y - b.y) < a.r * 0.85) {
                    a.score += 250 + Math.floor(b.score * 0.25);
                    a.r = Math.min(180, a.r + b.r * 0.28);
                    b.alive = false;
                    b.respawnTimer = 2.5;
                    spawnParticles(b.x, b.y, b.shell, 20);
                    playTone(220, 0.2, "sawtooth", 0.07, 480);
                    floatTexts.push({ x: b.x, y: b.y - 20, text: `ATE ${b.name}!`, color: "#fbbf24", life: 1.2 });
                }
            }
        }

        // Battle Royale Win/Lose Check
        if (cfg.mode === "royale") {
            const alive = eggs.filter(e => e.alive);
            const humansAlive = alive.filter(e => e.control !== "bot");
            if (humansAlive.length === 0) {
                endMatch("ELIMINATED!", "You were swallowed or lost in the Zone!");
                return;
            }
            if (alive.length === 1) {
                endMatch(`WINNER: ${alive[0].name}!`, "Chicken Dinner! Last Egg standing!");
                return;
            }
        }

        // Particles & Floating Texts
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx * dt; p.y += p.vy * dt;
            p.life -= dt;
            if (p.life <= 0) particles.splice(i, 1);
        }
        for (let i = floatTexts.length - 1; i >= 0; i--) {
            const ft = floatTexts[i];
            ft.y -= 32 * dt;
            ft.life -= dt;
            if (ft.life <= 0) floatTexts.splice(i, 1);
        }

        // Update Cameras
        [0, 1].forEach(idx => {
            const target = eggs[idx];
            if (!target) return;
            const tz = Math.max(0.45, Math.min(1.05, 34 / (target.r + 10)));
            cams[idx].x += (target.x - cams[idx].x) * Math.min(1, 10 * dt);
            cams[idx].y += (target.y - cams[idx].y) * Math.min(1, 10 * dt);
            cams[idx].zoom += (tz - cams[idx].zoom) * Math.min(1, 4 * dt);
        });

        updateHud();
    }

    // --- Drawing ---
    function drawSperm(s) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);

        // Wiggling tail
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.kind === "weak" ? 2 : s.kind === "fat" ? 5 : 3;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-s.rx * 0.6, 0);
        for (let t = 1; t <= 5; t++) {
            ctx.lineTo(-s.rx * 0.6 - t * 4.5, Math.sin(s.phase + t * 0.9) * (t * 1.1));
        }
        ctx.stroke();

        // Hero red cape
        if (s.kind === "hero") {
            ctx.fillStyle = "#ef4444";
            ctx.beginPath();
            ctx.moveTo(-4, -s.ry);
            ctx.lineTo(-22, -s.ry - 6);
            ctx.lineTo(-18, s.ry + 6);
            ctx.lineTo(-4, s.ry);
            ctx.closePath();
            ctx.fill();
        }

        // Body
        ctx.fillStyle = s.color;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(0, 0, s.rx, s.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Expressive Face
        ctx.fillStyle = "#0f172a";
        if (s.kind === "sad") {
            ctx.fillRect(s.rx * 0.2, -4, 3, 2);
            ctx.fillRect(s.rx * 0.2, 2, 3, 2);
            ctx.fillStyle = "#93c5fd"; // tear
            ctx.fillRect(s.rx * 0.1, 4, 2, 4);
        } else if (s.kind === "weak") {
            ctx.fillRect(s.rx * 0.2, -3, 3, 1.5);
            ctx.fillRect(s.rx * 0.2, 1.5, 3, 1.5);
        } else {
            ctx.beginPath();
            ctx.arc(s.rx * 0.35, -3, 1.8, 0, Math.PI * 2);
            ctx.arc(s.rx * 0.35, 3, 1.8, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    function drawEgg(e, isKing) {
        if (!e.alive) return;
        ctx.save();
        ctx.translate(e.x, e.y);

        // Shadow
        ctx.fillStyle = "rgba(0,0,0,0.35)";
        ctx.beginPath();
        ctx.ellipse(0, e.r * 1.08, e.r * 0.85, e.r * 0.25, 0, 0, Math.PI * 2);
        ctx.fill();

        // Egg Body (Oval)
        const wob = Math.sin(e.wobble) * 0.03;
        ctx.scale(1 + wob, 1 - wob);
        const grad = ctx.createRadialGradient(-e.r * 0.25, -e.r * 0.3, e.r * 0.1, 0, 0, e.r * 1.2);
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(0.55, e.shell);
        grad.addColorStop(1, "#1e1b4b");

        ctx.fillStyle = grad;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = Math.max(2.5, e.r * 0.08);
        ctx.beginPath();
        ctx.ellipse(0, 0, e.r * 0.86, e.r * 1.08, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Fierce Egg Eyes + Smirk
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.arc(-e.r * 0.25, -e.r * 0.1, Math.max(2.5, e.r * 0.1), 0, Math.PI * 2);
        ctx.arc(e.r * 0.25, -e.r * 0.1, Math.max(2.5, e.r * 0.1), 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = Math.max(2, e.r * 0.07);
        ctx.beginPath();
        ctx.arc(0, e.r * 0.12, e.r * 0.22, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();

        // Crown for #1 Egg
        if (isKing) {
            ctx.fillStyle = "#fbbf24";
            ctx.beginPath();
            ctx.moveTo(-e.r * 0.35, -e.r * 1.12);
            ctx.lineTo(-e.r * 0.2, -e.r * 1.45);
            ctx.lineTo(0, -e.r * 1.2);
            ctx.lineTo(e.r * 0.2, -e.r * 1.45);
            ctx.lineTo(e.r * 0.35, -e.r * 1.12);
            ctx.closePath();
            ctx.fill();
        }

        // Name tag
        ctx.fillStyle = "#ffffff";
        ctx.font = `900 ${Math.max(12, Math.floor(e.r * 0.36))}px Outfit, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(e.name, 0, e.r * 1.38);
        ctx.restore();
    }

    function renderViewport(vx, vw, cam) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(vx, 0, vw, height);
        ctx.clip();

        ctx.translate(vx + vw / 2, height / 2);
        ctx.scale(cam.zoom, cam.zoom);
        ctx.translate(-cam.x, -cam.y);

        // Background
        if (bgImg.complete && bgImg.naturalWidth > 0) {
            ctx.drawImage(bgImg, 0, 0, MAP_SIZE, MAP_SIZE);
            ctx.fillStyle = "rgba(15, 7, 28, 0.45)";
            ctx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);
        } else {
            ctx.fillStyle = "#190826";
            ctx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);
        }

        // Grid
        ctx.strokeStyle = "rgba(255,255,255,0.06)";
        ctx.lineWidth = 2;
        for (let g = 0; g <= MAP_SIZE; g += 120) {
            ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, MAP_SIZE); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(MAP_SIZE, g); ctx.stroke();
        }
        ctx.strokeStyle = "#f43f5e";
        ctx.lineWidth = 10;
        ctx.strokeRect(0, 0, MAP_SIZE, MAP_SIZE);

        // PUBG Safe Zone Circle
        if (cfg.mode === "royale") {
            ctx.save();
            ctx.beginPath();
            ctx.rect(-500, -500, MAP_SIZE + 1000, MAP_SIZE + 1000);
            ctx.arc(safeZone.x, safeZone.y, safeZone.r, 0, Math.PI * 2, true);
            ctx.fillStyle = "rgba(239, 68, 68, 0.24)";
            ctx.fill();

            ctx.strokeStyle = "#22d3ee";
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(safeZone.x, safeZone.y, safeZone.r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        // Sperms
        const halfW = (vw / 2) / cam.zoom + 80;
        const halfH = (height / 2) / cam.zoom + 80;
        sperms.forEach(s => {
            if (Math.abs(s.x - cam.x) <= halfW && Math.abs(s.y - cam.y) <= halfH) drawSperm(s);
        });

        // Eggs (sorted small to big)
        const king = [...eggs].filter(e => e.alive).sort((a, b) => b.r - a.r)[0];
        [...eggs].sort((a, b) => a.r - b.r).forEach(e => drawEgg(e, e === king));

        // Particles & Texts
        particles.forEach(p => {
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = p.color;
            ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        });
        ctx.globalAlpha = 1;

        floatTexts.forEach(ft => {
            ctx.save();
            ctx.globalAlpha = Math.max(0, ft.life);
            ctx.font = "900 18px Outfit, sans-serif";
            ctx.textAlign = "center";
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, ft.x, ft.y);
            ctx.restore();
        });

        ctx.restore();
    }

    function drawMinimap() {
        const size = 104;
        const mx = 14, my = height - size - 14;
        ctx.save();
        ctx.fillStyle = "rgba(15, 10, 28, 0.82)";
        ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
        ctx.lineWidth = 2;
        ctx.fillRect(mx, my, size, size);
        ctx.strokeRect(mx, my, size, size);

        const s = size / MAP_SIZE;
        if (cfg.mode === "royale") {
            ctx.strokeStyle = "#22d3ee";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(mx + safeZone.x * s, my + safeZone.y * s, safeZone.r * s, 0, Math.PI * 2);
            ctx.stroke();
        }
        eggs.forEach(e => {
            if (!e.alive) return;
            ctx.fillStyle = e.shell;
            ctx.beginPath();
            ctx.arc(mx + e.x * s, my + e.y * s, e.control === "bot" ? 2.5 : 4, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.restore();
    }

    function draw() {
        ctx.clearRect(0, 0, width, height);
        if (cfg.players === 2) {
            const half = width / 2;
            renderViewport(0, half, cams[0]);
            renderViewport(half, half, cams[1]);
            ctx.strokeStyle = "rgba(255,255,255,0.4)";
            ctx.lineWidth = 4;
            ctx.beginPath(); ctx.moveTo(half, 0); ctx.lineTo(half, height); ctx.stroke();
        } else {
            renderViewport(0, width, cams[0]);
        }
        if (running) drawMinimap();
    }

    function loop(ts) {
        if (!lastTime) lastTime = ts;
        const dt = Math.min(0.05, (ts - lastTime) / 1000);
        lastTime = ts;
        update(dt);
        draw();
        requestAnimationFrame(loop);
    }

    // --- Listeners ---
    canvas.addEventListener("mousemove", e => {
        const r = canvas.getBoundingClientRect();
        pointer.active = true;
        pointer.x = e.clientX - r.left;
        pointer.y = e.clientY - r.top;
    });
    canvas.addEventListener("mouseleave", () => { pointer.active = false; });
    canvas.addEventListener("touchstart", e => {
        if (e.touches.length > 0) {
            e.preventDefault();
            const r = canvas.getBoundingClientRect();
            pointer.active = true;
            pointer.x = e.touches[0].clientX - r.left;
            pointer.y = e.touches[0].clientY - r.top;
        }
    }, { passive: false });
    canvas.addEventListener("touchmove", e => {
        if (e.touches.length > 0) {
            e.preventDefault();
            const r = canvas.getBoundingClientRect();
            pointer.x = e.touches[0].clientX - r.left;
            pointer.y = e.touches[0].clientY - r.top;
        }
    }, { passive: false });
    canvas.addEventListener("touchend", () => { pointer.active = false; });

    window.addEventListener("keydown", e => {
        keys[e.code] = true;
        if (e.code === "KeyM") btnMute.click();
    });
    window.addEventListener("keyup", e => { keys[e.code] = false; });

    btnStart.onclick = startMatch;
    btnAgain.onclick = startMatch;
    btnMenu.onclick = () => { running = false; startModal.classList.remove("hidden"); };
    btnEndMenu.onclick = () => { endModal.classList.add("hidden"); startModal.classList.remove("hidden"); };
    btnMute.onclick = () => {
        muted = !muted;
        localStorage.setItem("eggIoMuted", muted ? "1" : "0");
        syncMute();
    };

    requestAnimationFrame(loop);
})();
