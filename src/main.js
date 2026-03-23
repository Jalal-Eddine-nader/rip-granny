import { initWebAds, showWebInterstitial, showWebBanner } from './web_ads.js';
import grannySrc from './assets/granny.png';
import coinSrc from './assets/Hookah.png';
import kaboomSrc from './assets/kaboom_lower.png';
import kablowSrc from './assets/kablow_lower.png';

const timestamp = Date.now(); // Keep timestamp if needed for other things, but Vite handles cache busting natively with imports usually.
// appending ?t=timestamp to the imported string might be double-busting, but acceptable.

// --- Constants ---
const GRAVITY = 0.25;
const JUMP_STRENGTH = -6; // slightly stronger jump
const PIPE_SPEED = 3;
const CLOUD_SPEED = 0.5;
const PIPE_SPAWN_RATE = 2250; // ms (Increased 25%)
const PIPE_GAP = 225; // Space between pipes (Increased 25%)

// --- Assets ---
// --- Assets & Image Processing ---
// Helper to remove white/gray background programmatically
const assets = {
    granny: new Image(),
    grannyContour: [],
    coin: new Image(),
    kaboom: new Image(),
    kablow: new Image()
};

// Helper to remove white/gray background programmatically AND generate collision mask
// Helper to remove white/gray background programmatically AND generate collision mask
// Helper to remove white/gray background programmatically AND generate contour
// Helper to remove white/gray background programmatically AND generate contour
// Helper to remove white/gray background programmatically
function removeBackground(image) {
    const MAX_SIZE = 512;
    let width = image.width;
    let height = image.height;

    // Resize if too big
    if (width > MAX_SIZE || height > MAX_SIZE) {
        if (width > height) {
            height = Math.round(height * (MAX_SIZE / width));
            width = MAX_SIZE;
        } else {
            width = Math.round(width * (MAX_SIZE / height));
            height = MAX_SIZE;
        }
    }

    const tempCanvas = document.createElement('canvas');
    const tempCtx = tempCanvas.getContext('2d');
    tempCanvas.width = width;
    tempCanvas.height = height;

    // Draw resized image
    tempCtx.drawImage(image, 0, 0, width, height);

    const imageData = tempCtx.getImageData(0, 0, width, height);
    const data = imageData.data;

    // Check EVERY pixel for quality transparency
    for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        // Removal Logic
        if (r > 180 && g > 180 && b > 180) {
            data[i + 3] = 0; // Transparent
        }
    }

    tempCtx.putImageData(imageData, 0, 0);

    const normalizedImg = new Image();
    normalizedImg.onload = () => {
        // Cleanup
        tempCanvas.remove();
    }
    normalizedImg.src = tempCanvas.toDataURL();
    return normalizedImg;
}

// Helpers for Promisified Loading
function loadImage(src, processFn = null) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "Anonymous";
        img.onload = () => {
            if (processFn) {
                // If processing is needed (background removal), do it here
                // Note: processFn is expected to be synchronous or handle its own async
                const processed = processFn(img);
                resolve(processed);
            } else {
                resolve(img);
            }
        };
        img.onerror = (e) => {
            console.error("Failed to load image:", src, e);
            reject(e);
        };
        img.src = src;
    });
}

function loadAudio(src) {
    return new Promise((resolve, reject) => {
        const audio = new Audio();
        audio.preload = 'auto'; // Force buffer
        audio.oncanplaythrough = () => resolve(audio);
        audio.onerror = (e) => {
            // Warn but don't crash preloading for audio
            console.warn("Audio load warning:", src, e);
            resolve(audio); // Resolve anyway to continue game
        };
        audio.src = src;
        // Fallback timeout in case oncanplaythrough never fires (browser policy)
        setTimeout(() => resolve(audio), 2000);
    });
}

// Global Preloaded Audio Assets (populated during preload)
const audioAssets = {
    bgMusic: null,
    kaboom: [],
    kablow: [],
    hookah: null,
    shedone: null
};

