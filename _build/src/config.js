/**
 * 全局配置、4大绝美视觉主题预设与运行时状态（移动端优先适配版）
 */
export const THEMES = {
    royal: {
        id: 'royal',
        name: '皇家翠金',
        en: 'Royal Emerald',
        desc: '经典冷杉翠绿 · 24K香槟金 · 红宝石晶球',
        swatch: 'linear-gradient(135deg, #0d5930 0%, #ffd766 52%, #b8142c 100%)',
        cssAccent: '#ffd966',
        cssAccentSoft: 'rgba(255, 217, 102, 0.28)',
        cssBg: 'radial-gradient(circle at 50% 30%, #102538 0%, #071424 55%, #030812 100%)',
        bg: 0x040b18,
        fog: 0x040b18,
        foliage: 0x115c31,
        foliageEmissive: 0x082c16,
        foliageTip: 0x67b887,
        gold: 0xffda6b,
        goldEmissive: 0x5c3e00,
        accent: 0xc9142f,
        accentEmissive: 0x4f0612,
        crystal: 0xfff4d6,
        crystalEmissive: 0x6b5620,
        sparkleA: 0xffe484,
        sparkleB: 0xffffff,
        sparkleC: 0xff8a7a,
        starCore: 0xfff5c0,
        starEmissive: 0xffb31a,
        haloColor: 0xffd26a,
        innerLight: 0xffaa22,
        spotA: 0xffd670,
        spotB: 0x5d8fff,
        auroraA: 0x0c4a38,
        auroraB: 0x1a3f78,
        snowColor: 0xffffff,
        trunk: 0x5c341d,
        giftA: 0xb8182e,
        giftB: 0x124d32,
    },
    aurora: {
        id: 'aurora',
        name: '极光冰雪',
        en: 'Frozen Aurora',
        desc: '冰霜雪松 · 切面水晶蓝钻 · 北极光幕',
        swatch: 'linear-gradient(135deg, #0b3c5d 0%, #7ceeff 50%, #e6f9ff 100%)',
        cssAccent: '#8eeeff',
        cssAccentSoft: 'rgba(142, 238, 255, 0.28)',
        cssBg: 'radial-gradient(circle at 50% 25%, #0d2b45 0%, #06182c 55%, #020812 100%)',
        bg: 0x030c1b,
        fog: 0x030c1b,
        foliage: 0x165e73,
        foliageEmissive: 0x0a2b3d,
        foliageTip: 0xb8f3ff,
        gold: 0xd9f5ff,
        goldEmissive: 0x265e78,
        accent: 0x2d8cff,
        accentEmissive: 0x0e3375,
        crystal: 0xffffff,
        crystalEmissive: 0x4ca8d6,
        sparkleA: 0x8ef2ff,
        sparkleB: 0xffffff,
        sparkleC: 0x99b8ff,
        starCore: 0xe8fbff,
        starEmissive: 0x62d9ff,
        haloColor: 0x7eeeff,
        innerLight: 0x4cd6ff,
        spotA: 0xb8f0ff,
        spotB: 0x5478ff,
        auroraA: 0x0d7a74,
        auroraB: 0x1c3d8c,
        snowColor: 0xe6f9ff,
        trunk: 0x3b4557,
        giftA: 0x1e6bb8,
        giftB: 0x7ec8e3,
    },
    rose: {
        id: 'rose',
        name: '玫瑰粉金',
        en: 'Rose Gold Dream',
        desc: '樱粉霜雪松 · 玫瑰金珠光 · 浪漫星河',
        swatch: 'linear-gradient(135deg, #6e2b4b 0%, #ff9ec4 52%, #ffe0c2 100%)',
        cssAccent: '#ffb8d1',
        cssAccentSoft: 'rgba(255, 184, 209, 0.28)',
        cssBg: 'radial-gradient(circle at 50% 28%, #2e1326 0%, #190917 55%, #0b040c 100%)',
        bg: 0x110612,
        fog: 0x110612,
        foliage: 0x6b2f4e,
        foliageEmissive: 0x361126,
        foliageTip: 0xffc6dc,
        gold: 0xffb3a1,
        goldEmissive: 0x6e2f24,
        accent: 0xff548e,
        accentEmissive: 0x59122e,
        crystal: 0xfff0f5,
        crystalEmissive: 0x8a3d5c,
        sparkleA: 0xffc4da,
        sparkleB: 0xfff2d6,
        sparkleC: 0xff82b0,
        starCore: 0xffeef4,
        starEmissive: 0xff85ad,
        haloColor: 0xffb0cc,
        innerLight: 0xff7da8,
        spotA: 0xffc2b8,
        spotB: 0xd47aff,
        auroraA: 0x6b1d4a,
        auroraB: 0x3d1c63,
        snowColor: 0xffeef5,
        trunk: 0x59323e,
        giftA: 0xd9487b,
        giftB: 0xe8a895,
    },
    cyber: {
        id: 'cyber',
        name: '星河幻夜',
        en: 'Cyber Starlight',
        desc: '星云深紫松 · 镭射霓虹晶球 · 未来光环',
        swatch: 'linear-gradient(135deg, #271563 0%, #a56eff 48%, #38f2ff 100%)',
        cssAccent: '#9cf2ff',
        cssAccentSoft: 'rgba(156, 242, 255, 0.28)',
        cssBg: 'radial-gradient(circle at 50% 28%, #1d1145 0%, #0d0826 55%, #050312 100%)',
        bg: 0x060417,
        fog: 0x060417,
        foliage: 0x222366,
        foliageEmissive: 0x110f3d,
        foliageTip: 0x7df7ff,
        gold: 0xc996ff,
        goldEmissive: 0x451f82,
        accent: 0x2de8ff,
        accentEmissive: 0x0c4c6b,
        crystal: 0xf7ecff,
        crystalEmissive: 0x6d3dff,
        sparkleA: 0x5cf4ff,
        sparkleB: 0xffb8ff,
        sparkleC: 0xffe478,
        starCore: 0xf0fcff,
        starEmissive: 0x8f6bff,
        haloColor: 0x6ef2ff,
        innerLight: 0x8f5cff,
        spotA: 0x6ef2ff,
        spotB: 0xd66bff,
        auroraA: 0x3b187a,
        auroraB: 0x0e5e7a,
        snowColor: 0xdcf8ff,
        trunk: 0x2d244f,
        giftA: 0x6e38d9,
        giftB: 0x1fa8cc,
    },
};

