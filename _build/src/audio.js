/**
 * 圣诞八音盒（Web Audio 合成器）：
 * - 零外链、零版权风险、单文件离线可播；
 * - 还原瑞士金属梳齿八音盒的清脆泛音 + 轻柔立体声回响；
 * - 串联《We Wish You a Merry Christmas》《平安夜 Silent Night》《Jingle Bells》经典旋律循环；
 * - 同时导出 MediaStreamAudioDestinationNode，录屏时自动把八音盒配乐合进 MP4 视频！
 */

const NOTE_FREQ = {
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.00, B5: 987.77,
    C6: 1046.50, D6: 1174.66, E6: 1318.51, F6: 1396.91, G6: 1567.98,
    G3: 196.00, A3: 220.00, B3: 246.94, F3: 174.61, E3: 164.81, D3: 146.83, C3: 130.81,
};

// [旋律音, 伴奏和弦音(可选), 拍数] — 温柔浪漫的八音盒节拍
const SCORE = [
    // --- We Wish You a Merry Christmas ---
    ['D5', 'G3', 1], ['G5', 'B3', 1], ['G5', null, 0.5], ['A5', null, 0.5], ['G5', 'D4', 0.5], ['Fs5', null, 0.5],
    ['E5', 'C4', 1], ['E5', 'E4', 1], ['E5', null, 1],
    ['A5', 'A3', 1], ['A5', null, 0.5], ['B5', null, 0.5], ['A5', 'C4', 0.5], ['G5', null, 0.5],
    ['Fs5', 'D4', 1], ['D5', 'A3', 1], ['D5', null, 1],
    ['B5', 'G3', 1], ['B5', null, 0.5], ['C6', null, 0.5], ['B5', 'D4', 0.5], ['A5', null, 0.5],
    ['G5', 'E4', 1], ['E5', 'B3', 1], ['D5', null, 0.5], ['D5', null, 0.5],
    ['E5', 'C4', 1], ['A5', 'D4', 1], ['Fs5', 'A3', 1],
    ['G5', 'G3', 2.5], [null, 'B3', 0.5],

    // --- Silent Night (平安夜 · 梦幻圆舞曲) ---
    ['G5', 'C4', 1.5], ['A5', 'E4', 0.5], ['G5', 'G4', 1],
    ['E5', 'C4', 2.5], [null, 'G4', 0.5],
    ['G5', 'C4', 1.5], ['A5', 'E4', 0.5], ['G5', 'G4', 1],
    ['E5', 'C4', 2.5], [null, 'G4', 0.5],
    ['D6', 'G3', 2], ['D6', 'B3', 1],
    ['B5', 'D4', 2.5], [null, 'G4', 0.5],
    ['C6', 'C4', 2], ['C6', 'E4', 1],
    ['G5', 'G4', 2.5], [null, 'E4', 0.5],
    ['A5', 'F3', 2], ['A5', 'C4', 1],
    ['C6', 'F4', 1.5], ['B5', null, 0.5], ['A5', 'C4', 1],
    ['G5', 'C4', 1.5], ['A5', 'E4', 0.5], ['G5', 'G4', 1],
    ['E5', 'C4', 2.5], [null, 'G4', 0.5],
    ['D6', 'G3', 2], ['D6', 'B3', 1],
    ['F6', 'D4', 1.5], ['D6', null, 0.5], ['B5', 'G4', 1],
    ['C6', 'C4', 2.5], ['E6', 'G4', 1.5],
    ['C6', 'E4', 1.5], ['G5', 'C4', 0.5], ['E5', 'G3', 1],
    ['G5', 'G3', 1.5], ['F5', 'B3', 0.5], ['D5', 'D4', 1],
    ['C5', 'C4', 3.0],

    // --- Jingle Bells (轻快八音盒叮当段) ---
    ['E5', 'C4', 1], ['E5', 'G4', 1], ['E5', 'E4', 2],
    ['E5', 'C4', 1], ['E5', 'G4', 1], ['E5', 'E4', 2],
    ['E5', 'C4', 1], ['G5', 'E4', 1], ['C5', 'G3', 1.5], ['D5', null, 0.5],
    ['E5', 'C4', 3.5], [null, 'G4', 0.5],
    ['F5', 'F3', 1], ['F5', 'C4', 1], ['F5', 'A4', 1.5], ['F5', null, 0.5],
    ['F5', 'C4', 1], ['E5', 'G4', 1], ['E5', 'E4', 1], ['E5', null, 0.5], ['E5', null, 0.5],
    ['G5', 'G3', 1], ['G5', 'D4', 1], ['F5', 'B3', 1], ['D5', 'G3', 1],
    ['C5', 'C4', 3.5], [null, null, 1.0],
];

