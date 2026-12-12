/**
 * 写实高奢 3D 圣诞树系统：
 * - 立体冷杉松针簇（程序化松针贴图+凹凸贴图，告别粗糙方块）
 * - 树皮纹理实木树干 + 树底丝带礼盒 + 星空反光霜环
 * - 施华洛世奇风格竖棱浮雕金属球 + 切面钻石水晶 + 拐杖糖
 * - 自定义 GLSL 着色器：千颗四芒星光学闪烁彩灯串（双螺旋灯带 + 树冠钻闪星芒）
 * - 立体八芒伯利恒水晶树顶星 + 旋转光芒光晕着色器
 * - 互动许愿流星 & 璀璨烟花粒子爆发系统
 * - 四大主题实时换肤（皇家翠金 / 极光冰雪 / 玫瑰粉金 / 星河幻夜）
 */
import * as THREE from 'three';
import { CONFIG, STATE, getActiveTheme } from './config.js';
import { mainGroup, camera, clock } from './scene.js';
import { Particle, particleSystem, registerInstancedMesh } from './particle.js';
import {
    createPineNeedleTextures,
    createBarkTextures,
    createFlutedOrnamentTextures,
    createGiftBoxTexture,
    createCaneTexture,
    damp,
} from './utils.js';

let starGroup = null;
let starCoreMat = null;
let starCrystalMat = null;
let starHaloMat = null;
let baseFloorMesh = null;
let baseFloorMat = null;

// 可随主题动态变色的材质引用
const themeMats = {};

// GLSL 四芒星闪烁灯串系统
let sparklePoints = null;
let sparkleMat = null;
let sparkleTreePos = null;
let sparkleScatterPos = null;
let sparkleCurrPos = null;
let sparkleCountActive = 0;

// 互动烟花 & 许愿流星系统
const FIREWORK_POOL = 220;
let fwPoints = null;
let fwMat = null;
let fwPos = null;
let fwVel = null;
let fwLife = null;
let fwMaxLife = null;
let fwSizes = null;
let fwCursor = 0;
let activeWishComets = [];

/** 合并多个非索引几何体（零额外依赖） */
function mergeSimpleGeometries(geoms) {
    const nonIndexed = geoms.map((g) => (g.index ? g.toNonIndexed() : g));
    let totalVerts = 0;
    for (const g of nonIndexed) totalVerts += g.attributes.position.count;

    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);

    let vOffset = 0;
    for (const g of nonIndexed) {
        if (!g.attributes.normal) g.computeVertexNormals();
        const pos = g.attributes.position;
        const norm = g.attributes.normal;
        const uv = g.attributes.uv;
        const count = pos.count;

        positions.set(pos.array, vOffset * 3);
        normals.set(norm.array, vOffset * 3);
        if (uv) {
            uvs.set(uv.array, vOffset * 2);
        }
        vOffset += count;
        g.dispose();
    }

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    return merged;
}

/** 构造真实立体冷杉松枝簇（3片交叉弧形针叶羽片，层次饱满逼真） */
function createPineBoughGeometry() {
    const parts = [];

    // 主锥形松针核心
    const core = new THREE.ConeGeometry(0.42, 1.32, 6, 1);
    core.rotateX(Math.PI * 0.46); // 朝 +Z 方向自然微垂伸展
    core.translate(0, 0, 0.32);
    parts.push(core);

    // 左侧伸展松针侧枝
    const left = new THREE.ConeGeometry(0.32, 1.05, 5, 1);
    left.rotateX(Math.PI * 0.44);
    left.rotateY(-0.48);
    left.translate(-0.24, -0.05, 0.22);
    parts.push(left);

    // 右侧伸展松针侧枝
    const right = new THREE.ConeGeometry(0.32, 1.05, 5, 1);
    right.rotateX(Math.PI * 0.44);
    right.rotateY(0.48);
    right.translate(0.24, -0.05, 0.22);
    parts.push(right);

    // 顶部微翘霜雪嫩枝
    const top = new THREE.ConeGeometry(0.24, 0.78, 5, 1);
    top.rotateX(Math.PI * 0.32);
    top.translate(0, 0.16, 0.14);
    parts.push(top);

    return mergeSimpleGeometries(parts);
}

/** 构造施华洛世奇菱形切面钻石吊坠 */
function createCrystalDiamondGeometry() {
    const g = new THREE.OctahedronGeometry(0.42, 0);
    g.scale(0.68, 1.42, 0.68);
    return g;
}

