/**
 * 晶莹六角飘雪系统（支持主题染色 + 飘雪密度档位调节）
 */
import * as THREE from 'three';
import { CONFIG, STATE, getActiveTheme } from './config.js';
import { scene, clock } from './scene.js';
import { createSnowflakeTexture } from './utils.js';

const AREA = { x: 104, y: 62, z: 62 };
const RESET_BELOW = -31;
const RESET_TO = 31;

let snowSystem = null;
let snowMaterial = null;
let fallSpeeds = null;
let swayAmounts = null;

export function createSnow() {
    const count = CONFIG.particles.snowCount;
    const positions = new Float32Array(count * 3);
    fallSpeeds = new Float32Array(count);
    swayAmounts = new Float32Array(count);

    for (let i = 0; i < count; i++) {
        positions[i * 3] = THREE.MathUtils.randFloatSpread(AREA.x);
        positions[i * 3 + 1] = THREE.MathUtils.randFloatSpread(AREA.y);
        positions[i * 3 + 2] = THREE.MathUtils.randFloatSpread(AREA.z);

        fallSpeeds[i] = 5.5 + Math.random() * 11.5;
        swayAmounts[i] = 0.15 + Math.random() * 0.65;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const theme = getActiveTheme();
    snowMaterial = new THREE.PointsMaterial({
        color: theme.snowColor,
        size: 0.52,
        map: createSnowflakeTexture(),
        transparent: true,
        opacity: 0.86,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });

    snowSystem = new THREE.Points(geometry, snowMaterial);
    snowSystem.frustumCulled = false;
    scene.add(snowSystem);
}

export function applySnowTheme(theme) {
    if (snowMaterial) {
        snowMaterial.color.setHex(theme.snowColor);
    }
}

export function updateSnow(dt) {
    if (!snowSystem) return;
    const positions = snowSystem.geometry.attributes.position.array;
    const t = clock.elapsedTime;
    const speedMult = 0.72 + STATE.snowLevel * 0.42;

    if (snowMaterial) {
        snowMaterial.size = 0.46 * (0.75 + STATE.snowLevel * 0.35);
        snowMaterial.opacity = Math.min(0.95, 0.52 + STATE.snowLevel * 0.34);
    }

    for (let i = 0; i < CONFIG.particles.snowCount; i++) {
        positions[i * 3 + 1] -= fallSpeeds[i] * speedMult * dt;
        positions[i * 3] += Math.sin(t * 1.8 + i) * swayAmounts[i] * dt;

        if (positions[i * 3 + 1] < RESET_BELOW) {
            positions[i * 3] = THREE.MathUtils.randFloatSpread(AREA.x);
            positions[i * 3 + 1] = RESET_TO;
            positions[i * 3 + 2] = THREE.MathUtils.randFloatSpread(AREA.z);
        }
    }
    snowSystem.geometry.attributes.position.needsUpdate = true;
}
