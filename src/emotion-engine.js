/**
 * emotion-engine.js
 * Core face detection + emotion recognition using face-api.js
 */
import * as faceapi from 'face-api.js';

const MODEL_URL = '/models';

// Emotion metadata with colors and emojis
export const EMOTIONS = {
    happy: { label: 'Happy', emoji: '😊', color: '#ffd700' },
    sad: { label: 'Sad', emoji: '😢', color: '#5b9bd5' },
    angry: { label: 'Angry', emoji: '😡', color: '#ff4757' },
    surprised: { label: 'Surprised', emoji: '😲', color: '#00d2ff' },
    fearful: { label: 'Fearful', emoji: '😨', color: '#a855f7' },
    disgusted: { label: 'Disgusted', emoji: '🤢', color: '#2ed573' },
    neutral: { label: 'Neutral', emoji: '😐', color: '#8e8ea0' },
};

export const EMOTION_KEYS = Object.keys(EMOTIONS);

/**
 * Load face-api.js models
 * @param {function} onProgress - callback(percent: number)
 */
export async function loadModels(onProgress) {
    const models = [
        faceapi.nets.tinyFaceDetector,
        faceapi.nets.faceExpressionNet,
    ];
    for (let i = 0; i < models.length; i++) {
        await models[i].loadFromUri(MODEL_URL);
        onProgress && onProgress(Math.round(((i + 1) / models.length) * 100));
    }
}

/**
 * Run emotion detection on a video element
 * @param {HTMLVideoElement} video
 * @returns {{ detections: object|null, emotions: object|null, dominant: string|null }}
 */
export async function detectEmotions(video) {
    const options = new faceapi.TinyFaceDetectorOptions({
        inputSize: 320,
        scoreThreshold: 0.4,
    });

    const result = await faceapi
        .detectSingleFace(video, options)
        .withFaceExpressions();

    if (!result) {
        return { detections: null, emotions: null, dominant: null };
    }

    const expressions = result.expressions;

    // Map face-api keys to our keys
    const emotions = {
        happy: expressions.happy || 0,
        sad: expressions.sad || 0,
        angry: expressions.angry || 0,
        surprised: expressions.surprised || 0,
        fearful: expressions.fearful || 0,
        disgusted: expressions.disgusted || 0,
        neutral: expressions.neutral || 0,
    };

    // Find dominant
    let dominant = 'neutral';
    let maxVal = 0;
    for (const [key, val] of Object.entries(emotions)) {
        if (val > maxVal) {
            maxVal = val;
            dominant = key;
        }
    }

    return {
        detections: result.detection,
        emotions,
        dominant,
    };
}