export function createTree() {
    const theme = getActiveTheme();

    const pineTex = createPineNeedleTextures();
    const barkTex = createBarkTextures();
    const flutedTex = createFlutedOrnamentTextures();
    const giftTex = createGiftBoxTexture();

    const caneCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.52, 0),
        new THREE.Vector3(0, 0.32, 0),
        new THREE.Vector3(0.11, 0.52, 0),
        new THREE.Vector3(0.32, 0.42, 0),
    ]);

    const geo = {
        foliage: createPineBoughGeometry(),
        sphere: new THREE.SphereGeometry(0.46, 26, 20),
        diamond: createCrystalDiamondGeometry(),
        miniJewel: new THREE.IcosahedronGeometry(0.26, 0),
        trunk: new THREE.CylinderGeometry(0.30, 0.44, 1.38, 8),
        gift: new THREE.BoxGeometry(1.18, 0.96, 1.18),
        garland: new THREE.OctahedronGeometry(0.17, 0),
        cane: new THREE.TubeGeometry(caneCurve, 16, 0.085, 8, false),
    };

    themeMats.foliage = new THREE.MeshStandardMaterial({
        color: theme.foliage,
        map: pineTex.map,
        bumpMap: pineTex.bumpMap,
        bumpScale: 0.24,
        metalness: 0.14,
        roughness: 0.56,
        emissive: theme.foliageEmissive,
        emissiveIntensity: 0.24,
    });

    themeMats.gold = new THREE.MeshPhysicalMaterial({
        color: theme.gold,
        bumpMap: flutedTex.bumpMap,
        bumpScale: 0.11,
        roughnessMap: flutedTex.roughnessMap,
        metalness: 0.96,
        roughness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        iridescence: 0.45,
        envMapIntensity: 2.3,
        emissive: theme.goldEmissive,
        emissiveIntensity: 0.24,
    });

    themeMats.accent = new THREE.MeshPhysicalMaterial({
        color: theme.accent,
        bumpMap: flutedTex.bumpMap,
        bumpScale: 0.08,
        metalness: 0.42,
        roughness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        iridescence: 0.55,
        envMapIntensity: 2.2,
        emissive: theme.accentEmissive,
        emissiveIntensity: 0.26,
    });

    themeMats.crystal = new THREE.MeshPhysicalMaterial({
        color: theme.crystal,
        metalness: 0.88,
        roughness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        iridescence: 0.95,
        iridescenceIOR: 1.45,
        envMapIntensity: 2.8,
        emissive: theme.crystalEmissive,
        emissiveIntensity: 0.36,
    });

    themeMats.garland = new THREE.MeshBasicMaterial({
        color: theme.sparkleA,
    });

    themeMats.trunk = new THREE.MeshStandardMaterial({
        color: theme.trunk,
        map: barkTex.map,
        bumpMap: barkTex.bumpMap,
        bumpScale: 0.22,
        metalness: 0.08,
        roughness: 0.84,
        emissive: 0x1a0b04,
        emissiveIntensity: 0.32,
    });

    themeMats.giftA = new THREE.MeshPhysicalMaterial({
        color: theme.giftA,
        map: giftTex,
        metalness: 0.25,
        roughness: 0.28,
        clearcoat: 0.7,
        emissive: theme.accentEmissive,
        emissiveIntensity: 0.25,
    });

    themeMats.giftB = new THREE.MeshPhysicalMaterial({
        color: theme.giftB,
        map: giftTex,
        metalness: 0.35,
        roughness: 0.24,
        clearcoat: 0.75,
        emissive: theme.foliageEmissive,
        emissiveIntensity: 0.28,
    });

    const caneMat = new THREE.MeshPhysicalMaterial({
        map: createCaneTexture(),
        roughness: 0.18,
        clearcoat: 0.9,
    });

    const kinds = [
        { type: 'BOX',          geo: geo.foliage,   mat: themeMats.foliage, weight: 0.50 },
        { type: 'GOLD_SPHERE',  geo: geo.sphere,    mat: themeMats.gold,    weight: 0.16 },
        { type: 'DIAMOND',      geo: geo.diamond,   mat: themeMats.crystal, weight: 0.11 },
        { type: 'RED',          geo: geo.sphere,    mat: themeMats.accent,  weight: 0.09 },
        { type: 'GARLAND',      geo: geo.garland,   mat: themeMats.garland, weight: 0.08 },
        { type: 'GOLD_BOX',     geo: geo.miniJewel, mat: themeMats.gold,    weight: 0.04 },
        { type: 'CANE',         geo: geo.cane,      mat: caneMat,           weight: 0.02 },
    ];

    const assignments = rollKinds(kinds, CONFIG.particles.count);

    kinds.forEach((kind, k) => {
        const total = assignments[k];
        if (!total) return;

        const instanced = makeInstancedMesh(kind.geo, kind.mat, total);

        for (let i = 0; i < total; i++) {
            const holder = new THREE.Object3D();
            if (kind.type === 'BOX') {
                holder.scale.setScalar(0.74 + Math.random() * 0.52);
            } else if (kind.type === 'GARLAND') {
                holder.scale.setScalar(0.7 + Math.random() * 0.65);
            } else if (kind.type === 'DIAMOND') {
                holder.scale.setScalar(0.55 + Math.random() * 0.55);
            } else {
                holder.scale.setScalar(0.5 + Math.random() * 0.48);
            }
            holder.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
            const p = new Particle(holder, kind.type, false, { mesh: instanced, index: i }, i / Math.max(total - 1, 1));
            particleSystem.push(p);
        }
    });

    // 逼真树皮实木主干
    const trunkCount = 110;
    const trunkInstanced = makeInstancedMesh(geo.trunk, themeMats.trunk, trunkCount);
    for (let i = 0; i < trunkCount; i++) {
        const holder = new THREE.Object3D();
        holder.scale.setScalar(0.85 + Math.random() * 0.35);
        holder.rotation.set((Math.random() - 0.5) * 0.12, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.12);
        particleSystem.push(
            new Particle(holder, 'TRUNK', false, { mesh: trunkInstanced, index: i }, i / (trunkCount - 1))
        );
    }

    // 树底精美丝带圣诞礼盒群（14个高奢礼盒环绕树脚，炸裂时也会飞入星云）
    const giftCountA = 7;
    const giftCountB = 7;
    const giftInstA = makeInstancedMesh(geo.gift, themeMats.giftA, giftCountA);
    const giftInstB = makeInstancedMesh(geo.gift, themeMats.giftB, giftCountB);
    for (let i = 0; i < giftCountA; i++) {
        const holder = new THREE.Object3D();
        holder.scale.setScalar(0.75 + Math.random() * 0.55);
        particleSystem.push(new Particle(holder, 'GIFT', false, { mesh: giftInstA, index: i }, (i * 2) / 14));
    }
    for (let i = 0; i < giftCountB; i++) {
        const holder = new THREE.Object3D();
        holder.scale.setScalar(0.72 + Math.random() * 0.52);
        particleSystem.push(new Particle(holder, 'GIFT', false, { mesh: giftInstB, index: i }, (i * 2 + 1) / 14));
    }

    // 树底双层璀璨星尘光环
    const baseRingCount = 128;
    const baseRingInstanced = makeInstancedMesh(geo.garland, themeMats.garland, baseRingCount);
    for (let i = 0; i < baseRingCount; i++) {
        const holder = new THREE.Object3D();
        holder.scale.setScalar(0.55 + Math.random() * 0.72);
        particleSystem.push(
            new Particle(holder, 'BASE_RING', false, { mesh: baseRingInstanced, index: i }, i / baseRingCount)
        );
    }

    // 树底霜雪星光魔法光晕盘
    createBaseFloorHalo(theme);

    // 立体八芒伯利恒水晶树顶星 + 旋转光芒光晕
    starGroup = createBethlehemStar(theme);
    mainGroup.add(starGroup);

    // 千颗四芒星光学闪烁彩灯串（让整棵树极其闪耀！）
    createSparkleSystem(theme);

    // 互动许愿流星 & 璀璨烟花系统
    createFireworkSystem(theme);
}

