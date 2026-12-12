/**
 * Three.js 场景：动态极光星穹背景、移动高光环灯（让水晶和浮雕球不断闪耀）、高级 Bloom 后期、多主题平滑切换。
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { CONFIG, STATE, getActiveTheme } from './config.js';

export let scene;
export let camera;
export let renderer;
export let composer;
export let controls;
export let mainGroup;
export const clock = new THREE.Clock();

let bloomPass = null;
let innerLight = null;
let lowerCoreLight = null;
let orbitLightA = null;
let orbitLightB = null;
let spotGold = null;
let spotRim = null;
let auroraMat = null;
let skyStars = null;

/** 按视口比例计算理想相机距离：竖屏手机自动拉远，视频录制模式(?video=1)预留底部字幕安全区彻底杜绝遮挡 */
export function getIdealCameraZ() {
    const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    const isVideo = new URLSearchParams(location.search).get('video') === '1';
    if (isVideo) {
        return aspect < 0.7 ? 74 : 65;
    }
    if (aspect < 1) {
        return Math.min(82, Math.max(58, 36.5 / aspect));
    }
    return 53;
}

export function getIdealTargetY() {
    const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    const isVideo = new URLSearchParams(location.search).get('video') === '1';
    if (isVideo) {
        return aspect < 0.7 ? -5.4 : -4.8;
    }
    return aspect < 1 ? -2.2 : -1.5;
}

export function initScene() {
    const container = document.getElementById('canvas-container');
    const theme = getActiveTheme();

    scene = new THREE.Scene();
    scene.background = new THREE.Color(theme.bg);
    scene.fog = new THREE.FogExp2(theme.fog, 0.0095);

    const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 1000);
    camera.position.set(0, getIdealTargetY(), getIdealCameraZ());

    const preserveBuf = new URLSearchParams(location.search).get('video') === '1';
    renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: preserveBuf,
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, CONFIG.render.pixelRatio));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.appendChild(renderer.domElement);

    mainGroup = new THREE.Group();
    scene.add(mainGroup);

    setupEnvironment();
    setupSkyDome(theme);
    setupLights(theme);
    setupControls();
    setupPostProcessing();

    window.addEventListener('resize', onResize);
}

function setupEnvironment() {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;
    pmrem.dispose();
}

