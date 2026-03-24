/**
 * ui-controller.js
 * Renders emotion data to the DOM — bars, dominant card, timeline, stats
 */
import { EMOTIONS, EMOTION_KEYS } from './emotion-engine.js';

// ── State ──
let timelineData = [];        // { timestamp, dominant, emotions }
const sessionCounts = {};
EMOTION_KEYS.forEach(k => sessionCounts[k] = 0);
let totalReadings = 0;

// Muted, minimal colors for bars
const BAR_COLORS = {
    happy: '#555',
    sad: '#777',
    angry: '#555',
    surprised: '#777',
    fearful: '#666',
    disgusted: '#777',
    neutral: '#888',
};

// Timeline line colors — subtle, distinguishable
const LINE_COLORS = {
    happy: '#f59e0b',
    sad: '#6366f1',
    angry: '#ef4444',
    surprised: '#06b6d4',
    fearful: '#8b5cf6',
    disgusted: '#10b981',
    neutral: '#9ca3af',
};

// ── DOM Refs ──
let barsContainer, dominantEmoji, dominantLabel, dominantConfidence;
let dominantCard, statsGrid, timelineCanvas, timelineCtx;

/**
 * Initialize UI
 */
export function initUI() {
    barsContainer = document.getElementById('bars-container');
    dominantEmoji = document.getElementById('dominant-emoji');
    dominantLabel = document.getElementById('dominant-label');
    dominantConfidence = document.getElementById('dominant-confidence');
    dominantCard = document.getElementById('dominant-card');
    statsGrid = document.getElementById('stats-grid');
    timelineCanvas = document.getElementById('timeline-canvas');

    buildBars();
    buildStats();
    initTimeline();
}

// ── Bars ──
function buildBars() {
    barsContainer.innerHTML = '';
    for (const key of EMOTION_KEYS) {
        const e = EMOTIONS[key];
        const row = document.createElement('div');
        row.className = 'emotion-bar-row';
        row.innerHTML = `
      <span class="emotion-bar-emoji" title="${e.label}">${e.emoji}</span>
      <div class="emotion-bar-track">
        <div class="emotion-bar-fill" id="bar-${key}" style="background:${BAR_COLORS[key]};"></div>
      </div>
      <span class="emotion-bar-value" id="val-${key}">0%</span>
    `;
        barsContainer.appendChild(row);
    }
}

// ── Stats ──
function buildStats() {
    statsGrid.innerHTML = '';
    for (const key of EMOTION_KEYS) {
        const e = EMOTIONS[key];
        const card = document.createElement('div');
        card.className = 'stat-card';
        card.innerHTML = `
      <span class="stat-emoji">${e.emoji}</span>
      <span class="stat-label">${e.label}</span>
      <span class="stat-value" id="stat-${key}">0%</span>
    `;
        statsGrid.appendChild(card);
    }
}

// ── Timeline ──
function initTimeline() {
    timelineCtx = timelineCanvas.getContext('2d');
    resizeTimeline();
    window.addEventListener('resize', resizeTimeline);
}
function resizeTimeline() {
    const rect = timelineCanvas.parentElement.getBoundingClientRect();
    timelineCanvas.width = rect.width - 32;
    timelineCanvas.height = 140;
    drawTimeline();
}

/**
 * Update the UI with new emotion data
 */
export function updateUI(emotions, dominant) {
    if (!emotions || !dominant) return;

    // Update bars
    for (const key of EMOTION_KEYS) {
        const pct = Math.round(emotions[key] * 100);
        const bar = document.getElementById(`bar-${key}`);
        const val = document.getElementById(`val-${key}`);
        if (bar) bar.style.width = pct + '%';
        if (val) {
            val.textContent = pct + '%';
            val.style.color = key === dominant ? '#111' : '';
            val.style.fontWeight = key === dominant ? '700' : '';
        }
    }

    // Update dominant card
    const e = EMOTIONS[dominant];
    dominantEmoji.textContent = e.emoji;
    dominantLabel.textContent = e.label;
    dominantConfidence.textContent = Math.round(emotions[dominant] * 100) + '%';

    // Update session stats
    sessionCounts[dominant]++;
    totalReadings++;
    for (const key of EMOTION_KEYS) {
        const statEl = document.getElementById(`stat-${key}`);
        if (statEl) {
            statEl.textContent = totalReadings > 0
                ? Math.round((sessionCounts[key] / totalReadings) * 100) + '%'
                : '0%';
        }
    }

    // Append to timeline
    timelineData.push({
        timestamp: Date.now(),
        dominant,
        emotions: { ...emotions },
    });
    // Keep last 60 seconds
    const cutoff = Date.now() - 60000;
    timelineData = timelineData.filter(d => d.timestamp >= cutoff);
    drawTimeline();
}

/**
 * Convert data points to x,y coordinates for a given emotion key
 */
function getPoints(key, pad, plotW, plotH, startT, windowMs) {
    const pts = [];
    for (const point of timelineData) {
        const x = pad.left + ((point.timestamp - startT) / windowMs) * plotW;
        const y = pad.top + plotH - (point.emotions[key] * plotH);
        pts.push({ x, y });
    }
    return pts;
}