const BEAT_SEC = 0.43; // ~140 BPM 八音盒清脆柔和节奏

let ctx = null;
let masterGain = null;
let recordDest = null;
let reverbNode = null;
let playing = false;
let stepIndex = 0;
let nextNoteTime = 0;
let schedulerId = null;
let stateListeners = [];
let autoArmed = false;

export function isMusicPlaying() {
    return playing;
}

export function onMusicStateChange(fn) {
    stateListeners.push(fn);
}

function emitState() {
    stateListeners.forEach((fn) => fn(playing));
}

function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);

    // 轻柔梦幻卷积混响（程序化生成 1.9 秒温暖尾音）
    reverbNode = createWarmReverb(ctx, 1.9, 2.8);
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.34;
    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.78;

    masterGain.connect(dryGain);
    masterGain.connect(reverbNode);
    reverbNode.connect(wetGain);

    dryGain.connect(ctx.destination);
    wetGain.connect(ctx.destination);

    // 供录屏模块抓取音频轨道
    if (typeof ctx.createMediaStreamDestination === 'function') {
        recordDest = ctx.createMediaStreamDestination();
        dryGain.connect(recordDest);
        wetGain.connect(recordDest);
    }

    return ctx;
}

function createWarmReverb(audioCtx, duration, decay) {
    const rate = audioCtx.sampleRate;
    const length = Math.floor(rate * duration);
    const impulse = audioCtx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        for (let i = 0; i < length; i++) {
            const env = Math.pow(1 - i / length, decay);
            data[i] = (Math.random() * 2 - 1) * env * 0.45;
        }
    }
    const convolver = audioCtx.createConvolver();
    convolver.buffer = impulse;
    return convolver;
}

/** 单个八音盒金属梳齿拨弦音色 */
function triggerMusicBoxNote(freq, time, velocity = 0.22, duration = 2.1) {
    if (!ctx || !masterGain || !freq) return;

    const noteGain = ctx.createGain();
    noteGain.gain.setValueAtTime(0.0001, time);
    noteGain.gain.linearRampToValueAtTime(velocity, time + 0.008);
    noteGain.gain.exponentialRampToValueAtTime(velocity * 0.28, time + 0.32);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    noteGain.connect(masterGain);

    // 基频：通透圆润的八音盒主音
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);
    osc1.connect(noteGain);

    // 二倍泛音：增加水晶亮泽感
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, time);
    g2.gain.setValueAtTime(0.18, time);
    g2.gain.exponentialRampToValueAtTime(0.001, time + 0.55);
    osc2.connect(g2);
    g2.connect(noteGain);

    // 金属梳齿轻脆拨击高频泛音（4.02x 非整数倍模拟金属共鸣）
    const osc3 = ctx.createOscillator();
    const g3 = ctx.createGain();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(Math.min(freq * 4.02, 7600), time);
    g3.gain.setValueAtTime(0.065, time);
    g3.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);
    osc3.connect(g3);
    g3.connect(noteGain);

    osc1.start(time);
    osc2.start(time);
    osc3.start(time);

    osc1.stop(time + duration + 0.05);
    osc2.stop(time + 0.65);
    osc3.stop(time + 0.16);
}