function createBaseFloorHalo(theme) {
    const geo = new THREE.PlaneGeometry(18, 18);
    geo.rotateX(-Math.PI / 2);
    baseFloorMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
            uTime: { value: 0 },
            uColor: { value: new THREE.Color(theme.haloColor) },
            uOpacity: { value: 0.75 },
        },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform float uTime;
            uniform vec3 uColor;
            uniform float uOpacity;
            varying vec2 vUv;
            void main() {
                vec2 p = (vUv - 0.5) * 2.0;
                float r = length(p);
                if (r > 1.0) discard;
                float angle = atan(p.y, p.x);

                float softGlow = exp(-r * r * 3.8) * 0.42;
                float ring1 = exp(-pow((r - 0.56) * 22.0, 2.0)) * (0.5 + 0.5 * sin(angle * 12.0 + uTime * 1.4));
                float ring2 = exp(-pow((r - 0.84) * 28.0, 2.0)) * (0.45 + 0.55 * sin(angle * 18.0 - uTime * 1.1));
                float alpha = (softGlow + ring1 * 0.45 + ring2 * 0.30) * (1.0 - smoothstep(0.85, 1.0, r)) * uOpacity;

                gl_FragColor = vec4(uColor, alpha);
            }
        `,
    });
    baseFloorMesh = new THREE.Mesh(geo, baseFloorMat);
    baseFloorMesh.position.set(0, -CONFIG.particles.treeHeight / 2 - 2.95, 0);
    mainGroup.add(baseFloorMesh);
}

/** 立体八芒伯利恒钻石树顶星 + 旋转光学星芒光晕 */
function createBethlehemStar(theme) {
    const group = new THREE.Group();
    group.position.set(0, CONFIG.particles.treeHeight / 2 + 2.7, 0);

    starCoreMat = new THREE.MeshPhysicalMaterial({
        color: theme.starCore,
        emissive: theme.starEmissive,
        emissiveIntensity: 0.72,
        metalness: 1.0,
        roughness: 0.06,
        clearcoat: 1.0,
        envMapIntensity: 2.8,
    });

    starCrystalMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        emissive: theme.haloColor,
        emissiveIntensity: 0.42,
        metalness: 0.9,
        roughness: 0.04,
        clearcoat: 1.0,
        iridescence: 1.0,
        envMapIntensity: 3.0,
    });

    // 4 根立体拉长四棱锥组成主十字巨芒
    const spikeLong = new THREE.ConeGeometry(0.42, 2.35, 4);
    const dirsLong = [
        [0, 1, 0, 0, 0, 0],
        [0, -1, 0, Math.PI, 0, 0],
        [1, 0, 0, 0, 0, -Math.PI / 2],
        [-1, 0, 0, 0, 0, Math.PI / 2],
    ];
    for (const [dx, dy, dz, rx, ry, rz] of dirsLong) {
        const m = new THREE.Mesh(spikeLong, starCoreMat);
        m.position.set(dx * 1.05, dy * 1.05, dz * 1.05);
        m.rotation.set(rx, ry, rz);
        group.add(m);
    }

    // 4 根斜向次级钻石光芒 + 前后立体纵轴光芒
    const spikeMid = new THREE.ConeGeometry(0.28, 1.48, 4);
    const diagAngles = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
    for (const a of diagAngles) {
        const m = new THREE.Mesh(spikeMid, starCrystalMat);
        m.position.set(Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0);
        m.rotation.z = a - Math.PI / 2;
        group.add(m);
    }
    const spikeZ = new THREE.ConeGeometry(0.30, 1.25, 4);
    const zFront = new THREE.Mesh(spikeZ, starCrystalMat);
    zFront.rotation.x = Math.PI / 2;
    zFront.position.z = 0.56;
    const zBack = new THREE.Mesh(spikeZ, starCrystalMat);
    zBack.rotation.x = -Math.PI / 2;
    zBack.position.z = -0.56;
    group.add(zFront, zBack);

    // 中心璀璨钻石核心
    const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), starCoreMat);
    group.add(centerGem);

    // 光学星芒光晕牌（Shader 渲染柔和光环 + 旋转射线）
    starHaloMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
            uTime: { value: 0 },
            uColor: { value: new THREE.Color(theme.haloColor) },
            uIntensity: { value: 1.0 },
        },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform float uTime;
            uniform vec3 uColor;
            uniform float uIntensity;
            varying vec2 vUv;
            void main() {
                vec2 p = (vUv - 0.5) * 2.0;
                float r = length(p);
                if (r > 1.0) discard;
                float ang = atan(p.y, p.x);

                float core = exp(-r * r * 14.0);
                float rays4 = pow(abs(cos(ang * 2.0 + uTime * 0.35)), 34.0) * exp(-r * 3.0);
                float rays8 = pow(abs(cos(ang * 4.0 - uTime * 0.25)), 24.0) * exp(-r * 4.5) * 0.45;
                float ring = exp(-pow((r - 0.40) * 18.0, 2.0)) * 0.14;

                float glow = (core * 0.48 + rays4 * 0.65 + rays8 + ring) * (1.0 - smoothstep(0.72, 1.0, r)) * uIntensity;
                vec3 col = mix(uColor, vec3(1.0, 0.99, 0.94), clamp(core * 0.85, 0.0, 1.0));
                gl_FragColor = vec4(col, clamp(glow, 0.0, 0.82));
            }
        `,
    });
    const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), starHaloMat);
    haloMesh.name = 'star-halo';
    group.add(haloMesh);

    return group;
}