/** 深邃流动极光幕 + 璀璨深空星穹（消除单调纯黑背景） */
function setupSkyDome(theme) {
    const domeGeo = new THREE.SphereGeometry(260, 32, 24);
    auroraMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
            uTime: { value: 0 },
            uBg: { value: new THREE.Color(theme.bg) },
            uAuroraA: { value: new THREE.Color(theme.auroraA) },
            uAuroraB: { value: new THREE.Color(theme.auroraB) },
        },
        vertexShader: `
            varying vec3 vWorldPos;
            void main() {
                vec4 wp = modelMatrix * vec4(position, 1.0);
                vWorldPos = normalize(position);
                gl_Position = projectionMatrix * viewMatrix * wp;
            }
        `,
        fragmentShader: `
            uniform float uTime;
            uniform vec3 uBg;
            uniform vec3 uAuroraA;
            uniform vec3 uAuroraB;
            varying vec3 vWorldPos;

            float wave(vec2 p, float t) {
                float a = sin(p.x * 3.2 + t * 0.45) * cos(p.y * 2.4 - t * 0.3);
                float b = sin(p.x * 6.5 - t * 0.65 + p.y * 4.0) * 0.5;
                return (a + b) * 0.5 + 0.5;
            }

            void main() {
                vec3 dir = normalize(vWorldPos);
                float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

                // 顶部略暗、地平线微光渐层
                vec3 col = mix(uBg * 0.72, uBg * 1.45, smoothstep(0.05, 0.55, h));

                // 流动极光帘幕（在树背后柔和摇曳）
                float band = smoothstep(0.18, 0.52, h) * (1.0 - smoothstep(0.58, 0.92, h));
                float n1 = wave(dir.xz * 2.1, uTime);
                float n2 = wave(dir.xz * 3.4 + vec2(1.7, -0.9), uTime * 0.8);
                float curtain = pow(clamp(n1 * n2 * 1.45, 0.0, 1.0), 1.65) * band;

                vec3 aurora = mix(uAuroraA, uAuroraB, smoothstep(-0.6, 0.6, dir.x + sin(uTime * 0.25) * 0.4));
                col += aurora * curtain * 0.85;

                // 底部柔和星光反光雾
                float floorGlow = pow(max(0.0, 1.0 - abs(dir.y + 0.22) * 3.2), 2.5);
                col += uAuroraA * floorGlow * 0.22;

                gl_FragColor = vec4(col, 1.0);
            }
        `,
    });
    const dome = new THREE.Mesh(domeGeo, auroraMat);
    dome.renderOrder = -10;
    scene.add(dome);

    // 远景璀璨星空点（独立于飘雪，增加宇宙纵深）
    const starCount = 460;
    const pos = new Float32Array(starCount * 3);
    const sz = new Float32Array(starCount);
    const phase = new Float32Array(starCount);
    for (let i = 0; i < starCount; i++) {
        const r = 135 + Math.random() * 85;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        pos[i * 3 + 1] = r * Math.cos(phi);
        pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
        sz[i] = 1.4 + Math.random() * 3.2;
        phase[i] = Math.random() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));

    const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
            uTime: { value: 0 },
            uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        },
        vertexShader: `
            attribute float aSize;
            attribute float aPhase;
            uniform float uTime;
            uniform float uPixelRatio;
            varying float vAlpha;
            void main() {
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                gl_Position = projectionMatrix * mv;
                float tw = 0.52 + 0.48 * sin(uTime * 1.9 + aPhase);
                vAlpha = tw * 0.78;
                gl_PointSize = aSize * uPixelRatio * (180.0 / max(-mv.z, 10.0)) * (0.85 + 0.3 * tw);
            }
        `,
        fragmentShader: `
            varying float vAlpha;
            void main() {
                vec2 uv = gl_PointCoord - 0.5;
                float d = length(uv);
                if (d > 0.5) discard;
                float core = exp(-d * d * 26.0);
                float crossRay = exp(-abs(uv.x) * 26.0) * exp(-abs(uv.y) * 5.0)
                               + exp(-abs(uv.y) * 26.0) * exp(-abs(uv.x) * 5.0);
                float alpha = clamp(core + crossRay * 0.45, 0.0, 1.0) * vAlpha;
                gl_FragColor = vec4(vec3(0.95, 0.97, 1.0), alpha);
            }
        `,
    });
    skyStars = new THREE.Points(geo, mat);
    skyStars.frustumCulled = false;
    scene.add(skyStars);
}

function setupLights(theme) {
    scene.add(new THREE.AmbientLight(0xdbe8ff, 0.58));

    // 树冠内部双层暖光核（让松枝由内而外透出高级层次而不泛白）
    innerLight = new THREE.PointLight(theme.innerLight, 2.2, 30, 1.5);
    innerLight.position.set(0, 5.5, 0);
    mainGroup.add(innerLight);

    lowerCoreLight = new THREE.PointLight(theme.innerLight, 1.6, 26, 1.5);
    lowerCoreLight.position.set(0, -5.0, 0);
    mainGroup.add(lowerCoreLight);

    // 环绕树的双动态高光点光源：不断扫过金属浮雕球与钻石切面，产生真实闪烁珠光！
    orbitLightA = new THREE.PointLight(theme.spotA, 4.0, 42, 1.4);
    orbitLightA.position.set(14, 7, 14);
    scene.add(orbitLightA);

    orbitLightB = new THREE.PointLight(theme.spotB, 3.2, 42, 1.4);
    orbitLightB.position.set(-14, -2, 12);
    scene.add(orbitLightB);

    // 主轮廓聚光灯
    spotGold = new THREE.SpotLight(theme.spotA, 1250);
    spotGold.position.set(28, 42, 38);
    spotGold.angle = 0.58;
    spotGold.penumbra = 0.65;
    scene.add(spotGold);

    spotRim = new THREE.SpotLight(theme.spotB, 850);
    spotRim.position.set(-32, 24, -28);
    spotRim.angle = 0.65;
    spotRim.penumbra = 0.7;
    scene.add(spotRim);

    const fill = new THREE.DirectionalLight(0xfff1d0, 0.78);
    fill.position.set(0, 8, 48);
    scene.add(fill);
}

