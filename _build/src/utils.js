import * as THREE from 'three';

/** 帧率无关阻尼系数 */
export function damp(k, dt) {
    return 1 - Math.exp(-k * dt);
}

/** 逼真冷杉松针纹理（主色贴图 + 高细节凹凸贴图，彻底告别粗糙纯色方块） */
export function createPineNeedleTextures() {
    const size = 256;
    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = size;
    colorCanvas.height = size;
    const cctx = colorCanvas.getContext('2d');

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bctx = bumpCanvas.getContext('2d');

    // 底层深松绿与暗影层次
    const grad = cctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#c8f0d8');  // 尖端微带霜雪亮感（乘以材质主色）
    grad.addColorStop(0.28, '#90c7a4');
    grad.addColorStop(1, '#4b785c');
    cctx.fillStyle = grad;
    cctx.fillRect(0, 0, size, size);

    bctx.fillStyle = '#555555';
    bctx.fillRect(0, 0, size, size);

    // 绘制中央木质叶脉
    cctx.strokeStyle = '#3a4a34';
    cctx.lineWidth = 5;
    cctx.beginPath();
    cctx.moveTo(size * 0.5, size);
    cctx.lineTo(size * 0.5, 16);
    cctx.stroke();

    bctx.strokeStyle = '#999999';
    bctx.lineWidth = 6;
    bctx.beginPath();
    bctx.moveTo(size * 0.5, size);
    bctx.lineTo(size * 0.5, 16);
    bctx.stroke();

    // 140 根呈 V 字斜向生长的逼真松针，带霜雪高光和清晰凹凸棱线
    let seed = 1337;
    const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 160; i++) {
        const y0 = size - (i / 160) * (size - 14);
        const side = i % 2 === 0 ? 1 : -1;
        const len = (0.28 + 0.65 * (y0 / size)) * (size * 0.44) * (0.78 + rand() * 0.35);
        const angle = -Math.PI / 2 + side * (0.48 + rand() * 0.45);
        const x1 = size * 0.5 + Math.cos(angle) * len;
        const y1 = y0 + Math.sin(angle) * len;

        const bright = Math.round(145 + (1 - y0 / size) * 75 + rand() * 35);
        const frosted = rand() > 0.72;
        cctx.strokeStyle = frosted
            ? `rgba(242, 252, 255, ${0.42 + rand() * 0.35})`
            : `rgb(${Math.round(bright * 0.78)}, ${Math.min(255, bright + 18)}, ${Math.round(bright * 0.86)})`;
        cctx.lineWidth = 1.6 + rand() * 1.8;
        cctx.lineCap = 'round';
        cctx.beginPath();
        cctx.moveTo(size * 0.5, y0);
        cctx.lineTo(x1, y1);
        cctx.stroke();

        const bVal = Math.round(160 + rand() * 90);
        bctx.strokeStyle = `rgb(${bVal},${bVal},${bVal})`;
        bctx.lineWidth = 2.0 + rand() * 1.5;
        bctx.beginPath();
        bctx.moveTo(size * 0.5, y0);
        bctx.lineTo(x1, y1);
        bctx.stroke();
    }

    const map = new THREE.CanvasTexture(colorCanvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;

    const bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;

    return { map, bumpMap };
}

/** 逼真雪松树干纵裂树皮贴图 + 凹凸贴图 */
export function createBarkTextures() {
    const w = 256, h = 256;
    const cCanvas = document.createElement('canvas');
    cCanvas.width = w;
    cCanvas.height = h;
    const cctx = cCanvas.getContext('2d');

    const bCanvas = document.createElement('canvas');
    bCanvas.width = w;
    bCanvas.height = h;
    const bctx = bCanvas.getContext('2d');

    cctx.fillStyle = '#754b30';
    cctx.fillRect(0, 0, w, h);
    bctx.fillStyle = '#707070';
    bctx.fillRect(0, 0, w, h);

    let seed = 4242;
    const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 110; i++) {
        const x = rand() * w;
        const rw = 2 + rand() * 7;
        const dark = rand() > 0.45;
        cctx.fillStyle = dark ? 'rgba(42, 22, 10, 0.55)' : 'rgba(155, 108, 72, 0.42)';
        cctx.fillRect(x, 0, rw, h);
        bctx.fillStyle = dark ? 'rgba(28, 28, 28, 0.7)' : 'rgba(225, 225, 225, 0.65)';
        bctx.fillRect(x, 0, rw, h);
    }

    // 横向树结细纹
    for (let i = 0; i < 45; i++) {
        const x = rand() * w;
        const y = rand() * h;
        cctx.fillStyle = 'rgba(30, 15, 6, 0.35)';
        cctx.fillRect(x, y, 10 + rand() * 18, 2 + rand() * 3);
    }

    const map = new THREE.CanvasTexture(cCanvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;

    const bumpMap = new THREE.CanvasTexture(bCanvas);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;
    return { map, bumpMap };
}

