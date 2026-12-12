/**
 * 多界面高奢交互层：
 * - 界面 1：星光入口大厅 / 专属圣诞礼盒开箱封签（screen-lobby）
 * - 界面 2：3D 圣诞树主界面（聚树 / 炸星云 / 抽回忆 / 放烟花 / 手势 / 录屏 / 海报）
 * - 界面 3：幻境换装馆（皇家翠金 / 极光冰雪 / 玫瑰粉金 / 星河幻夜 + 星光/雪景调节）
 * - 界面 4：3D 星环回忆馆（照片自动环绕成 3D 星空画廊巡览 + 上传管理）
 * - 界面 5：许愿流星 & 定制送礼礼盒链接生成器
 */
import * as THREE from 'three';
import { CONFIG, STATE, THEMES, THEME_ORDER, getActiveTheme } from './config.js';
import { camera, renderer } from './scene.js';
import {
    photoMeshGroup,
    handleImageUpload,
    loadFilesAsPhotos,
    pickNextPhoto,
    pickPrevPhoto,
    getPhotoIndexInfo,
    onPhotoCountChange,
} from './photos.js';
import {
    configureGestures,
    startGestures,
    toggleGestures,
} from './gestures.js';
import { renderPosterDataUrl, triggerDesktopDownload } from './capture.js';
import {
    isRecording,
    startRecording,
    stopRecording,
    formatTime,
    saveRecordedVideo,
} from './recorder.js';
import {
    startMusic,
    toggleMusic,
    onMusicStateChange,
    armAutoMusicOnce,
    playMagicChime,
} from './audio.js';
import { isDemoMode } from './demo.js';

let actions = {
    switchTheme: () => {},
    triggerSparkleBurst: () => {},
    launchWishStar: () => {},
};

let toastEl = null;
let toastTimer = null;
let statusEl = null;
let debugEl = null;
let lobbyEl = null;
let uiLayerEl = null;
let onboardingEl = null;
let posterModalEl = null;
let posterImgEl = null;
let titleModalEl = null;
let titleInputEl = null;
let titleHeadingEl = null;
let gestureBtnEl = null;
let musicBtnEl = null;
let recordBtnEl = null;
let recPillEl = null;
let recPillTimeEl = null;
let recordModalEl = null;
let videoModalEl = null;
let videoPreviewEl = null;
let videoMetaEl = null;
let currentPosterUrl = '';
let currentVideoData = null;
let currentVideoUrl = '';

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();

