/**
 * 生成带自定义标题的高清圣诞海报（支持微信/iOS 弹窗长按保存 + 桌面一键下载）
 */
import { CONFIG, STATE } from './config.js';
import { composer, renderer } from './scene.js';

export function renderPosterDataUrl() {
    const gl = renderer.domElement;
    composer.render();

    const canvas = document.createElement('canvas');
    canvas.width = gl.width;
    canvas.height = gl.height;
    const ctx = canvas.getContext('2d');

    ctx.drawImage(gl, 0, 0);
    drawOverlay(ctx, canvas.width, canvas.height);

    return canvas.toDataURL('image/png');
}

export function triggerDesktopDownload(dataUrl) {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const link = document.createElement('a');
    link.download = `christmas-tree-${stamp}.png`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    link.remove();
}

export function drawOverlay(ctx, width, height) {
    const minSide = Math.min(width, height);
    const scale = minSide / 900;
    const title = STATE.title || CONFIG.branding.defaultTitle;

    // 顶部微渐变衬托标题
    const topGrad = ctx.createLinearGradient(0, 0, 0, height * 0.2);
    topGrad.addColorStop(0, 'rgba(5, 13, 26, 0.55)');
    topGrad.addColorStop(1, 'rgba(5, 13, 26, 0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, width, height * 0.2);

    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(252, 238, 167, 0.55)';
    ctx.shadowBlur = Math.round(36 * scale);

    const fontSize = Math.round(Math.max(30, Math.min(68, 54 * scale)));
    ctx.font = `400 ${fontSize}px Didot, "Songti SC", "Times New Roman", Georgia, serif`;

    const topY = Math.round(height * 0.08 + fontSize * 0.8);
    const gradient = ctx.createLinearGradient(0, topY - fontSize, 0, topY + 6);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(1, '#eebb66');
    ctx.fillStyle = gradient;
    ctx.fillText(title, width / 2, topY);
    ctx.restore();

    // 底部低调精致角标
    ctx.save();
    ctx.font = `400 ${Math.round(Math.max(12, 14 * scale))}px "PingFang SC", ui-monospace, sans-serif`;
    ctx.fillStyle = 'rgba(212, 175, 55, 0.42)';
    ctx.textAlign = 'center';
    ctx.fillText(CONFIG.branding.watermark, width / 2, height - Math.round(28 * scale));
    ctx.restore();
}
