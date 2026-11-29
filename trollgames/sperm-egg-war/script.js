// Sperm vs Egg: Ultimate War (Lane Strategy / Tug-of-War)
(() => {
    const canvas = document.getElementById("gameCanvas");
    const ctx = canvas.getContext("2d");

    const playerHpTxt = document.getElementById("player-hp-txt");
    const playerHpBar = document.getElementById("player-hp-bar");
    const enemyHpTxt = document.getElementById("enemy-hp-txt");
    const enemyHpBar = document.getElementById("enemy-hp-bar");
    const stageNumEl = document.getElementById("stage-num");
    const energyValEl = document.getElementById("energy-val");
    const energyMaxEl = document.getElementById("energy-max");
    const dnaLvEl = document.getElementById("dna-lv");
    const dnaCostEl = document.getElementById("dna-cost");
    const ultStatusEl = document.getElementById("ult-status");

    const endModal = document.getElementById("end-modal");
    const endTitle = document.getElementById("end-title");
    const endSub = document.getElementById("end-sub");
    const endStats = document.getElementById("end-stats");
    const btnEndAction = document.getElementById("btn-end-action");

    const unitBtns = document.querySelectorAll(".unit-btn[data-unit]");
    const btnUpgradeDna = document.getElementById("btn-upgrade-dna");
    const btnUlt = document.getElementById("btn-ult");
    const btnMute = document.getElementById("btn-mute");
    const btnRestart = document.getElementById("btn-restart");
    const iconOn = document.getElementById("icon-sound-on");
    const iconOff = document.getElementById("icon-sound-off");

    // --- Load Art Assets ---
    const sprites = {};
    ["bg_canal", "egg_fortress", "sperm_hq", "sperm_warrior", "shield_defender"].forEach(name => {
        const im = new Image();
        im.src = `assets/${name}.png`;
        sprites[name] = im;
    });
    function spriteReady(name) {
        const im = sprites[name];
        return im && im.complete && im.naturalWidth > 0;
    }

    // --- Audio (Web Audio API) ---
    let muted = localStorage.getItem("spermEggWarMuted") === "1";
    let audioCtx = null;
    function syncMuteIcon() {
        iconOn.style.display = muted ? "none" : "block";
        iconOff.style.display = muted ? "block" : "none";
    }
    syncMuteIcon();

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

    // --- Unit Definitions ---
    const PLAYER_UNITS = {
        scout:  { name: "Scout",     cost: 15, hp: 55,  dmg: 14, speed: 115, range: 26, cd: 0.7,  r: 14, color: "#22d3ee" },
        turbo:  { name: "Turbo",     cost: 30, hp: 90,  dmg: 24, speed: 155, range: 28, cd: 0.55, r: 17, color: "#38bdf8" },
        tank:   { name: "Giga Tank", cost: 55, hp: 240, dmg: 32, speed: 68,  range: 32, cd: 1.0,  r: 24, color: "#818cf8" },
        bomber: { name: "Mega Seed", cost: 80, hp: 110, dmg: 55, speed: 88,  range: 130, cd: 1.35, r: 20, color: "#fbbf24", ranged: true }
    };

    const ENEMY_UNITS = {
        bubble: { hp: 65,  dmg: 12, speed: 85,  range: 26, cd: 0.85, r: 16, color: "#f472b6", reward: 8 },
        shield: { hp: 190, dmg: 20, speed: 58,  range: 30, cd: 1.05, r: 22, color: "#fb7185", reward: 16 },
        turret: { hp: 100, dmg: 30, speed: 72,  range: 135, cd: 1.4, r: 18, color: "#f59e0b", ranged: true, reward: 22 }
    };

    const STAGES = [
        { hp: 450, spawnRate: 2.8, pool: ["bubble", "bubble", "shield"] },
        { hp: 650, spawnRate: 2.4, pool: ["bubble", "shield", "bubble", "turret"] },
        { hp: 850, spawnRate: 2.0, pool: ["bubble", "shield", "turret"] },
        { hp: 1100, spawnRate: 1.7, pool: ["shield", "turret", "bubble", "shield"] },
        { hp: 1450, spawnRate: 1.45, pool: ["shield", "turret", "turret", "bubble"] }
    ];

    // --- State ---
    let width = 900, height = 460;
    let groundY = 360;
    let stage = 0;
    let gameOver = false;
    let playerBase = { hp: 500, maxHp: 500 };
    let enemyBase = { hp: 450, maxHp: 450 };
    let dna = 50, maxDna = 100, dnaLv = 1;
    let ultCooldown = 0;
    let aiTimer = 1.5;
    let unitsSpawned = 0;
    let enemiesDefeated = 0;

    let entities = [];
    let shots = [];
    let particles = [];
    let floatTexts = [];
    let bgBubbles = [];
    let screenShake = 0;
    let lastTime = 0;

    function initBubbles() {
        bgBubbles = Array.from({ length: 28 }, () => ({
            x: Math.random() * width,
            y: Math.random() * height,
            r: 4 + Math.random() * 14,
            sp: 12 + Math.random() * 24,
            alpha: 0.05 + Math.random() * 0.1
        }));
    }

    function resize() {
        const rect = canvas.parentElement.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        width = rect.width;
        height = rect.height;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        groundY = height * 0.76;
        if (!bgBubbles.length) initBubbles();
    }
    window.addEventListener("resize", resize);
    resize();

    function startStage(idx) {
        stage = Math.max(0, Math.min(idx, STAGES.length - 1));
        const st = STAGES[stage];
        playerBase = { hp: 500 + stage * 50, maxHp: 500 + stage * 50 };
        enemyBase = { hp: st.hp, maxHp: st.hp };
        dna = 50;
        dnaLv = 1;
        maxDna = 100;
        ultCooldown = 0;
        aiTimer = 1.6;
        unitsSpawned = 0;
        enemiesDefeated = 0;
        entities = [];
        shots = [];
        particles = [];
        floatTexts = [];
        gameOver = false;
        endModal.classList.add("hidden");
        updateHud();
    }

    function spawnParticles(x, y, color, count = 12) {
        for (let i = 0; i < count; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = 40 + Math.random() * 120;
            particles.push({
                x, y,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp - 30,
                life: 0.55 + Math.random() * 0.25,
                maxLife: 0.8,
                r: 2.5 + Math.random() * 3.5,
                color
            });
        }
    }

    function spawnPlayerUnit(key) {
        if (gameOver) return;
        const cfg = PLAYER_UNITS[key];
        if (!cfg || dna < cfg.cost) return;
        dna -= cfg.cost;
        unitsSpawned++;
        entities.push({
            side: "player",
            kind: key,
            x: 88,
            y: groundY - cfg.r - (Math.random() * 10 - 5),
            hp: cfg.hp,
            maxHp: cfg.hp,
            dmg: cfg.dmg,
            speed: cfg.speed,
            range: cfg.range,
            cd: cfg.cd,
            timer: 0,
            r: cfg.r,
            color: cfg.color,
            ranged: !!cfg.ranged,
            phase: Math.random() * 6
        });
        playTone(360, 0.08, "triangle", 0.05, 540);
        updateHud();
    }

    function spawnEnemyUnit(key) {
        const cfg = ENEMY_UNITS[key];
        if (!cfg) return;
        entities.push({
            side: "enemy",
            kind: key,
            x: width - 92,
            y: groundY - cfg.r - (Math.random() * 10 - 5),
            hp: cfg.hp,
            maxHp: cfg.hp,
            dmg: cfg.dmg,
            speed: cfg.speed,
            range: cfg.range,
            cd: cfg.cd,
            timer: 0,
            r: cfg.r,
            color: cfg.color,
            ranged: !!cfg.ranged,
            reward: cfg.reward,
            phase: Math.random() * 6
        });
    }

    function upgradeDna() {
        const cost = 40 + (dnaLv - 1) * 35;
        if (gameOver || dnaLv >= 6 || dna < cost) return;
        dna -= cost;
        dnaLv++;
        maxDna += 30;
        playTone(580, 0.14, "sine", 0.07, 880);
        floatTexts.push({ x: 90, y: groundY - 90, text: `DNA LV.${dnaLv}!`, color: "#fbbf24", life: 1.1 });
        updateHud();
    }

    function triggerUlt() {
        if (gameOver || ultCooldown > 0) return;
        ultCooldown = 14;
        screenShake = 8;
        playTone(440, 0.2, "sawtooth", 0.07, 880);
        for (let i = 0; i < 4; i++) {
            setTimeout(() => {
                if (!gameOver) {
                    const cfg = PLAYER_UNITS.turbo;
                    entities.push({
                        side: "player",
                        kind: "turbo",
                        x: 80,
                        y: groundY - cfg.r - (i - 1.5) * 6,
                        hp: cfg.hp,
                        maxHp: cfg.hp,
                        dmg: cfg.dmg,
                        speed: cfg.speed * 1.15,
                        range: cfg.range,
                        cd: cfg.cd,
                        timer: 0,
                        r: cfg.r,
                        color: "#fbbf24",
                        ranged: false,
                        phase: i
                    });
                }
            }, i * 120);
        }
        floatTexts.push({ x: width * 0.3, y: groundY - 120, text: "SWARM RUSH!", color: "#fbbf24", life: 1.2 });
    }

    function updateHud() {
        playerHpTxt.textContent = Math.max(0, Math.ceil(playerBase.hp));
        playerHpBar.style.width = `${Math.max(0, (playerBase.hp / playerBase.maxHp) * 100)}%`;
        enemyHpTxt.textContent = Math.max(0, Math.ceil(enemyBase.hp));
        enemyHpBar.style.width = `${Math.max(0, (enemyBase.hp / enemyBase.maxHp) * 100)}%`;

        stageNumEl.textContent = stage + 1;
        energyValEl.textContent = Math.floor(dna);
        energyMaxEl.textContent = maxDna;

        unitBtns.forEach(btn => {
            const cfg = PLAYER_UNITS[btn.dataset.unit];
            btn.disabled = dna < cfg.cost;
        });

        const upgCost = 40 + (dnaLv - 1) * 35;
        dnaLvEl.textContent = dnaLv;
        dnaCostEl.textContent = dnaLv >= 6 ? "MAX" : `${upgCost} DNA`;
        btnUpgradeDna.disabled = dnaLv >= 6 || dna < upgCost;

        ultStatusEl.textContent = ultCooldown > 0 ? `${Math.ceil(ultCooldown)}s` : "READY!";
        btnUlt.disabled = ultCooldown > 0;
    }

    function finishStage(won) {
        gameOver = true;
        if (won) {
            [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, 0.2, "triangle", 0.08), i * 90));
            const isFinal = stage >= STAGES.length - 1;
            endTitle.textContent = isFinal ? "ULTIMATE VICTORY!" : "EGG CRACKED!";
            endTitle.style.color = "#22d3ee";
            endSub.textContent = isFinal
                ? "You conquered all 5 Egg Fortresses!"
                : "Your Sperm Swarm broke through the fortress!";
            endStats.textContent = `Units Deployed: ${unitsSpawned}  |  Defenders Popped: ${enemiesDefeated}`;
            btnEndAction.textContent = isFinal ? "PLAY AGAIN" : "NEXT STAGE";
            btnEndAction.onclick = () => startStage(isFinal ? 0 : stage + 1);
        } else {
            [330, 261, 196].forEach((f, i) => setTimeout(() => playTone(f, 0.24, "sawtooth", 0.06), i * 120));
            endTitle.textContent = "HQ BLOCKED!";
            endTitle.style.color = "#f43f5e";
            endSub.textContent = "The Durex Defenders overwhelmed your HQ!";
            endStats.textContent = `Units Deployed: ${unitsSpawned}  |  Defenders Popped: ${enemiesDefeated}`;
            btnEndAction.textContent = "RETRY STAGE";
            btnEndAction.onclick = () => startStage(stage);
        }
        endModal.classList.remove("hidden");
    }

    function update(dt) {
        if (gameOver) return;

        // DNA generation
        const dnaRate = 9 + (dnaLv - 1) * 4.5;
        dna = Math.min(maxDna, dna + dnaRate * dt);
        if (ultCooldown > 0) ultCooldown = Math.max(0, ultCooldown - dt);

        // AI Spawner
        aiTimer -= dt;
        if (aiTimer <= 0) {
            const st = STAGES[stage];
            const pick = st.pool[Math.floor(Math.random() * st.pool.length)];
            spawnEnemyUnit(pick);
            aiTimer = st.spawnRate * (0.8 + Math.random() * 0.4);
        }

        // Background bubbles
        bgBubbles.forEach(b => {
            b.y -= b.sp * dt;
            if (b.y < -20) { b.y = height + 20; b.x = Math.random() * width; }
        });

        // Entities update
        const enemyBaseX = width - 75;
        const playerBaseX = 75;

        for (let i = entities.length - 1; i >= 0; i--) {
            const e = entities[i];
            e.phase += dt * 10;
            if (e.timer > 0) e.timer -= dt;

            // Find nearest target in front
            let target = null;
            let minDist = Infinity;

            for (const other of entities) {
                if (other.side === e.side || other.hp <= 0) continue;
                const d = e.side === "player" ? (other.x - e.x) : (e.x - other.x);
                if (d >= -15 && d < minDist) {
                    minDist = d;
                    target = other;
                }
            }

            const distToBase = e.side === "player" ? (enemyBaseX - e.x) : (e.x - playerBaseX);
            const inRangeTarget = target && minDist <= e.range + target.r;
            const inRangeBase = distToBase <= e.range + 38;

            if (inRangeTarget || inRangeBase) {
                if (e.timer <= 0) {
                    e.timer = e.cd;
                    if (e.ranged) {
                        const tx = inRangeTarget ? target.x : (e.side === "player" ? enemyBaseX : playerBaseX);
                        shots.push({
                            side: e.side,
                            x: e.x,
                            y: e.y,
                            vx: (tx > e.x ? 1 : -1) * 320,
                            dmg: e.dmg,
                            color: e.color
                        });
                    } else if (inRangeTarget) {
                        target.hp -= e.dmg;
                        spawnParticles(target.x, target.y, target.color, 5);
                        if (target.hp <= 0 && target.side === "enemy") {
                            enemiesDefeated++;
                            dna = Math.min(maxDna, dna + (target.reward || 10));
                            spawnParticles(target.x, target.y, "#fbbf24", 12);
                            floatTexts.push({ x: target.x, y: target.y - 24, text: `+${target.reward || 10}`, color: "#22d3ee", life: 0.8 });
                        }
                    } else {
                        if (e.side === "player") {
                            enemyBase.hp -= e.dmg;
                            screenShake = 3;
                            spawnParticles(enemyBaseX, groundY - 50, "#fbbf24", 7);
                        } else {
                            playerBase.hp -= e.dmg;
                            screenShake = 4;
                            spawnParticles(playerBaseX, groundY - 50, "#f43f5e", 7);
                        }
                    }
                }
            } else {
                e.x += (e.side === "player" ? 1 : -1) * e.speed * dt;
            }
        }

        // Remove dead entities
        entities = entities.filter(e => e.hp > 0);

        // Update ranged shots
        for (let i = shots.length - 1; i >= 0; i--) {
            const s = shots[i];
            s.x += s.vx * dt;
            let hit = false;

            for (const e of entities) {
                if (e.side !== s.side && Math.abs(e.x - s.x) < e.r + 8) {
                    e.hp -= s.dmg;
                    spawnParticles(s.x, s.y, s.color, 6);
                    if (e.hp <= 0 && e.side === "enemy") {
                        enemiesDefeated++;
                        dna = Math.min(maxDna, dna + (e.reward || 10));
                        floatTexts.push({ x: e.x, y: e.y - 24, text: `+${e.reward || 10}`, color: "#22d3ee", life: 0.8 });
                    }
                    hit = true;
                    break;
                }
            }

            if (!hit) {
                if (s.side === "player" && s.x >= enemyBaseX - 30) {
                    enemyBase.hp -= s.dmg;
                    spawnParticles(enemyBaseX, s.y, "#fbbf24", 8);
                    hit = true;
                } else if (s.side === "enemy" && s.x <= playerBaseX + 30) {
                    playerBase.hp -= s.dmg;
                    spawnParticles(playerBaseX, s.y, "#f43f5e", 8);
                    hit = true;
                }
            }

            if (hit || s.x < 0 || s.x > width) shots.splice(i, 1);
        }
        entities = entities.filter(e => e.hp > 0);

        // Particles & Floating Texts
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 200 * dt;
            p.life -= dt;
            if (p.life <= 0) particles.splice(i, 1);
        }
        for (let i = floatTexts.length - 1; i >= 0; i--) {
            const ft = floatTexts[i];
            ft.y -= 28 * dt;
            ft.life -= dt;
            if (ft.life <= 0) floatTexts.splice(i, 1);
        }

        if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 20);

        updateHud();

        if (enemyBase.hp <= 0) finishStage(true);
        else if (playerBase.hp <= 0) finishStage(false);
    }

    function drawBases() {
        // Left Base: Sperm HQ Citadel
        const px = 64, py = groundY - 60;
        ctx.save();
        ctx.shadowBlur = 24;
        ctx.shadowColor = "rgba(34, 211, 238, 0.6)";
        if (spriteReady("sperm_hq")) {
            ctx.drawImage(sprites.sperm_hq, px - 60, py - 60, 120, 120);
        } else {
            ctx.fillStyle = "#0e7490";
            ctx.strokeStyle = "#22d3ee";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.roundRect(px - 34, py - 46, 68, 104, 22);
            ctx.fill();
            ctx.stroke();
        }
        ctx.restore();

        // Right Base: Giant Egg Fortress
        const ex = width - 64, ey = groundY - 62;
        const hpRatio = Math.max(0, enemyBase.hp / enemyBase.maxHp);
        ctx.save();
        ctx.shadowBlur = 24;
        ctx.shadowColor = "rgba(251, 191, 36, 0.5)";
        if (spriteReady("egg_fortress")) {
            ctx.drawImage(sprites.egg_fortress, ex - 60, ey - 60, 120, 120);
        } else {
            const eggGrad = ctx.createRadialGradient(ex - 10, ey - 18, 6, ex, ey, 65);
            eggGrad.addColorStop(0, "#fef08a");
            eggGrad.addColorStop(0.6, "#f59e0b");
            eggGrad.addColorStop(1, "#be123c");
            ctx.fillStyle = eggGrad;
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(ex, ey, 40, 56, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }

        // Cracks as HP drops
        if (hpRatio < 0.7) {
            ctx.strokeStyle = "#450a0a";
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(ex - 16, ey - 20);
            ctx.lineTo(ex - 4, ey - 5);
            ctx.lineTo(ex - 12, ey + 10);
            if (hpRatio < 0.35) {
                ctx.moveTo(ex + 14, ey - 10);
                ctx.lineTo(ex + 2, ey + 8);
                ctx.lineTo(ex + 12, ey + 26);
            }
            ctx.stroke();
        }
        ctx.restore();
    }

    function drawEntity(e) {
        ctx.save();
        ctx.translate(e.x, e.y);

        // Ground shadow
        ctx.fillStyle = "rgba(0,0,0,0.35)";
        ctx.beginPath();
        ctx.ellipse(0, e.r + 3, e.r * 0.9, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        if (e.side === "player") {
            const bob = Math.sin(e.phase) * 2.5;
            if (spriteReady("sperm_warrior")) {
                const sz = e.r * 2.6;
                ctx.drawImage(sprites.sperm_warrior, -sz * 0.5, -sz * 0.5 + bob, sz, sz);
            } else {
                // Fallback vector
                ctx.fillStyle = "#ffffff";
                ctx.strokeStyle = e.color;
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.ellipse(0, bob, e.r, e.r * 0.78, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            }
        } else {
            const bob = Math.sin(e.phase) * 2;
            if (spriteReady("shield_defender")) {
                const sz = e.r * 2.5;
                ctx.drawImage(sprites.shield_defender, -sz * 0.5, -sz * 0.5 + bob, sz, sz);
            } else {
                ctx.fillStyle = e.color;
                ctx.strokeStyle = "#ffffff";
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.arc(0, bob, e.r, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            }
        }

        // Mini HP bar if damaged
        if (e.hp < e.maxHp) {
            const bw = e.r * 2;
            ctx.fillStyle = "rgba(0,0,0,0.6)";
            ctx.fillRect(-bw / 2, -e.r - 10, bw, 4);
            ctx.fillStyle = e.side === "player" ? "#22d3ee" : "#f43f5e";
            ctx.fillRect(-bw / 2, -e.r - 10, bw * Math.max(0, e.hp / e.maxHp), 4);
        }

        ctx.restore();
    }

    function draw() {
        ctx.save();
        if (screenShake > 0) {
            ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
        }

        // Biological canal background
        if (spriteReady("bg_canal")) {
            ctx.drawImage(sprites.bg_canal, 0, 0, width, height);
            ctx.fillStyle = "rgba(18, 6, 28, 0.25)";
            ctx.fillRect(0, 0, width, height);
        } else {
            const bg = ctx.createLinearGradient(0, 0, 0, height);
            bg.addColorStop(0, "#190826");
            bg.addColorStop(0.75, "#3b0d38");
            bg.addColorStop(1, "#21071f");
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, width, height);
        }

        // Ambient bubbles
        bgBubbles.forEach(b => {
            ctx.fillStyle = `rgba(244, 114, 182, ${b.alpha})`;
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
            ctx.fill();
        });

        // Lane floor
        ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
        ctx.fillRect(0, groundY, width, height - groundY);
        ctx.strokeStyle = "rgba(244, 114, 182, 0.45)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, groundY);
        ctx.lineTo(width, groundY);
        ctx.stroke();

        drawBases();
        entities.forEach(drawEntity);

        // Shots
        shots.forEach(s => {
            ctx.fillStyle = s.color;
            ctx.beginPath();
            ctx.arc(s.x, s.y, 5, 0, Math.PI * 2);
            ctx.fill();
        });

        // Particles
        particles.forEach(p => {
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.globalAlpha = 1;

        // Floating text
        floatTexts.forEach(ft => {
            ctx.save();
            ctx.globalAlpha = Math.max(0, ft.life);
            ctx.font = "900 15px Outfit, sans-serif";
            ctx.textAlign = "center";
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, ft.x, ft.y);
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

    // --- Event Listeners ---
    unitBtns.forEach(btn => {
        btn.onclick = () => spawnPlayerUnit(btn.dataset.unit);
    });
    btnUpgradeDna.onclick = upgradeDna;
    btnUlt.onclick = triggerUlt;
    btnRestart.onclick = () => startStage(stage);
    btnMute.onclick = () => {
        muted = !muted;
        localStorage.setItem("spermEggWarMuted", muted ? "1" : "0");
        syncMuteIcon();
    };

    window.addEventListener("keydown", e => {
        if (e.key === "1") spawnPlayerUnit("scout");
        else if (e.key === "2") spawnPlayerUnit("turbo");
        else if (e.key === "3") spawnPlayerUnit("tank");
        else if (e.key === "4") spawnPlayerUnit("bomber");
        else if (e.key.toLowerCase() === "q") upgradeDna();
        else if (e.code === "Space") { e.preventDefault(); triggerUlt(); }
        else if (e.key.toLowerCase() === "m") btnMute.click();
    });

    startStage(0);
    requestAnimationFrame(loop);
})();