// Async Preloader Main Function
async function preloadGame() {
    const loadingMessage = document.querySelector('#loading-screen h1');

    try {
        console.log("Starting Preload...");

        // 1. Load Images (Parallel)
        const imagePromises = [
            loadImage(grannySrc, removeBackground).then(img => assets.granny = img),
            loadImage(coinSrc, removeBackground).then(img => {
                assets.coin = img;
                const hudIcon = document.querySelector('.hud-icon-img');
                if (hudIcon) hudIcon.src = img.src;
            }),
            loadImage(kaboomSrc, removeBackground).then(img => assets.kaboom = img),
            loadImage(kablowSrc, removeBackground).then(img => assets.kablow = img)
        ];

        // 2. Load Audio (Parallel)
        // Note: We create the Audio objects here but they might need user interaction to play later.
        // We are just pre-fetching the buffers.

        // Background Music
        const bgmPromise = loadAudio('audio/background.mp4').then(a => {
            a.loop = true;
            a.volume = 0.4;
            audioAssets.bgMusic = a;
        });

        // SFX - Kaboom (1-6)
        const kaboomPromises = [];
        for (let i = 1; i <= 6; i++) {
            kaboomPromises.push(loadAudio(`audio/kaboom${i}.mp3`));
        }

        // SFX - Kablow (1-3)
        // audio/kablow.mp3 is #1
        const kablowPromises = [
            loadAudio('audio/kablow.mp3'),
            loadAudio('audio/kablow2.mp3'),
            loadAudio('audio/kablow3.mp3')
        ];

        // SFX - Others
        const hookahPromise = loadAudio('audio/hookah1.mp3').then(a => { a.volume = 0.6; audioAssets.hookah = a; });
        const shedonePromise = loadAudio('audio/shedone.mp3').then(a => { a.volume = 0.8; audioAssets.shedone = a; });

        await Promise.all([
            ...imagePromises,
            bgmPromise,
            ...kaboomPromises,
            ...kablowPromises,
            hookahPromise,
            shedonePromise
        ]);

        // Assign arrays after load
        audioAssets.kaboom = await Promise.all(kaboomPromises); // These resolved to Audio objects
        audioAssets.kablow = await Promise.all(kablowPromises);

        console.log("Preload Complete!");

    } catch (e) {
        console.error("Preload Error:", e);
        if (loadingMessage) loadingMessage.innerText = "ERROR LOADING ASSETS";
    }
}

// Old sync loader removed.
// loadAssets(); called via preloadGame now.

// --- State ---
let state = 'START'; // START, PLAYING, GAME_OVER
let frames = 0;
let score = 0;
let hookas = 0; // Coin score
let deathCount = 0; // Track deaths for Ad frequency
let bgX = 0;
let lastTime = 0;
// --- Physics Objects ---
const granny = {
    x: 50,
    y: 150,
    w: 108, // width (increased another 25% -> ~108)
    h: 108, // height (increased another 25% -> ~108)
    velocity: 0,
    rotation: 0
};

const pipes = [];
const clouds = [];
const coins = [];

// --- DOM ---
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// HUD
const hudLayer = document.getElementById('live-hud');
const hudScore = document.getElementById('hud-score');
const hudHookahs = document.getElementById('hud-hookahs');

const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');

// Game Over Stats
const finalScoreSpan = document.getElementById('final-score');
const bestScoreSpan = document.getElementById('best-score');
const finalHookahsSpan = document.getElementById('final-hookahs');
const bestHookahsSpan = document.getElementById('best-hookahs');

const restartBtn = document.getElementById('restart-btn');

// --- Persistence ---
let highScore = localStorage.getItem('rip_granny_high_score') || 0;
let highHookahs = localStorage.getItem('rip_granny_high_hookahs') || 0;

// --- Init ---
document.addEventListener('DOMContentLoaded', async () => {
    // 1. Show Loading (done in HTML by default active class)
    // 2. Preload
    await preloadGame();

    // 3. Init Game Logic
    initWebAds();
    showWebBanner();
    initClouds();

    // 4. Hide Loading, Show Start
    const loadingScreen = document.getElementById('loading-screen');
    if (loadingScreen) {
        loadingScreen.classList.remove('active');
        loadingScreen.style.display = 'none'; // Force hide
    }

    // Start Screen is already active by default in HTML
});

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    // Ground level is bottom
}
window.addEventListener('resize', resize);
resize();