export function initUI(injectedActions = {}) {
    actions = { ...actions, ...injectedActions };

    toastEl = document.getElementById('toast');
    statusEl = document.getElementById('status-info');
    debugEl = document.getElementById('debug-info');
    lobbyEl = document.getElementById('screen-lobby');
    uiLayerEl = document.getElementById('ui-layer');
    onboardingEl = document.getElementById('onboarding');
    posterModalEl = document.getElementById('poster-modal');
    posterImgEl = document.getElementById('poster-preview');
    titleModalEl = document.getElementById('title-modal');
    titleInputEl = document.getElementById('title-input');
    titleHeadingEl = document.getElementById('tree-title');
    gestureBtnEl = document.getElementById('btn-gesture');
    musicBtnEl = document.getElementById('btn-music');
    recordBtnEl = document.getElementById('btn-record');
    recPillEl = document.getElementById('rec-pill');
    recPillTimeEl = document.getElementById('rec-pill-time');
    recordModalEl = document.getElementById('record-modal');
    videoModalEl = document.getElementById('video-modal');
    videoPreviewEl = document.getElementById('video-preview');
    videoMetaEl = document.getElementById('video-meta');

    applyTitle(STATE.title);
    buildThemeCards();
    renderWishWall();
    setupLobbyAndGiftCard();
    setupNavigationTabs();
    setupThemeTweaks();
    setupGalleryControls();
    setupWishAndGiftStudio();

    // 手势回调绑定
    configureGestures({
        onStatus: (text) => { if (statusEl) statusEl.textContent = text; },
        onDebug: (text) => { if (debugEl) debugEl.textContent = text; },
        onStateChange: (active) => {
            if (!gestureBtnEl) return;
            gestureBtnEl.classList.toggle('is-active', active);
            gestureBtnEl.querySelector('.btn-label').textContent = active ? '关手势' : '手势';
        },
        onModeChange: () => syncModeButtons(),
        onToast: (msg) => showToast(msg),
    });

    // 主界面形态切换 + 烟花
    document.getElementById('mode-tree').addEventListener('click', () => setMode('TREE'));
    document.getElementById('mode-scatter').addEventListener('click', () => setMode('SCATTER'));
    document.getElementById('mode-focus').addEventListener('click', () => {
        const next = pickNextPhoto(false);
        if (!next) {
            showToast('先上传几张照片再抽取吧 ✨');
            return;
        }
        STATE.focusTarget = next;
        setMode('FOCUS');
        playMagicChime('photo');
    });
    document.getElementById('btn-fireworks').addEventListener('click', () => {
        actions.triggerSparkleBurst(0, 7.2, 0, 105);
        playMagicChime('wish');
        showToast('星光烟花已为你绽放 🎇', 1800);
    });

    // 照片上传（主面板 & 回忆馆共用）
    document.getElementById('file-input').addEventListener('change', (e) => {
        handleImageUpload(e, showToast);
    });
    document.getElementById('file-input-gallery')?.addEventListener('change', (e) => {
        handleImageUpload(e, showToast);
    });

    onPhotoCountChange((count, isUser) => {
        const badge = document.getElementById('photo-badge');
        if (badge) {
            if (isUser && count > 0) {
                badge.textContent = String(count);
                badge.hidden = false;
            } else {
                badge.hidden = true;
            }
        }
        const counter = document.getElementById('gallery-counter');
        if (counter) {
            counter.textContent = isUser ? `已挂 ${count} 张专属照片` : `内置 ${count} 张烫金卡片`;
        }
    });

    // 手势开关
    gestureBtnEl.addEventListener('click', () => toggleGestures());

    // 录屏模式弹窗与控制
    recordBtnEl.addEventListener('click', onToggleRecord);
    document.getElementById('rec-opt-clean').addEventListener('click', () => {
        closeRecordModal();
        beginRecordingWithMode(false);
    });
    document.getElementById('rec-opt-cam').addEventListener('click', async () => {
        closeRecordModal();
        if (!STATE.gestureActive) {
            const ok = await startGestures();
            if (!ok) {
                showToast('摄像头未开启，已无法录制手势画中画；可改选「纯净录屏」✨', 3600);
                return;
            }
        }
        beginRecordingWithMode(true);
    });
    document.getElementById('rec-opt-cancel').addEventListener('click', closeRecordModal);
    recordModalEl.addEventListener('click', (e) => {
        if (e.target === recordModalEl) closeRecordModal();
    });
    recPillEl.addEventListener('click', () => {
        if (isRecording()) stopRecording();
    });
    document.getElementById('video-save').addEventListener('click', onSaveVideo);
    document.getElementById('video-close').addEventListener('click', closeVideoModal);
    videoModalEl.addEventListener('click', (e) => {
        if (e.target === videoModalEl) closeVideoModal();
    });

    // 海报保存
    document.getElementById('btn-save').addEventListener('click', onOpenPoster);
    document.getElementById('poster-download').addEventListener('click', () => {
        if (currentPosterUrl) {
            triggerDesktopDownload(currentPosterUrl);
            showToast('已触发海报下载 📸');
        }
    });
    document.getElementById('poster-close').addEventListener('click', closePosterModal);
    posterModalEl.addEventListener('click', (e) => {
        if (e.target === posterModalEl) closePosterModal();
    });

    // 纯净录屏模式
    document.getElementById('btn-pure').addEventListener('click', () => togglePureMode(true));
    document.getElementById('btn-restore-ui').addEventListener('click', () => togglePureMode(false));

    // 返回星光大厅
    document.getElementById('btn-lobby').addEventListener('click', () => {
        setScreen('lobby');
    });

    // 圣诞八音盒开关
    onMusicStateChange((isPlaying) => {
        if (!musicBtnEl) return;
        musicBtnEl.classList.toggle('is-playing', isPlaying);
        musicBtnEl.textContent = isPlaying ? '🎵' : '🔇';
        musicBtnEl.title = isPlaying ? '关闭圣诞八音盒配乐' : '开启圣诞八音盒配乐';
    });
    musicBtnEl?.addEventListener('click', async (e) => {
        e.stopPropagation();
        const playing = await toggleMusic();
        showToast(playing ? '已开启圣诞八音盒配乐 🎵' : '已静音配乐 🔇', 1800);
    });
    armAutoMusicOnce();

    // 玩法说明
    document.getElementById('btn-help').addEventListener('click', () => toggleOnboarding(true));
    document.getElementById('onboarding-touch').addEventListener('click', () => {
        toggleOnboarding(false);
        startMusic();
    });
    document.getElementById('onboarding-gesture').addEventListener('click', async () => {
        toggleOnboarding(false);
        startMusic();
        await startGestures();
    });

    // 自定义标题编辑
    titleHeadingEl.addEventListener('click', openTitleModal);
    document.getElementById('title-save').addEventListener('click', saveTitleFromModal);
    document.getElementById('title-cancel').addEventListener('click', closeTitleModal);
    titleModalEl.addEventListener('click', (e) => {
        if (e.target === titleModalEl) closeTitleModal();
    });
    document.querySelectorAll('.preset-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
            titleInputEl.value = chip.dataset.title || '';
        });
    });

    setupDragAndDrop();
    setupCanvasTapInteractions();
    window.addEventListener('keydown', onKeyDown);

    syncModeButtons();
    setScreen(isDemoMode() ? 'tree' : STATE.screen);
}