export const THEME_ORDER = ['royal', 'aurora', 'rose', 'cyber'];

export const CONFIG = {
    colors: {
        bg: 0x040b18,
        fog: 0x040b18,
        champagneGold: 0xffda6b,
        deepGreen: 0x115c31,
        accentRed: 0xc9142f,
    },

    quality: {
        high:   { count: 2900, dustCount: 1600, snowCount: 1100, sparkleCount: 1150, pixelRatio: 2 },
        medium: { count: 2150, dustCount: 1100, snowCount: 720,  sparkleCount: 850,  pixelRatio: 1.75 },
        low:    { count: 1600, dustCount: 750,  snowCount: 480,  sparkleCount: 600,  pixelRatio: 1.5 },
    },

    particles: {
        count: 2150,
        dustCount: 1100,
        snowCount: 720,
        sparkleCount: 850,
        treeHeight: 24.5,
        treeRadius: 8.6,
    },

    render: {
        pixelRatio: 1.5,
    },

    camera: {
        z: 52,
        minDistance: 16,
        maxDistance: 125,
    },

    photos: {
        maxCount: 80,
        loops: 3,
        placeholderCount: 6,
    },

    preload: {
        manifest: './images/manifest.json',
    },

    gestures: {
        fistExtensionRatio: 1.48,
        openExtensionRatio: 1.72,
        pinchRatio: 0.36,
        minHandSize: 0.025,
    },

    branding: {
        defaultTitle: 'Merry Christmas',
        watermark: 'Grand Luxury Tree · 3D',
    },
};