// --- Input ---
function flap() {
    if (state === 'START') {
        state = 'PLAYING';
        startScreen.classList.remove('active');
        startScreen.classList.add('hidden');
        hudLayer.classList.remove('hidden');
    }
    if (state === 'PLAYING') {
        granny.velocity = JUMP_STRENGTH;
    }
}
window.addEventListener('mousedown', flap);
window.addEventListener('touchstart', (e) => {
    // Allow touch on buttons (like Try Again)
    if (e.target.tagName === 'BUTTON' || e.target.closest('button')) {
        return;
    }
    e.preventDefault();
    flap();
}, { passive: false });
window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') flap();
});

// --- Audio ---
let bgMusic = null;
let audioStarted = false;

// Sound Arrays
const kaboomSounds = audioAssets.kaboom; // Reference preloaded
const kablowSounds = audioAssets.kablow; // Reference preloaded
let hookahSound = audioAssets.hookah;
let shedoneSound = audioAssets.shedone;

function initAudio() {
    if (audioStarted) return;

    // Use preloaded Bg Music
    bgMusic = audioAssets.bgMusic;
    if (bgMusic) {
        bgMusic.play().catch(e => {
            console.log("Audio play failed (will retry on next interaction):", e);
        });
    }

    // Assign others from global store if needed locally (already done above via reference)
    hookahSound = audioAssets.hookah;
    shedoneSound = audioAssets.shedone;

    // No need to create new Audio objects here anymore!

    audioStarted = true;
}

// Helper to play a random sound from an array
function playRandomSound(soundArray) {
    if (soundArray.length === 0) return;

    // Pick random
    const sound = soundArray[Math.floor(Math.random() * soundArray.length)];

    // Clone node to allow overlapping sounds of same type (prevents cutting off)
    // OR just reset current time. For mobile perf, reset is better. 
    // But for rapid collisions, clone is better. Let's stick to simple reset for now.
    sound.currentTime = 0;
    sound.play().catch(e => console.log(e));
}

// --- Audio Sprite System (Waiting for Timestamps) ---
// Source: audio/background.mp4 (The main song)
const AUDIO_SPRITES = {
    KABOOM: [
        // { start: 0, duration: 1.0 }, // Variant 1 placeholder
        // { start: 0, duration: 1.0 }, // Variant 2 placeholder
    ],
    KABLOW: [
        // { start: 0, duration: 1.0 }, // Variant 1 placeholder
    ]
};

// Helper to play a slice of the background song
function playAudioSlice(start, duration) {
    // Create a new instance so we don't interrupt the BG music loop
    const sfx = new Audio('audio/background.mp4');
    sfx.currentTime = start;
    sfx.volume = 1.0;

    sfx.play().catch(e => console.log("SFX Play Error:", e));

    // Stop after duration
    setTimeout(() => {
        sfx.pause();
        sfx.currentTime = 0; // Reset to save memory/state?
    }, duration * 1000);
}

// Attach audio start to first interaction
window.addEventListener('click', initAudio, { once: true });
window.addEventListener('touchstart', initAudio, { once: true });
window.addEventListener('keydown', initAudio, { once: true });

restartBtn.addEventListener('click', resetGame);

// --- Game Loop ---
// --- Game Loop ---
function loop(timestamp) {
    try {
        const dt = timestamp - lastTime;
        lastTime = timestamp;

        update();

        // Continuous Music Check
        if (bgMusic && bgMusic.paused && audioStarted) {
            bgMusic.play().catch(e => {
                // Squelch validation errors, just retry next frame
            });
        }

        draw();

        frames++;
        requestAnimationFrame(loop);
    } catch (e) {
        console.error(e);
        alert("GAME CRASHED: " + e.message + "\n" + e.stack);
    }
}
requestAnimationFrame(loop);

// --- Effects System ---
const effects = [];

function spawnEffect(type, x, y) {
    if (type === 'KABOOM') {
        effects.push({
            type: 'KABOOM',
            x: x,
            y: y,
            scale: 0.1,
            maxScale: 1.5,
            life: 60,
            maxLife: 60,
            rotation: (Math.random() - 0.5) * 0.5 // Slight random tilt
        });
    } else if (type === 'KABLOW') {
        effects.push({
            type: 'KABLOW',
            x: x,
            y: y,
            scale: 0.1,
            maxScale: 1.5,
            life: 60,
            maxLife: 60,
            rotation: 0,
            rotSpeed: 0.5 // Fast spin (will reach 2PI in ~12 frames)
        });
    }
}

