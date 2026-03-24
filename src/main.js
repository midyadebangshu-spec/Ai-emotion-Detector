/**
 * main.js
 * Entry point — wires up models, camera, detection loop, and UI
 */
import './style.css';
import { loadModels, detectEmotions } from './emotion-engine.js';
import { startCamera, stopCamera, isCameraActive } from './camera.js';
import { initUI, updateUI, drawFaceOverlay, resetStats } from './ui-controller.js';

// ── DOM refs ──
const loadingScreen = document.getElementById('loading-screen');
const loadingBar = document.getElementById('loading-bar');
const loadingText = document.querySelector('.loading-text');
const app = document.getElementById('app');
const video = document.getElementById('video');
const overlayCanvas = document.getElementById('overlay-canvas');
const statusBadge = document.getElementById('status-badge');
const statusText = statusBadge.querySelector('.status-text');
const faceIndicator = document.getElementById('face-indicator');
const btnToggle = document.getElementById('btn-toggle-camera');
const btnIcon = document.getElementById('camera-btn-icon');
const btnScreenshot = document.getElementById('btn-screenshot');
const btnResetStats = document.getElementById('btn-reset-stats');
const placeholder = document.getElementById('camera-placeholder');

let running = false;
let animFrameId = null;

// ── Bootstrap ──
(async function init() {
    initUI();

    // Load models with progress
    loadingText.textContent = 'Loading face detection model...';
    await loadModels((pct) => {
        loadingBar.style.width = pct + '%';
        if (pct >= 50) loadingText.textContent = 'Loading expression model...';
        if (pct >= 100) loadingText.textContent = 'Ready!';
    });

    // Small delay for polish
    await sleep(400);
    loadingScreen.classList.add('fade-out');
    await sleep(600);
    app.classList.remove('hidden');

    setStatus('Ready', false);
})();

// ── Camera toggle ──
btnToggle.addEventListener('click', async () => {
    if (!isCameraActive()) {
        try {
            setStatus('Starting camera...', false);
            await startCamera(video);
            video.classList.add('active');
            placeholder.classList.add('hidden');
            btnIcon.textContent = '⏹';
            btnScreenshot.disabled = false;
            setStatus('Detecting', true);
            running = true;
            detectionLoop();
        } catch (err) {
            console.error('Camera error:', err);
            setStatus('Camera denied', false);
        }
    } else {
        running = false;
        if (animFrameId) cancelAnimationFrame(animFrameId);
        stopCamera(video);
        video.classList.remove('active');
        placeholder.classList.remove('hidden');
        btnIcon.textContent = '▶';
        btnScreenshot.disabled = true;
        faceIndicator.classList.add('hidden');
        setStatus('Stopped', false);

        // Clear overlay
        const ctx = overlayCanvas.getContext('2d');
        ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    }
});

// ── Screenshot ──
btnScreenshot.addEventListener('click', () => {
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1); // mirror
    ctx.drawImage(video, 0, 0);
    const link = document.createElement('a');
    link.download = `emotion-snapshot-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
});

// ── Reset Stats ──
btnResetStats.addEventListener('click', () => {
    resetStats();
});

// ── Detection Loop ──
async function detectionLoop() {
    if (!running) return;

    try {
        const { detections, emotions, dominant } = await detectEmotions(video);

        if (detections) {
            faceIndicator.classList.remove('hidden');
            drawFaceOverlay(overlayCanvas, video, detections);
            updateUI(emotions, dominant);
        } else {
            faceIndicator.classList.add('hidden');
            const ctx = overlayCanvas.getContext('2d');
            ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
        }
    } catch (err) {
        console.error('Detection error:', err);
    }

    // Throttle to ~15 FPS
    await sleep(66);
    if (running) {
        animFrameId = requestAnimationFrame(detectionLoop);
    }
}

// ── Helpers ──
function setStatus(text, active) {
    statusText.textContent = text;
    statusBadge.classList.toggle('active', active);
}

function sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
}