/** 高奢竖棱浮雕圣诞球凹凸 + 晶闪粗糙度贴图（还原施华洛世奇 / 吹制琉璃球质感） */
export function createFlutedOrnamentTextures() {
    const w = 256, h = 128;
    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = w;
    bumpCanvas.height = h;
    const bctx = bumpCanvas.getContext('2d');

    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = w;
    roughCanvas.height = h;
    const rctx = roughCanvas.getContext('2d');

    // 18 道精致竖向浮雕凹槽
    const flutes = 18;
    for (let x = 0; x < w; x++) {
        const wave = 0.5 + 0.5 * Math.sin((x / w) * Math.PI * 2 * flutes);
        const v = Math.round(90 + wave * 165);
        bctx.fillStyle = `rgb(${v},${v},${v})`;
        bctx.fillRect(x, 0, 1, h);

        const rv = Math.round(24 + (1 - wave) * 48);
        rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
        rctx.fillRect(x, 0, 1, h);
    }

    // 细密钻粉闪点
    let seed = 9001;
    const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 420; i++) {
        const px = rand() * w;
        const py = rand() * h;
        const r = 0.8 + rand() * 1.4;
        bctx.fillStyle = 'rgba(255,255,255,0.65)';
        bctx.fillRect(px, py, r, r);
        rctx.fillStyle = 'rgb(8,8,8)';
        rctx.fillRect(px, py, r, r);
    }

    const bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;

    const roughnessMap = new THREE.CanvasTexture(roughCanvas);
    roughnessMap.wrapS = THREE.RepeatWrapping;
    roughnessMap.wrapT = THREE.RepeatWrapping;

    return { bumpMap, roughnessMap };
}

/** 丝带礼盒贴图（金色十字缎带 + 丝绒盒面） */
export function createGiftBoxTexture() {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#e0e0e0';
    ctx.fillRect(0, 0, size, size);

    // 微弱斜纹纸质感
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    for (let i = -size; i < size * 2; i += 10) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + size, size);
        ctx.stroke();
    }

    // 奢华十字金属缎带
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, '#fff4bf');
    g.addColorStop(0.5, '#ffd45c');
    g.addColorStop(1, '#d9a42b');
    ctx.fillStyle = g;
    ctx.fillRect(size * 0.42, 0, size * 0.16, size);
    ctx.fillRect(0, size * 0.42, size, size * 0.16);

    // 缎带金边
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(size * 0.42, 0, 2, size);
    ctx.fillRect(size * 0.58 - 2, 0, 2, size);
    ctx.fillRect(0, size * 0.42, size, 2);
    ctx.fillRect(0, size * 0.58 - 2, size, 2);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/** 拐杖糖红白斜条纹贴图 */
export function createCaneTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#b80f24';
    ctx.beginPath();
    for (let i = -128; i < 256; i += 32) {
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 32, 128);
        ctx.lineTo(i + 15, 128);
        ctx.lineTo(i - 17, 0);
    }
    ctx.fill();

    // 细金丝点缀
    ctx.strokeStyle = '#ffd76b';
    ctx.lineWidth = 2;
    for (let i = -128; i < 256; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i + 1, 0);
        ctx.lineTo(i + 33, 128);
        ctx.stroke();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 3);
    return texture;
}

/** 精致六角冰晶雪花贴图 */
export function createSnowflakeTexture() {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const c = size / 2;

    const gradient = ctx.createRadialGradient(c, c, 0, c, c, c);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.28, 'rgba(240,248,255,0.85)');
    gradient.addColorStop(0.65, 'rgba(215,238,255,0.22)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);

    // 叠加轻微六角星芒让雪花更晶莹
    ctx.save();
    ctx.translate(c, c);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -c * 0.72);
        ctx.moveTo(0, -c * 0.42);
        ctx.lineTo(-5, -c * 0.56);
        ctx.moveTo(0, -c * 0.42);
        ctx.lineTo(5, -c * 0.56);
        ctx.stroke();
    }
    ctx.restore();

    return new THREE.CanvasTexture(canvas);
}

const CARD_THEMES = [
    { top: '#142d42', bot: '#06111e', accent: '#f7d774', title: 'MERRY', sub: 'CHRISTMAS', cn: '圣诞快乐 · 平安喜乐', icon: 'star' },
    { top: '#331426', bot: '#120610', accent: '#ffc2d6', title: 'WINTER', sub: 'MAGIC', cn: '冬日限定浪漫', icon: 'snow' },
    { top: '#0d3328', bot: '#051510', accent: '#ffd966', title: 'MAKE A', sub: 'WISH', cn: '点亮今年的心愿', icon: 'tree' },
    { top: '#1a1e47', bot: '#080a1c', accent: '#9aefff', title: 'STARLIGHT', sub: 'NIGHT', cn: '星河滚烫 · 皆是回忆', icon: 'star' },
    { top: '#381b15', bot: '#140806', accent: '#f6d07a', title: 'WARM', sub: 'MEMORIES', cn: '上传你的专属照片', icon: 'heart' },
    { top: '#112942', bot: '#060f1d', accent: '#fce8a6', title: 'BEST', sub: 'WISHES', cn: '岁岁常欢愉 · 万事皆胜意', icon: 'snow' },
];