function update() {
    // Process Effects
    for (let i = 0; i < effects.length; i++) {
        let e = effects[i];

        if (e.type === 'KABOOM') {
            if (e.scale < e.maxScale) e.scale += 0.1;
            e.life--;
        }
        else if (e.type === 'KABLOW') {
            if (e.scale < e.maxScale) e.scale += 0.1;

            // Spin logic: Spin exactly one full circle (roughly) then snap to read
            if (e.rotSpeed > 0) {
                e.rotation += e.rotSpeed;
                // If we completed a 360 spin (approx 6.28 rads), stop.
                if (e.rotation >= Math.PI * 2) {
                    e.rotation = 0;
                    e.rotSpeed = 0; // Stop spinning
                }
            }

            e.life--;
        }

        if (e.life <= 0) {
            effects.splice(i, 1);
            i--;
        }
    }

    if (state === 'START') {
        // Hover animation
        granny.y = canvas.height / 2 + Math.sin(frames * 0.05) * 10;
        granny.velocity = 0;

        spawnClouds();
        updateClouds();
    }
    else if (state === 'PLAYING') {
        spawnClouds();
        updateClouds();
        spawnCoins();
        updateCoins();

        // Physics
        granny.velocity += GRAVITY;
        granny.y += granny.velocity;

        // Rotation based on velocity
        granny.rotation = Math.min(Math.PI / 4, Math.max(-Math.PI / 4, (granny.velocity * 0.1)));

        // Floor / Ceiling collision
        if (granny.y + granny.h >= canvas.height) {
            die();
        }
        // Ceiling (Harmless, just clamp)
        if (granny.y < 0) {
            granny.y = 0;
            granny.velocity = 0;
        }

        // Pipes
        if (frames % Math.floor(60 * (PIPE_SPAWN_RATE / 1000)) === 0) {
            spawnPipe();
        }

        for (let i = 0; i < pipes.length; i++) {
            let p = pipes[i];
            p.x -= PIPE_SPEED;

            // Collision Logic - Tiny Circle (0.45)
            // Very forgiving. Radius is less than half the width.
            const gx = granny.x + granny.w / 2;
            const gy = granny.y + granny.h / 2;
            const r = (granny.w / 2) * 0.45;

            // Helper to check circle-rect collision
            function checkCollision(cx, cy, radius, rx, ry, rw, rh) {
                // Find the closest point to the circle within the rectangle
                let testX = cx;
                let testY = cy;

                if (cx < rx) testX = rx;
                else if (cx > rx + rw) testX = rx + rw;

                if (cy < ry) testY = ry;
                else if (cy > ry + rh) testY = ry + rh;

                let distX = cx - testX;
                let distY = cy - testY;
                return (distX * distX) + (distY * distY) <= radius * radius;
            }

            // Top Pipe Collision
            if (checkCollision(gx, gy, r, p.x, 0, p.w, p.topHeight)) {
                die();
            }

            // Bottom Pipe Collision
            if (checkCollision(gx, gy, r, p.x, p.topHeight + PIPE_GAP, p.w, canvas.height)) {
                die();
            }

            // Score
            if (p.x + p.w < granny.x && !p.passed) {
                score++;
                p.passed = true;
                hudScore.innerText = score;
                // Play sound?
            }

            if (p.x + p.w < 0) {
                pipes.shift();
                i--;
            }
        }
    }
}

function spawnPipe() {
    const minHeight = 100;
    const maxHeight = canvas.height - 100 - PIPE_GAP;
    const height = Math.floor(Math.random() * (maxHeight - minHeight + 1) + minHeight);

    pipes.push({
        x: canvas.width,
        topHeight: height, // Height of the top pipe
        w: 80,
        passed: false
    });
}

function spawnClouds() {
    // Increase spawn rate for denser clouds
    if (Math.random() < 0.05) { // Was 0.02, now 5% chance per frame
        const y = Math.random() * (canvas.height / 2); // Top half only
        const w = 64 + Math.random() * 64; // varying width
        const h = w * 0.6; // keep aspect ratio roughly
        clouds.push({
            x: canvas.width,
            y: y,
            w: w,
            h: h
        });
    }
}

// Function to fill screen with clouds immediately
function initClouds() {
    clouds.length = 0;
    // Spawn 10 clouds randomly across the screen
    for (let i = 0; i < 10; i++) {
        const y = Math.random() * (canvas.height / 2);
        const w = 64 + Math.random() * 64;
        const h = w * 0.6;
        const x = Math.random() * canvas.width; // Anywhere on X
        clouds.push({ x, y, w, h });
    }
}