/* ---------- 三级仪式感开场系统（火漆信封 → 烫金邀约 → 星尘觉醒） ---------- */

const STEP_LABELS = {
    1: '01 / 03 · 拆封冬日来信',
    2: '02 / 03 · 启阅邀约 · 择色奇境',
    3: '03 / 03 · 轻触点亮树顶星',
};

let ceremonyBusy = false;

function syncCeremonyRecipientText() {
    const to = STATE.gift.active && STATE.gift.to ? STATE.gift.to : '亲爱的你';
    const from = STATE.gift.active && STATE.gift.from ? STATE.gift.from : 'Grand Luxury Tree · 3D';
    const msg = STATE.gift.active && STATE.gift.msg
        ? STATE.gift.msg
        : '在这场漫天星雪里，为你封存了一棵会发光的 3D 圣诞树。\n请先挑选一种心仪的冬日奇境色调，准备唤醒它吧。';

    const envTitle = document.getElementById('env-recipient-title');
    if (envTitle) envTitle.textContent = `致 · ${to}`;
    const letterTo = document.getElementById('letter-to-text');
    if (letterTo) letterTo.textContent = `${to}：`;
    const letterMsg = document.getElementById('letter-msg-text');
    if (letterMsg) letterMsg.innerHTML = msg.replace(/\n/g, '<br>');
    const letterFrom = document.getElementById('letter-from-text');
    if (letterFrom) letterFrom.textContent = `— ${from}`;
}

function buildLetterThemeRow() {
    const row = document.getElementById('letter-theme-row');
    if (!row) return;
    row.innerHTML = '';

    THEME_ORDER.forEach((id) => {
        const th = THEMES[id];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'letter-theme-pill';
        btn.dataset.letterTheme = id;
        btn.innerHTML = `
            <span class="letter-theme-dot" style="background:${th.swatch}"></span>
            <span>${th.name}</span>
        `;
        btn.addEventListener('click', () => {
            actions.switchTheme(id, true);
            playMagicChime('sparkle');
        });
        row.appendChild(btn);
    });
}

function spawnSealSparks() {
    const holder = document.getElementById('seal-sparks');
    if (!holder) return;
    holder.innerHTML = '';
    for (let i = 0; i < 18; i++) {
        const dot = document.createElement('span');
        dot.className = 'seal-spark-dot';
        const angle = (i / 18) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
        const dist = 54 + Math.random() * 88;
        dot.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
        dot.style.setProperty('--ty', `${Math.sin(angle) * dist}px`);
        holder.appendChild(dot);
    }
}

export function showCeremonyStage(stageNum) {
    STATE.ceremonyStage = stageNum;
    ceremonyBusy = false;

    const s1 = document.getElementById('stage-envelope');
    const s2 = document.getElementById('stage-letter');
    const s3 = document.getElementById('stage-ignite');
    if (s1) {
        s1.hidden = stageNum !== 1;
        s1.style.opacity = '';
        s1.style.transform = '';
    }
    if (s2) {
        s2.hidden = stageNum !== 2;
        s2.style.opacity = '';
        s2.style.transform = '';
    }
    if (s3) {
        s3.hidden = stageNum !== 3;
        s3.style.opacity = '';
        s3.style.transform = '';
    }

    // 复位信封和点亮徽章样式，方便重看开场
    const envScene = document.getElementById('envelope-trigger');
    const flap = document.getElementById('env-flap-hinge');
    const slip = document.getElementById('env-letter-slip');
    const seal = document.getElementById('wax-seal');
    const innerLight = document.getElementById('env-inner-light');
    const medallion = document.getElementById('btn-ignite-tree');

    envScene?.classList.remove('is-opening');
    if (flap) { flap.style.transform = ''; flap.style.zIndex = ''; flap.style.transition = ''; }
    if (slip) { slip.style.transform = ''; slip.style.zIndex = ''; slip.style.transition = ''; }
    if (seal) { seal.style.transform = ''; seal.style.opacity = ''; seal.style.transition = ''; }
    if (innerLight) { innerLight.style.opacity = ''; innerLight.style.transition = ''; }
    medallion?.classList.remove('is-igniting');

    // 更新顶部三级步骤进度点
    document.querySelectorAll('.step-dot').forEach((dot) => {
        const n = Number(dot.dataset.step);
        dot.classList.toggle('is-active', n === stageNum);
        dot.classList.toggle('is-done', n < stageNum);
    });
    const cap = document.getElementById('ceremony-step-label');
    if (cap && STEP_LABELS[stageNum]) cap.textContent = STEP_LABELS[stageNum];

    // 1~3 级未点亮前保持星尘散开的漫天星河态，吊足期待感！
    if (stageNum >= 1) {
        STATE.mode = 'SCATTER';
        STATE.focusTarget = null;
        if (lobbyEl) {
            lobbyEl.hidden = false;
            lobbyEl.classList.remove('is-fading');
        }
        if (uiLayerEl) uiLayerEl.hidden = true;
    }
}