/**
 * 生成高清烫金冬日拍立得卡片（零外链依赖、国内秒开、无 CORS 污染导出）
 */
export function createLuxuryCardTexture(index) {
    const theme = CARD_THEMES[index % CARD_THEMES.length];
    const w = 480;
    const h = 600;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, theme.top);
    bg.addColorStop(1, theme.bot);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const glow = ctx.createRadialGradient(w / 2, h * 0.38, 10, w / 2, h * 0.38, 220);
    glow.addColorStop(0, 'rgba(255, 224, 140, 0.28)');
    glow.addColorStop(0.55, 'rgba(255, 210, 110, 0.08)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 34; i++) {
        const seed = (index + 1) * 97 + i * 31;
        const px = ((seed * 173) % (w - 60)) + 30;
        const py = ((seed * 251) % (h - 100)) + 30;
        const r = 1.4 + (seed % 5);
        ctx.fillStyle = `rgba(255, 236, 175, ${0.18 + (i % 5) * 0.09})`;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.strokeStyle = 'rgba(247, 215, 116, 0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(22, 22, w - 44, h - 44);
    ctx.strokeStyle = 'rgba(247, 215, 116, 0.24)';
    ctx.lineWidth = 1;
    ctx.strokeRect(32, 32, w - 64, h - 64);

    ctx.save();
    ctx.translate(w / 2, h * 0.37);
    ctx.strokeStyle = theme.accent;
    ctx.fillStyle = theme.accent;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (theme.icon === 'snow') {
        for (let i = 0; i < 6; i++) {
            ctx.rotate(Math.PI / 3);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, -68);
            ctx.moveTo(0, -40);
            ctx.lineTo(-16, -54);
            ctx.moveTo(0, -40);
            ctx.lineTo(16, -54);
            ctx.moveTo(0, -22);
            ctx.lineTo(-10, -32);
            ctx.moveTo(0, -22);
            ctx.lineTo(10, -32);
            ctx.stroke();
        }
    } else if (theme.icon === 'star') {
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
            const r = i % 2 === 0 ? 70 : 18;
            const a = (i * Math.PI) / 4 - Math.PI / 2;
            const x = Math.cos(a) * r;
            const y = Math.sin(a) * r;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.globalAlpha = 0.25;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.stroke();
    } else if (theme.icon === 'tree') {
        ctx.beginPath();
        ctx.moveTo(0, -68);
        ctx.lineTo(-34, -18);
        ctx.lineTo(-16, -18);
        ctx.lineTo(-48, 24);
        ctx.lineTo(-22, 24);
        ctx.lineTo(-58, 62);
        ctx.lineTo(58, 62);
        ctx.lineTo(22, 24);
        ctx.lineTo(48, 24);
        ctx.lineTo(16, -18);
        ctx.lineTo(34, -18);
        ctx.closePath();
        ctx.globalAlpha = 0.2;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.stroke();
    } else {
        ctx.beginPath();
        ctx.moveTo(0, 48);
        ctx.bezierCurveTo(-68, 6, -68, -52, -26, -52);
        ctx.bezierCurveTo(-8, -52, 0, -34, 0, -24);
        ctx.bezierCurveTo(0, -34, 8, -52, 26, -52);
        ctx.bezierCurveTo(68, -52, 68, 6, 0, 48);
        ctx.globalAlpha = 0.22;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.stroke();
    }
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = theme.accent;
    ctx.font = '600 34px Didot, "Times New Roman", Georgia, serif';
    ctx.fillText(theme.title, w / 2, h * 0.66);

    ctx.font = '400 26px Didot, "Times New Roman", Georgia, serif';
    ctx.fillStyle = 'rgba(255, 244, 210, 0.94)';
    ctx.fillText(theme.sub, w / 2, h * 0.725);

    ctx.strokeStyle = 'rgba(247, 215, 116, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 48, h * 0.775);
    ctx.lineTo(w / 2 + 48, h * 0.775);
    ctx.stroke();

    ctx.font = '400 20px "PingFang SC", "Songti SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = 'rgba(255, 236, 185, 0.88)';
    ctx.fillText(theme.cn, w / 2, h * 0.845);

    ctx.font = '400 13px "PingFang SC", sans-serif';
    ctx.fillStyle = 'rgba(255, 236, 185, 0.45)';
    ctx.fillText('点击下方「传照片」换成你的回忆', w / 2, h * 0.915);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}