function updateClouds() {
    for (let i = 0; i < clouds.length; i++) {
        let c = clouds[i];
        c.x -= CLOUD_SPEED;
        if (c.x + c.w < 0) {
            clouds.shift();
            i--;
        }
    }
}

function die() {
    state = 'GAME_OVER';

    // Ad Logic: Every 2 Deaths
    deathCount++;
    if (deathCount % 2 === 0) {
        console.log(`Death #${deathCount}: Showing Ad`);
        showWebInterstitial();
    } else {
        console.log(`Death #${deathCount}: No Ad (Next at even number)`);
    }

    // Trigger Random Effect
    // 2/7 (~0.28) Nothing
    // 4/7 (~0.57) Kaboom
    // 1/7 (~0.14) Kablow
    const rand = Math.random();
    const boundNone = 2 / 7;
    const boundKaboom = 6 / 7; // 2/7 + 4/7 = 6/7

    if (rand < boundNone) {
        // DO NOTHING (2/7 chance) - But play shedone sound!
        if (shedoneSound) {
            shedoneSound.currentTime = 0;
            shedoneSound.play().catch(e => { });
        }
    } else if (rand < boundKaboom) {
        // KABOOM (4/7 chance)
        spawnEffect('KABOOM', granny.x + granny.w / 2, granny.y + granny.h / 2);
        playRandomSound(kaboomSounds);

    } else {
        // KABLOW (1/7 chance)
        spawnEffect('KABLOW', granny.x + granny.w / 2, granny.y + granny.h / 2);
        playRandomSound(kablowSounds);
    }

    // --- Persistence ---
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('rip_granny_high_score', highScore);
    }
    if (hookas > highHookahs) {
        highHookahs = hookas;
        localStorage.setItem('rip_granny_high_hookahs', highHookahs);
    }

    // --- Update UI ---
    finalScoreSpan.innerText = score;
    bestScoreSpan.innerText = highScore;

    finalHookahsSpan.innerText = hookas;
    bestHookahsSpan.innerText = highHookahs;

    gameOverScreen.classList.remove('hidden');
    gameOverScreen.classList.add('active');
    hudLayer.classList.add('hidden'); // Hide live HUD
}

function resetGame() {
    state = 'START';
    granny.y = canvas.height / 2;
    granny.velocity = 0;
    granny.rotation = 0;
    granny.rotation = 0;
    pipes.length = 0;
    coins.length = 0;
    effects.length = 0; // Clear special effects
    initClouds(); // Pre-populate clouds
    score = 0;
    hookas = 0;
    hudScore.innerText = 0;
    hudHookahs.innerText = 0;
    document.querySelector('h1').innerText = "RIP GRANNY";

    gameOverScreen.classList.remove('active');
    gameOverScreen.classList.add('hidden');
    startScreen.classList.add('active');

    // HUD is hidden on start screen, showed on flap()
    hudLayer.classList.add('hidden');
}

// --- Coins (Hookas) ---
function spawnCoins() {
    if (frames % 100 === 0) { // Spawn every 100 frames

        // Prevent spawning behind/inside pipes
        // Check if any pipe is currently near the right edge (spawn zone)
        for (const p of pipes) {
            // Pipe is at canvas.width when spawned. It moves left.
            // Strengthened check: Avoid ANY overlap with pipe X range and spawn zone
            if (p.x > canvas.width - 300) {
                return; // Skip spawn if pipe is even remotely close to entering
            }
        }

        // "Bait" logic: sometimes nice, sometimes tricky
        const isBait = Math.random() < 0.3;
        let y;
        if (isBait) {
            // Harder positions (high or low)
            y = Math.random() < 0.5 ? 50 : canvas.height - 50;
        } else {
            // Easier positions (middle)
            y = Math.random() * (canvas.height - 200) + 100;
        }

        // Dynamic Sizing based on Asset Ratio
        let w = 80;
        let h = 80;
        if (assets.coin && assets.coin.complete && assets.coin.naturalHeight > 0) {
            const aspect = assets.coin.naturalWidth / assets.coin.naturalHeight;
            h = 100; // Fixed height (taller)
            w = h * aspect; // Scale width to match ratio
        }

        coins.push({
            x: canvas.width,
            y: y,
            w: w,
            h: h,
            collected: false
        });
    }
}