/** 供 60fps 离线视频渲染器逐帧精确驱动真实 DOM 信封/邀约/点亮动效（完全不依赖 wall-clock CSS transition） */
export function driveCeremonyFrame(spec = {}) {
    const { stage = 0, openProgress = 0, igniteProgress = 0, fade = 1 } = spec;
    const s1 = document.getElementById('stage-envelope');
    const s2 = document.getElementById('stage-letter');
    const s3 = document.getElementById('stage-ignite');
    const skipBtn = document.getElementById('btn-skip-ceremony');
    if (skipBtn) skipBtn.style.display = 'none';

    if (stage === 0) {
        if (lobbyEl) lobbyEl.hidden = true;
        return;
    }

    if (lobbyEl) {
        lobbyEl.hidden = false;
        lobbyEl.classList.remove('is-fading');
        lobbyEl.style.opacity = String(Math.max(0, Math.min(1, fade)));
    }
    if (uiLayerEl) uiLayerEl.hidden = true;

    if (s1) s1.hidden = stage !== 1;
    if (s2) s2.hidden = stage !== 2;
    if (s3) s3.hidden = stage !== 3;

    document.querySelectorAll('.step-dot').forEach((dot) => {
        const n = Number(dot.dataset.step);
        dot.classList.toggle('is-active', n === stage);
        dot.classList.toggle('is-done', n < stage);
    });
    const cap = document.getElementById('ceremony-step-label');
    if (cap && STEP_LABELS[stage]) cap.textContent = STEP_LABELS[stage];

    if (stage === 1) {
        const p = Math.max(0, Math.min(1, openProgress));
        const flap = document.getElementById('env-flap-hinge');
        const slip = document.getElementById('env-letter-slip');
        const seal = document.getElementById('wax-seal');
        const innerLight = document.getElementById('env-inner-light');
        const sceneEl = document.getElementById('envelope-trigger');

        if (sceneEl) {
            sceneEl.style.animation = 'none';
            const bob = p < 0.05 ? Math.sin(performance.now() * 0.0025) * 8 : 0;
            sceneEl.style.transform = `translateY(${bob.toFixed(2)}px)`;
        }

        // 0.00 ~ 0.28: 火漆印章发光碎裂消失
        const sealP = Math.min(1, p / 0.28);
        if (seal) {
            seal.style.transition = 'none';
            seal.style.animation = 'none';
            seal.style.opacity = String(Math.max(0, 1 - sealP));
            seal.style.transform = `translate(-50%, -50%) translateZ(26px) scale(${(1 + sealP * 0.55).toFixed(3)})`;
        }

        // 0.14 ~ 0.72: 3D 三角信封盖缓慢翻开 0deg -> 176deg（翻过 90° 后移到信笺后方）
        const flapP = Math.max(0, Math.min(1, (p - 0.14) / 0.58));
        const easeFlap = flapP < 0.5 ? 2 * flapP * flapP : 1 - Math.pow(-2 * flapP + 2, 2) / 2;
        if (flap) {
            flap.style.transition = 'none';
            const zFlap = easeFlap > 0.5 ? -12 : 20;
            flap.style.transform = `translateZ(${zFlap}px) rotateX(${(easeFlap * 176).toFixed(2)}deg)`;
            flap.style.zIndex = easeFlap > 0.5 ? '1' : '6';
        }

        // 0.40 ~ 0.96: 烫金信笺从信封口袋缓缓向上抽出（始终位于翻盖前、前袋后！）
        const slipP = Math.max(0, Math.min(1, (p - 0.40) / 0.56));
        const easeSlip = 1 - Math.pow(1 - slipP, 3);
        if (slip) {
            slip.style.transition = 'none';
            slip.style.transform = `translateY(${(-easeSlip * 60).toFixed(2)}%) translateZ(6px) scale(${(1 + easeSlip * 0.05).toFixed(3)})`;
            slip.style.zIndex = '3';
        }
        if (innerLight) {
            innerLight.style.transition = 'none';
            innerLight.style.opacity = String(Math.min(1, flapP * 1.35));
        }
    } else if (stage === 2 && s2) {
        s2.style.opacity = String(Math.max(0, Math.min(1, fade)));
        const card = document.getElementById('letter-card');
        if (card) {
            card.style.animation = 'none';
            card.style.transform = `translateY(${((1 - fade) * 28).toFixed(1)}px) scale(${(0.95 + fade * 0.05).toFixed(3)})`;
        }
    } else if (stage === 3 && s3) {
        const ip = Math.max(0, Math.min(1, igniteProgress));
        const medallion = document.getElementById('btn-ignite-tree');
        if (medallion) {
            medallion.style.transition = 'none';
            medallion.style.transform = `scale(${(1 + ip * 0.95).toFixed(3)})`;
            medallion.style.opacity = String(Math.max(0, 1 - ip * 1.2));
        }
        s3.style.opacity = String(Math.max(0, Math.min(1, (1 - ip) * fade)));
    }
}

