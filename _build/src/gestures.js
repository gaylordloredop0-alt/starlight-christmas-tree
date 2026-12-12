/**
 * MediaPipe 手势识别（国内免翻墙优先加载本地 ./mediapipe/，手机优先前置摄像头，支持开关切换）
 */
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { CONFIG, STATE } from './config.js';
import { pickNextPhoto } from './photos.js';

const LOCAL_WASM = './mediapipe';
const LOCAL_MODEL = './mediapipe/hand_landmarker.task';

const CDN_WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm';
const CDN_MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const MODE_LABEL = {
    TREE: '✊ 握拳 · 聚成圣诞树',
    SCATTER: '🖐️ 张开 · 炸裂星云',
    FOCUS: '🤏 捏合 · 放大照片',
};

const ERROR_LIMIT = 30;

let handLandmarker = null;
let video = null;
let stream = null;
let rafId = 0;
let lastVideoTime = -1;
let consecutiveErrors = 0;
let starting = false;

let callbacks = {
    onStatus: () => {},
    onDebug: () => {},
    onStateChange: () => {},
    onModeChange: () => {},
    onToast: () => {},
};

export function configureGestures(cbs) {
    callbacks = { ...callbacks, ...cbs };
}

async function hasLocalAssets() {
    if (location.protocol === 'file:') return false;
    try {
        const res = await fetch(LOCAL_MODEL, { method: 'HEAD', cache: 'no-cache' });
        return res.ok;
    } catch {
        return false;
    }
}

function isIOS() {
    const ua = navigator.userAgent || '';
    return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/** 带实时进度回调的模型下载（避免静默卡顿，且失败降级 CPU 时无需重复下载 7.5MB） */
async function fetchModelBuffer(url) {
    const res = await fetch(url, { cache: 'force-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const total = Number(res.headers.get('content-length')) || 0;
    if (!res.body || !total) {
        return new Uint8Array(await res.arrayBuffer());
    }

    const reader = res.body.getReader();
    const chunks = [];
    let loaded = 0;

    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        loaded += value.byteLength;
        const pct = Math.min(99, Math.round((loaded / total) * 100));
        callbacks.onStatus(`下载手势模型 ${pct}%`);
    }

    const merged = new Uint8Array(loaded);
    let offset = 0;
    for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.byteLength;
    }
    return merged;
}

async function ensureLandmarker() {
    if (handLandmarker) return handLandmarker;

    const useLocal = await hasLocalAssets();
    const wasmPath = useLocal ? LOCAL_WASM : CDN_WASM;
    const modelPath = useLocal ? LOCAL_MODEL : CDN_MODEL;

    callbacks.onStatus('正在初始化手势引擎…');
    const [vision, modelBuffer] = await Promise.all([
        FilesetResolver.forVisionTasks(wasmPath),
        fetchModelBuffer(modelPath),
    ]);

    callbacks.onStatus('正在启动手势识别…');

    // iOS Safari 上 MediaPipe GPU Delegate 常与 Three.js WebGL 上下文冲突，直接走 CPU 更稳更快
    if (isIOS()) {
        handLandmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetBuffer: modelBuffer, delegate: 'CPU' },
            runningMode: 'VIDEO',
            numHands: 1,
        });
        return handLandmarker;
    }

    try {
        handLandmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetBuffer: modelBuffer.slice(), delegate: 'GPU' },
            runningMode: 'VIDEO',
            numHands: 1,
        });
    } catch {
        handLandmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetBuffer: modelBuffer, delegate: 'CPU' },
            runningMode: 'VIDEO',
            numHands: 1,
        });
    }

    return handLandmarker;
}

