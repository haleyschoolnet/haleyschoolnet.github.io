// Sperm Penalty: World Cup — Authentic Penalty Shooters 2 Mechanics
(() => {
    const canvas = document.getElementById("gameCanvas");
    const ctx = canvas.getContext("2d");

    const playerDotsEl = document.getElementById("player-dots");
    const enemyDotsEl = document.getElementById("enemy-dots");
    const playerScoreEl = document.getElementById("player-score");
    const enemyScoreEl = document.getElementById("enemy-score");
    const cupStageEl = document.getElementById("cup-stage");
    const turnBadgeEl = document.getElementById("turn-badge");
    const bannerToast = document.getElementById("banner-toast");
    const hintBar = document.getElementById("hint-bar");

    const endModal = document.getElementById("end-modal");
    const endTitle = document.getElementById("end-title");
    const endSub = document.getElementById("end-sub");
    const endScoreline = document.getElementById("end-scoreline");
    const btnNext = document.getElementById("btn-next");

    const btnMute = document.getElementById("btn-mute");
    const btnRestart = document.getElementById("btn-restart");
    const iconOn = document.getElementById("icon-on");
    const iconOff = document.getElementById("icon-off");

    // --- Audio (Web Audio API) ---
    let muted = localStorage.getItem("spermPenaltyMuted") === "1";
    let audioCtx = null;
    function syncMute() {
        iconOn.style.display = muted ? "none" : "block";
        iconOff.style.display = muted ? "block" : "none";
    }
    syncMute();

    function playTone(freq, dur, type = "sine", vol = 0.06, slideTo = null) {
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

    // --- Sprites ---
    const sprites = {};
    ["bg_canal", "sperm_warrior", "condom", "pill"].forEach(n => {
        const im = new Image();
        im.src = `assets/${n}.png`;
        sprites[n] = im;
    });
    function ready(name) {
        return sprites[name] && sprites[name].complete && sprites[name].naturalWidth > 0;
    }

    const CUP_STAGES = [
        { name: "QUARTERFINAL",    aimSpeed: 2.0, keeperSkill: 0.45, shotSpeed: 1.0,  mods: ["NORMAL", "GIANT KEEPER", "CONDOM WALL"] },
        { name: "SEMIFINAL",       aimSpeed: 2.5, keeperSkill: 0.58, shotSpeed: 1.15, mods: ["DOUBLE KEEPERS", "GIANT KEEPER", "CONDOM WALL"] },
        { name: "WORLD CUP FINAL", aimSpeed: 3.1, keeperSkill: 0.72, shotSpeed: 1.32, mods: ["DOUBLE KEEPERS", "TRIPLE KEEPERS", "GIANT + WALL"] }
    ];

    const GOAL_QUOTES = [
        "TOP BINS! GOALLL!", "100% PENETRATION!", "UNSTOPPABLE SWIMMER!",
        "CRACKED THE EGG!", "WHAT A SCREAMER!"
    ];
    const SAVE_QUOTES = [
        "BLOCKED BY LATEX!", "SAFE SEX SAVE!", "DENIED BY DUREX!",
        "CLANG! SAVED!", "NO ENTRY TODAY!"
    ];

    // --- State ---
    let width = 900, height = 560;
    let goal = { x: 200, y: 75, w: 500, h: 215 };
    let cupIdx = 0;
    let playerResults = [];
    let enemyResults = [];
    // Phases: attack_sweep, attack_charge, attack_runup, attack_fly, defend_telegraph, defend_fly, round_end, match_over
    let phase = "attack_sweep";
    let phaseTimer = 0;
    let sweepT = 0;
    let power = 0; // 0..1
    let powerDir = 1;

    let reticle = { x: 0, y: 0 };
    let kicker = { x: 0, y: 0, startX: 0, startY: 0, step: 0 };
    let ball = { x: 0, y: 0, startX: 0, startY: 0, tx: 0, ty: 0, t: 0, dur: 0.44, scale: 1, tailPhase: 0, overBar: false };
    let keepers = []; // Supports 1, 2, or 3 keepers!
    let blocker = { active: false, x: 0, y: 0, dir: 1, speed: 150 };
    let activeMod = "NORMAL";
    let aiTarget = { x: 0, y: 0 };
    let netRipple = { active: false, x: 0, y: 0, life: 0 };
    let particles = [];
    let screenShake = 0;
    let lastTime = 0;

    function resize() {
        const rect = canvas.parentElement.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        width = rect.width;
        height = rect.height;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const gw = Math.min(520, width * 0.74);
        const gh = Math.min(210, height * 0.38);
        goal = {
            x: (width - gw) / 2,
            y: Math.max(48, height * 0.14),
            w: gw,
            h: gh
        };
        if (phase === "attack_sweep" || phase === "defend_telegraph") {
            resetPositions();
        }
    }
    window.addEventListener("resize", resize);
    resize();

    function resetPositions() {
        const spotX = width / 2;
        const spotY = height - 112;
        ball = {
            x: spotX, y: spotY,
            startX: spotX, startY: spotY,
            tx: spotX, ty: goal.y + goal.h * 0.5,
            t: 0, dur: 0.44, scale: 1, tailPhase: 0, overBar: false
        };
        kicker = {
            x: spotX - 58, y: spotY + 22,
            startX: spotX - 58, startY: spotY + 22,
            step: 0
        };
        const ky = goal.y + goal.h - 42;
        if (phase === "attack_sweep" || phase === "attack_charge") {
            const count = activeMod === "TRIPLE KEEPERS" ? 3 : activeMod === "DOUBLE KEEPERS" ? 2 : 1;
            const kScale = (activeMod === "GIANT KEEPER" || activeMod === "GIANT + WALL") ? 1.45 : 1.0;
            keepers = [];
            for (let i = 0; i < count; i++) {
                const kx = count === 1 ? width / 2 : goal.x + goal.w * ((i + 1) / (count + 1));
                keepers.push({ x: kx, y: ky, tx: kx, ty: ky, diveAngle: 0, stretch: 0, scale: kScale });
            }
            blocker.active = (activeMod === "CONDOM WALL" || activeMod === "GIANT + WALL");
            blocker.x = width / 2;
            blocker.y = goal.y + goal.h * 0.55;
        } else {
            keepers = [{ x: width / 2, y: ky, tx: width / 2, ty: ky, diveAngle: 0, stretch: 0, scale: 1.0 }];
            blocker.active = false;
        }
        netRipple.active = false;
    }

    function showBanner(text, color = "#fbbf24") {
        bannerToast.textContent = text;
        bannerToast.style.color = color;
        bannerToast.style.borderColor = color;
        bannerToast.classList.remove("hidden");
    }

    function hideBanner() {
        bannerToast.classList.add("hidden");
    }

    function spawnParticles(x, y, color, count = 20) {
        for (let i = 0; i < count; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = 70 + Math.random() * 190;
            particles.push({
                x, y,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp - 40,
                life: 0.55 + Math.random() * 0.3,
                maxLife: 0.85,
                r: 3 + Math.random() * 4,
                color
            });
        }
    }

    function renderScoreboard() {
        const totalSlots = Math.max(5, playerResults.length, enemyResults.length);
        let pHtml = "", eHtml = "";
        for (let i = 0; i < totalSlots; i++) {
            const pr = playerResults[i];
            const er = enemyResults[i];
            pHtml += `<span class="dot ${pr === true ? "goal" : pr === false ? "miss" : ""}"></span>`;
            eHtml += `<span class="dot ${er === true ? "goal" : er === false ? "miss" : ""}"></span>`;
        }
        playerDotsEl.innerHTML = pHtml;
        enemyDotsEl.innerHTML = eHtml;

        playerScoreEl.textContent = playerResults.filter(Boolean).length;
        enemyScoreEl.textContent = enemyResults.filter(Boolean).length;
        cupStageEl.textContent = CUP_STAGES[cupIdx].name;
    }

    function startMatch(idx) {
        cupIdx = Math.max(0, Math.min(idx, CUP_STAGES.length - 1));
        playerResults = [];
        enemyResults = [];
        endModal.classList.add("hidden");
        startAttackTurn();
    }

    function startAttackTurn() {
        phase = "attack_sweep";
        power = 0;
        powerDir = 1;
        const st = CUP_STAGES[cupIdx];
        const roundIdx = playerResults.length;
        activeMod = st.mods[Math.min(st.mods.length - 1, Math.floor(roundIdx / 2))] || st.mods[0];
        if (roundIdx >= 2 && Math.random() < 0.5) {
            activeMod = st.mods[Math.floor(Math.random() * st.mods.length)];
        }
        resetPositions();
        if (activeMod !== "NORMAL") {
            showBanner(`MODIFIER: ${activeMod}!`, "#fbbf24");
        } else {
            hideBanner();
        }
        turnBadgeEl.textContent = activeMod === "NORMAL" ? "YOUR KICK" : activeMod;
        turnBadgeEl.className = "turn-badge attack";
        hintBar.textContent = "HOLD Click / Touch / Space to lock aim & charge power, RELEASE to shoot!";
        renderScoreboard();
    }

    function startDefendTurn() {
        phase = "defend_telegraph";
        resetPositions();
        hideBanner();
        turnBadgeEl.textContent = "SAVE THE SHOT!";
        turnBadgeEl.className = "turn-badge defend";
        hintBar.textContent = "Watch the red target & Click / Tap inside the goal to DIVE!";
        aiTarget = {
            x: goal.x + 42 + Math.random() * (goal.w - 84),
            y: goal.y + 34 + Math.random() * (goal.h - 68)
        };
        phaseTimer = 0.88 / CUP_STAGES[cupIdx].shotSpeed;
        renderScoreboard();
    }

    function checkMatchEnd() {
        const pPlayed = playerResults.length;
        const ePlayed = enemyResults.length;
        const pScore = playerResults.filter(Boolean).length;
        const eScore = enemyResults.filter(Boolean).length;
        if (pPlayed !== ePlayed) return false;

        if (pPlayed <= 5) {
            const pRem = 5 - pPlayed;
            const eRem = 5 - ePlayed;
            if (pScore > eScore + eRem) { finishMatch(true); return true; }
            if (eScore > pScore + pRem) { finishMatch(false); return true; }
            if (pPlayed === 5 && pScore !== eScore) { finishMatch(pScore > eScore); return true; }
            return false;
        }
        if (pScore !== eScore) { finishMatch(pScore > eScore); return true; }
        return false;
    }

    function finishMatch(won) {
        phase = "match_over";
        const pScore = playerResults.filter(Boolean).length;
        const eScore = enemyResults.filter(Boolean).length;
        endScoreline.textContent = `${pScore} - ${eScore}`;

        if (won) {
            [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, 0.2, "triangle", 0.08), i * 95));
            const isFinal = cupIdx >= CUP_STAGES.length - 1;
            endTitle.textContent = isFinal ? "WORLD CUP CHAMPION!" : "MATCH WON!";
            endTitle.style.color = "#22d3ee";
            endSub.textContent = isFinal
                ? "Your Sperm FC conquered the entire World Cup!"
                : "You penetrated the Durex defense!";
            btnNext.textContent = isFinal ? "PLAY AGAIN" : "NEXT ROUND";
            btnNext.onclick = () => startMatch(isFinal ? 0 : cupIdx + 1);
        } else {
            [330, 261, 196].forEach((f, i) => setTimeout(() => playTone(f, 0.24, "sawtooth", 0.06), i * 120));
            endTitle.textContent = "KNOCKED OUT!";
            endTitle.style.color = "#f43f5e";
            endSub.textContent = "Blocked by Durex United! Try again!";
            btnNext.textContent = "RETRY MATCH";
            btnNext.onclick = () => startMatch(cupIdx);
        }
        endModal.classList.remove("hidden");
    }

    // --- Input Actions ---
    function beginCharge() {
        if (phase !== "attack_sweep") return;
        phase = "attack_charge";
        power = 0.08;
        powerDir = 1;
    }

    function releaseKick() {
        if (phase !== "attack_charge") return;
        phase = "attack_runup";
        phaseTimer = 0.22;

        // Power controls vertical lift: > 0.88 skies it over the crossbar!
        const overBar = power > 0.88;
        const targetY = overBar
            ? goal.y - 45
            : reticle.y - (power - 0.35) * 40;

        ball.tx = reticle.x;
        ball.ty = Math.min(goal.y + goal.h - 14, targetY);
        ball.overBar = overBar;
        ball.dur = Math.max(0.32, 0.58 - power * 0.24);
    }

    function startBallFlight() {
        phase = "attack_fly";
        ball.t = 0;

        // Keeper AI decisions (for 1, 2, or 3 keepers!)
        const skill = CUP_STAGES[cupIdx].keeperSkill;
        keepers.forEach((kp, idx) => {
            if (!ball.overBar && idx === 0 && Math.random() < skill) {
                kp.tx = ball.tx + (Math.random() - 0.5) * 55;
                kp.ty = Math.max(goal.y + 30, Math.min(goal.y + goal.h - 24, ball.ty));
            } else {
                const zoneX = keepers.length === 1
                    ? (ball.tx < width / 2 ? goal.x + goal.w * 0.8 : goal.x + goal.w * 0.2)
                    : goal.x + goal.w * (0.18 + Math.random() * 0.64);
                kp.tx = zoneX;
                kp.ty = goal.y + goal.h * (0.35 + Math.random() * 0.35);
            }
            kp.diveAngle = kp.tx < kp.x ? -0.7 : 0.7;
        });
        playTone(250, 0.12, "triangle", 0.08, 600);
    }

    function diveTo(x, y) {
        if (phase !== "defend_telegraph" && phase !== "defend_fly") return;
        const kp = keepers[0];
        if (!kp) return;
        kp.tx = Math.max(goal.x + 28, Math.min(goal.x + goal.w - 28, x));
        kp.ty = Math.max(goal.y + 28, Math.min(goal.y + goal.h - 24, y));
        kp.diveAngle = kp.tx < width / 2 ? -0.75 : 0.75;
        if (phase === "defend_telegraph") launchAiShot();
    }

    function launchAiShot() {
        phase = "defend_fly";
        ball.tx = aiTarget.x;
        ball.ty = aiTarget.y;
        ball.overBar = false;
        ball.t = 0;
        ball.dur = 0.46 / CUP_STAGES[cupIdx].shotSpeed;
        playTone(240, 0.12, "triangle", 0.07, 500);
    }

    function resolveShot(isPlayerAttack) {
        const hitKeeper = !ball.overBar && keepers.some(kp => Math.hypot(ball.tx - kp.x, ball.ty - kp.y) < 58 * kp.scale);
        const hitWall = !ball.overBar && blocker.active && Math.hypot(ball.tx - blocker.x, ball.ty - blocker.y) < 42;
        const saved = hitKeeper || hitWall;
        screenShake = 8;

        if (isPlayerAttack) {
            if (ball.overBar) {
                playerResults.push(false);
                showBanner("OVER THE BAR! TOO MUCH POWER!", "#fbbf24");
                playTone(180, 0.22, "sawtooth", 0.06, 100);
            } else if (saved) {
                playerResults.push(false);
                showBanner(SAVE_QUOTES[Math.floor(Math.random() * SAVE_QUOTES.length)], "#f43f5e");
                spawnParticles(ball.tx, ball.ty, "#f43f5e", 20);
                playTone(190, 0.22, "sawtooth", 0.07, 90);
            } else {
                playerResults.push(true);
                netRipple = { active: true, x: ball.tx, y: ball.ty, life: 1.0 };
                showBanner(GOAL_QUOTES[Math.floor(Math.random() * GOAL_QUOTES.length)], "#22c55e");
                spawnParticles(ball.tx, ball.ty, "#22d3ee", 28);
                [523, 659, 784].forEach((f, i) => setTimeout(() => playTone(f, 0.14, "triangle", 0.07), i * 70));
            }
        } else {
            if (saved) {
                enemyResults.push(false);
                showBanner("GREAT SAVE! 🛡️", "#22d3ee");
                spawnParticles(ball.tx, ball.ty, "#22d3ee", 24);
                [523, 784].forEach((f, i) => setTimeout(() => playTone(f, 0.12, "triangle", 0.07), i * 70));
            } else {
                enemyResults.push(true);
                netRipple = { active: true, x: ball.tx, y: ball.ty, life: 1.0 };
                showBanner("OPPONENT SCORED!", "#f43f5e");
                spawnParticles(ball.tx, ball.ty, "#f43f5e", 20);
                playTone(180, 0.22, "sawtooth", 0.07, 90);
            }
        }

        renderScoreboard();
        phase = "round_end";
        phaseTimer = 1.25;
        phase._nextWasAttack = isPlayerAttack;
    }

    // --- Update Loop ---
    function update(dt) {
        ball.tailPhase += dt * 18;
        if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 22);
        if (netRipple.active) {
            netRipple.life -= dt * 1.4;
            if (netRipple.life <= 0) netRipple.active = false;
        }

        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 240 * dt;
            p.life -= dt;
            if (p.life <= 0) particles.splice(i, 1);
        }

        // Moving Condom Wall blocker
        if (blocker.active) {
            blocker.x += blocker.dir * blocker.speed * dt;
            if (blocker.x > goal.x + goal.w - 40) { blocker.x = goal.x + goal.w - 40; blocker.dir = -1; }
            if (blocker.x < goal.x + 40) { blocker.x = goal.x + 40; blocker.dir = 1; }
        }

        if (phase === "attack_sweep") {
            sweepT += dt * CUP_STAGES[cupIdx].aimSpeed;
            reticle.x = goal.x + goal.w / 2 + Math.sin(sweepT) * (goal.w * 0.43);
            reticle.y = goal.y + goal.h / 2 + Math.sin(sweepT * 1.6) * (goal.h * 0.34);
        } else if (phase === "attack_charge") {
            power += powerDir * dt * 1.45;
            if (power >= 1) { power = 1; powerDir = -1; }
            else if (power <= 0.08) { power = 0.08; powerDir = 1; }
        } else if (phase === "attack_runup") {
            phaseTimer -= dt;
            const p = 1 - Math.max(0, phaseTimer / 0.22);
            kicker.x = kicker.startX + p * 36;
            kicker.y = kicker.startY - p * 20;
            kicker.step = Math.sin(p * Math.PI * 3) * 6;
            if (phaseTimer <= 0) startBallFlight();
        } else if (phase === "attack_fly" || phase === "defend_fly") {
            ball.t = Math.min(1, ball.t + dt / ball.dur);
            const ease = 1 - Math.pow(1 - ball.t, 1.85);
            ball.x = ball.startX + (ball.tx - ball.startX) * ease;
            ball.y = ball.startY + (ball.ty - ball.startY) * ease - Math.sin(ball.t * Math.PI) * 48;
            ball.scale = 1 - ease * 0.45;

            const kEase = 1 - Math.exp(-13 * dt);
            keepers.forEach(kp => {
                kp.x += (kp.tx - kp.x) * kEase;
                kp.y += (kp.ty - kp.y) * kEase;
                kp.stretch = Math.min(1, kp.stretch + dt * 6);
            });

            if (ball.t >= 1) resolveShot(phase === "attack_fly");
        } else if (phase === "defend_telegraph") {
            phaseTimer -= dt;
            if (phaseTimer <= 0) launchAiShot();
        } else if (phase === "round_end") {
            phaseTimer -= dt;
            if (phaseTimer <= 0) {
                if (!checkMatchEnd()) {
                    if (phase._nextWasAttack) startDefendTurn();
                    else startAttackTurn();
                }
            }
        }
    }

    // --- Drawing Helpers ---
    function drawSpermBall(x, y, sc, isFlying) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(sc, sc);

        // Ground shadow when on spot
        if (!isFlying) {
            ctx.fillStyle = "rgba(0,0,0,0.45)";
            ctx.beginPath();
            ctx.ellipse(0, 18, 22, 7, 0, 0, Math.PI * 2);
            ctx.fill();
        }

        // Animated wiggling sperm tail
        const ang = isFlying ? Math.atan2(ball.ty - ball.startY, ball.tx - ball.startX) : -Math.PI / 2;
        ctx.save();
        ctx.rotate(ang);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
        ctx.lineWidth = 6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        for (let i = 1; i <= 7; i++) {
            ctx.lineTo(-10 - i * 6, Math.sin(ball.tailPhase + i * 0.9) * (i * 1.4));
        }
        ctx.stroke();
        ctx.restore();

        // Glowing Sperm Head
        ctx.shadowBlur = 16;
        ctx.shadowColor = "rgba(34, 211, 238, 0.7)";
        const g = ctx.createRadialGradient(-4, -5, 3, 0, 0, 19);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.75, "#e2e8f0");
        g.addColorStop(1, "#94a3b8");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.fill();

        // Red headband + fierce eyes
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-14, -5);
        ctx.lineTo(14, -5);
        ctx.stroke();

        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.arc(-5, 2, 2.2, 0, Math.PI * 2);
        ctx.arc(5, 2, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    function drawKeepers() {
        keepers.forEach(kp => {
            ctx.save();
            ctx.translate(kp.x, kp.y);
            ctx.scale(kp.scale, kp.scale);
            ctx.rotate(kp.diveAngle);

            // Keeper shadow
            ctx.fillStyle = "rgba(0,0,0,0.35)";
            ctx.beginPath();
            ctx.ellipse(0, 42, 34, 8, 0, 0, Math.PI * 2);
            ctx.fill();

            // Outstretched diving arms + Durex gloves
            const armReach = 34 + kp.stretch * 14;
            ctx.strokeStyle = "#fda4af";
            ctx.lineWidth = 9;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(-14, -6); ctx.lineTo(-armReach, -18);
            ctx.moveTo(14, -6);  ctx.lineTo(armReach, -18);
            ctx.stroke();

            // Keeper jersey torso
            ctx.fillStyle = "#e11d48";
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.roundRect(-20, -14, 40, 42, 10);
            ctx.fill();
            ctx.stroke();

            // Legs
            ctx.strokeStyle = "#f43f5e";
            ctx.lineWidth = 10;
            ctx.beginPath();
            ctx.moveTo(-10, 28); ctx.lineTo(-14, 44);
            ctx.moveTo(10, 28);  ctx.lineTo(14, 44);
            ctx.stroke();

            // Condom Shield Emblem on chest
            if (ready("condom")) {
                ctx.drawImage(sprites.condom, -16, -6, 32, 32);
            }

            // Keeper Head
            ctx.fillStyle = "#ffe4e6";
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, -28, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Sunglasses
            ctx.fillStyle = "#0f172a";
            ctx.fillRect(-12, -33, 10, 6);
            ctx.fillRect(2, -33, 10, 6);
            ctx.fillRect(-2, -31, 4, 2);

            // Gloves
            ctx.fillStyle = "#22d3ee";
            ctx.beginPath();
            ctx.arc(-armReach, -18, 9, 0, Math.PI * 2);
            ctx.arc(armReach, -18, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        // Moving Condom Wall blocker
        if (blocker.active && ready("condom")) {
            ctx.save();
            ctx.shadowBlur = 16;
            ctx.shadowColor = "rgba(244, 63, 94, 0.7)";
            ctx.drawImage(sprites.condom, blocker.x - 36, blocker.y - 36, 72, 72);
            ctx.restore();
        }
    }

    function drawPowerBar() {
        if (phase !== "attack_charge") return;
        const bx = goal.x + goal.w + 22;
        const by = goal.y;
        const bw = 18;
        const bh = goal.h;

        ctx.fillStyle = "rgba(15, 7, 26, 0.85)";
        ctx.strokeStyle = "rgba(255,255,255,0.35)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 9);
        ctx.fill();
        ctx.stroke();

        const fillH = bh * power;
        const barCol = power > 0.88 ? "#ef4444" : power > 0.5 ? "#22c55e" : "#fbbf24";
        ctx.fillStyle = barCol;
        ctx.beginPath();
        ctx.roundRect(bx + 2, by + bh - fillH + 2, bw - 4, Math.max(4, fillH - 4), 7);
        ctx.fill();
    }

    function draw() {
        ctx.save();
        if (screenShake > 0) {
            ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
        }

        // Background
        if (ready("bg_canal")) {
            ctx.drawImage(sprites.bg_canal, 0, 0, width, height);
            ctx.fillStyle = "rgba(12, 6, 24, 0.45)";
            ctx.fillRect(0, 0, width, height);
        } else {
            ctx.fillStyle = "#160926";
            ctx.fillRect(0, 0, width, height);
        }

        // 3D Perspective Pitch
        const pitchY = goal.y + goal.h;
        const pitchH = height - pitchY;
        const pitchGrad = ctx.createLinearGradient(0, pitchY, 0, height);
        pitchGrad.addColorStop(0, "#1c2d4a");
        pitchGrad.addColorStop(0.35, "#15364c");
        pitchGrad.addColorStop(1, "#0b1a2e");
        ctx.fillStyle = pitchGrad;
        ctx.fillRect(0, pitchY, width, pitchH);

        // Alternating perspective turf bands
        const bands = 7;
        for (let i = 0; i < bands; i++) {
            const t0 = Math.pow(i / bands, 1.45);
            const t1 = Math.pow((i + 1) / bands, 1.45);
            const y0 = pitchY + t0 * pitchH;
            const y1 = pitchY + t1 * pitchH;
            if (i % 2 === 0) {
                ctx.fillStyle = "rgba(34, 211, 238, 0.055)";
                ctx.fillRect(0, y0, width, y1 - y0);
            }
        }

        // Horizon glow blending canal & pitch
        const hGlow = ctx.createLinearGradient(0, pitchY - 14, 0, pitchY + 24);
        hGlow.addColorStop(0, "rgba(244, 114, 182, 0)");
        hGlow.addColorStop(0.5, "rgba(251, 191, 36, 0.22)");
        hGlow.addColorStop(1, "rgba(34, 211, 238, 0)");
        ctx.fillStyle = hGlow;
        ctx.fillRect(0, pitchY - 14, width, 38);

        // Goal Line, 6-yard Box & 18-yard Penalty Box
        ctx.strokeStyle = "rgba(255, 255, 255, 0.34)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        // Goal line
        ctx.moveTo(0, pitchY);
        ctx.lineTo(width, pitchY);
        // 6-yard box
        const sixY = pitchY + pitchH * 0.22;
        ctx.moveTo(goal.x - 45, pitchY);
        ctx.lineTo(goal.x - 75, sixY);
        ctx.lineTo(goal.x + goal.w + 75, sixY);
        ctx.lineTo(goal.x + goal.w + 45, pitchY);
        // 18-yard penalty box
        const penY = pitchY + pitchH * 0.68;
        ctx.moveTo(goal.x - 130, pitchY);
        ctx.lineTo(goal.x - 240, penY);
        ctx.lineTo(goal.x + goal.w + 240, penY);
        ctx.lineTo(goal.x + goal.w + 130, pitchY);
        ctx.stroke();

        // Penalty spot
        const spotY = height - 112;
        ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
        ctx.beginPath();
        ctx.ellipse(width / 2, spotY + 14, 16, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        // Goal Net with Ripple
        ctx.fillStyle = "rgba(251, 191, 36, 0.08)";
        ctx.fillRect(goal.x, goal.y, goal.w, goal.h);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
        ctx.lineWidth = 1.5;
        for (let gx = goal.x + 26; gx < goal.x + goal.w; gx += 26) {
            let offset = 0;
            if (netRipple.active) {
                const d = Math.hypot(gx - netRipple.x, 0);
                offset = Math.max(0, 1 - d / 120) * Math.sin(netRipple.life * 16) * 10;
            }
            ctx.beginPath(); ctx.moveTo(gx, goal.y); ctx.lineTo(gx + offset, goal.y + goal.h); ctx.stroke();
        }
        for (let gy = goal.y + 26; gy < goal.y + goal.h; gy += 26) {
            ctx.beginPath(); ctx.moveTo(goal.x, gy); ctx.lineTo(goal.x + goal.w, gy); ctx.stroke();
        }

        // Goalposts
        ctx.save();
        ctx.shadowBlur = 16;
        ctx.shadowColor = "rgba(251, 191, 36, 0.55)";
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 10;
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(goal.x, goal.y + goal.h);
        ctx.lineTo(goal.x, goal.y);
        ctx.lineTo(goal.x + goal.w, goal.y);
        ctx.lineTo(goal.x + goal.w, goal.y + goal.h);
        ctx.stroke();
        ctx.restore();

        // Aim Reticle (attack_sweep / attack_charge)
        if (phase === "attack_sweep" || phase === "attack_charge") {
            ctx.save();
            ctx.strokeStyle = phase === "attack_charge" ? "#fbbf24" : "#22d3ee";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(reticle.x, reticle.y, 18, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(reticle.x - 24, reticle.y); ctx.lineTo(reticle.x + 24, reticle.y);
            ctx.moveTo(reticle.x, reticle.y - 24); ctx.lineTo(reticle.x, reticle.y + 24);
            ctx.stroke();
            ctx.restore();
        }

        // AI Telegraph
        if (phase === "defend_telegraph") {
            const pulse = 18 + Math.sin(Date.now() * 0.025) * 5;
            ctx.strokeStyle = "#f43f5e";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(aiTarget.x, aiTarget.y, pulse, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = "rgba(244, 63, 94, 0.28)";
            ctx.fill();
        }

        drawPowerBar();
        drawKeepers();

        // Kicker (during attack turns)
        if (phase.startsWith("attack")) {
            ctx.save();
            ctx.translate(kicker.x, kicker.y + kicker.step);
            if (ready("sperm_warrior")) {
                ctx.drawImage(sprites.sperm_warrior, -42, -42, 84, 84);
            }
            ctx.restore();
        }

        // Sperm Ball
        drawSpermBall(ball.x, ball.y, ball.scale, phase === "attack_fly" || phase === "defend_fly");

        // Particles
        particles.forEach(p => {
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.globalAlpha = 1;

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

    // --- Input Listeners ---
    function getPos(clientX, clientY) {
        const r = canvas.getBoundingClientRect();
        return { x: clientX - r.left, y: clientY - r.top };
    }

    canvas.addEventListener("mousedown", e => {
        const p = getPos(e.clientX, e.clientY);
        if (phase === "attack_sweep") beginCharge();
        else if (phase === "defend_telegraph" || phase === "defend_fly") diveTo(p.x, p.y);
    });
    window.addEventListener("mouseup", () => {
        if (phase === "attack_charge") releaseKick();
    });

    canvas.addEventListener("touchstart", e => {
        if (e.touches.length > 0) {
            e.preventDefault();
            const p = getPos(e.touches[0].clientX, e.touches[0].clientY);
            if (phase === "attack_sweep") beginCharge();
            else if (phase === "defend_telegraph" || phase === "defend_fly") diveTo(p.x, p.y);
        }
    }, { passive: false });
    window.addEventListener("touchend", () => {
        if (phase === "attack_charge") releaseKick();
    });

    window.addEventListener("keydown", e => {
        if (e.code === "Space" && !e.repeat) {
            e.preventDefault();
            if (phase === "attack_sweep") beginCharge();
        }
    });
    window.addEventListener("keyup", e => {
        if (e.code === "Space" && phase === "attack_charge") {
            e.preventDefault();
            releaseKick();
        }
    });

    btnRestart.onclick = () => startMatch(0);
    btnMute.onclick = () => {
        muted = !muted;
        localStorage.setItem("spermPenaltyMuted", muted ? "1" : "0");
        syncMute();
    };

    startMatch(0);
    requestAnimationFrame(loop);
})();
