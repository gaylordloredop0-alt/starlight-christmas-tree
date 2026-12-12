/**
 * 照片系统：内置高清烫金默认卡 + 一键替换用户相册照片 + 点击照片放大支持
 */
import * as THREE from 'three';
import { CONFIG, STATE } from './config.js';
import { mainGroup } from './scene.js';
import { Particle, particleSystem } from './particle.js';
import { createLuxuryCardTexture } from './utils.js';

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export const photoMeshGroup = new THREE.Group();
const textureLoader = new THREE.TextureLoader();

const FRAME_GEO = new THREE.BoxGeometry(1.4, 1.4, 0.05);
const FRAME_MAT = new THREE.MeshStandardMaterial({
    color: CONFIG.colors.champagneGold,
    metalness: 1.0,
    roughness: 0.12,
});

let layoutQueued = false;
let hasUserPhotos = false;
let photoListeners = [];
let focusIndex = -1;

export function onPhotoCountChange(fn) {
    photoListeners.push(fn);
}

function notifyPhotoCount() {
    const count = photoCount();
    photoListeners.forEach((fn) => fn(count, hasUserPhotos));
}

export function initPhotos() {
    mainGroup.add(photoMeshGroup);
}

export function photoCount() {
    return photoMeshGroup.children.length;
}

export async function loadInitialPhotos() {
    // 若在 HTTP 环境下存在 ./images/manifest.json，优先加载本地照片
    if (location.protocol !== 'file:') {
        const local = await readManifest();
        if (local.length) {
            await Promise.all(local.map((name) => loadPhoto(`./images/${name}`, false)));
        }
    }

    // 否则挂载内置高清烫金圣诞卡（零外链依赖，国内秒开）
    if (photoCount() === 0) {
        for (let i = 0; i < CONFIG.photos.placeholderCount; i++) {
            addPhotoToScene(createLuxuryCardTexture(i), true);
        }
    }
    notifyPhotoCount();
}

async function readManifest() {
    try {
        const res = await fetch(CONFIG.preload.manifest, { cache: 'no-cache' });
        if (!res.ok) return [];
        const list = await res.json();
        return Array.isArray(list) ? list.filter((n) => typeof n === 'string') : [];
    } catch {
        return [];
    }
}

function loadPhoto(url, isPlaceholder) {
    return new Promise((resolve) => {
        textureLoader.load(
            url,
            (texture) => {
                texture.colorSpace = THREE.SRGBColorSpace;
                addPhotoToScene(texture, isPlaceholder);
                resolve(true);
            },
            undefined,
            () => resolve(false)
        );
    });
}

function clearPlaceholderPhotos() {
    for (let i = particleSystem.length - 1; i >= 0; i--) {
        const p = particleSystem[i];
        if (p.type === 'PHOTO' && p.mesh.userData?.isPlaceholder) {
            if (STATE.focusTarget === p.mesh) STATE.focusTarget = null;
            photoMeshGroup.remove(p.mesh);
            p.mesh.traverse((child) => {
                if (child.isMesh && child.material?.map) {
                    child.material.map.dispose();
                    child.material.dispose();
                    child.geometry.dispose();
                }
            });
            particleSystem.splice(i, 1);
        }
    }
}

export function addPhotoToScene(texture, isPlaceholder = false) {
    if (photoCount() >= CONFIG.photos.maxCount) {
        texture.dispose();
        return false;
    }

    let width = 1.25;
    let height = 1.25;
    if (texture.image && texture.image.width && texture.image.height) {
        const aspect = texture.image.width / texture.image.height;
        if (aspect > 1) height = width / aspect;
        else width = height * aspect;
    }

    const frame = new THREE.Mesh(FRAME_GEO, FRAME_MAT);
    frame.scale.set(width / 1.2, height / 1.2, 1);

    const photo = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide })
    );
    photo.position.z = 0.04;

    const group = new THREE.Group();
    group.userData = { isPlaceholder, isPhotoRoot: true };
    group.add(frame, photo);
    group.scale.setScalar(1.12);

    photoMeshGroup.add(group);
    particleSystem.push(new Particle(group, 'PHOTO'));

    queueLayout();
    return true;
}

function queueLayout() {
    if (layoutQueued) return;
    layoutQueued = true;
    queueMicrotask(() => {
        layoutQueued = false;
        updatePhotoLayout();
        notifyPhotoCount();
    });
}

