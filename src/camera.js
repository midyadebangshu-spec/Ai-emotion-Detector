/**
 * camera.js
 * Handles camera access, start/stop, and permissions
 */

let stream = null;

/**
 * Start the camera stream
 * @param {HTMLVideoElement} videoEl
 * @returns {Promise<MediaStream>}
 */
export async function startCamera(videoEl) {
    if (stream) stopCamera(videoEl);

    stream = await navigator.mediaDevices.getUserMedia({
        video: {
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 480 },
        },
        audio: false,
    });

    videoEl.srcObject = stream;
    await videoEl.play();
    return stream;
}

/**
 * Stop all camera tracks
 * @param {HTMLVideoElement} videoEl
 */
export function stopCamera(videoEl) {
    if (stream) {
        stream.getTracks().forEach(t => t.stop());
        stream = null;
    }
    videoEl.srcObject = null;
}

/**
 * Check if camera is running
 */
export function isCameraActive() {
    return stream !== null && stream.active;
}