function scheduleAhead() {
    if (!playing || !ctx) return;
    while (nextNoteTime < ctx.currentTime + 0.28) {
        const [melody, bass, beats] = SCORE[stepIndex];
        if (melody && NOTE_FREQ[melody]) {
            triggerMusicBoxNote(NOTE_FREQ[melody], nextNoteTime, 0.22, 2.2);
        }
        if (bass && NOTE_FREQ[bass]) {
            triggerMusicBoxNote(NOTE_FREQ[bass], nextNoteTime + 0.012, 0.11, 2.5);
        }
        nextNoteTime += beats * BEAT_SEC;
        stepIndex = (stepIndex + 1) % SCORE.length;
    }
}

export async function startMusic() {
    const audioCtx = ensureContext();
    if (!audioCtx) return false;
    try {
        if (audioCtx.state === 'suspended') {
            await audioCtx.resume();
        }
    } catch {
        return false;
    }

    if (playing) return true;
    playing = true;

    const now = audioCtx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(Math.max(masterGain.gain.value, 0.0001), now);
    masterGain.gain.linearRampToValueAtTime(0.75, now + 0.55);

    nextNoteTime = now + 0.06;
    scheduleAhead();
    schedulerId = setInterval(scheduleAhead, 90);
    emitState();
    return true;
}

export function stopMusic() {
    if (!playing) return;
    playing = false;
    if (schedulerId) {
        clearInterval(schedulerId);
        schedulerId = null;
    }
    if (ctx && masterGain) {
        const now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(masterGain.gain.value, now);
        masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.28);
    }
    emitState();
}

export async function toggleMusic() {
    if (playing) {
        stopMusic();
        return false;
    }
    return startMusic();
}

/** 首次任意点击页面时自动唤醒圣诞八音盒（遵守 iOS Safari 音频策略，用户手动静音后不再强开） */
export function armAutoMusicOnce() {
    if (autoArmed) return;
    autoArmed = true;

    const unlock = (e) => {
        if (e.target && typeof e.target.closest === 'function' && e.target.closest('#btn-music')) {
            window.removeEventListener('pointerdown', unlock, true);
            window.removeEventListener('keydown', unlock, true);
            return;
        }
        window.removeEventListener('pointerdown', unlock, true);
        window.removeEventListener('keydown', unlock, true);
        if (!playing) startMusic();
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
}

/** 供录屏模块获取当前正在播放的八音盒音频轨 */
export function getMusicAudioTracks() {
    if (!playing || !recordDest) return [];
    return recordDest.stream.getAudioTracks();
}

/** 交互魔法晶闪琶音（拆火漆信封 / 启阅邀约 / 唤醒点亮圣诞树 / 切换皮肤 / 抓拍照片） */
export function playMagicChime(kind = 'sparkle') {
    const audioCtx = ensureContext();
    if (!audioCtx || audioCtx.state === 'suspended') return;
    const now = audioCtx.currentTime;

    if (kind === 'seal') {
        // 清脆火漆开启轻响 + 柔和金色竖琴滑音
        const notes = [587.33, 739.99, 880.00, 1174.66, 1479.98];
        notes.forEach((f, idx) => triggerMusicBoxNote(f, now + idx * 0.055, 0.24, 1.8));
        return;
    }

    if (kind === 'ignite') {
        // 盛大星尘聚树觉醒和弦（从低音温暖升腾至高音钻闪）
        const notes = [392.00, 493.88, 587.33, 783.99, 987.77, 1174.66, 1567.98, 2093.00];
        notes.forEach((f, idx) => triggerMusicBoxNote(f, now + idx * 0.052, 0.26, 2.2));
        return;
    }

    const notes = kind === 'wish'
        ? [783.99, 1046.50, 1318.51, 1567.98, 2093.00]
        : kind === 'photo'
            ? [1318.51, 1975.53]
            : [1046.50, 1318.51, 1567.98, 1975.53];

    notes.forEach((f, idx) => {
        triggerMusicBoxNote(f, now + idx * 0.048, 0.24, 1.4);
    });
}