function updateCoins() {
    for (let i = 0; i < coins.length; i++) {
        let c = coins[i];
        c.x -= PIPE_SPEED;

        // Collision logic: Circle (Granny) vs Rectangle (Hookah)
        // Granny Center
        const gx = granny.x + granny.w / 2;
        const gy = granny.y + granny.h / 2;
        const gr = granny.w / 2 * 0.8; // Radius (0.8 for slightly forgiving hitbox)

        // Hookah Hitbox: Reduced to 50% size (centered)
        // Crop 25% from each side
        const hitX = c.x + c.w * 0.25;
        const hitY = c.y + c.h * 0.25;
        const hitW = c.w * 0.5;
        const hitH = c.h * 0.5;

        // Find closest point on Hookah Reduced RECT to Granny center
        const testX = Math.max(hitX, Math.min(gx, hitX + hitW));
        const testY = Math.max(hitY, Math.min(gy, hitY + hitH));

        const distX = gx - testX;
        const distY = gy - testY;
        const distance = Math.sqrt((distX * distX) + (distY * distY));

        if (distance < gr) {
            // Collected
            hookas++;

            // Audio: 100% chance (Absurdity!)
            if (hookahSound) {
                hookahSound.currentTime = 0;
                hookahSound.play().catch(e => { });
            }

            coins.splice(i, 1);
            i--;

            // Update UI
            hudHookahs.innerText = hookas;
            continue;
        }

        if (c.x + c.w < 0) {
            coins.splice(i, 1);
            i--;
        }
    }
}

// --- Draw ---
function draw() {
    // Clear with Sky Color (handled by CSS, but good to ensure clear)
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw Clouds
    for (let c of clouds) {
        drawCloud(c.x, c.y, c.w);
    }

    // Draw Coins
    for (let c of coins) {
        ctx.drawImage(assets.coin, c.x, c.y, c.w, c.h);
    }

    // Pipes
    for (let p of pipes) {
        drawPipe(p.x, p.topHeight, p.w, true); // Top Pipe
        drawPipe(p.x, p.topHeight + PIPE_GAP, p.w, false); // Bottom Pipe
    }


    // Granny
    ctx.save();
    ctx.translate(granny.x + granny.w / 2, granny.y + granny.h / 2);
    ctx.rotate(granny.rotation);

    // Circular Clipping Mask
    ctx.beginPath();
    ctx.arc(0, 0, granny.w / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    // Draw centered
    // Draw centered
    if (assets.granny && assets.granny.complete && assets.granny.naturalWidth !== 0) {
        ctx.drawImage(assets.granny, -granny.w / 2, -granny.h / 2, granny.w, granny.h);
    } else {
        // Fallback Debug Box
        ctx.fillStyle = 'red';
        ctx.fillRect(-granny.w / 2, -granny.h / 2, granny.w, granny.h);
    }

    ctx.restore();

    // Draw active effects (Top Layer)
    for (let e of effects) {
        if (e.type === 'KABOOM' || e.type === 'KABLOW') {
            ctx.save();
            ctx.translate(e.x, e.y);
            ctx.rotate(e.rotation);
            ctx.scale(e.scale, e.scale);

            // Draw centered
            const baseSize = 150;
            const img = e.type === 'KABOOM' ? assets.kaboom : assets.kablow;
            ctx.drawImage(img, -baseSize / 2, -baseSize / 2, baseSize, baseSize);
            ctx.restore();
        }
    }
}

// Cached Cloud Canvas
let cachedCloudCanvas = null;

// Pre-render cloud to a canvas
function cacheCloud(w) {
    if (cachedCloudCanvas) return cachedCloudCanvas;

    // Pixel Art Grid (1 = Cloud, 0 = Empty)
    const GRID = [
        [0, 0, 0, 1, 1, 1, 0, 0, 0, 0],
        [0, 0, 1, 1, 1, 1, 1, 0, 0, 0],
        [0, 1, 1, 1, 1, 1, 1, 1, 0, 0],
        [1, 1, 1, 1, 1, 1, 1, 1, 1, 0],
        [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] // Padding
    ];

    const ROWS = GRID.length;
    const COLS = GRID[0].length;
    // Calculate "pixel" size
    const pixelSize = Math.floor(w / COLS);

    cachedCloudCanvas = document.createElement('canvas');
    cachedCloudCanvas.width = w;
    cachedCloudCanvas.height = w * 0.6; // approx aspect ratio
    const ctx = cachedCloudCanvas.getContext('2d');

    ctx.fillStyle = '#FFFFFF';
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (GRID[r][c] === 1) {
                ctx.fillRect(c * pixelSize, r * pixelSize, pixelSize, pixelSize);
            }
        }
    }
    return cachedCloudCanvas;
}