/**
 * Draw a smooth bezier curve through an array of {x,y} points
 * Uses monotone cubic interpolation for natural-looking curves
 */
function drawSmoothLine(ctx, pts) {
    if (pts.length < 2) return;
    ctx.moveTo(pts[0].x, pts[0].y);

    if (pts.length === 2) {
        ctx.lineTo(pts[1].x, pts[1].y);
        return;
    }

    for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(i - 1, 0)];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = pts[Math.min(i + 2, pts.length - 1)];

        // Control points using Catmull-Rom → cubic bezier conversion
        const tension = 0.35;
        const cp1x = p1.x + (p2.x - p0.x) * tension;
        const cp1y = p1.y + (p2.y - p0.y) * tension;
        const cp2x = p2.x - (p3.x - p1.x) * tension;
        const cp2y = p2.y - (p3.y - p1.y) * tension;

        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
    }
}

/**
 * Draw the emotion timeline — smooth fine-stroke curves
 */
function drawTimeline() {
    if (!timelineCtx) return;
    const ctx = timelineCtx;
    const w = timelineCanvas.width;
    const h = timelineCanvas.height;
    const pad = { top: 12, right: 12, bottom: 4, left: 4 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    ctx.clearRect(0, 0, w, h);

    // White background
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);

    // Faint horizontal grid lines
    ctx.strokeStyle = '#f0f0f0';
    ctx.lineWidth = 0.5;
    for (let i = 1; i <= 4; i++) {
        const y = pad.top + (plotH / 5) * i;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(pad.left + plotW, y);
        ctx.stroke();
    }

    if (timelineData.length < 2) {
        ctx.fillStyle = '#ccc';
        ctx.font = '12px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Timeline will appear as emotions are detected', w / 2, h / 2);
        return;
    }

    const now = Date.now();
    const windowMs = 60000;
    const startT = now - windowMs;

    // Determine which emotions are actually active (had > 5% at some point recently)
    const activeEmotions = EMOTION_KEYS.filter(key => {
        return timelineData.some(d => d.emotions[key] > 0.05);
    });

    // Draw each emotion — area fill + fine stroke
    // Draw less prominent ones first, dominant on top
    const lastDominant = timelineData[timelineData.length - 1]?.dominant;
    const sortedKeys = [...activeEmotions].sort((a, b) => {
        if (a === lastDominant) return 1;  // draw last (on top)
        if (b === lastDominant) return -1;
        return 0;
    });

    for (const key of sortedKeys) {
        const pts = getPoints(key, pad, plotW, plotH, startT, windowMs);
        if (pts.length < 2) continue;

        const isActive = key === lastDominant;
        const baseY = pad.top + plotH;

        // Subtle area fill
        ctx.beginPath();
        drawSmoothLine(ctx, pts);
        // Close path down to baseline for fill
        ctx.lineTo(pts[pts.length - 1].x, baseY);
        ctx.lineTo(pts[0].x, baseY);
        ctx.closePath();
        ctx.fillStyle = LINE_COLORS[key];
        ctx.globalAlpha = isActive ? 0.12 : 0.03;
        ctx.fill();

        // Fine stroke line
        ctx.beginPath();
        drawSmoothLine(ctx, pts);
        ctx.strokeStyle = LINE_COLORS[key];
        ctx.lineWidth = isActive ? 1.5 : 0.75;
        ctx.globalAlpha = isActive ? 0.85 : 0.15;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.stroke();
    }

    ctx.globalAlpha = 1;
}

/**
 * Draw face bounding box on overlay canvas — minimal style
 */
export function drawFaceOverlay(canvas, video, detection) {
    const ctx = canvas.getContext('2d');
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!detection) return;

    const box = detection.box;
    const scaleX = canvas.width / video.videoWidth;
    const scaleY = canvas.height / video.videoHeight;

    // Mirror x
    const x = canvas.width - (box.x + box.width) * scaleX;
    const y = box.y * scaleY;
    const w = box.width * scaleX;
    const h = box.height * scaleY;

    // Simple thin rectangle
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);

    // Small corner marks
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 2;
    const c = 10;
    // Top-left
    ctx.beginPath(); ctx.moveTo(x, y + c); ctx.lineTo(x, y); ctx.lineTo(x + c, y); ctx.stroke();
    // Top-right
    ctx.beginPath(); ctx.moveTo(x + w - c, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + c); ctx.stroke();
    // Bottom-left
    ctx.beginPath(); ctx.moveTo(x, y + h - c); ctx.lineTo(x, y + h); ctx.lineTo(x + c, y + h); ctx.stroke();
    // Bottom-right
    ctx.beginPath(); ctx.moveTo(x + w - c, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - c); ctx.stroke();
}

/**
 * Reset session stats
 */
export function resetStats() {
    EMOTION_KEYS.forEach(k => sessionCounts[k] = 0);
    totalReadings = 0;
    timelineData = [];
    for (const key of EMOTION_KEYS) {
        const statEl = document.getElementById(`stat-${key}`);
        if (statEl) statEl.textContent = '0%';
    }
    drawTimeline();
}
