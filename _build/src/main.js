/**
 * 入口：先渲染高奢 3D 圣诞树与极光星穹（零等待秒开），支持多界面切换、主题换装、触控与隔空手势。
 */
import { CONFIG, STATE, THEMES, getActiveTheme, applyQuality } from './config.js';
import { initScene, composer, controls, mainGroup, clock, applySceneTheme, updateSceneAtmosphere } from './scene.js';
import { createTree, createDust, updateStar, applyTreeTheme, triggerSparkleBurst, launchWishStar } from './tree.js';
import { createSnow, updateSnow, applySnowTheme } from './snow.js';
import { initPhotos, loadInitialPhotos, pickNextPhoto } from './photos.js';
import { updateParticles } from './particle.js';
import { initUI, hideLoader, setScreen, setMode, syncThemeUI, driveCeremonyFrame, showCeremonyStage } from './ui.js';
import { initDemo, updateDemo } from './demo.js';
import { pushRecordingFrame } from './recorder.js';

export function switchTheme(themeId, withBurst = true) {
    if (!THEMES[themeId]) return;
    STATE.theme = themeId;
    const theme = getActiveTheme();

    applySceneTheme(theme);
    applyTreeTheme(theme);
    applySnowTheme(theme);

    document.documentElement.style.setProperty('--accent', theme.cssAccent);
    document.documentElement.style.setProperty('--accent-soft', theme.cssAccentSoft);
    document.body.style.background = theme.cssBg;

    if (withBurst) {
        triggerSparkleBurst(0, 4.0, 0, 75);
    }
    syncThemeUI();
}

function boot() {
    const tier = applyQuality();
    console.info(
        `[tree] 画质档位：${tier}（装饰物 ${CONFIG.particles.count} / 闪光灯 ${CONFIG.particles.sparkleCount} / 雪花 ${CONFIG.particles.snowCount}）`
    );

    initDemo(() => pickNextPhoto(true));
    initScene();
    createTree();
    createDust();
    createSnow();
    initPhotos();
    initUI({ switchTheme, triggerSparkleBurst, launchWishStar });
    switchTheme(STATE.theme, false);

    // 供 60fps 自动化视频渲染与快捷调试调用
    window.__treeAPI = {
        setTheme: (id, burst = true) => switchTheme(id, burst),
        setScreen: (sc) => setScreen(sc),
        setMode: (m) => {
            if (m === 'FOCUS') {
                STATE.focusTarget = pickNextPhoto(false);
            }
            setMode(m);
        },
        showStage: (n) => showCeremonyStage(n),
        driveCeremony: (spec) => driveCeremonyFrame(spec),
        triggerFireworks: () => triggerSparkleBurst(0, 7.5, 0, 110),
        launchWish: () => launchWishStar(),
        setSparkleLevel: (v) => { STATE.sparkleLevel = v; },
    };

    animate();
    hideLoader();
    loadInitialPhotos();
}

function animate() {
    requestAnimationFrame(animate);

    const dt = Math.min(clock.getDelta(), 0.1);

    updateDemo(dt, () => pickNextPhoto(true));
    updateRotation(dt);

    mainGroup.updateMatrixWorld(true);

    updateSceneAtmosphere();
    updateParticles(dt, STATE.mode, STATE.focusTarget);
    updateSnow(dt);
    updateStar(dt);

    controls.update();
    composer.render();
    pushRecordingFrame();
}

function updateRotation(dt) {
    if (STATE.mode === 'SCATTER' && STATE.hand.detected) {
        const targetY = STATE.hand.x * Math.PI * 0.9;
        const targetX = STATE.hand.y * Math.PI * 0.25;
        STATE.rotation.y += (targetY - STATE.rotation.y) * 3.0 * dt;
        STATE.rotation.x += (targetX - STATE.rotation.x) * 3.0 * dt;
    } else if (!STATE.userControllingCamera) {
        const spin = STATE.mode === 'TREE'
            ? 0.34
            : STATE.mode === 'GALLERY'
                ? 0.22
                : STATE.mode === 'FOCUS'
                    ? 0.03
                    : 0.10;
        STATE.rotation.y += spin * dt;
        if (STATE.mode === 'TREE' || STATE.mode === 'GALLERY') {
            STATE.rotation.x += (0 - STATE.rotation.x) * 2.0 * dt;
        }
    }

    mainGroup.rotation.y = STATE.rotation.y;
    mainGroup.rotation.x = STATE.rotation.x;
}

boot();