// Helper to draw a pixel-art style cloud
function drawCloud(x, y, w) {
    if (!cachedCloudCanvas) {
        cacheCloud(w);
    }
    ctx.drawImage(cachedCloudCanvas, x, y);
}

// Helper to draw a pixel-art style pipe
function drawPipe(x, y, w, isTop) {
    // Pipe Settings
    const CAP_H = 30; // Height of the pipe cap
    const BORDER = 4; // Thick border for pixel look

    // 8-Bit Palette (Mario Style)
    const C_OUTLINE = '#000000';
    const C_DARKEST = '#004400'; // Deep shadow
    const C_DARK = '#008800'; // Base shadow
    const C_BASE = '#00aa00'; // Main green
    const C_LIGHT = '#55ff55'; // Highlight
    const C_SHINE = '#ccffcc'; // Specular shine

    // Helper to draw a vertical strip
    function drawStrip(ctx, color, bx, by, bw, bh) {
        ctx.fillStyle = color;
        ctx.fillRect(bx, by, bw, bh);
    }

    ctx.save();

    // --- Body ---
    let by, bh;
    if (isTop) {
        by = 0;
        bh = y - CAP_H;
    } else {
        by = y + CAP_H;
        bh = canvas.height - by;
    }

    // 1. Outline (Background)
    ctx.fillStyle = C_OUTLINE;
    ctx.fillRect(x, by, w, bh);

    // 2. Fills (Inset by border)
    const innerX = x + BORDER;
    const innerW = w - BORDER * 2;

    // Calculate bands (percentages of inner width)
    const w1 = innerW * 0.10; // Dark shadow left
    const w2 = innerW * 0.40; // Base green
    const w3 = innerW * 0.20; // Highlight
    const w4 = innerW * 0.05; // Shine
    const w5 = innerW * 0.25; // Base green right

    let cx = innerX;

    drawStrip(ctx, C_DARK, cx, by, w1, bh); cx += w1;
    drawStrip(ctx, C_BASE, cx, by, w2, bh); cx += w2;
    drawStrip(ctx, C_LIGHT, cx, by, w3, bh); cx += w3;
    drawStrip(ctx, C_SHINE, cx, by, w4, bh); cx += w4;
    drawStrip(ctx, C_BASE, cx, by, (innerX + innerW) - cx, bh); // Fill rest

    // --- Cap ---
    const capW = w + 16;
    const capX = x - 8;
    let capY = isTop ? y - CAP_H : y;

    // 1. Cap Outline
    ctx.fillStyle = C_OUTLINE;
    ctx.fillRect(capX, capY, capW, CAP_H);

    // 2. Cap Fills (Inset)
    const cInnerX = capX + BORDER;
    const cInnerW = capW - BORDER * 2;
    const cInnerH = CAP_H - BORDER * 2;
    const cFillY = capY + BORDER;

    // Re-calculate bands for Cap (same ratios)
    const cw1 = cInnerW * 0.10;
    const cw2 = cInnerW * 0.40;
    const cw3 = cInnerW * 0.20;
    const cw4 = cInnerW * 0.05;

    let cxx = cInnerX;

    drawStrip(ctx, C_DARK, cxx, cFillY, cw1, cInnerH); cxx += cw1;
    drawStrip(ctx, C_BASE, cxx, cFillY, cw2, cInnerH); cxx += cw2;
    drawStrip(ctx, C_LIGHT, cxx, cFillY, cw3, cInnerH); cxx += cw3;
    drawStrip(ctx, C_SHINE, cxx, cFillY, cw4, cInnerH); cxx += cw4;
    drawStrip(ctx, C_BASE, cxx, cFillY, (cInnerX + cInnerW) - cxx, cInnerH);

    ctx.restore();
}
