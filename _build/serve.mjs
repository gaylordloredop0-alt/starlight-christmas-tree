import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../deploy');
const PORT = Number(process.env.PORT || 8848);

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.wasm': 'application/wasm',
    '.task': 'application/octet-stream',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
};

const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.wasm', '.task', '.svg']);

// 预缓存大文件 gzip 版本，手机/隧道访问时免实时压缩耗时，直接秒吐
const gzipCache = new Map();

function getGzipped(filePath, mtimeMs) {
    const hit = gzipCache.get(filePath);
    if (hit && hit.mtimeMs === mtimeMs) return hit.buf;
    const raw = fs.readFileSync(filePath);
    const buf = zlib.gzipSync(raw, { level: 6 });
    gzipCache.set(filePath, { mtimeMs, buf });
    return buf;
}

const server = http.createServer((req, res) => {
    const cleanUrl = (req.url || '/').split('?')[0];
    const rel = cleanUrl === '/' ? 'index.html' : decodeURIComponent(cleanUrl).replace(/^\/+/, '');
    const filePath = path.resolve(rootDir, rel);

    if (!filePath.startsWith(rootDir)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
    }

    fs.stat(filePath, (err, stat) => {
        if (err || !stat.isFile()) {
            res.writeHead(404);
            res.end('Not Found');
            return;
        }

        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME[ext] || 'application/octet-stream';
        const acceptGzip = /\bgzip\b/i.test(req.headers['accept-encoding'] || '');
        const isStaticAsset = rel.startsWith('mediapipe/');

        const headers = {
            'Content-Type': contentType,
            'Cache-Control': isStaticAsset ? 'public, max-age=86400' : 'no-cache',
            'Vary': 'Accept-Encoding',
        };

        if (req.method === 'HEAD') {
            headers['Content-Length'] = stat.size;
            res.writeHead(200, headers);
            res.end();
            return;
        }

        if (acceptGzip && COMPRESSIBLE.has(ext)) {
            const gz = getGzipped(filePath, stat.mtimeMs);
            headers['Content-Encoding'] = 'gzip';
            headers['Content-Length'] = gz.length;
            res.writeHead(200, headers);
            res.end(gz);
            return;
        }

        headers['Content-Length'] = stat.size;
        res.writeHead(200, headers);
        fs.createReadStream(filePath).pipe(res);
    });
});

server.listen(PORT, '0.0.0.0', () => {
    console.log(`[serve] HTTP/1.1 + Gzip serving ${rootDir} on http://0.0.0.0:${PORT}`);
});
