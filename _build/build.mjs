import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(__dirname, 'src');

async function build() {
    const jsResult = await esbuild.build({
        entryPoints: [path.join(srcDir, 'main.js')],
        bundle: true,
        minify: true,
        format: 'iife',
        target: ['es2020', 'safari15', 'chrome90'],
        write: false,
        alias: {
            'three/addons': path.join(__dirname, 'node_modules/three/examples/jsm'),
        },
        define: {
            'process.env.NODE_ENV': '"production"',
        },
    });

    const cssResult = await esbuild.build({
        entryPoints: [path.join(srcDir, 'style.css')],
        bundle: true,
        minify: true,
        write: false,
    });

    const jsCode = jsResult.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>');
    const cssCode = cssResult.outputFiles[0].text;
    const template = fs.readFileSync(path.join(srcDir, 'template.html'), 'utf8');

    const finalHtml = template
        .replace('/*__INLINE_CSS__*/', () => cssCode)
        .replace('/*__INLINE_JS__*/', () => jsCode);

    const singleFileOut = path.join(rootDir, 'christmas-tree-mobile.html');
    const deployHtmlOut = path.join(rootDir, 'deploy', 'index.html');

    fs.mkdirSync(path.dirname(deployHtmlOut), { recursive: true });
    fs.writeFileSync(singleFileOut, finalHtml, 'utf8');
    fs.writeFileSync(deployHtmlOut, finalHtml, 'utf8');

    const kb = (Buffer.byteLength(finalHtml, 'utf8') / 1024).toFixed(1);
    console.log(`Built single-file HTML (${kb} KB):`);
    console.log(`  - ${singleFileOut}`);
    console.log(`  - ${deployHtmlOut}`);
}

build().catch((err) => {
    console.error(err);
    process.exit(1);
});