/** 千颗四芒星光学闪烁彩灯串（双螺旋流光灯带 + 针叶深处微光星芒） */
function createSparkleSystem(theme) {
    const count = CONFIG.particles.sparkleCount || 900;
    sparkleCountActive = count;

    sparkleTreePos = new Float32Array(count * 3);
    sparkleScatterPos = new Float32Array(count * 3);
    sparkleCurrPos = new Float32Array(count * 3);

    const aPhase = new Float32Array(count);
    const aSpeed = new Float32Array(count);
    const aSize = new Float32Array(count);
    const aColorIdx = new Float32Array(count);

    const h = CONFIG.particles.treeHeight;
    const maxR = CONFIG.particles.treeRadius;
    const treeOffsetY = 1.4;

    for (let i = 0; i < count; i++) {
        let tx, ty, tz;
        if (i < count * 0.56) {
            // 双螺旋高密流光灯带（两条相位差 180° 的璀璨星河丝带缠绕树身）
            const strand = i % 2;
            const t = (i / (count * 0.56));
            ty = t * h - h / 2 + treeOffsetY + (Math.random() - 0.5) * 0.28;
            const r = Math.max(maxR * (1.0 - t), 0.35) * 1.06 + (Math.random() - 0.5) * 0.22;
            const angle = t * Math.PI * 2 * 7.0 + strand * Math.PI + (Math.random() - 0.5) * 0.12;
            tx = Math.cos(angle) * r;
            tz = Math.sin(angle) * r;
            aSize[i] = 5.5 + Math.random() * 7.0;
            aColorIdx[i] = strand === 0 ? 0.0 : 0.5;
        } else if (i < count * 0.88) {
            // 镶嵌在冷杉松枝表层的钻闪彩灯（让整棵树从内到外闪闪发光）
            const t = 1 - Math.sqrt(Math.random());
            ty = t * h - h / 2 + treeOffsetY;
            const tierWave = 1.0 + 0.11 * Math.sin(t * Math.PI * 18);
            const r = Math.max(maxR * (1.0 - t) * tierWave, 0.45) * (0.86 + Math.random() * 0.2);
            const angle = Math.random() * Math.PI * 2;
            tx = Math.cos(angle) * r;
            tz = Math.sin(angle) * r;
            aSize[i] = 6.0 + Math.random() * 8.5;
            aColorIdx[i] = Math.random() < 0.45 ? 0.0 : Math.random() < 0.7 ? 0.5 : 1.0;
        } else {
            // 环绕圣诞树漂浮的仙女魔法星光微尘
            const t = Math.random();
            ty = t * (h + 4) - h / 2 + treeOffsetY - 1.5;
            const r = maxR * (1.05 - t * 0.65) + 1.2 + Math.random() * 3.2;
            const angle = Math.random() * Math.PI * 2;
            tx = Math.cos(angle) * r;
            tz = Math.sin(angle) * r;
            aSize[i] = 4.2 + Math.random() * 5.8;
            aColorIdx[i] = 0.5;
        }

        sparkleTreePos[i * 3] = tx;
        sparkleTreePos[i * 3 + 1] = ty;
        sparkleTreePos[i * 3 + 2] = tz;

        sparkleCurrPos[i * 3] = tx;
        sparkleCurrPos[i * 3 + 1] = ty;
        sparkleCurrPos[i * 3 + 2] = tz;

        // 星云炸裂时的深空散布坐标
        const sr = 10 + Math.random() * 20;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        sparkleScatterPos[i * 3] = sr * Math.sin(phi) * Math.cos(theta);
        sparkleScatterPos[i * 3 + 1] = sr * Math.sin(phi) * Math.sin(theta);
        sparkleScatterPos[i * 3 + 2] = sr * Math.cos(phi);

        aPhase[i] = Math.random() * Math.PI * 2;
        aSpeed[i] = 1.6 + Math.random() * 3.8;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(sparkleCurrPos, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(aSpeed, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
    geo.setAttribute('aColorIdx', new THREE.BufferAttribute(aColorIdx, 1));

    sparkleMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
            uTime: { value: 0 },
            uSparkleBoost: { value: STATE.sparkleLevel },
            uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
            uColA: { value: new THREE.Color(theme.sparkleA) },
            uColB: { value: new THREE.Color(theme.sparkleB) },
            uColC: { value: new THREE.Color(theme.sparkleC) },
        },
        vertexShader: `
            attribute float aPhase;
            attribute float aSpeed;
            attribute float aSize;
            attribute float aColorIdx;
            uniform float uTime;
            uniform float uSparkleBoost;
            uniform float uPixelRatio;
            uniform vec3 uColA;
            uniform vec3 uColB;
            uniform vec3 uColC;
            varying vec3 vColor;
            varying float vTwinkle;
            void main() {
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                gl_Position = projectionMatrix * mv;

                float wave = 0.5 + 0.5 * sin(uTime * aSpeed + aPhase);
                // 陡峭闪光曲线：产生钻石般细碎骤亮的璀璨感，绝不糊成白团
                float flash = pow(wave, 4.2);
                vTwinkle = 0.18 + 0.82 * flash;

                vec3 c1 = mix(uColA, uColB, smoothstep(0.0, 0.5, aColorIdx));
                vColor = mix(c1, uColC, smoothstep(0.5, 1.0, aColorIdx));

                float distScale = 44.0 / max(-mv.z, 10.0);
                float rawSz = aSize * uPixelRatio * distScale * (0.68 + 0.62 * flash) * (0.75 + 0.25 * uSparkleBoost);
                gl_PointSize = clamp(rawSz, 3.0, 26.0 * uPixelRatio);
            }
        `,
        fragmentShader: `
            varying vec3 vColor;
            varying float vTwinkle;
            void main() {
                vec2 uv = gl_PointCoord - 0.5;
                float d = length(uv);
                if (d > 0.5) discard;

                // 针尖钻石强光点 + 利落细长四芒星光学衍射尖峰
                float core = exp(-d * d * 115.0);
                float spikeH = exp(-abs(uv.y) * 52.0) * exp(-abs(uv.x) * 6.5);
                float spikeV = exp(-abs(uv.x) * 52.0) * exp(-abs(uv.y) * 6.5);
                float softHalo = exp(-d * d * 24.0) * 0.20;

                float intensity = clamp(core * 1.05 + (spikeH + spikeV) * 0.68 + softHalo, 0.0, 1.0);
                vec3 finalCol = mix(vColor, vec3(1.0), clamp(core * 0.9, 0.0, 1.0));
                gl_FragColor = vec4(finalCol, intensity * vTwinkle * 0.82);
            }
        `,
    });

    sparklePoints = new THREE.Points(geo, sparkleMat);
    sparklePoints.frustumCulled = false;
    mainGroup.add(sparklePoints);
}