export const STATE = {
    mode: 'SCATTER',               // 开场信封/邀约期间保持星云暗涌，三级点亮时聚合成树！
    screen: 'lobby',               // lobby | tree | themes | gallery | wish
    ceremonyStage: 1,              // 1: 火漆信封 | 2: 烫金邀约函 | 3: 星尘点亮仪式 | 0: 已进入主奇境
    theme: 'royal',                // royal | aurora | rose | cyber
    sparkleLevel: 1.15,            // 0.85 (柔和) | 1.15 (标准璀璨) | 1.55 (极致闪耀)
    snowLevel: 1.0,                // 0.6 (柔雪) | 1.0 (标准) | 1.65 (浪漫暴雪)
    focusTarget: null,
    hand: { detected: false, x: 0, y: 0 },
    rotation: { x: 0, y: 0 },
    userControllingCamera: false,
    gestureActive: false,
    title: CONFIG.branding.defaultTitle,
    gift: {
        active: false,
        to: '',
        from: '',
        msg: '',
    },
    wishes: [
        '愿今年冬天温柔且闪耀 ✨',
        '岁岁常欢愉，万事皆胜意 🎄',
    ],
};

export function getActiveTheme() {
    return THEMES[STATE.theme] || THEMES.royal;
}

export function isTouchDevice() {
    return Boolean(
        window.matchMedia?.('(pointer: coarse)').matches ||
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0
    );
}

export function applyQuality() {
    const params = new URLSearchParams(location.search);
    const forced = params.get('quality');
    const valid = forced !== null && Object.prototype.hasOwnProperty.call(CONFIG.quality, forced);
    const tier = valid ? forced : detectTier();

    const { count, dustCount, snowCount, sparkleCount, pixelRatio } = CONFIG.quality[tier];
    Object.assign(CONFIG.particles, { count, dustCount, snowCount, sparkleCount });
    Object.assign(CONFIG.render, { pixelRatio });
    CONFIG.activeQuality = tier;

    // 读取 URL 主题 ?theme=royal|aurora|rose|cyber
    const urlTheme = params.get('theme');
    if (urlTheme && Object.prototype.hasOwnProperty.call(THEMES, urlTheme)) {
        STATE.theme = urlTheme;
    }

    // 读取 URL 自定义标题 ?title=xxx
    const customTitle = params.get('title');
    if (customTitle && customTitle.trim()) {
        STATE.title = customTitle.trim().slice(0, 32);
    }

    // 读取专属礼盒分享参数 ?to=xxx&from=xxx&msg=xxx
    const to = (params.get('to') || '').trim().slice(0, 20);
    const from = (params.get('from') || '').trim().slice(0, 20);
    const msg = (params.get('msg') || '').trim().slice(0, 48);
    if (to || msg) {
        STATE.gift = { active: true, to: to || '亲爱的你', from: from || '一个偷偷想你的人', msg: msg || '愿这棵会发光的 3D 圣诞树，照亮你的整个冬天 ✨' };
        if (!customTitle && to) {
            STATE.title = `To ${to} · 圣诞快乐`;
        }
    }

    // 若携带 ?direct=1 或 ?demo=1，直接跳过三级开场进入 3D 圣诞树主界面
    if (params.get('direct') === '1' || params.get('demo') === '1') {
        STATE.screen = 'tree';
        STATE.ceremonyStage = 0;
        STATE.mode = 'TREE';
    }

    return tier;
}

function detectTier() {
    const isTouch = isTouchDevice();
    const cores = navigator.hardwareConcurrency || 4;
    const narrow = Math.min(window.innerWidth, window.innerHeight) < 500;

    if (isTouch && narrow && cores <= 4) return 'low';
    if (isTouch || cores <= 4) return 'medium';
    return 'high';
}