function setupLobbyAndGiftCard() {
    syncCeremonyRecipientText();
    buildLetterThemeRow();

    const envTrigger = document.getElementById('envelope-trigger');
    const openEnvelopeFlow = () => {
        if (ceremonyBusy || STATE.ceremonyStage !== 1) return;
        ceremonyBusy = true;

        startMusic();
        playMagicChime('seal');
        spawnSealSparks();
        envTrigger?.classList.add('is-opening');

        const promptEl = document.getElementById('env-prompt');
        if (promptEl) promptEl.innerHTML = '<span>✨ 正在为你缓缓展开冬日来信…</span>';

        // 1.75 秒优雅等待：让观众完整欣赏火漆碎金 → 翻盖 3D 缓慢打开 → 信笺滑出！
        setTimeout(() => {
            const s1 = document.getElementById('stage-envelope');
            if (s1) {
                s1.style.opacity = '0';
                s1.style.transform = 'scale(0.94) translateY(-16px)';
            }
            setTimeout(() => {
                if (promptEl) {
                    promptEl.innerHTML = '<span class="prompt-pulse-dot"></span><span>轻触火漆印章 · 缓缓拆开冬日来信</span>';
                }
                showCeremonyStage(2);
                actions.triggerSparkleBurst(0, 3.0, 0, 48);
            }, 420);
        }, 1680);
    };

    envTrigger?.addEventListener('click', openEnvelopeFlow);
    envTrigger?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openEnvelopeFlow();
        }
    });

    // 二级界面 → 三级界面（星尘觉醒）
    document.getElementById('btn-to-ignite')?.addEventListener('click', () => {
        if (ceremonyBusy) return;
        ceremonyBusy = true;
        playMagicChime('sparkle');
        const s2 = document.getElementById('stage-letter');
        if (s2) {
            s2.style.opacity = '0';
            s2.style.transform = 'scale(1.04) translateY(-14px)';
        }
        setTimeout(() => {
            showCeremonyStage(3);
            actions.triggerSparkleBurst(0, 1.5, 0, 56);
        }, 420);
    });

    // 重看信封
    document.getElementById('btn-replay-env')?.addEventListener('click', () => {
        showCeremonyStage(1);
    });

    // 二级界面快捷直达子界面
    document.querySelectorAll('[data-quick-enter]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const target = btn.dataset.quickEnter || 'tree';
            startMusic();
            STATE.ceremonyStage = 0;
            setScreen(target);
            actions.triggerSparkleBurst(0, 6.5, 0, 90);
            playMagicChime('ignite');
        });
    });

    // 三级界面：轻触点亮树顶星 → 发射双流星 + 烟花爆发 + 三千星尘聚合成 3D 圣诞树！
    document.getElementById('btn-ignite-tree')?.addEventListener('click', () => {
        if (ceremonyBusy) return;
        ceremonyBusy = true;

        startMusic();
        playMagicChime('ignite');
        document.getElementById('btn-ignite-tree')?.classList.add('is-igniting');

        // 立刻触发星尘聚树 + 双许愿流星冲向树顶！
        STATE.mode = 'TREE';
        STATE.focusTarget = null;
        actions.launchWishStar();
        setTimeout(() => actions.launchWishStar(), 240);
        actions.triggerSparkleBurst(0, 8.2, 0, 115);

        if (lobbyEl) lobbyEl.classList.add('is-fading');
        setTimeout(() => {
            STATE.ceremonyStage = 0;
            setScreen('tree');
            showToast('✨ 星光圣诞树已为你点亮！挥手或滑动屏幕试试', 3000);
        }, 720);
    });

    // 右上角跳过开场
    document.getElementById('btn-skip-ceremony')?.addEventListener('click', () => {
        startMusic();
        STATE.ceremonyStage = 0;
        setScreen('tree');
        actions.triggerSparkleBurst(0, 6.5, 0, 75);
    });
}

function setupNavigationTabs() {
    document.querySelectorAll('.tab-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
            const target = btn.dataset.screen;
            if (target) setScreen(target);
        });
    });
}

export function setScreen(screenName) {
    STATE.screen = screenName;
    const isLobby = screenName === 'lobby';

    if (isLobby) {
        syncCeremonyRecipientText();
        showCeremonyStage(1);
        return;
    }

    if (lobbyEl) {
        lobbyEl.hidden = true;
        lobbyEl.classList.remove('is-fading');
    }
    if (uiLayerEl) uiLayerEl.hidden = false;

    const panels = ['tree', 'themes', 'gallery', 'wish'];
    panels.forEach((p) => {
        const el = document.getElementById(`panel-${p}`);
        if (el) el.hidden = p !== screenName;
    });
    document.querySelectorAll('.tab-pill').forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.screen === screenName);
    });

    if (screenName === 'gallery') {
        setMode('GALLERY');
    } else if (STATE.mode === 'GALLERY' || STATE.mode === 'SCATTER') {
        setMode('TREE');
    }
}