export function updatePhotoLayout() {
    const photos = particleSystem.filter((p) => p.type === 'PHOTO');
    if (!photos.length) return;

    const fullH = CONFIG.particles.treeHeight;
    const treeOffsetY = 1.4;
    // 把照片分布在树身最好看的 16%~80% 高度区间，避免掉到底部空白或顶到五角星
    const minY = -fullH * 0.34 + treeOffsetY;
    const maxY = fullH * 0.30 + treeOffsetY;
    const spanY = maxY - minY;
    const stepY = spanY / Math.max(photos.length, 1);

    const radiusGallery = Math.max(12.2, Math.min(16.8, photos.length * 1.45));

    photos.forEach((p, i) => {
        const y = minY + stepY * (i + 0.5);
        const normalizedH = (y - treeOffsetY + fullH / 2) / fullH;
        // 紧贴圣诞树松枝外表面（+0.78），与立体冷杉枝叶自然融合
        const surfaceR = Math.max(CONFIG.particles.treeRadius * (1.0 - normalizedH), 0.95);
        const r = surfaceR + 0.78;
        const angle = normalizedH * Math.PI * 2 * 2.2 + i * GOLDEN_ANGLE;
        p.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);

        // 3D 星环回忆馆排布：照片环绕在圣诞树周围，微微错落起伏如星光画廊
        const gAngle = (i / Math.max(photos.length, 1)) * Math.PI * 2;
        const gY = -0.8 + Math.sin(gAngle * 2.0) * 1.6;
        p.posGallery.set(Math.cos(gAngle) * radiusGallery, gY, Math.sin(gAngle) * radiusGallery);
    });
}

/** 按顺序/随机抽取下一张照片用于聚焦 */
export function pickNextPhoto(preferRandom = false) {
    const photos = particleSystem.filter((p) => p.type === 'PHOTO');
    if (!photos.length) return null;
    if (preferRandom && photos.length > 1) {
        const current = STATE.focusTarget;
        const candidates = photos.filter((p) => p.mesh !== current);
        return candidates[Math.floor(Math.random() * candidates.length)].mesh;
    }
    focusIndex = (focusIndex + 1) % photos.length;
    return photos[focusIndex].mesh;
}

export function pickPrevPhoto() {
    const photos = particleSystem.filter((p) => p.type === 'PHOTO');
    if (!photos.length) return null;
    focusIndex = (focusIndex - 1 + photos.length) % photos.length;
    return photos[focusIndex].mesh;
}

export function getPhotoIndexInfo() {
    const total = photoCount();
    const current = focusIndex >= 0 ? (focusIndex % Math.max(total, 1)) + 1 : 1;
    return { current, total };
}

export function loadFilesAsPhotos(fileList, onToast) {
    const files = Array.from(fileList || []).filter((f) => {
        if (f.type && f.type.startsWith('image/')) return true;
        return /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name || '');
    });

    if (!files.length) {
        onToast?.('未识别到图片文件，请选择 JPG / PNG / WebP 照片');
        return;
    }

    // 首次上传用户照片时，自动清理默认占位卡，让整棵树都是用户自己的回忆
    if (!hasUserPhotos) {
        clearPlaceholderPhotos();
        hasUserPhotos = true;
        focusIndex = -1;
    }

    const room = CONFIG.photos.maxCount - photoCount();
    if (room <= 0) {
        onToast?.(`最多可挂载 ${CONFIG.photos.maxCount} 张照片`);
        return;
    }

    const batch = files.slice(0, room);
    let loaded = 0;

    batch.forEach((file) => {
        const url = URL.createObjectURL(file);
        textureLoader.load(
            url,
            (texture) => {
                texture.colorSpace = THREE.SRGBColorSpace;
                addPhotoToScene(texture, false);
                URL.revokeObjectURL(url);
                loaded++;
                if (loaded === batch.length) {
                    onToast?.(`已挂上 ${loaded} 张回忆照片 ✨`);
                }
            },
            undefined,
            () => {
                URL.revokeObjectURL(url);
            }
        );
    });
}

export function handleImageUpload(event, onToast) {
    const files = event.target.files;
    loadFilesAsPhotos(files, onToast);
    event.target.value = '';
}