/** 许愿流星 & 烟花粒子爆发系统 */
function createFireworkSystem(theme) {
    fwPos = new Float32Array(FIREWORK_POOL * 3);
    fwVel = new Float32Array(FIREWORK_POOL * 3);
    fwLife = new Float32Array(FIREWORK_POOL);
    fwMaxLife = new Float32Array(FIREWORK_POOL);
    fwSizes = new Float32Array(FIREWORK_POOL);

    for (let i = 0; i < FIREWORK_POOL; i++) {
        fwPos[i * 3 + 1] = -999;
        fwLife[i] = 0;
        fwMaxLife[i] = 1;
        fwSizes[i] = 0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(fwPos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(fwSizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(FIREWORK_POOL), 1));

    fwMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
            uColorA: { value: new THREE.Color(theme.sparkleA) },
            uColorB: { value: new THREE.Color(theme.sparkleB) },
            uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        },
        vertexShader: `
            attribute float aSize;
            attribute float aAlpha;
            uniform float uPixelRatio;
            varying float vAlpha;
            void main() {
                vAlpha = aAlpha;
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                gl_Position = projectionMatrix * mv;
                gl_PointSize = clamp(aSize * uPixelRatio * (46.0 / max(-mv.z, 8.0)), 3.0, 22.0 * uPixelRatio);
            }
        `,
        fragmentShader: `
            uniform vec3 uColorA;
            uniform vec3 uColorB;
            varying float vAlpha;
            void main() {
                if (vAlpha <= 0.01) discard;
                vec2 uv = gl_PointCoord - 0.5;
                float d = length(uv);
                if (d > 0.5) discard;
                float core = exp(-d * d * 32.0);
                float spike = exp(-abs(uv.x) * 24.0) * exp(-abs(uv.y) * 5.0)
                            + exp(-abs(uv.y) * 24.0) * exp(-abs(uv.x) * 5.0);
                float a = clamp(core + spike * 0.65, 0.0, 1.0) * vAlpha;
                vec3 col = mix(uColorA, uColorB, clamp(core, 0.0, 1.0));
                gl_FragColor = vec4(col, a);
            }
        `,
    });

    fwPoints = new THREE.Points(geo, fwMat);
    fwPoints.frustumCulled = false;
    mainGroup.add(fwPoints);
}