/* ---------- 幻境换装馆 ---------- */

function buildThemeCards() {
    const grid = document.getElementById('theme-grid');
    if (!grid) return;
    grid.innerHTML = '';

    THEME_ORDER.forEach((id) => {
        const th = THEMES[id];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'theme-card';
        btn.dataset.themeId = id;
        btn.innerHTML = `
            <span class="theme-orb" style="background:${th.swatch}"></span>
            <span class="theme-info">
                <strong>${th.name}</strong>
                <small>${th.desc}</small>
            </span>
        `;
        btn.addEventListener('click', () => {
            actions.switchTheme(id, true);
            playMagicChime('sparkle');
            showToast(`已切换为「${th.name}」奇境主题 ✨`, 1800);
        });
        grid.appendChild(btn);
    });
    syncThemeUI();
}

export function syncThemeUI() {
    const theme = getActiveTheme();
    const label = document.getElementById('theme-active-name');
    if (label) label.textContent = `${theme.name} · ${theme.en}`;

    document.querySelectorAll('.theme-card').forEach((card) => {
        card.classList.toggle('is-active', card.dataset.themeId === STATE.theme);
    });
    document.querySelectorAll('.letter-theme-pill').forEach((pill) => {
        pill.classList.toggle('is-active', pill.dataset.letterTheme === STATE.theme);
    });
}

function setupThemeTweaks() {
    document.querySelectorAll('[data-sparkle]').forEach((btn) => {
        btn.addEventListener('click', () => {
            STATE.sparkleLevel = Number(btn.dataset.sparkle) || 1.18;
            document.querySelectorAll('[data-sparkle]').forEach((b) => b.classList.toggle('is-active', b === btn));
            actions.triggerSparkleBurst(0, 6.0, 0, 50);
        });
    });

    document.querySelectorAll('[data-snow]').forEach((btn) => {
        btn.addEventListener('click', () => {
            STATE.snowLevel = Number(btn.dataset.snow) || 1.0;
            document.querySelectorAll('[data-snow]').forEach((b) => b.classList.toggle('is-active', b === btn));
        });
    });
}

/* ---------- 3D 星环回忆馆控制 ---------- */

function setupGalleryControls() {
    document.getElementById('gal-prev')?.addEventListener('click', () => {
        const prev = pickPrevPhoto();
        if (!prev) return;
        STATE.focusTarget = prev;
        setMode('FOCUS');
        playMagicChime('photo');
        const info = getPhotoIndexInfo();
        showToast(`第 ${info.current} / ${info.total} 张回忆`, 1400);
    });
    document.getElementById('gal-next')?.addEventListener('click', () => {
        const next = pickNextPhoto(false);
        if (!next) return;
        STATE.focusTarget = next;
        setMode('FOCUS');
        playMagicChime('photo');
        const info = getPhotoIndexInfo();
        showToast(`第 ${info.current} / ${info.total} 张回忆`, 1400);
    });
    document.getElementById('gal-focus')?.addEventListener('click', () => {
        if (STATE.mode === 'FOCUS') {
            setMode('GALLERY');
        } else {
            const next = pickNextPhoto(false);
            if (next) {
                STATE.focusTarget = next;
                setMode('FOCUS');
                playMagicChime('photo');
            }
        }
    });
    document.getElementById('gal-back-tree')?.addEventListener('click', () => {
        setScreen('tree');
    });
}

/* ---------- 许愿流星 & 礼盒链接工坊 ---------- */

function setupWishAndGiftStudio() {
    document.querySelectorAll('.subtab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.wishtab;
            document.querySelectorAll('.subtab-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
            const starPane = document.getElementById('wish-tab-star');
            const giftPane = document.getElementById('wish-tab-gift');
            if (starPane) starPane.hidden = tab !== 'star';
            if (giftPane) giftPane.hidden = tab !== 'gift';
        });
    });

    const wishInput = document.getElementById('wish-input');
    const fireWish = (text) => {
        const clean = (text || '').trim().slice(0, 30);
        if (!clean) {
            showToast('先写下一个小愿望吧 ✨', 1600);
            return;
        }
        STATE.wishes.unshift(clean);
        if (STATE.wishes.length > 8) STATE.wishes.pop();
        renderWishWall();
        actions.launchWishStar();
        playMagicChime('wish');
        showToast(`🌠 许愿星「${clean}」正飞向树顶星！`, 2600);
        if (wishInput) wishInput.value = '';
    };

    document.getElementById('btn-launch-wish')?.addEventListener('click', () => {
        fireWish(wishInput?.value || '愿今年冬天温柔且闪耀 ✨');
    });
    wishInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') fireWish(wishInput.value);
    });
    document.querySelectorAll('.wish-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
            if (wishInput) wishInput.value = chip.dataset.wish || '';
            fireWish(chip.dataset.wish || '');
        });
    });

    const buildGiftUrl = () => {
        const to = (document.getElementById('gift-form-to')?.value || '').trim() || '亲爱的你';
        const from = (document.getElementById('gift-form-from')?.value || '').trim() || '想你的人';
        const msg = (document.getElementById('gift-form-msg')?.value || '').trim() || '愿这棵闪耀的 3D 圣诞树，陪你度过最浪漫的冬天 ✨';
        const base = `${location.origin}${location.pathname}`;
        const qs = new URLSearchParams({
            to,
            from,
            msg,
            theme: STATE.theme,
        });
        return { url: `${base}?${qs.toString()}`, to, from, msg };
    };

    document.getElementById('btn-preview-gift')?.addEventListener('click', () => {
        const { to, from, msg } = buildGiftUrl();
        STATE.gift = { active: true, to, from, msg };
        syncCeremonyRecipientText();
        setScreen('lobby');
    });

    document.getElementById('btn-copy-gift')?.addEventListener('click', async () => {
        const { url } = buildGiftUrl();
        try {
            await navigator.clipboard.writeText(url);
            showToast('专属圣诞礼盒链接已复制！快发给 TA 拆箱吧 🎁', 3000);
        } catch {
            window.prompt('复制下方专属礼盒链接发给 TA：', url);
        }
    });
}

