// Sperm Fisher: Deep Dive (Authentic Tiny Fishing Layout & Flow)
(() => {
    const canvas = document.getElementById("gameCanvas");
    const ctx = canvas.getContext("2d");

    const coinsValEl = document.getElementById("coins-val");
    const bestValEl = document.getElementById("best-val");
    const livePills = document.getElementById("live-pills");
    const depthValEl = document.getElementById("depth-val");
    const capValEl = document.getElementById("cap-val");

    const menuOverlay = document.getElementById("menu-overlay");
    const arcNeedleArm = document.getElementById("arc-needle-arm");
    const btnCast = document.getElementById("btn-cast");
    const reelHint = document.getElementById("reel-hint");

    const lvCapEl = document.getElementById("lv-cap");
    const lvDepthEl = document.getElementById("lv-depth");
    const lvOfflineEl = document.getElementById("lv-offline");
    const costCapEl = document.getElementById("cost-cap");
    const costDepthEl = document.getElementById("cost-depth");
    const costOfflineEl = document.getElementById("cost-offline");
    const upgCards = document.querySelectorAll(".upg-card");

    const claimModal = document.getElementById("claim-modal");
    const scoreRibbon = document.getElementById("score-ribbon");
    const claimTotal = document.getElementById("claim-total");
    const claimBest = document.getElementById("claim-best");
    const claimItems = document.getElementById("claim-items");
    const btnClaim = document.getElementById("btn-claim");

    const btnMute = document.getElementById("btn-mute");
    const iconOn = document.getElementById("icon-on");
    const iconOff = document.getElementById("icon-off");

    // --- Save State ---
    const SAVE_KEY = "sperm_fisher_save_v3";
    let save = { coins: 0, best: 0, capLv: 1, depthLv: 1, offlineLv: 1, lastSeen: Date.now() };
    try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) save = { ...save, ...JSON.parse(raw) };
    } catch (e) {}
    function persist() {
        save.lastSeen = Date.now();
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
    }

    function getMaxCap() { return 2 + save.capLv; }
    function getMaxDepthM() { return 20 + save.depthLv * 12; }
    function getOfflinePerMin() { return 10 + (save.offlineLv - 1) * 12; }
    function getUpgCost(key) {
        if (key === "cap") return 25 + (save.capLv - 1) * 30;
        if (key === "depth") return 35 + (save.depthLv - 1) * 35;
        return 45 + (save.offlineLv - 1) * 40;
    }

    // --- Audio (Web Audio API) ---
    let muted = localStorage.getItem("spermFisherMuted") === "1";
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

    // --- 32 Creatures by Depth (m) ---
    const CREATURES = [
        // Shallow (3m - 45m)
        { kind: "sperm",  acc: "weak",    name: "Weak Sperm",      minD: 3,   maxD: 35,  val: 6,    rx: 10, ry: 6,  speed: 45,  color: "#cbd5e1" },
        { kind: "sperm",  acc: "sleepy",  name: "Sleepy Sperm",    minD: 4,   maxD: 40,  val: 10,   rx: 12, ry: 8,  speed: 38,  color: "#94a3b8" },
        { kind: "sperm",  acc: "happy",   name: "Happy Sperm",     minD: 5,   maxD: 48,  val: 14,   rx: 14, ry: 10, speed: 75,  color: "#fde047" },
        { kind: "sperm",  acc: "nerd",    name: "Nerd Sperm",      minD: 8,   maxD: 52,  val: 18,   rx: 13, ry: 9,  speed: 65,  color: "#a7f3d0" },
        { kind: "sperm",  acc: "sad",     name: "Sad Sperm",       minD: 10,  maxD: 58,  val: 22,   rx: 14, ry: 10, speed: 55,  color: "#60a5fa" },
        { kind: "pill",   acc: "normal",  name: "Baby Pill",       minD: 12,  maxD: 65,  val: 28,   rx: 14, ry: 8,  speed: 55,  color: "#f472b6" },
        { kind: "egg",    acc: "plain",   name: "Mini Egg",        minD: 15,  maxD: 68,  val: 32,   rx: 13, ry: 16, speed: 40,  color: "#fef08a" },

        // Mid-Depth (20m - 105m)
        { kind: "sperm",  acc: "cool",    name: "Buff Sperm",      minD: 20,  maxD: 85,  val: 42,   rx: 17, ry: 12, speed: 100, color: "#22d3ee" },
        { kind: "sperm",  acc: "turbo",   name: "Turbo Sperm",     minD: 22,  maxD: 90,  val: 52,   rx: 15, ry: 10, speed: 140, color: "#38bdf8" },
        { kind: "condom", acc: "pink",    name: "Pink Condom",     minD: 24,  maxD: 95,  val: 65,   rx: 14, ry: 20, speed: 50,  color: "#f472b6" },
        { kind: "sperm",  acc: "fat",     name: "Chonky Sperm",    minD: 28,  maxD: 110, val: 75,   rx: 24, ry: 19, speed: 42,  color: "#fb7185" },
        { kind: "condom", acc: "mint",    name: "Mint Condom",     minD: 30,  maxD: 115, val: 85,   rx: 14, ry: 20, speed: 58,  color: "#34d399" },
        { kind: "sperm",  acc: "fat",     name: "Sumo Sperm",      minD: 34,  maxD: 120, val: 95,   rx: 27, ry: 22, speed: 35,  color: "#fdba74" },
        { kind: "pill",   acc: "blue",    name: "Blue Boost Pill", minD: 36,  maxD: 130, val: 110,  rx: 16, ry: 10, speed: 70,  color: "#3b82f6" },
        { kind: "egg",    acc: "spotted", name: "Spotted Egg",     minD: 40,  maxD: 135, val: 125,  rx: 16, ry: 20, speed: 48,  color: "#f9a8d4" },

        // Deep Zone (45m - 175m)
        { kind: "sperm",  acc: "ninja",   name: "Ninja Sperm",     minD: 45,  maxD: 150, val: 135,  rx: 16, ry: 11, speed: 130, color: "#a855f7" },
        { kind: "sperm",  acc: "hero",    name: "Hero Sperm",      minD: 48,  maxD: 160, val: 150,  rx: 18, ry: 13, speed: 145, color: "#ef4444" },
        { kind: "sperm",  acc: "punk",    name: "Punk Sperm",      minD: 52,  maxD: 165, val: 165,  rx: 17, ry: 12, speed: 115, color: "#ec4899" },
        { kind: "sperm",  acc: "ghost",   name: "Ghost Sperm",     minD: 55,  maxD: 175, val: 180,  rx: 16, ry: 12, speed: 95,  color: "#e2e8f0" },
        { kind: "condom", acc: "gold",    name: "Gold Durex XXL",  minD: 58,  maxD: 185, val: 200,  rx: 17, ry: 24, speed: 62,  color: "#fbbf24" },
        { kind: "pill",   acc: "love",    name: "Love Capsule",    minD: 62,  maxD: 190, val: 220,  rx: 17, ry: 11, speed: 75,  color: "#fb7185" },
        { kind: "egg",    acc: "crystal", name: "Crystal Egg",     minD: 65,  maxD: 200, val: 250,  rx: 18, ry: 22, speed: 55,  color: "#22d3ee" },
        { kind: "egg",    acc: "gold",    name: "Golden Egg",      minD: 70,  maxD: 215, val: 290,  rx: 19, ry: 24, speed: 52,  color: "#fbbf24" },

        // Abyssal Zone (80m - 260m)
        { kind: "sperm",  acc: "rainbow", name: "Rainbow Sperm",   minD: 80,  maxD: 230, val: 330,  rx: 18, ry: 13, speed: 135, color: "#f472b6" },
        { kind: "sperm",  acc: "demon",   name: "Demon Sperm",     minD: 85,  maxD: 240, val: 370,  rx: 18, ry: 13, speed: 125, color: "#dc2626" },
        { kind: "sperm",  acc: "angel",   name: "Angel Sperm",     minD: 90,  maxD: 245, val: 420,  rx: 18, ry: 13, speed: 110, color: "#fef9c3" },
        { kind: "egg",    acc: "alien",   name: "Alien Egg",       minD: 95,  maxD: 250, val: 470,  rx: 20, ry: 25, speed: 68,  color: "#4ade80" },
        { kind: "condom", acc: "diamond", name: "Diamond Shield",  minD: 100, maxD: 255, val: 520,  rx: 18, ry: 26, speed: 75,  color: "#67e8f9" },
        { kind: "egg",    acc: "king",    name: "King Egg!",       minD: 105, maxD: 260, val: 620,  rx: 23, ry: 28, speed: 80,  color: "#f59e0b" },
        { kind: "egg",    acc: "dragon",  name: "Dragon Egg!",     minD: 120, maxD: 260, val: 780,  rx: 24, ry: 29, speed: 95,  color: "#ef4444" },
        { kind: "egg",    acc: "twin",    name: "Mythic Twin Egg", minD: 140, maxD: 260, val: 1000, rx: 26, ry: 26, speed: 105, color: "#fde047" }
    ];

    const PX_PER_METER = 34;

    // --- State ---
    let width = 900, height = 600;
    let surfaceY = 300;
    let phase = "idle"; // idle, sinking, reeling, pop_haul, claim
    let meterT = 0;
    let hook = { x: 450, y: 300, depthM: 0, maxTargetM: 30, caught: [] };
    let camY = 0;
    let fishes = [];
    let bubbles = [];
    let floatTexts = [];
    let keys = {};
    let pointerX = null;
    let pendingClaim = 0;
    let popTimer = 0;
    let lastTime = 0;

    function resize() {
        const rect = canvas.parentElement.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        width = rect.width;
        height = rect.height;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        surfaceY = Math.round(height * 0.52);
        if (phase === "idle") hook.x = width / 2;
    }
    window.addEventListener("resize", resize);
    resize();

    function populateCanal(maxM) {
        fishes = [];
        const total = Math.min(200, 42 + Math.floor(maxM * 1.55));
        for (let i = 0; i < total; i++) {
            const dM = 4 + Math.random() * (maxM + 10);
            const pool = CREATURES.filter(c => dM >= c.minD && dM <= c.maxD);
            const cfg = pool.length ? pool[Math.floor(Math.random() * pool.length)] : CREATURES[0];
            fishes.push({
                ...cfg,
                x: 40 + Math.random() * (width - 80),
                y: surfaceY + dM * PX_PER_METER,
                dir: Math.random() < 0.5 ? 1 : -1,
                phase: Math.random() * 6
            });
        }
        bubbles = Array.from({ length: 45 }, () => ({
            x: Math.random() * width,
            y: surfaceY + Math.random() * (maxM * PX_PER_METER),
            r: 3 + Math.random() * 7,
            sp: 18 + Math.random() * 28
        }));
    }

    function updateHud() {
        coinsValEl.textContent = save.coins;
        bestValEl.textContent = save.best;
        depthValEl.textContent = `${Math.floor(hook.depthM)}m`;
        capValEl.textContent = `${hook.caught.length} / ${getMaxCap()}`;

        lvCapEl.textContent = `${getMaxCap()} SPERMS`;
        lvDepthEl.textContent = `${getMaxDepthM()}m`;
        lvOfflineEl.textContent = `${getOfflinePerMin()}$/MIN`;

        costCapEl.textContent = `${getUpgCost("cap")} $`;
        costDepthEl.textContent = `${getUpgCost("depth")} $`;
        costOfflineEl.textContent = `${getUpgCost("offline")} $`;

        upgCards.forEach(btn => {
            btn.disabled = save.coins < getUpgCost(btn.dataset.upg);
        });
    }

    function showClaimPopup(ribbonText, itemsList, amount) {
        phase = "claim";
        pendingClaim = amount;
        if (amount > save.best && ribbonText === "SCORE") {
            save.best = amount;
            persist();
        }
        scoreRibbon.textContent = ribbonText;
        claimTotal.textContent = `${amount} $`;
        claimBest.textContent = `BEST ${save.best} $`;
        claimItems.innerHTML = itemsList.length
            ? itemsList.map(it => `<span class="claim-chip" style="color:${it.color}">${it.name} (+$${it.val})</span>`).join("")
            : '<span class="claim-chip">Empty hook! Aim for MAX!</span>';
        claimModal.classList.remove("hidden");
    }

    function claimReward() {
        if (phase !== "claim") return;
        if (pendingClaim > 0) {
            save.coins += pendingClaim;
            persist();
            [523, 659, 784].forEach((f, i) => setTimeout(() => playTone(f, 0.14, "triangle", 0.07), i * 70));
        }
        pendingClaim = 0;
        claimModal.classList.add("hidden");
        phase = "idle";
        livePills.classList.add("hidden");
        menuOverlay.classList.remove("hidden");
        updateHud();
    }

    function castHook() {
        if (phase !== "idle") return;
        // Angle swings -65deg .. +65deg; 0deg (top) = MAX!
        const deg = Math.sin(meterT) * 65;
        const accuracy = 1 - (Math.abs(deg) / 65) * 0.4;
        hook.maxTargetM = getMaxDepthM() * accuracy;
        hook.depthM = 0;
        hook.x = width / 2;
        hook.y = surfaceY;
        hook.caught = [];
        pointerX = null;

        populateCanal(hook.maxTargetM);
        phase = "sinking";
        menuOverlay.classList.add("hidden");
        livePills.classList.remove("hidden");
        reelHint.classList.add("hidden");
        playTone(320, 0.16, "triangle", 0.06, 180);
    }

    function startPopHaul() {
        let totalEarned = 0;
        hook.caught.forEach(f => { totalEarned += f.val; });

        if (hook.caught.length === 0) {
            finishHaulPopup([], 0);
            return;
        }

        // Fling caught values up above the boat just like Tiny Fishing!
        phase = "pop_haul";
        popTimer = 0.75;
        hook.caught.forEach((f, i) => {
            floatTexts.push({
                x: width / 2 + (Math.random() - 0.5) * 140,
                y: surfaceY - 50 - i * 16,
                text: `+$${f.val}`,
                color: f.color,
                life: 0.9
            });
        });
        floatTexts.push({
            x: width / 2,
            y: surfaceY - 120,
            text: `+$${totalEarned}`,
            color: "#fb923c",
            big: true,
            life: 1.0
        });
        [523, 659, 784].forEach((f, i) => setTimeout(() => playTone(f, 0.12, "triangle", 0.06), i * 65));
    }

    function finishHaulPopup(caughtCopy, totalEarned) {
        hook.caught = [];
        hook.depthM = 0;
        hook.y = surfaceY;
        camY = 0;
        reelHint.classList.add("hidden");
        showClaimPopup("SCORE", caughtCopy, totalEarned);
    }

    function update(dt) {
        if (phase === "idle") {
            meterT += dt * 3.6;
            const deg = Math.sin(meterT) * 65;
            arcNeedleArm.style.transform = `rotate(${deg}deg)`;
        } else if (phase === "sinking") {
            const sinkRate = Math.max(26, hook.maxTargetM * 0.9);
            hook.depthM += sinkRate * dt;
            hook.y = surfaceY + hook.depthM * PX_PER_METER;
            if (hook.depthM >= hook.maxTargetM) {
                hook.depthM = hook.maxTargetM;
                phase = "reeling";
                reelHint.classList.remove("hidden");
                playTone(440, 0.1, "sine", 0.05, 580);
            }
        } else if (phase === "reeling") {
            const reelRate = 9.5 + save.depthLv * 0.6;
            hook.depthM -= reelRate * dt;
            hook.y = surfaceY + Math.max(0, hook.depthM) * PX_PER_METER;

            let moveDir = 0;
            if (keys["KeyA"] || keys["ArrowLeft"]) moveDir -= 1;
            if (keys["KeyD"] || keys["ArrowRight"]) moveDir += 1;
            if (moveDir !== 0) {
                hook.x += moveDir * 390 * dt;
                pointerX = null;
            } else if (pointerX !== null) {
                hook.x += (pointerX - hook.x) * Math.min(1, 14 * dt);
            }
            hook.x = Math.max(24, Math.min(width - 24, hook.x));

            const maxCap = getMaxCap();
            for (let i = fishes.length - 1; i >= 0; i--) {
                if (hook.caught.length >= maxCap) break;
                const f = fishes[i];
                if (Math.hypot(f.x - hook.x, f.y - hook.y) < f.rx + 18) {
                    hook.caught.push(f);
                    fishes.splice(i, 1);
                    playTone(540 + hook.caught.length * 45, 0.09, "triangle", 0.06, 820);
                    floatTexts.push({ x: hook.x, y: hook.y - 18, text: `+$${f.val}`, color: f.color, life: 0.8 });
                }
            }

            if (hook.depthM <= 0) {
                startPopHaul();
            }
        } else if (phase === "pop_haul") {
            popTimer -= dt;
            if (popTimer <= 0) {
                let totalEarned = 0;
                hook.caught.forEach(f => { totalEarned += f.val; });
                finishHaulPopup([...hook.caught], totalEarned);
            }
        }

        fishes.forEach(f => {
            f.phase += dt * 10;
            f.x += f.dir * f.speed * dt;
            if (f.x < 25) { f.x = 25; f.dir = 1; }
            if (f.x > width - 25) { f.x = width - 25; f.dir = -1; }
        });

        bubbles.forEach(b => {
            b.y -= b.sp * dt;
            if (b.y < surfaceY) b.y = surfaceY + Math.max(30, hook.maxTargetM) * PX_PER_METER;
        });

        for (let i = floatTexts.length - 1; i >= 0; i--) {
            const ft = floatTexts[i];
            ft.y -= 42 * dt;
            ft.life -= dt;
            if (ft.life <= 0) floatTexts.splice(i, 1);
        }

        const targetCamY = Math.max(0, hook.y - height * 0.55);
        camY += (targetCamY - camY) * Math.min(1, 10 * dt);
        updateHud();
    }

    // --- Drawing ---
    function drawCreature(c, x, y, dir, phaseT) {
        ctx.save();
        ctx.translate(x, y);
        if (dir < 0) ctx.scale(-1, 1);

        if (c.kind === "egg") {
            if (c.acc === "twin") {
                [-9, 9].forEach(ox => {
                    ctx.fillStyle = "#fde047";
                    ctx.strokeStyle = "#ffffff";
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.ellipse(ox, 0, 12, 16, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                });
            } else {
                const g = ctx.createRadialGradient(-c.rx * 0.25, -c.ry * 0.25, 2, 0, 0, c.ry);
                g.addColorStop(0, "#ffffff");
                g.addColorStop(0.55, c.color);
                g.addColorStop(1, "#1e1b4b");
                ctx.fillStyle = g;
                ctx.strokeStyle = "#ffffff";
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.ellipse(0, 0, c.rx, c.ry, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                if (c.acc === "spotted" || c.acc === "dragon") {
                    ctx.fillStyle = c.acc === "dragon" ? "#fde047" : "#ffffff";
                    ctx.beginPath();
                    ctx.arc(-5, -5, 3, 0, Math.PI * 2);
                    ctx.arc(6, 4, 3.5, 0, Math.PI * 2);
                    ctx.arc(-4, 8, 2.5, 0, Math.PI * 2);
                    ctx.fill();
                }
                if (c.acc === "king" || c.acc === "dragon") {
                    ctx.fillStyle = "#fde047";
                    ctx.beginPath();
                    ctx.moveTo(-8, -c.ry); ctx.lineTo(-4, -c.ry - 9); ctx.lineTo(0, -c.ry - 3);
                    ctx.lineTo(4, -c.ry - 9); ctx.lineTo(8, -c.ry); ctx.closePath(); ctx.fill();
                }
                if (c.acc === "alien") {
                    ctx.fillStyle = "#052e16";
                    ctx.beginPath();
                    ctx.ellipse(-5, -2, 3, 5, -0.2, 0, Math.PI * 2);
                    ctx.ellipse(5, -2, 3, 5, 0.2, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        } else if (c.kind === "condom") {
            ctx.fillStyle = c.color;
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(-c.rx, -c.ry + 4, c.rx * 2, c.ry * 2 - 6, c.rx);
            ctx.fill();
            ctx.stroke();
            // Rolled rim at bottom
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.roundRect(-c.rx - 2, c.ry - 5, c.rx * 2 + 4, 6, 3);
            ctx.fill();
            // Cute eyes
            ctx.fillStyle = "#0f172a";
            ctx.beginPath();
            ctx.arc(-4, -2, 2, 0, Math.PI * 2);
            ctx.arc(4, -2, 2, 0, Math.PI * 2);
            ctx.fill();
        } else if (c.kind === "pill") {
            ctx.fillStyle = c.color;
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(-c.rx, -c.ry, c.rx * 2, c.ry * 2, c.ry);
            ctx.fill();
            ctx.fillStyle = "#f8fafc";
            ctx.beginPath();
            ctx.roundRect(0, -c.ry, c.rx, c.ry * 2, c.ry);
            ctx.fill();
            ctx.stroke();
        } else {
            // Sperm Creature
            const bodyCol = c.acc === "rainbow"
                ? `hsl(${(Date.now() * 0.15) % 360}, 90%, 65%)`
                : c.color;
            if (c.acc === "ghost") ctx.globalAlpha = 0.68;

            ctx.strokeStyle = bodyCol;
            ctx.lineWidth = c.acc === "fat" ? 4.5 : 2.8;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(-c.rx * 0.5, 0);
            for (let t = 1; t <= 5; t++) {
                ctx.lineTo(-c.rx * 0.5 - t * 4.5, Math.sin(phaseT + t * 0.9) * (t * 1.1));
            }
            ctx.stroke();

            if (c.acc === "hero") {
                ctx.fillStyle = "#ef4444";
                ctx.beginPath();
                ctx.moveTo(-3, -c.ry); ctx.lineTo(-20, -c.ry - 5); ctx.lineTo(-16, c.ry + 5); ctx.lineTo(-3, c.ry);
                ctx.closePath(); ctx.fill();
            }

            ctx.fillStyle = bodyCol;
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.ellipse(0, 0, c.rx, c.ry, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Accessories
            if (c.acc === "ninja") {
                ctx.fillStyle = "#3b0764";
                ctx.fillRect(-c.rx * 0.5, -5, c.rx * 1.4, 7);
            } else if (c.acc === "angel") {
                ctx.strokeStyle = "#fde047";
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.ellipse(0, -c.ry - 6, 9, 3.5, 0, 0, Math.PI * 2);
                ctx.stroke();
            } else if (c.acc === "demon") {
                ctx.fillStyle = "#fef08a";
                ctx.beginPath();
                ctx.moveTo(-4, -c.ry); ctx.lineTo(-7, -c.ry - 8); ctx.lineTo(0, -c.ry);
                ctx.moveTo(4, -c.ry); ctx.lineTo(7, -c.ry - 8); ctx.lineTo(0, -c.ry);
                ctx.fill();
            } else if (c.acc === "punk") {
                ctx.fillStyle = "#fde047";
                ctx.beginPath();
                ctx.moveTo(-6, -c.ry); ctx.lineTo(-3, -c.ry - 9); ctx.lineTo(1, -c.ry);
                ctx.lineTo(5, -c.ry - 9); ctx.lineTo(8, -c.ry);
                ctx.fill();
            }

            // Eyes
            if (c.acc === "cool") {
                ctx.fillStyle = "#0f172a";
                ctx.fillRect(c.rx * 0.1, -5, 8, 4);
                ctx.fillRect(c.rx * 0.1, 1, 8, 4);
            } else if (c.acc === "nerd") {
                ctx.strokeStyle = "#0f172a";
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.arc(c.rx * 0.35, -3, 3.5, 0, Math.PI * 2);
                ctx.arc(c.rx * 0.35, 3, 3.5, 0, Math.PI * 2);
                ctx.stroke();
            } else if (c.acc === "sleepy") {
                ctx.strokeStyle = "#0f172a";
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.moveTo(c.rx * 0.2, -3); ctx.lineTo(c.rx * 0.5, -3);
                ctx.moveTo(c.rx * 0.2, 3); ctx.lineTo(c.rx * 0.5, 3);
                ctx.stroke();
            } else {
                ctx.fillStyle = "#0f172a";
                ctx.beginPath();
                ctx.arc(c.rx * 0.35, -2.5, 1.8, 0, Math.PI * 2);
                ctx.arc(c.rx * 0.35, 2.5, 1.8, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
    }

    function draw() {
        ctx.clearRect(0, 0, width, height);

        // Bright Sunset Sky (Tiny Fishing palette!)
        const skyH = Math.max(0, surfaceY - camY);
        if (skyH > 0) {
            const sky = ctx.createLinearGradient(0, 0, 0, skyH);
            sky.addColorStop(0, "#5b21b6");
            sky.addColorStop(0.55, "#38bdf8");
            sky.addColorStop(1, "#a7f3d0");
            ctx.fillStyle = sky;
            ctx.fillRect(0, 0, width, skyH);
        }

        // Deep Blue -> Violet Water
        const waterTop = Math.max(0, surfaceY - camY);
        const waterGrad = ctx.createLinearGradient(0, waterTop, 0, height);
        waterGrad.addColorStop(0, "#0284c7");
        waterGrad.addColorStop(0.45, "#1d4ed8");
        waterGrad.addColorStop(1, "#3b0764");
        ctx.fillStyle = waterGrad;
        ctx.fillRect(0, waterTop, width, height - waterTop);

        ctx.save();
        ctx.translate(0, -camY);

        // Shoreline Trees Silhouette along surfaceY
        for (let tx = 20; tx < width + 40; tx += 46) {
            const th = 34 + (tx % 23);
            ctx.fillStyle = tx % 92 === 20 ? "#16a34a" : "#15803d";
            ctx.beginPath();
            ctx.moveTo(tx - 16, surfaceY);
            ctx.lineTo(tx, surfaceY - th);
            ctx.lineTo(tx + 16, surfaceY);
            ctx.closePath();
            ctx.fill();
        }

        // Depth lines
        ctx.font = "800 12px Outfit, sans-serif";
        ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
        for (let m = 20; m <= 240; m += 20) {
            const dy = surfaceY + m * PX_PER_METER;
            ctx.fillRect(0, dy, width, 1);
            ctx.fillText(`${m}m`, 14, dy - 6);
        }

        // Waterline highlight
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, surfaceY);
        ctx.lineTo(width, surfaceY);
        ctx.stroke();

        // Fisherman Boat + Egg Captain (slightly right of center like Tiny Fishing!)
        const bx = width / 2 + 42;
        const by = surfaceY - 4;
        ctx.fillStyle = "#b45309";
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx - 42, by - 8);
        ctx.lineTo(bx + 42, by - 8);
        ctx.lineTo(bx + 28, by + 10);
        ctx.lineTo(bx - 28, by + 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Egg Captain facing left
        ctx.fillStyle = "#fbbf24";
        ctx.strokeStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(bx + 4, by - 25, 15, 19, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.arc(bx - 2, by - 27, 2.2, 0, Math.PI * 2);
        ctx.arc(bx + 4, by - 27, 2.2, 0, Math.PI * 2);
        ctx.fill();

        // Fishing Rod extending left to center
        const rodTipX = width / 2;
        const rodTipY = by - 44;
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(bx - 8, by - 20);
        ctx.lineTo(rodTipX, rodTipY);
        ctx.stroke();

        // Bubbles
        bubbles.forEach(b => {
            if (b.y < camY - 20 || b.y > camY + height + 20) return;
            ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
            ctx.fill();
        });

        // Swimming Creatures
        fishes.forEach(f => {
            if (f.y < camY - 50 || f.y > camY + height + 50) return;
            drawCreature(f, f.x, f.y, f.dir, f.phase);
        });

        // Fishing Line & Hook
        const hx = (phase === "idle" || phase === "claim") ? rodTipX : hook.x;
        const hy = (phase === "idle" || phase === "claim") ? surfaceY - 10 : hook.y;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(rodTipX, rodTipY);
        ctx.lineTo(hx, hy);
        ctx.stroke();

        ctx.strokeStyle = "#1e1b4b";
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(hx, hy, 9, 0, Math.PI);
        ctx.lineTo(hx - 9, hy - 7);
        ctx.stroke();

        hook.caught.forEach((f, idx) => {
            drawCreature(f, hx + ((idx % 2) ? 10 : -10), hy + 10 + idx * 12, 1, f.phase);
        });

        // Floating Texts
        floatTexts.forEach(ft => {
            ctx.save();
            ctx.globalAlpha = Math.max(0, ft.life);
            ctx.font = ft.big ? "900 30px Outfit, sans-serif" : "900 18px Outfit, sans-serif";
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

    // --- Listeners ---
    btnCast.onclick = castHook;
    btnClaim.onclick = claimReward;
    upgCards.forEach(btn => {
        btn.onclick = () => {
            const k = btn.dataset.upg;
            const cost = getUpgCost(k);
            if (save.coins >= cost) {
                save.coins -= cost;
                if (k === "cap") save.capLv++;
                else if (k === "depth") save.depthLv++;
                else save.offlineLv++;
                persist();
                playTone(620, 0.12, "sine", 0.06, 920);
                updateHud();
            }
        };
    });

    const minsAway = Math.min(480, Math.floor((Date.now() - (save.lastSeen || Date.now())) / 60000));
    if (minsAway >= 1) {
        const offlineEarned = minsAway * getOfflinePerMin();
        menuOverlay.classList.add("hidden");
        showClaimPopup(
            `OFFLINE (${minsAway}m)`,
            [{ name: "Offline Earnings", val: offlineEarned, color: "#fde047" }],
            offlineEarned
        );
    }
    window.addEventListener("beforeunload", persist);

    canvas.addEventListener("mousemove", e => {
        if (phase === "reeling") {
            const r = canvas.getBoundingClientRect();
            pointerX = e.clientX - r.left;
        }
    });
    canvas.addEventListener("touchstart", e => {
        if (phase === "reeling" && e.touches.length > 0) {
            e.preventDefault();
            const r = canvas.getBoundingClientRect();
            pointerX = e.touches[0].clientX - r.left;
        }
    }, { passive: false });
    canvas.addEventListener("touchmove", e => {
        if (phase === "reeling" && e.touches.length > 0) {
            e.preventDefault();
            const r = canvas.getBoundingClientRect();
            pointerX = e.touches[0].clientX - r.left;
        }
    }, { passive: false });

    window.addEventListener("keydown", e => {
        keys[e.code] = true;
        if (e.code === "Space") {
            if (phase === "idle") { e.preventDefault(); castHook(); }
            else if (phase === "claim") { e.preventDefault(); claimReward(); }
        } else if (e.code === "KeyM") {
            btnMute.click();
        }
    });
    window.addEventListener("keyup", e => { keys[e.code] = false; });

    btnMute.onclick = () => {
        muted = !muted;
        localStorage.setItem("spermFisherMuted", muted ? "1" : "0");
        syncMute();
    };

    updateHud();
    requestAnimationFrame(loop);
})();
