// Sperm Count Masters: Egg Siege (Count Control Legends Clone)
(() => {
    const canvas = document.getElementById("gameCanvas");
    const ctx = canvas.getContext("2d");

    const levelValEl = document.getElementById("level-val");
    const coinsValEl = document.getElementById("coins-val");
    const progressFill = document.getElementById("progress-fill");
    const startModal = document.getElementById("start-modal");
    const btnStart = document.getElementById("btn-start");
    const btnLvlEl = document.getElementById("btn-lvl");
    const btnUpgStart = document.getElementById("btn-upg-start");
    const startCntEl = document.getElementById("start-cnt");
    const costStartEl = document.getElementById("cost-start");

    const endModal = document.getElementById("end-modal");
    const endTitle = document.getElementById("end-title");
    const endSub = document.getElementById("end-sub");
    const endReward = document.getElementById("end-reward");
    const btnEndAction = document.getElementById("btn-end-action");

    const btnMute = document.getElementById("btn-mute");
    const iconOn = document.getElementById("icon-on");
    const iconOff = document.getElementById("icon-off");

    // --- Save State ---
    const SAVE_KEY = "sperm_count_save_v1";
    let save = { level: 1, coins: 0, startLv: 1 };
    try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) save = { ...save, ...JSON.parse(raw) };
    } catch (e) {}
    function persist() {
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
    }

    function getStartCount() { return 1 + save.startLv * 2; }
    function getStartCost() { return 35 + (save.startLv - 1) * 35; }

    // --- Audio (Web Audio API) ---
    let muted = localStorage.getItem("spermCountMuted") === "1";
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

    // --- 3D Perspective Projection Helpers ---
    // Track coordinates: x in [-1, 1] across bridge width; z in [0, TRACK_LEN]
    let width = 900, height = 600;
    const FOV = 240;
    const CAM_Z_OFFSET = 220;

    function project(wx, wz) {
        const relZ = wz - camZ + CAM_Z_OFFSET;
        if (relZ <= 10) return null;
        const sc = FOV / relZ;
        const horizonY = height * 0.16;
        const bridgeHalfW = 240;
        const sy = horizonY + (height * 0.64) * sc;
        const sx = width / 2 + (wx * bridgeHalfW) * sc;
        return { x: sx, y: sy, s: sc, halfW: bridgeHalfW * sc };
    }

    // --- Level State ---
    let phase = "menu"; // menu, running, boss_clash, ended
    let camZ = 0;
    let trackLen = 2800;
    let playerX = 0; // -0.78 .. 0.78
    let targetPlayerX = null;
    let playerCount = 3;
    let levelCoins = 0;
    let bossHp = 50;
    let bossMaxHp = 50;
    let bossTimer = 0;

    let gates = [];
    let coins = [];
    let saws = [];
    let enemies = [];
    let particles = [];
    let floatTexts = [];
    let keys = {};
    let pointerActive = false;
    let lastPointerX = 0;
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
    }
    window.addEventListener("resize", resize);
    resize();

    function updateHud() {
        levelValEl.textContent = save.level;
        btnLvlEl.textContent = save.level;
        coinsValEl.textContent = save.coins + levelCoins;
        startCntEl.textContent = getStartCount();
        costStartEl.textContent = `$${getStartCost()}`;
        btnUpgStart.disabled = save.coins < getStartCost();
        progressFill.style.width = `${Math.min(100, (camZ / trackLen) * 100)}%`;
    }

    function buildLevel(lvl) {
        trackLen = 2600 + Math.min(1800, lvl * 220);
        camZ = 0;
        playerX = 0;
        playerCount = getStartCount();
        levelCoins = 0;
        bossMaxHp = 35 + lvl * 22;
        bossHp = bossMaxHp;

        gates = [];
        coins = [];
        saws = [];
        enemies = [];
        particles = [];
        floatTexts = [];

        // Generate Gates, Coins, Saws & Red Enemy Squads along the bridge
        for (let z = 360; z < trackLen - 260; z += 360) {
            // Left & Right Math Gate pair
            const goodLeft = Math.random() < 0.5;
            const makeGood = () => {
                if (Math.random() < 0.38) {
                    const m = 2 + (lvl > 5 && Math.random() < 0.3 ? 1 : 0);
                    return { op: "mul", val: m, label: `x${m}`, good: true };
                }
                const add = 6 + Math.floor(Math.random() * (10 + lvl * 3));
                return { op: "add", val: add, label: `+${add}`, good: true };
            };
            const makeBad = () => {
                if (Math.random() < 0.3) return { op: "div", val: 2, label: `÷2`, good: false };
                const sub = 4 + Math.floor(Math.random() * (8 + lvl * 2));
                return { op: "sub", val: sub, label: `-${sub}`, good: false };
            };

            const leftG = goodLeft ? makeGood() : (Math.random() < 0.65 ? makeBad() : makeGood());
            const rightG = goodLeft ? (Math.random() < 0.65 ? makeBad() : makeGood()) : makeGood();

            gates.push({ z, side: -1, ...leftG, hit: false });
            gates.push({ z, side: 1, ...rightG, hit: false });

            // Coins line before gate
            const cx = (Math.random() - 0.5) * 1.1;
            for (let k = 0; k < 4; k++) {
                coins.push({ x: cx, z: z - 190 + k * 36, taken: false });
            }

            // Saw blade or Red Enemy Squad between gates
            if (z + 180 < trackLen - 250) {
                if (Math.random() < 0.55) {
                    const cnt = Math.max(4, Math.floor((8 + lvl * 5) * (0.7 + Math.random() * 0.5)));
                    enemies.push({
                        x: (Math.random() - 0.5) * 0.9,
                        z: z + 180,
                        count: cnt,
                        alive: true
                    });
                } else {
                    saws.push({
                        x: (Math.random() - 0.5) * 0.8,
                        z: z + 180,
                        dir: Math.random() < 0.5 ? 1 : -1,
                        hitCd: 0
                    });
                }
            }
        }
    }

    function startLevel() {
        buildLevel(save.level);
        phase = "running";
        startModal.classList.add("hidden");
        endModal.classList.add("hidden");
        updateHud();
    }

    function spawnParticles(wx, wz, color, count = 14) {
        for (let i = 0; i < count; i++) {
            particles.push({
                x: wx,
                z: wz,
                vx: (Math.random() - 0.5) * 1.8,
                vz: (Math.random() - 0.5) * 80,
                life: 0.45 + Math.random() * 0.25,
                maxLife: 0.7,
                color
            });
        }
    }

    function finishLevel(won) {
        phase = "ended";
        const bonus = won ? 50 + save.level * 25 : 0;
        save.coins += levelCoins + bonus;
        if (won) save.level += 1;
        persist();

        if (won) {
            [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, 0.2, "triangle", 0.08), i * 90));
            endTitle.textContent = "EGG BOSS CRACKED!";
            endTitle.style.color = "#22d3ee";
            endSub.textContent = `Your Sperm Swarm conquered Level ${save.level - 1}!`;
            endReward.textContent = `+$${levelCoins + bonus}`;
            btnEndAction.textContent = `NEXT LEVEL (${save.level})`;
        } else {
            [300, 220, 140].forEach((f, i) => setTimeout(() => playTone(f, 0.22, "sawtooth", 0.06), i * 110));
            endTitle.textContent = "SWARM WIPED OUT!";
            endTitle.style.color = "#f43f5e";
            endSub.textContent = "Grow a bigger Sperm army before the Boss!";
            endReward.textContent = `+$${levelCoins}`;
            btnEndAction.textContent = "RETRY LEVEL";
        }
        updateHud();
        endModal.classList.remove("hidden");
    }

    function update(dt) {
        if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 22);

        if (phase === "running") {
            // Comfortable forward speed
            camZ += 175 * dt;

            // Lateral steering (Keyboard or Direct Mouse/Touch follow)
            let dir = 0;
            if (keys["KeyA"] || keys["ArrowLeft"]) dir -= 1;
            if (keys["KeyD"] || keys["ArrowRight"]) dir += 1;
            if (dir !== 0) {
                targetPlayerX = null;
                playerX = Math.max(-0.78, Math.min(0.78, playerX + dir * 1.65 * dt));
            } else if (targetPlayerX !== null) {
                playerX += (targetPlayerX - playerX) * Math.min(1, 20 * dt);
            }

            // Gates collision
            gates.forEach(g => {
                if (g.hit) return;
                if (Math.abs(g.z - camZ) < 28) {
                    const hitSide = (g.side < 0 && playerX <= 0) || (g.side > 0 && playerX > 0);
                    if (hitSide) {
                        g.hit = true;
                        // Also mark sibling gate at same z as passed
                        gates.forEach(o => { if (o.z === g.z) o.hit = true; });
                        if (g.op === "add") playerCount += g.val;
                        else if (g.op === "mul") playerCount *= g.val;
                        else if (g.op === "sub") playerCount -= g.val;
                        else if (g.op === "div") playerCount = Math.floor(playerCount / g.val);

                        if (g.good) {
                            playTone(540, 0.12, "triangle", 0.07, 820);
                            spawnParticles(playerX, camZ, "#22d3ee", 14);
                        } else {
                            playTone(210, 0.16, "sawtooth", 0.06, 110);
                            spawnParticles(playerX, camZ, "#f43f5e", 14);
                        }
                        if (playerCount <= 0) {
                            playerCount = 0;
                            finishLevel(false);
                        }
                    }
                }
            });

            // Coins
            coins.forEach(c => {
                if (!c.taken && Math.abs(c.z - camZ) < 35 && Math.abs(c.x - playerX) < 0.34) {
                    c.taken = true;
                    levelCoins += 5;
                    playTone(760, 0.08, "sine", 0.05, 1020);
                }
            });

            // Saw Blades
            saws.forEach(s => {
                s.x += s.dir * 0.7 * dt;
                if (s.x > 0.7) { s.x = 0.7; s.dir = -1; }
                if (s.x < -0.7) { s.x = -0.7; s.dir = 1; }
                if (s.hitCd > 0) s.hitCd -= dt;
                if (s.hitCd <= 0 && Math.abs(s.z - camZ) < 30 && Math.abs(s.x - playerX) < 0.28) {
                    s.hitCd = 0.4;
                    const loss = Math.max(2, Math.floor(playerCount * 0.22));
                    playerCount -= loss;
                    screenShake = 7;
                    playTone(170, 0.14, "sawtooth", 0.07, 90);
                    spawnParticles(playerX, camZ, "#f43f5e", 16);
                    if (playerCount <= 0) {
                        playerCount = 0;
                        finishLevel(false);
                    }
                }
            });

            // Red Enemy Squads
            enemies.forEach(e => {
                if (!e.alive) return;
                e.z -= 35 * dt; // March toward player
                if (Math.abs(e.z - camZ) < 42 && Math.abs(e.x - playerX) < 0.42) {
                    e.alive = false;
                    screenShake = 8;
                    spawnParticles(e.x, e.z, "#ef4444", 20);
                    if (playerCount > e.count) {
                        playerCount -= e.count;
                        levelCoins += 15;
                        playTone(440, 0.14, "triangle", 0.07, 660);
                    } else {
                        playerCount = 0;
                        finishLevel(false);
                    }
                }
            });

            // Reached Boss Castle!
            if (camZ >= trackLen && phase === "running") {
                phase = "boss_clash";
                bossTimer = 1.1;
            }
        } else if (phase === "boss_clash") {
            bossTimer -= dt;
            const dmgRate = Math.max(20, bossMaxHp * 0.9);
            const tickDmg = Math.min(playerCount, bossHp, dmgRate * dt);
            if (tickDmg > 0) {
                playerCount -= tickDmg;
                bossHp -= tickDmg;
                screenShake = 5;
                if (Math.random() < 0.35) {
                    spawnParticles(0, trackLen + 80, "#fbbf24", 6);
                    playTone(260, 0.06, "square", 0.04, 160);
                }
            }
            if (bossHp <= 0.5) {
                bossHp = 0;
                finishLevel(true);
            } else if (playerCount <= 0.5 && bossTimer <= 0) {
                playerCount = 0;
                finishLevel(false);
            }
        }

        // Particles
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx * dt;
            p.z += p.vz * dt;
            p.life -= dt;
            if (p.life <= 0) particles.splice(i, 1);
        }

        updateHud();
    }

    function draw() {
        ctx.clearRect(0, 0, width, height);

        ctx.save();
        if (screenShake > 0) {
            ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
        }

        // Sky / Biological Canal Background
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, "#190826");
        bg.addColorStop(0.4, "#3b0d38");
        bg.addColorStop(1, "#0f071a");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        // Draw 3D Perspective Bridge Segments
        const step = 45;
        const startZ = Math.floor(camZ / step) * step;
        const maxDrawZ = Math.min(trackLen + 140, camZ + 1150);

        for (let z = maxDrawZ; z >= startZ; z -= step) {
            const p0 = project(0, z);
            const p1 = project(0, z + step);
            if (!p0 || !p1) continue;

            const isAlt = Math.floor(z / step) % 2 === 0;
            ctx.fillStyle = z >= trackLen ? "#78350f" : (isAlt ? "#312e81" : "#1e1b4b");
            ctx.beginPath();
            ctx.moveTo(p0.x - p0.halfW, p0.y);
            ctx.lineTo(p0.x + p0.halfW, p0.y);
            ctx.lineTo(p1.x + p1.halfW, p1.y);
            ctx.lineTo(p1.x - p1.halfW, p1.y);
            ctx.closePath();
            ctx.fill();

            // Bridge side borders
            ctx.strokeStyle = "#22d3ee";
            ctx.lineWidth = Math.max(1, 3 * p0.s);
            ctx.beginPath();
            ctx.moveTo(p0.x - p0.halfW, p0.y); ctx.lineTo(p1.x - p1.halfW, p1.y);
            ctx.moveTo(p0.x + p0.halfW, p0.y); ctx.lineTo(p1.x + p1.halfW, p1.y);
            ctx.stroke();
        }

        // Giant Egg Boss at trackLen + 80
        const bossProj = project(0, trackLen + 80);
        if (bossProj) {
            const br = 88 * bossProj.s;
            ctx.save();
            ctx.translate(bossProj.x, bossProj.y - br * 0.9);
            ctx.fillStyle = "#f59e0b";
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = Math.max(2, 4 * bossProj.s);
            ctx.beginPath();
            ctx.ellipse(0, 0, br * 0.85, br * 1.1, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Boss HP Badge
            ctx.fillStyle = "#ef4444";
            ctx.beginPath();
            ctx.roundRect(-36 * bossProj.s, -br * 1.45, 72 * bossProj.s, 24 * bossProj.s, 8 * bossProj.s);
            ctx.fill();
            ctx.fillStyle = "#ffffff";
            ctx.font = `900 ${Math.max(10, Math.floor(16 * bossProj.s))}px Outfit, sans-serif`;
            ctx.textAlign = "center";
            ctx.fillText(Math.ceil(bossHp), 0, -br * 1.45 + 17 * bossProj.s);
            ctx.restore();
        }

        // Collect & Depth-sort world objects back-to-front
        const drawQueue = [];
        gates.forEach(g => {
            if (!g.hit && g.z > camZ - 20 && g.z < camZ + 1100) {
                drawQueue.push({ z: g.z, type: "gate", obj: g });
            }
        });
        coins.forEach(c => {
            if (!c.taken && c.z > camZ - 20 && c.z < camZ + 1100) {
                drawQueue.push({ z: c.z, type: "coin", obj: c });
            }
        });
        saws.forEach(s => {
            if (s.z > camZ - 20 && s.z < camZ + 1100) {
                drawQueue.push({ z: s.z, type: "saw", obj: s });
            }
        });
        enemies.forEach(e => {
            if (e.alive && e.z > camZ - 20 && e.z < camZ + 1100) {
                drawQueue.push({ z: e.z, type: "enemy", obj: e });
            }
        });

        drawQueue.sort((a, b) => b.z - a.z);

        drawQueue.forEach(item => {
            const o = item.obj;
            if (item.type === "gate") {
                const p = project(o.side * 0.5, o.z);
                if (!p) return;
                const gw = p.halfW * 0.94;
                const gh = 115 * p.s;
                ctx.save();
                ctx.fillStyle = o.good ? "rgba(34, 211, 238, 0.45)" : "rgba(244, 63, 94, 0.45)";
                ctx.strokeStyle = o.good ? "#22d3ee" : "#f43f5e";
                ctx.lineWidth = Math.max(2, 4 * p.s);
                ctx.beginPath();
                ctx.roundRect(p.x - gw / 2, p.y - gh, gw, gh, 10 * p.s);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = "#ffffff";
                ctx.font = `900 ${Math.max(12, Math.floor(34 * p.s))}px Outfit, sans-serif`;
                ctx.textAlign = "center";
                ctx.fillText(o.label, p.x, p.y - gh * 0.38);
                ctx.restore();
            } else if (item.type === "coin") {
                const p = project(o.x, o.z);
                if (!p) return;
                const r = 13 * p.s;
                ctx.fillStyle = "#fbbf24";
                ctx.strokeStyle = "#fef08a";
                ctx.lineWidth = Math.max(1, 2 * p.s);
                ctx.beginPath();
                ctx.arc(p.x, p.y - r, r, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            } else if (item.type === "saw") {
                const p = project(o.x, o.z);
                if (!p) return;
                const r = 30 * p.s;
                ctx.save();
                ctx.translate(p.x, p.y - r * 0.6);
                ctx.rotate(Date.now() * 0.01);
                ctx.fillStyle = "#f43f5e";
                ctx.strokeStyle = "#ffffff";
                ctx.lineWidth = 2;
                ctx.beginPath();
                for (let k = 0; k < 12; k++) {
                    const ang = (k / 12) * Math.PI * 2;
                    const rad = k % 2 === 0 ? r : r * 0.65;
                    if (k === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
                    else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
                }
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.restore();
            } else if (item.type === "enemy") {
                const p = project(o.x, o.z);
                if (!p) return;
                const vis = Math.min(24, Math.ceil(o.count));
                for (let i = 0; i < vis; i++) {
                    const ox = ((i % 5) - 2) * 14 * p.s;
                    const oy = Math.floor(i / 5) * 10 * p.s;
                    ctx.fillStyle = "#ef4444";
                    ctx.beginPath();
                    ctx.arc(p.x + ox, p.y - 12 * p.s - oy, 9 * p.s, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.fillStyle = "#ef4444";
                ctx.beginPath();
                ctx.roundRect(p.x - 24 * p.s, p.y - 68 * p.s, 48 * p.s, 22 * p.s, 6 * p.s);
                ctx.fill();
                ctx.fillStyle = "#ffffff";
                ctx.font = `900 ${Math.max(10, Math.floor(15 * p.s))}px Outfit, sans-serif`;
                ctx.textAlign = "center";
                ctx.fillText(o.count, p.x, p.y - 52 * p.s);
            }
        });

        // Draw Player Sperm Swarm (Golden-Angle Spiral Crowd up to 140 units!)
        const pProj = project(playerX, camZ + 20);
        if (pProj && playerCount > 0) {
            const vis = Math.min(140, Math.ceil(playerCount));
            const spacing = 11 * pProj.s;
            let topOffset = 18 * pProj.s;
            const nowT = Date.now() * 0.01;

            for (let i = vis - 1; i >= 0; i--) {
                const rad = i === 0 ? 0 : spacing * Math.sqrt(i);
                const ang = i * 2.399963;
                const ox = Math.cos(ang) * rad * 1.15;
                const oy = Math.sin(ang) * rad * 0.62; // perspective squashed depth
                const sx = pProj.x + ox + Math.sin(nowT + i) * 1.8;
                const sy = pProj.y - 14 * pProj.s + oy;
                if (-oy + 14 * pProj.s > topOffset) topOffset = -oy + 14 * pProj.s;

                // Mini tail
                ctx.strokeStyle = "rgba(34, 211, 238, 0.85)";
                ctx.lineWidth = Math.max(1.5, 2.4 * pProj.s);
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(sx + Math.sin(nowT * 2 + i) * 4, sy + 11 * pProj.s);
                ctx.stroke();

                // Sperm head
                ctx.fillStyle = "#ffffff";
                ctx.beginPath();
                ctx.arc(sx, sy, 7.5 * pProj.s, 0, Math.PI * 2);
                ctx.fill();
            }

            // Swarm Count Badge
            const badgeY = pProj.y - topOffset - 32;
            ctx.fillStyle = "#0284c7";
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(pProj.x - 26, badgeY, 52, 24, 8);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#ffffff";
            ctx.font = "900 15px Outfit, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(Math.ceil(playerCount), pProj.x, badgeY + 17);
        }

        // Particles
        particles.forEach(p => {
            const pr = project(p.x, p.z);
            if (!pr) return;
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(pr.x, pr.y - 16 * pr.s, 6 * pr.s, 0, Math.PI * 2);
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

    // --- Listeners ---
    function mapClientXToTrack(clientX) {
        const pZero = project(0, camZ + 20);
        const halfW = pZero ? pZero.halfW : 240;
        const r = canvas.getBoundingClientRect();
        const rel = (clientX - r.left - width / 2) / Math.max(120, halfW);
        return Math.max(-0.78, Math.min(0.78, rel));
    }

    canvas.addEventListener("mousemove", e => {
        if (phase !== "running") return;
        targetPlayerX = mapClientXToTrack(e.clientX);
    });
    canvas.addEventListener("mouseleave", () => { targetPlayerX = null; });

    canvas.addEventListener("touchstart", e => {
        if (phase !== "running" || e.touches.length === 0) return;
        e.preventDefault();
        pointerActive = true;
        lastPointerX = e.touches[0].clientX;
        targetPlayerX = mapClientXToTrack(e.touches[0].clientX);
    }, { passive: false });
    canvas.addEventListener("touchmove", e => {
        if (!pointerActive || phase !== "running" || e.touches.length === 0) return;
        e.preventDefault();
        targetPlayerX = mapClientXToTrack(e.touches[0].clientX);
    }, { passive: false });
    canvas.addEventListener("touchend", () => { pointerActive = false; targetPlayerX = null; });

    window.addEventListener("keydown", e => {
        keys[e.code] = true;
        if (e.code === "KeyM") btnMute.click();
    });
    window.addEventListener("keyup", e => { keys[e.code] = false; });

    btnStart.onclick = startLevel;
    btnEndAction.onclick = startLevel;
    btnUpgStart.onclick = () => {
        const cost = getStartCost();
        if (save.coins >= cost) {
            save.coins -= cost;
            save.startLv++;
            persist();
            playTone(620, 0.12, "sine", 0.06, 920);
            updateHud();
        }
    };
    btnMute.onclick = () => {
        muted = !muted;
        localStorage.setItem("spermCountMuted", muted ? "1" : "0");
        syncMute();
    };

    updateHud();
    requestAnimationFrame(loop);
})();