function spawnSpark(x, y, z, vx, vy, vz, life, size) {
    const idx = fwCursor;
    fwCursor = (fwCursor + 1) % FIREWORK_POOL;
    fwPos[idx * 3] = x;
    fwPos[idx * 3 + 1] = y;
    fwPos[idx * 3 + 2] = z;
    fwVel[idx * 3] = vx;
    fwVel[idx * 3 + 1] = vy;
    fwVel[idx * 3 + 2] = vz;
    fwLife[idx] = life;
    fwMaxLife[idx] = life;
    fwSizes[idx] = size;
}

/** 触发璀璨星光烟花爆发（可用于换主题、开礼盒、点烟花按钮） */
export function triggerSparkleBurst(cx = 0, cy = 8.5, cz = 0, count = 88) {
    for (let i = 0; i < count; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 5.5 + Math.random() * 13.5;
        spawnSpark(
            cx + (Math.random() - 0.5) * 0.8,
            cy + (Math.random() - 0.5) * 0.8,
            cz + (Math.random() - 0.5) * 0.8,
            Math.sin(phi) * Math.cos(theta) * speed,
            Math.cos(phi) * speed + 2.2,
            Math.sin(phi) * Math.sin(theta) * speed,
            0.9 + Math.random() * 1.1,
            8 + Math.random() * 11
        );
    }
}