function renderWishWall() {
    const wall = document.getElementById('wish-wall');
    if (!wall) return;
    wall.innerHTML = '';
    STATE.wishes.forEach((w) => {
        const span = document.createElement('span');
        span.className = 'wish-tag';
        span.textContent = `⭐ ${w}`;
        wall.appendChild(span);
    });
}

/* ---------- 形态切换与纯净模式 ---------- */

export function setMode(mode) {
    STATE.mode = mode;
    if (mode !== 'FOCUS') {
        STATE.focusTarget = null;
    }
    syncModeButtons();
}

export function syncModeButtons() {
    document.getElementById('mode-tree')?.classList.toggle('is-active', STATE.mode === 'TREE');
    document.getElementById('mode-scatter')?.classList.toggle('is-active', STATE.mode === 'SCATTER');
    document.getElementById('mode-focus')?.classList.toggle('is-active', STATE.mode === 'FOCUS');
}

function togglePureMode(pure) {
    document.body.classList.toggle('ui-hidden-all', pure);
    if (pure) {
        showToast('纯净模式：方便录屏截图，点右下角恢复界面', 2200);
    }
}

/* ---------- 标题自定义 ---------- */

function applyTitle(text) {
    const clean = (text || CONFIG.branding.defaultTitle).trim().slice(0, 32) || CONFIG.branding.defaultTitle;
    STATE.title = clean;
    if (titleHeadingEl) {
        titleHeadingEl.querySelector('.title-text').textContent = clean;
    }
}

function openTitleModal() {
    if (!titleModalEl) return;
    titleInputEl.value = STATE.title;
    titleModalEl.hidden = false;
    setTimeout(() => titleInputEl.focus(), 80);
}

function closeTitleModal() {
    if (titleModalEl) titleModalEl.hidden = true;
}

function saveTitleFromModal() {
    applyTitle(titleInputEl.value);
    closeTitleModal();
    showToast('祝福文案已更新 ✨');
}

/* ---------- 海报预览与保存 ---------- */

function onOpenPoster() {
    try {
        currentPosterUrl = renderPosterDataUrl();
        posterImgEl.src = currentPosterUrl;
        posterModalEl.hidden = false;
    } catch (err) {
        console.error('[tree] 导出海报失败', err);
        showToast('生成海报失败，请直接系统截屏');
    }
}

function closePosterModal() {
    if (posterModalEl) posterModalEl.hidden = true;
}

/* ---------- 纯净录屏 / 手势画中画录屏 ---------- */

function onToggleRecord() {
    if (isRecording()) {
        stopRecording();
        return;
    }
    if (recordModalEl) {
        recordModalEl.hidden = false;
    } else {
        beginRecordingWithMode(false);
    }
}

function closeRecordModal() {
    if (recordModalEl) recordModalEl.hidden = true;
}

function beginRecordingWithMode(includeWebcam) {
    const ok = startRecording({
        includeWebcam,
        onTick: (sec) => {
            const label = formatTime(sec);
            if (recordBtnEl) {
                recordBtnEl.classList.add('is-recording');
                recordBtnEl.querySelector('.btn-label').textContent = label;
            }
            if (recPillEl && recPillTimeEl) {
                recPillEl.hidden = false;
                recPillTimeEl.textContent = label;
            }
        },
        onStop: (result) => {
            if (recordBtnEl) {
                recordBtnEl.classList.remove('is-recording');
                recordBtnEl.querySelector('.btn-label').textContent = '录屏';
            }
            if (recPillEl) recPillEl.hidden = true;

            if (!result) return;
            openVideoModal(result);
        },
        onToast: showToast,
    });

    if (!ok && recordBtnEl) {
        recordBtnEl.classList.remove('is-recording');
    }
}

