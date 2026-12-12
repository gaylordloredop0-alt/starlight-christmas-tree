/**
 * 粒子运动：立体冷杉树形 / 散开星云 / 聚焦看照片 / 3D星环回忆馆（GALLERY）
 */
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { camera, mainGroup, clock } from './scene.js';
import { damp } from './utils.js';

const _tmpScale = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _tmpCamDir = new THREE.Vector3();
const _tmpFocusWorld = new THREE.Vector3();
const _invMatrix = new THREE.Matrix4();

export const particleSystem = [];
export const instancedMeshes = [];

export function registerInstancedMesh(mesh) {
    instancedMeshes.push(mesh);
    return mesh;
}

/** 根据当前相机朝向和竖屏比例，计算聚焦照片应该飞到的世界坐标 */
function computeFocusWorldPos(out) {
    camera.getWorldDirection(_tmpCamDir);
    const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    const dist = aspect < 0.7 ? 17.5 : aspect < 1 ? 15.5 : 14.0;
    out.copy(camera.position).addScaledVector(_tmpCamDir, dist);
    return out;
}

export class Particle {
    constructor(mesh, type, isDust = false, instanced = null, orderRatio = null) {
        this.mesh = mesh;
        this.type = type;
        this.isDust = isDust;
        this.instanced = instanced;
        this.orderRatio = orderRatio;

        this.posTree = new THREE.Vector3();
        this.posScatter = new THREE.Vector3();
        this.posGallery = new THREE.Vector3();
        this.treeAngle = 0;
        this.treeDroop = 0.25;
        this.baseScale = mesh.scale.x;

        const speedMult = type === 'PHOTO' ? 0.28 : 2.0;
        this.spinSpeed = new THREE.Vector3(
            (Math.random() - 0.5) * speedMult,
            (Math.random() - 0.5) * speedMult,
            (Math.random() - 0.5) * speedMult
        );

        this.calculatePositions();
    }

    calculatePositions() {
        this.randomizeScatterPosition(this.isDust ? 12 : 8.5, this.isDust ? 22 : 13.5);

        if (this.type === 'PHOTO') {
            this.posTree.set(0, 0, 0);
            this.posGallery.set(0, 0, 0);
            return;
        }

        const h = CONFIG.particles.treeHeight;
        const treeOffsetY = 1.4;

        // 树皮实木主干
        if (this.type === 'TRUNK') {
            const u = Math.random();
            const y = -h / 2 - 2.6 + u * 4.5;
            const maxR = 1.75 - u * 0.52;
            const r = maxR * (0.15 + 0.85 * Math.sqrt(Math.random()));
            const angle = Math.random() * Math.PI * 2;
            this.treeAngle = angle;
            this.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
            return;
        }

        // 树底丝带圣诞礼盒
        if (this.type === 'GIFT') {
            const ratio = this.orderRatio ?? Math.random();
            const angle = ratio * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
            const r = 3.0 + (ratio * 7 % 1) * 2.5 + Math.random() * 0.6;
            const y = -h / 2 - 2.45 + (this.baseScale - 0.8) * 0.35;
            this.treeAngle = angle + (Math.random() - 0.5) * 0.7;
            this.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
            return;
        }

        // 树底双层璀璨星尘光环
        if (this.type === 'BASE_RING') {
            const ratio = this.orderRatio ?? Math.random();
            const angle = ratio * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
            const ringChoice = Math.random() > 0.45 ? 1 : 0;
            const r = ringChoice ? (4.4 + Math.random() * 2.6) : (2.2 + Math.random() * 1.8);
            const y = -h / 2 - 2.82 + (Math.random() - 0.5) * 0.22;
            this.treeAngle = angle;
            this.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
            return;
        }

        // 晶闪双螺旋丝带珠链
        if (this.type === 'GARLAND') {
            const t = this.orderRatio ?? Math.random();
            const y = t * h - h / 2 + treeOffsetY;
            const r = Math.max(CONFIG.particles.treeRadius * (1.0 - t), 0.35) * 1.04;
            const angle = t * Math.PI * 2 * 7.0;
            this.treeAngle = angle;
            this.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
            return;
        }

        // 9 层自然微垂冷杉松枝轮廊（按圆锥面积均匀分布，饱满逼真）
        const t = 1 - Math.sqrt(Math.random());
        const y = t * h - h / 2 + treeOffsetY;

        // 9 层柔和下垂松枝阶梯波浪，让轮廓充满真实冷杉枝桠层次感
        const tierPhase = (t * 9.0) % 1.0;
        const boughFlare = 0.84 + 0.24 * Math.pow(1.0 - tierPhase, 0.72);
        const rMax = Math.max(CONFIG.particles.treeRadius * (1.0 - t * 0.98) * boughFlare, 0.38);
        const angle = Math.random() * Math.PI * 2;
        this.treeAngle = angle;
        this.treeDroop = 0.14 + (1.0 - t) * 0.26;

        // 松针填充立体厚度，高奢浮雕球 / 切面钻石点缀在树枝外沿闪耀
        const radial = this.type === 'BOX'
            ? (0.26 + Math.random() * 0.74)
            : this.type === 'DIAMOND'
                ? (0.94 + Math.random() * 0.14)
                : (0.87 + Math.random() * 0.16);
        const r = rMax * radial;

        this.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    }

    randomizeScatterPosition(minR, spread) {
        const r = minR + Math.random() * spread;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        this.posScatter.set(
            r * Math.sin(phi) * Math.cos(theta),
            r * Math.sin(phi) * Math.sin(theta),
            r * Math.cos(phi)
        );
    }

