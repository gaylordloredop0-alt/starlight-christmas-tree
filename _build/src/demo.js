/**
 * 演示模式（?demo=1）：自动循环 聚成树 -> 散开星云 -> 放大看照片，隐藏 UI，适合录屏发小红书/抖音！
 */
import { STATE } from './config.js';

const SEQUENCE = [
    { mode: 'TREE', hold: 5.5 },
    { mode: 'SCATTER', hold: 4.5 },
    { mode: 'FOCUS', hold: 4.0 },
];

let active = false;
let step = 0;
let elapsed = 0;

export function isDemoMode() {
    return active;
}

export function initDemo(pickPhoto) {
    active = new URLSearchParams(location.search).get('demo') === '1';
    if (!active) return false;

    document.body.classList.add('ui-hidden-all');
    STATE.mode = SEQUENCE[0].mode;
    STATE.focusTarget = STATE.mode === 'FOCUS' ? pickPhoto() : null;
    return true;
}

export function updateDemo(dt, pickPhoto) {
    if (!active) return;

    elapsed += dt;
    if (elapsed < SEQUENCE[step].hold) return;

    elapsed = 0;
    step = (step + 1) % SEQUENCE.length;
    STATE.mode = SEQUENCE[step].mode;
    STATE.focusTarget = STATE.mode === 'FOCUS' ? pickPhoto() : null;
}
