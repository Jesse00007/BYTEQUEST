import fs from 'fs';
import path from 'path';
import { Resvg } from '@resvg/resvg-js';

const sourceLogoPath = path.resolve('public/assets/aistudio/Gemini_Generated_Image_82qlc782qlc782ql_02479b3a.jpg');
const logoBase64 = fs.readFileSync(sourceLogoPath).toString('base64');
const dataUri = `data:image/jpeg;base64,${logoBase64}`;

// 1. Full Homescreen & PWA Icon SVG (matches uploaded logo on warm alabaster #F7F5F0)
// Slightly zoomed (1.16x) so the emblem + wordmark remain bold inside Android maskable safe-zone (80% center)
const fullIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" fill="#F7F5F0" />
  <image href="${dataUri}" x="-41" y="-36" width="594" height="594" preserveAspectRatio="xMidYMid slice" />
</svg>
`;

fs.writeFileSync(path.resolve('public/icon.svg'), fullIconSvg, 'utf8');

// 2. Cropped 'P' Emblem Mark SVG (isolates the layered champagne-gold & espresso P monogram for compact UI spots)
const markSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
  <rect width="256" height="256" fill="#F7F5F0" />
  <image href="${dataUri}" x="-152" y="-88" width="560" height="560" preserveAspectRatio="xMidYMid slice" />
</svg>
`;

function renderPngFromSvg(svgString, width, outputPath) {
  const resvg = new Resvg(svgString, {
    fitTo: { mode: 'width', value: width },
  });
  const pngData = resvg.render();
  const pngBuffer = pngData.asPng();
  fs.writeFileSync(outputPath, pngBuffer);
  console.log(`Rendered: ${outputPath} (${width}x${width}, ${pngBuffer.length} bytes)`);
}

renderPngFromSvg(fullIconSvg, 512, path.resolve('public/icon-512.png'));
renderPngFromSvg(fullIconSvg, 192, path.resolve('public/icon-192.png'));
renderPngFromSvg(fullIconSvg, 180, path.resolve('public/apple-touch-icon.png'));
renderPngFromSvg(markSvg, 256, path.resolve('public/logo-mark.png'));

console.log('All brand icons generated successfully from uploaded logo!');