export async function startGestures() {
    if (STATE.gestureActive || starting) return STATE.gestureActive;

    const isWeChat = /MicroMessenger/i.test(navigator.userAgent);

    // 浏览器安全策略检查
    if (!window.isSecureContext && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
        callbacks.onToast('手机摄像头需要 HTTPS 链接才可开启，当前可直接触控玩转 ✨', 3500);
        return false;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
        callbacks.onToast(
            isWeChat
                ? '微信内置浏览器限制了摄像头，点右上角 ··· 在默认浏览器打开即可玩手势 ✨'
                : '当前浏览器不支持摄像头，可直接滑动或点击下方按钮操控',
            4000
        );
        return false;
    }

    starting = true;
    const wrapper = document.getElementById('webcam-wrapper');
    video = document.getElementById('webcam');

    try {
        if (wrapper) wrapper.classList.add('active');
        callbacks.onStatus('正在请求前置摄像头…');

        stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
                facingMode: 'user',
                width: { ideal: 480 },
                height: { ideal: 360 },
                frameRate: { ideal: 24 },
            },
        });

        video.srcObject = stream;
        await video.play();

        await ensureLandmarker();

        STATE.gestureActive = true;
        consecutiveErrors = 0;
        lastVideoTime = -1;
        callbacks.onStateChange(true);
        callbacks.onStatus('手势已开启 · 伸手试试');
        callbacks.onToast('手势识别已开启：✊聚树 · 🖐️星云 · 🤏抓照片');

        predictWebcam();
        return true;
    } catch (err) {
        console.warn('[tree] 启动手势失败', err);
        stopGestures(true);
        const msg = err?.name === 'NotAllowedError'
            ? (isWeChat ? '微信内未放行摄像头，点右上角 ··· 在浏览器打开即可开启手势 ✨' : '未授权摄像头权限，可继续用手指触控体验')
            : '手势模型或摄像头暂不可用，已切换为触控模式';
        callbacks.onToast(msg, 3600);
        return false;
    } finally {
        starting = false;
    }
}

export function stopGestures(silent = false) {
    if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
    }
    if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
    }
    if (video) {
        video.srcObject = null;
    }
    const wrapper = document.getElementById('webcam-wrapper');
    if (wrapper) wrapper.classList.remove('active');

    STATE.gestureActive = false;
    STATE.hand.detected = false;
    callbacks.onStateChange(false);
    if (!silent) callbacks.onToast('已关闭手势摄像头');
}

export async function toggleGestures() {
    if (STATE.gestureActive) {
        stopGestures(false);
        return false;
    }
    return startGestures();
}

function predictWebcam() {
    if (!STATE.gestureActive) return;
    rafId = requestAnimationFrame(predictWebcam);

    if (!handLandmarker || !video || video.readyState < 2) return;
    if (video.currentTime === lastVideoTime) return;
    lastVideoTime = video.currentTime;

    try {
        processGestures(handLandmarker.detectForVideo(video, performance.now()));
    } catch (err) {
        if (++consecutiveErrors === ERROR_LIMIT) {
            console.warn('[tree] 手势识别连续异常', err);
            callbacks.onStatus('手势识别波动 · 可触控操作');
        }
        return;
    }
    consecutiveErrors = 0;
}

function processGestures(result) {
    if (!result.landmarks?.length) {
        STATE.hand.detected = false;
        callbacks.onStatus('请将手掌对准镜头');
        callbacks.onDebug('—');
        return;
    }

    const lm = result.landmarks[0];
    const wrist = lm[0];
    const middleMCP = lm[9];
    const handSize = Math.hypot(middleMCP.x - wrist.x, middleMCP.y - wrist.y);

    if (handSize < CONFIG.gestures.minHandSize) {
        STATE.hand.detected = false;
        return;
    }

    STATE.hand.detected = true;
    STATE.hand.x = -(middleMCP.x - 0.5) * 2;
    STATE.hand.y = (middleMCP.y - 0.5) * 2;

    const tips = [lm[8], lm[12], lm[16], lm[20]];
    const avgTipDist =
        tips.reduce((sum, t) => sum + Math.hypot(t.x - wrist.x, t.y - wrist.y), 0) / tips.length;

    const extensionRatio = avgTipDist / handSize;
    const pinchRatio = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y) / handSize;

    callbacks.onDebug(
        `size ${handSize.toFixed(3)} · ext ${extensionRatio.toFixed(2)} · pinch ${pinchRatio.toFixed(2)}`
    );

    const g = CONFIG.gestures;
    const prevMode = STATE.mode;

    if (extensionRatio < g.fistExtensionRatio) {
        STATE.mode = 'TREE';
        STATE.focusTarget = null;
    } else if (pinchRatio < g.pinchRatio) {
        if (STATE.mode !== 'FOCUS') {
            STATE.mode = 'FOCUS';
            STATE.focusTarget = pickNextPhoto(true);
        }
    } else if (extensionRatio > g.openExtensionRatio) {
        STATE.mode = 'SCATTER';
        STATE.focusTarget = null;
    }

    if (STATE.mode !== prevMode) {
        callbacks.onModeChange(STATE.mode);
    }
    callbacks.onStatus(MODE_LABEL[STATE.mode] ?? STATE.mode);
}