function setupControls() {
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.rotateSpeed = 0.75;
    controls.zoomSpeed = 0.85;
    controls.minDistance = CONFIG.camera.minDistance;
    controls.maxDistance = CONFIG.camera.maxDistance;
    controls.target.set(0, getIdealTargetY(), 0);

    controls.addEventListener('start', () => { STATE.userControllingCamera = true; });
    controls.addEventListener('end', () => { STATE.userControllingCamera = false; });

    controls.update();
}

function setupPostProcessing() {
    bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.44, 0.36, 0.78
    );
    bloomPass.threshold = 0.78;
    bloomPass.strength = 0.44;
    bloomPass.radius = 0.36;

    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(bloomPass);
}

export function applySceneTheme(theme) {
    if (!scene) return;
    scene.background.setHex(theme.bg);
    if (scene.fog) scene.fog.color.setHex(theme.fog);

    if (auroraMat) {
        auroraMat.uniforms.uBg.value.setHex(theme.bg);
        auroraMat.uniforms.uAuroraA.value.setHex(theme.auroraA);
        auroraMat.uniforms.uAuroraB.value.setHex(theme.auroraB);
    }
    if (innerLight) innerLight.color.setHex(theme.innerLight);
    if (lowerCoreLight) lowerCoreLight.color.setHex(theme.innerLight);
    if (orbitLightA) orbitLightA.color.setHex(theme.spotA);
    if (orbitLightB) orbitLightB.color.setHex(theme.spotB);
    if (spotGold) spotGold.color.setHex(theme.spotA);
    if (spotRim) spotRim.color.setHex(theme.spotB);
}

export function updateSceneAtmosphere() {
    const t = clock.elapsedTime;
    if (auroraMat) auroraMat.uniforms.uTime.value = t;
    if (skyStars) skyStars.material.uniforms.uTime.value = t;

    // 动态环绕高光灯缓缓扫过树身，让每一个浮雕金球和钻石切面持续闪烁！
    if (orbitLightA) {
        orbitLightA.position.set(
            Math.cos(t * 0.75) * 16,
            6.5 + Math.sin(t * 1.1) * 5.5,
            Math.sin(t * 0.75) * 16
        );
    }
    if (orbitLightB) {
        orbitLightB.position.set(
            Math.cos(-t * 0.55 + 2.2) * 17,
            -3.5 + Math.cos(t * 0.85) * 5.0,
            Math.sin(-t * 0.55 + 2.2) * 17
        );
    }
    if (innerLight) {
        innerLight.intensity = (2.0 + 0.55 * Math.sin(t * 2.1)) * STATE.sparkleLevel;
    }
    if (bloomPass) {
        bloomPass.strength = 0.30 * STATE.sparkleLevel + 0.10;
    }
}

export function resetCameraView() {
    camera.position.set(0, getIdealTargetY(), getIdealCameraZ());
    controls.target.set(0, getIdealTargetY(), 0);
    controls.update();
}

function onResize() {
    const w = window.innerWidth;
    const h = Math.max(window.innerHeight, 1);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    if (bloomPass) bloomPass.resolution.set(w, h);
    controls.target.y = getIdealTargetY();
}