    update(dt, mode, focusTargetMesh) {
        const isFocused = mode === 'FOCUS' && this.mesh === focusTargetMesh;

        let target;
        if (isFocused) {
            _invMatrix.copy(mainGroup.matrixWorld).invert();
            computeFocusWorldPos(_tmpFocusWorld);
            target = _tmpTarget.copy(_tmpFocusWorld).applyMatrix4(_invMatrix);
        } else if (mode === 'GALLERY') {
            if (this.type === 'PHOTO') {
                target = this.posGallery;
            } else {
                // 星环回忆馆模式下，圣诞树优雅缩放在星环中央绽放微光
                target = _tmpTarget.copy(this.posTree).multiplyScalar(0.68);
            }
        } else if (mode === 'SCATTER' || mode === 'FOCUS') {
            target = this.posScatter;
        } else {
            target = this.posTree;
        }

        this.mesh.position.lerp(target, damp(isFocused ? 11.0 : mode === 'GALLERY' ? 4.2 : 2.3, dt));

        if (mode === 'SCATTER') {
            this.mesh.rotation.x += this.spinSpeed.x * dt;
            this.mesh.rotation.y += this.spinSpeed.y * dt;
            this.mesh.rotation.z += this.spinSpeed.z * dt;
        } else if (mode === 'GALLERY') {
            if (this.type === 'PHOTO') {
                // 星环画廊中的每张照片向外面向观众，优雅起伏
                this.mesh.lookAt(0, this.mesh.position.y, 0);
                this.mesh.rotateY(Math.PI);
            } else if (this.type === 'BOX') {
                const k = damp(2.0, dt);
                this.mesh.rotation.x = THREE.MathUtils.lerp(this.mesh.rotation.x, this.treeDroop, k);
                this.mesh.rotation.y = THREE.MathUtils.lerp(this.mesh.rotation.y, Math.atan2(this.posTree.x, this.posTree.z), k);
                this.mesh.rotation.z = THREE.MathUtils.lerp(this.mesh.rotation.z, 0, k);
            } else {
                this.mesh.rotation.y += 0.4 * dt;
            }
        } else if (mode === 'TREE') {
            if (this.type === 'PHOTO') {
                this.mesh.lookAt(0, this.mesh.position.y, 0);
                this.mesh.rotateY(Math.PI);
                this.mesh.rotateX(-0.24);
            } else if (this.type === 'BOX') {
                // 真实松枝簇朝外自然伸展并微微下垂，彻底告别杂乱旋转方块！
                const k = damp(2.4, dt);
                const outYaw = Math.atan2(this.posTree.x, this.posTree.z);
                this.mesh.rotation.x = THREE.MathUtils.lerp(this.mesh.rotation.x, this.treeDroop, k);
                this.mesh.rotation.y = THREE.MathUtils.lerp(this.mesh.rotation.y, outYaw, k);
                this.mesh.rotation.z = THREE.MathUtils.lerp(this.mesh.rotation.z, 0, k);
            } else if (this.type === 'GIFT' || this.type === 'TRUNK') {
                const k = damp(2.2, dt);
                this.mesh.rotation.x = THREE.MathUtils.lerp(this.mesh.rotation.x, 0, k);
                this.mesh.rotation.z = THREE.MathUtils.lerp(this.mesh.rotation.z, 0, k);
                this.mesh.rotation.y = THREE.MathUtils.lerp(this.mesh.rotation.y, this.treeAngle, k);
            } else {
                // 浮雕金属球与切面钻石缓慢自转，持续折射闪光高光！
                const k = damp(1.2, dt);
                this.mesh.rotation.x = THREE.MathUtils.lerp(this.mesh.rotation.x, 0, k);
                this.mesh.rotation.z = THREE.MathUtils.lerp(this.mesh.rotation.z, 0, k);
                this.mesh.rotation.y += (this.type === 'DIAMOND' ? 1.4 : 0.65) * dt;
            }
        }

        if (isFocused) this.mesh.lookAt(camera.position);

        this.mesh.scale.lerp(_tmpScale.setScalar(this.targetScale(mode, isFocused)), damp(4.5, dt));

        if (this.instanced) {
            this.mesh.updateMatrix();
            this.instanced.mesh.setMatrixAt(this.instanced.index, this.mesh.matrix);
        }
    }

    targetScale(mode, isFocused) {
        if (this.isDust) {
            if (mode === 'TREE') return this.baseScale * 0.45 * (0.7 + 0.5 * Math.sin(clock.elapsedTime * 3.5 + this.mesh.id));
            return this.baseScale * (0.85 + 0.45 * Math.sin(clock.elapsedTime * 4 + this.mesh.id));
        }
        if (mode === 'GALLERY') {
            if (this.type === 'PHOTO') return this.baseScale * 2.45;
            return this.baseScale * 0.68;
        }
        if (mode === 'SCATTER' && this.type === 'PHOTO') return this.baseScale * 2.3;
        if (mode === 'FOCUS') {
            if (isFocused) {
                const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
                return aspect < 0.7 ? 3.5 : 4.2;
            }
            return this.baseScale * 0.8;
        }
        return this.baseScale;
    }
}

export function updateParticles(dt, mode, focusTarget) {
    for (const p of particleSystem) p.update(dt, mode, focusTarget);
    for (const m of instancedMeshes) m.instanceMatrix.needsUpdate = true;
}
