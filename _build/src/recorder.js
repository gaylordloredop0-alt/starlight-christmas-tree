/**
 * 纯净高清画布录屏模块：
 * - 只录制 3D 圣诞树 + 飘雪 + 照片 + 顶部奢华标题，自动屏蔽所有按钮/弹窗/摄像头小窗；
 * - 优先输出 MP4（小红书/抖音/iPhone 相册直传免转码），不支持时自动回退 WebM；
 * - 强制偶数像素分辨率（兼容 H.264 编码器）并限制最长 60 秒防爆内存。
 */
import { isTouchDevice } from './config.js';
import { renderer } from './scene.js';
import { drawOverlay } from './capture.js';
import { getMusicAudioTracks } from './audio.js';

const MAX_DURATION_SEC = 60;
const MAX_LONG_EDGE = 1280;

const MIME_CANDIDATES = [
    { mime: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4', label: 'MP4' },
    { mime: 'video/mp4;codecs=avc1',        ext: 'mp4', label: 'MP4' },
    { mime: 'video/mp4',                    ext: 'mp4', label: 'MP4' },
    { mime: 'video/webm;codecs=vp9',        ext: 'webm', label: 'WebM' },
    { mime: 'video/webm;codecs=vp8',        ext: 'webm', label: 'WebM' },
    { mime: 'video/webm',                   ext: 'webm', label: 'WebM' },
];

let recording = false;
let includeWebcamInRec = false;
let recCanvas = null;
let recCtx = null;
let mediaRecorder = null;
let chunks = [];
let startTime = 0;
let timerId = null;
let activeFormat = null;
let hooks = { onTick: () => {}, onStop: () => {}, onToast: () => {} };

export function isRecording() {
    return recording;
}

function pickSupportedFormat() {
    if (typeof MediaRecorder === 'undefined') return null;
    if (typeof MediaRecorder.isTypeSupported !== 'function') {
        return { mime: '', ext: 'webm', label: 'WebM' };
    }
    for (const item of MIME_CANDIDATES) {
        try {
            if (MediaRecorder.isTypeSupported(item.mime)) return item;
        } catch {
            // 某些旧浏览器会对特定 codec 字符串抛异常
        }
    }
    return { mime: '', ext: 'webm', label: 'WebM' };
}

function makeEven(n) {
    const v = Math.max(2, Math.round(n));
    return v % 2 === 0 ? v : v - 1;
}

function setupRecCanvas() {
    const gl = renderer.domElement;
    let w = gl.width || window.innerWidth;
    let h = gl.height || window.innerHeight;

    const longEdge = Math.max(w, h);
    if (longEdge > MAX_LONG_EDGE) {
        const ratio = MAX_LONG_EDGE / longEdge;
        w *= ratio;
        h *= ratio;
    }

    if (!recCanvas) {
        recCanvas = document.createElement('canvas');
        recCtx = recCanvas.getContext('2d', { alpha: false });
    }
    recCanvas.width = makeEven(w);
    recCanvas.height = makeEven(h);
}

export function pushRecordingFrame() {
    if (!recording || !recCtx || !recCanvas) return;
    const gl = renderer.domElement;
    recCtx.drawImage(gl, 0, 0, recCanvas.width, recCanvas.height);
    drawOverlay(recCtx, recCanvas.width, recCanvas.height);
    if (includeWebcamInRec) {
        drawWebcamPiP(recCtx, recCanvas.width, recCanvas.height);
    }
}

/** 将前置摄像头实时画面以「圆角香槟金框 + 镜像居中裁切 + 手势状态条」画中画合成进视频 */
function drawWebcamPiP(ctx, cw, ch) {
    const video = document.getElementById('webcam');
    if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;

    const isPortrait = ch >= cw;
    const pad = Math.round(Math.min(cw, ch) * 0.042);
    const pipW = Math.round(isPortrait ? cw * 0.28 : cw * 0.21);
    const pipH = Math.round(isPortrait ? pipW * 1.28 : pipW * 0.75);
    const radius = Math.round(pipW * 0.11);

    // 竖屏放右下角空旷星空处（视频里没有底部按钮栏，绝不挡树/照片/标题），横屏放左下角
    const x = isPortrait ? (cw - pipW - pad) : pad;
    const y = ch - pipH - Math.round(pad * 1.55);

    ctx.save();

    // 柔和外阴影
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = Math.round(pipW * 0.14);
    ctx.shadowOffsetY = Math.round(pipW * 0.04);

    // 圆角路径
    roundRectPath(ctx, x, y, pipW, pipH, radius);
    ctx.fillStyle = '#050a14';
    ctx.fill();

    // 裁切后绘制镜像 object-fit: cover 视频帧
    ctx.shadowColor = 'transparent';
    ctx.save();
    roundRectPath(ctx, x, y, pipW, pipH, radius);
    ctx.clip();

    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const videoAspect = vw / vh;
    const boxAspect = pipW / pipH;

    let sx = 0, sy = 0, sw = vw, sh = vh;
    if (videoAspect > boxAspect) {
        sw = vh * boxAspect;
        sx = (vw - sw) / 2;
    } else {
        sh = vw / boxAspect;
        sy = (vh - sh) / 2;
    }

    // 水平镜像，与用户照镜子直觉一致
    ctx.translate(x + pipW, y);
    ctx.scale(-1, 1);
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, pipW, pipH);
    ctx.restore();

    // 底部手势状态半透明标签
    const statusText = document.getElementById('status-info')?.textContent?.trim();
    if (statusText) {
        const barH = Math.round(pipH * 0.17);
        const barPad = Math.round(pipW * 0.05);
        ctx.save();
        roundRectPath(ctx, x + barPad, y + pipH - barH - barPad, pipW - barPad * 2, barH, Math.round(barH * 0.35));
        ctx.fillStyle = 'rgba(5, 13, 26, 0.72)';
        ctx.fill();
        ctx.fillStyle = '#fceea7';
        ctx.font = `500 ${Math.max(10, Math.round(barH * 0.56))}px "PingFang SC", -apple-system, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(statusText.slice(0, 12), x + pipW / 2, y + pipH - barH / 2 - barPad);
        ctx.restore();
    }

    // 香槟金边框
    roundRectPath(ctx, x, y, pipW, pipH, radius);
    ctx.strokeStyle = 'rgba(246, 211, 101, 0.85)';
    ctx.lineWidth = Math.max(1.5, Math.round(pipW * 0.014));
    ctx.stroke();

    ctx.restore();
}

function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
}

export function startRecording(callbacks = {}) {
    if (recording) return true;
    includeWebcamInRec = Boolean(callbacks.includeWebcam);
    hooks = { onTick: () => {}, onStop: () => {}, onToast: () => {}, ...callbacks };

    const format = pickSupportedFormat();
    if (!format) {
        hooks.onToast('当前内置浏览器不支持网页录屏，建议点右上角在系统浏览器打开或用系统录屏配合「纯净」模式 ✨', 4200);
        return false;
    }

    setupRecCanvas();
    if (typeof recCanvas.captureStream !== 'function') {
        hooks.onToast('当前浏览器不支持画布录屏，建议开启「纯净」模式配合系统录屏 ✨', 3800);
        return false;
    }

    try {
        // 先绘制首帧，防止开头出现 1 帧黑屏
        recording = true;
        pushRecordingFrame();

        const fps = isTouchDevice() ? 30 : 30;
        const videoStream = recCanvas.captureStream(fps);
        const audioTracks = getMusicAudioTracks();
        const combinedTracks = [...videoStream.getVideoTracks(), ...audioTracks];
        const stream = new MediaStream(combinedTracks);

        const options = { videoBitsPerSecond: 4_500_000 };
        if (format.mime) {
            // 若带音频轨且仅指定了纯视频 codec，让浏览器使用通用容器 MIME 以自动兼容音频封装
            const candidate = audioTracks.length && /;codecs=/i.test(format.mime)
                ? (format.ext === 'mp4' ? 'video/mp4' : 'video/webm')
                : format.mime;
            if (typeof MediaRecorder.isTypeSupported !== 'function' || MediaRecorder.isTypeSupported(candidate)) {
                options.mimeType = candidate;
            }
        }

        mediaRecorder = new MediaRecorder(stream, options);
        activeFormat = format;
        chunks = [];

        mediaRecorder.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) chunks.push(e.data);
        };

        mediaRecorder.onstop = () => {
            const elapsedSec = Math.max(1, Math.round((performance.now() - startTime) / 1000));
            const mimeType = mediaRecorder?.mimeType || format.mime || 'video/webm';
            const ext = /mp4/i.test(mimeType) ? 'mp4' : 'webm';
            const label = ext.toUpperCase();
            const blob = new Blob(chunks, { type: mimeType });
            const withCam = includeWebcamInRec;

            cleanupState();
            videoStream.getTracks().forEach((t) => t.stop());

            if (blob.size < 1024) {
                hooks.onToast('录制时间过短，请多录几秒再停止');
                hooks.onStop(null);
                return;
            }
            hooks.onStop({ blob, ext, label, durationSec: elapsedSec, mimeType, includeWebcam: withCam });
        };

        mediaRecorder.onerror = (err) => {
            console.warn('[tree] 录屏出错', err);
            cleanupState();
            videoStream.getTracks().forEach((t) => t.stop());
            hooks.onToast('录屏编码中断，建议切换至系统浏览器再试');
            hooks.onStop(null);
        };

        startTime = performance.now();
        mediaRecorder.start(250);
        hooks.onTick(0);

        timerId = setInterval(() => {
            const sec = Math.floor((performance.now() - startTime) / 1000);
            hooks.onTick(sec);
            if (sec >= MAX_DURATION_SEC) {
                hooks.onToast(`已达到 ${MAX_DURATION_SEC} 秒单次录制上限，自动保存 ✨`);
                stopRecording();
            }
        }, 300);

        hooks.onToast(
            includeWebcamInRec
                ? '开始录屏（含手势画中画，按钮不会录进去），再次点击停止 🎬'
                : '开始纯净录屏（不含摄像头与按钮），再次点击停止 🎬',
            2600
        );
        return true;
    } catch (err) {
        console.warn('[tree] 无法启动录屏', err);
        cleanupState();
        hooks.onToast('当前浏览器暂不支持此录屏格式，可用「纯净」模式配合手机自带录屏 ✨', 3800);
        return false;
    }
}

export function stopRecording() {
    if (!recording || !mediaRecorder) return;
    if (mediaRecorder.state !== 'inactive') {
        try {
            mediaRecorder.stop();
        } catch {
            cleanupState();
            hooks.onStop(null);
        }
    }
}

function cleanupState() {
    recording = false;
    includeWebcamInRec = false;
    if (timerId) {
        clearInterval(timerId);
        timerId = null;
    }
}

export function formatTime(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
}

/** 手机端优先调用系统分享面板（可直接“存储视频”到相册或发微信/小红书），桌面端直接下载 */
export async function saveRecordedVideo(blob, ext, mimeType) {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const filename = `christmas-tree-${stamp}.${ext}`;

    if (isTouchDevice() && typeof navigator.share === 'function' && typeof File !== 'undefined') {
        try {
            const file = new File([blob], filename, { type: mimeType || blob.type });
            if (!navigator.canShare || navigator.canShare({ files: [file] })) {
                await navigator.share({
                    files: [file],
                    title: '3D 粒子圣诞树',
                });
                return 'shared';
            }
        } catch (err) {
            if (err?.name === 'AbortError') return 'cancelled';
            // 分享不可用时回退到直接下载
        }
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
    return 'downloaded';
}