function openVideoModal(data) {
    if (currentVideoUrl) {
        URL.revokeObjectURL(currentVideoUrl);
        currentVideoUrl = '';
    }
    currentVideoData = data;
    currentVideoUrl = URL.createObjectURL(data.blob);

    const mb = (data.blob.size / (1024 * 1024)).toFixed(2);
    const modeDesc = data.includeWebcam ? '含手势画中画' : '纯净无摄像头';
    if (videoMetaEl) {
        videoMetaEl.textContent = `${data.label} ${modeDesc} · ${data.durationSec} 秒 · ${mb} MB（不含按钮）`;
    }
    if (videoPreviewEl) {
        videoPreviewEl.muted = false;
        videoPreviewEl.src = currentVideoUrl;
        videoPreviewEl.play().catch(() => {
            videoPreviewEl.muted = true;
            videoPreviewEl.play().catch(() => {});
        });
    }
    if (videoModalEl) videoModalEl.hidden = false;
}

function closeVideoModal() {
    if (videoPreviewEl) videoPreviewEl.pause();
    if (videoModalEl) videoModalEl.hidden = true;
}

async function onSaveVideo() {
    if (!currentVideoData) return;
    const status = await saveRecordedVideo(
        currentVideoData.blob,
        currentVideoData.ext,
        currentVideoData.mimeType
    );
    if (status === 'downloaded') {
        showToast(`视频已开始下载（.${currentVideoData.ext}）🎬`);
    } else if (status === 'shared') {
        showToast('已打开系统分享 / 保存菜单 ✨');
    }
}

/* ---------- 画布点选照片 & 双击炸裂 ---------- */

function setupCanvasTapInteractions() {
    const dom = renderer.domElement;
    let downX = 0;
    let downY = 0;
    let downTime = 0;
    let lastTapTime = 0;

    dom.addEventListener('pointerdown', (e) => {
        if (!e.isPrimary) return;
        downX = e.clientX;
        downY = e.clientY;
        downTime = performance.now();
    });

    dom.addEventListener('pointerup', (e) => {
        if (!e.isPrimary || isDemoMode() || STATE.screen === 'lobby') return;
        const dt = performance.now() - downTime;
        const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (dt > 280 || dist > 12) return;

        const rect = dom.getBoundingClientRect();
        pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNDC, camera);

        const hits = raycaster.intersectObjects(photoMeshGroup.children, true);
        if (hits.length > 0) {
            let target = hits[0].object;
            while (target && !target.userData?.isPhotoRoot && target.parent) {
                target = target.parent;
            }
            if (target?.userData?.isPhotoRoot) {
                if (STATE.mode === 'FOCUS' && STATE.focusTarget === target) {
                    setMode(STATE.screen === 'gallery' ? 'GALLERY' : 'TREE');
                } else {
                    STATE.focusTarget = target;
                    setMode('FOCUS');
                    playMagicChime('photo');
                }
                lastTapTime = 0;
                return;
            }
        }

        if (STATE.mode === 'FOCUS') {
            setMode(STATE.screen === 'gallery' ? 'GALLERY' : 'TREE');
            lastTapTime = 0;
            return;
        }

        const now = performance.now();
        if (now - lastTapTime < 320) {
            setMode(STATE.mode === 'TREE' ? 'SCATTER' : 'TREE');
            lastTapTime = 0;
        } else {
            lastTapTime = now;
        }
    });
}

/* ---------- 桌面拖拽上传 ---------- */

function setupDragAndDrop() {
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', (e) => {
        e.preventDefault();
        if (e.dataTransfer?.files?.length) {
            loadFilesAsPhotos(e.dataTransfer.files, showToast);
        }
    });
}

function toggleOnboarding(show) {
    if (!onboardingEl) return;
    onboardingEl.hidden = !show;
}

/* ---------- 键盘快捷键 ---------- */

function onKeyDown(e) {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.metaKey || e.ctrlKey || e.altKey || isDemoMode()) return;

    if (e.key === 'Escape') {
        toggleOnboarding(false);
        closePosterModal();
        closeRecordModal();
        closeVideoModal();
        closeTitleModal();
        return;
    }

    switch (e.key.toLowerCase()) {
        case 'r':
            onToggleRecord();
            break;
        case 'h':
            togglePureMode(!document.body.classList.contains('ui-hidden-all'));
            break;
        case 'd':
            document.body.classList.toggle('debug-visible');
            break;
        case 't':
            setMode('TREE');
            break;
        case 's':
            setMode('SCATTER');
            break;
        case 'f':
            actions.triggerSparkleBurst(0, 7.2, 0, 100);
            break;
    }
}

/* ---------- Toast 与 Loading ---------- */

export function showToast(text, duration = 2600) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.classList.add('visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toastEl.classList.remove('visible');
    }, duration);
}

export function hideLoader() {
    const loader = document.getElementById('loader');
    if (!loader) return;
    loader.style.opacity = '0';
    setTimeout(() => loader.remove(), 700);
}