/** 放飞一颗沿圣诞树螺旋直冲树顶星并绽放烟花的 3D 许愿流星！ */
export function launchWishStar() {
    activeWishComets.push({
        progress: 0,
        startAngle: Math.random() * Math.PI * 2,
    });
}

/** 实时切换整棵圣诞树的奢华皮肤主题 */
export function applyTreeTheme(theme) {
    if (themeMats.foliage) {
        themeMats.foliage.color.setHex(theme.foliage);
        themeMats.foliage.emissive.setHex(theme.foliageEmissive);
    }
    if (themeMats.gold) {
        themeMats.gold.color.setHex(theme.gold);
        themeMats.gold.emissive.setHex(theme.goldEmissive);
    }
    if (themeMats.accent) {
        themeMats.accent.color.setHex(theme.accent);
        themeMats.accent.emissive.setHex(theme.accentEmissive);
    }
    if (themeMats.crystal) {
        themeMats.crystal.color.setHex(theme.crystal);
        themeMats.crystal.emissive.setHex(theme.crystalEmissive);
    }
    if (themeMats.garland) {
        themeMats.garland.color.setHex(theme.sparkleA);
    }
    if (themeMats.trunk) {
        themeMats.trunk.color.setHex(theme.trunk);
    }
    if (themeMats.giftA) {
        themeMats.giftA.color.setHex(theme.giftA);
        themeMats.giftA.emissive.setHex(theme.accentEmissive);
    }
    if (themeMats.giftB) {
        themeMats.giftB.color.setHex(theme.giftB);
        themeMats.giftB.emissive.setHex(theme.foliageEmissive);
    }
    if (starCoreMat) {
        starCoreMat.color.setHex(theme.starCore);
        starCoreMat.emissive.setHex(theme.starEmissive);
    }
    if (starCrystalMat) {
        starCrystalMat.emissive.setHex(theme.haloColor);
    }
    if (starHaloMat) {
        starHaloMat.uniforms.uColor.value.setHex(theme.haloColor);
    }
    if (baseFloorMat) {
        baseFloorMat.uniforms.uColor.value.setHex(theme.haloColor);
    }
    if (sparkleMat) {
        sparkleMat.uniforms.uColA.value.setHex(theme.sparkleA);
        sparkleMat.uniforms.uColB.value.setHex(theme.sparkleB);
        sparkleMat.uniforms.uColC.value.setHex(theme.sparkleC);
    }
    if (fwMat) {
        fwMat.uniforms.uColorA.value.setHex(theme.sparkleA);
        fwMat.uniforms.uColorB.value.setHex(theme.sparkleB);
    }
}

function rollKinds(kinds, total) {
    const counts = new Array(kinds.length).fill(0);
    for (let i = 0; i < total; i++) {
        let r = Math.random();
        let k = 0;
        while (k < kinds.length - 1 && (r -= kinds[k].weight) >= 0) k++;
        counts[k]++;
    }
    return counts;
}

function makeInstancedMesh(geometry, material, count) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mainGroup.add(mesh);
    return registerInstancedMesh(mesh);
}

