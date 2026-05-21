const fs = require('fs');
const { createCanvas } = (() => {
  try { return require('canvas'); } catch(e) { return { createCanvas: null }; }
})();

if (!createCanvas) {
  // Generate a simple 256x256 PNG manually using pure Node.js
  // We'll create an SVG and note that user should convert it
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" style="stop-color:#6366f1"/>
        <stop offset="100%" style="stop-color:#06b6d4"/>
      </linearGradient>
    </defs>
    <rect width="256" height="256" rx="48" fill="#111827"/>
    <rect x="16" y="16" width="224" height="224" rx="36" fill="url(#g)" opacity=".15"/>
    <text x="128" y="100" text-anchor="middle" font-size="72" font-family="Arial" fill="url(#g)">🚀</text>
    <text x="128" y="170" text-anchor="middle" font-size="40" font-weight="bold" font-family="Arial" fill="url(#g)">AD</text>
    <text x="128" y="210" text-anchor="middle" font-size="20" font-family="Arial" fill="#94a3b8">MANAGER</text>
  </svg>`;
  fs.writeFileSync('/root/.openclaw/workspace/airdrop-manager/assets/icon.svg', svg);
  console.log('SVG icon created');
} else {
  const canvas = createCanvas(256, 256);
  const ctx = canvas.getContext('2d');
  // Background
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#6366f1');
  grad.addColorStop(1, '#06b6d4');
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.roundRect(0, 0, 256, 256, 48);
  ctx.fill();
  ctx.fillStyle = grad;
  ctx.font = 'bold 80px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('🚀', 128, 120);
  ctx.font = 'bold 48px Arial';
  ctx.fillText('AD', 128, 190);
  ctx.font = '22px Arial';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('MANAGER', 128, 220);
  const buf = canvas.toBuffer('image/png');
  fs.writeFileSync('/root/.openclaw/workspace/airdrop-manager/assets/icon.png', buf);
  console.log('PNG icon created');
}