/** 每帧更新树顶八芒星、四芒星彩灯串形态过渡、地面光环与许愿烟花 */
export function updateStar(dt = 0.016) {
    const t = clock.elapsedTime;
    const isScattered = STATE.mode === 'SCATTER' || STATE.mode === 'FOCUS';

    if (starGroup) {
        starGroup.rotation.y = Math.sin(t * 0.65) * 0.45;
        const halo = starGroup.getObjectByName('star-halo');
        if (halo) halo.lookAt(camera.position);

        if (starCoreMat) {
            starCoreMat.emissiveIntensity = (0.68 + 0.28 * Math.sin(t * 2.4)) * STATE.sparkleLevel;
        }
        if (starHaloMat) {
            starHaloMat.uniforms.uTime.value = t;
            starHaloMat.uniforms.uIntensity.value = (0.55 + 0.20 * Math.sin(t * 2.1)) * STATE.sparkleLevel;
        }
        const targetScale = STATE.mode === 'GALLERY' ? 0.68 : 1.0 + 0.03 * Math.sin(t * 2.0);
        const s = THREE.MathUtils.lerp(starGroup.scale.x, targetScale, damp(3.5, dt));
        starGroup.scale.setScalar(s);
        const targetStarY = (CONFIG.particles.treeHeight / 2 + 2.7) * (STATE.mode === 'GALLERY' ? 0.68 : 1.0);
        starGroup.position.y = THREE.MathUtils.lerp(starGroup.position.y, targetStarY, damp(3.5, dt));
    }

    if (baseFloorMat && baseFloorMesh) {
        baseFloorMat.uniforms.uTime.value = t;
        const targetOp = isScattered ? 0.08 : STATE.mode === 'GALLERY' ? 0.52 : 0.78;
        baseFloorMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(
            baseFloorMat.uniforms.uOpacity.value,
            targetOp,
            damp(3.0, dt)
        );
        const targetFloorY = (-CONFIG.particles.treeHeight / 2 - 2.95) * (STATE.mode === 'GALLERY' ? 0.68 : 1.0);
        baseFloorMesh.position.y = THREE.MathUtils.lerp(baseFloorMesh.position.y, targetFloorY, damp(3.5, dt));
        const targetFloorS = STATE.mode === 'GALLERY' ? 0.72 : 1.0;
        baseFloorMesh.scale.setScalar(THREE.MathUtils.lerp(baseFloorMesh.scale.x, targetFloorS, damp(3.5, dt)));
    }

    // 更新千颗四芒星彩灯坐标与闪耀度
    if (sparklePoints && sparkleMat) {
        sparkleMat.uniforms.uTime.value = t;
        sparkleMat.uniforms.uSparkleBoost.value = STATE.sparkleLevel;
        const src = isScattered ? sparkleScatterPos : sparkleTreePos;
        const scaleMult = STATE.mode === 'GALLERY' ? 0.68 : 1.0;
        const k = damp(2.6, dt);
        for (let i = 0; i < sparkleCountActive * 3; i++) {
            sparkleCurrPos[i] += (src[i] * scaleMult - sparkleCurrPos[i]) * k;
        }
        sparklePoints.geometry.attributes.position.needsUpdate = true;
    }

    // 更新许愿流星轨道
    if (activeWishComets.length) {
        const h = CONFIG.particles.treeHeight;
        const maxR = CONFIG.particles.treeRadius;
        for (let i = activeWishComets.length - 1; i >= 0; i--) {
            const c = activeWishComets[i];
            c.progress += dt * 0.62;
            const p = Math.min(1, c.progress);
            const y = -h / 2 - 1.0 + p * (h + 3.8);
            const r = Math.max(maxR * (1 - p) + 1.1, 0.35);
            const angle = c.startAngle + p * Math.PI * 5.2;
            const cx = Math.cos(angle) * r;
            const cz = Math.sin(angle) * r;

            // 沿途播撒璀璨金色星尾
            for (let s = 0; s < 3; s++) {
                spawnSpark(
                    cx + (Math.random() - 0.5) * 0.35,
                    y + (Math.random() - 0.5) * 0.35,
                    cz + (Math.random() - 0.5) * 0.35,
                    (Math.random() - 0.5) * 2.2,
                    -0.8 + Math.random() * 1.4,
                    (Math.random() - 0.5) * 2.2,
                    0.55 + Math.random() * 0.45,
                    10 + Math.random() * 9
                );
            }

            if (c.progress >= 1) {
                triggerSparkleBurst(0, h / 2 + 2.7, 0, 110);
                activeWishComets.splice(i, 1);
            }
        }
    }

    // 更新烟花粒子物理
    if (fwPoints) {
        const alphaAttr = fwPoints.geometry.attributes.aAlpha.array;
        let anyActive = false;
        for (let i = 0; i < FIREWORK_POOL; i++) {
            if (fwLife[i] > 0) {
                anyActive = true;
                fwLife[i] -= dt;
                const ratio = Math.max(0, fwLife[i] / fwMaxLife[i]);
                fwPos[i * 3] += fwVel[i * 3] * dt;
                fwPos[i * 3 + 1] += fwVel[i * 3 + 1] * dt;
                fwPos[i * 3 + 2] += fwVel[i * 3 + 2] * dt;
                fwVel[i * 3] *= 0.965;
                fwVel[i * 3 + 1] = fwVel[i * 3 + 1] * 0.965 - 3.6 * dt;
                fwVel[i * 3 + 2] *= 0.965;
                alphaAttr[i] = ratio * ratio;
            } else {
                alphaAttr[i] = 0;
            }
        }
        if (anyActive) {
            fwPoints.geometry.attributes.position.needsUpdate = true;
            fwPoints.geometry.attributes.aSize.needsUpdate = true;
            fwPoints.geometry.attributes.aAlpha.needsUpdate = true;
        }
    }
}

export function createDust() {
    const count = CONFIG.particles.dustCount;
    if (!count) return;

    const geometry = new THREE.OctahedronGeometry(0.09, 0);
    const material = new THREE.MeshBasicMaterial({ color: 0xfff0c2, transparent: true, opacity: 0.85 });
    themeMats.dust = material;
    const instanced = makeInstancedMesh(geometry, material, count);

    for (let i = 0; i < count; i++) {
        const holder = new THREE.Object3D();
        holder.scale.setScalar(0.45 + Math.random() * 0.95);
        particleSystem.push(new Particle(holder, 'DUST', true, { mesh: instanced, index: i }));
    }
}
