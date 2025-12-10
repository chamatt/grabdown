#!/usr/bin/env node
/**
 * Generate PNG icons for the Chrome extension
 * Run with: node create-icons.js
 * Requires: npm install canvas
 */

const fs = require('fs');
const path = require('path');

const sizes = [16, 32, 48, 128];
const iconsDir = path.join(__dirname, 'icons');

// Ensure icons directory exists
if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

// Check if canvas is available
let createCanvas;
try {
  createCanvas = require('canvas').createCanvas;
} catch (e) {
  console.log('Canvas module not found. Creating placeholder icons...');
  createPlaceholderIcons();
  process.exit(0);
}

function drawIcon(ctx, size) {
  const scale = size / 128;

  // Background with rounded corners
  ctx.fillStyle = '#2563eb';
  ctx.beginPath();
  const radius = 16 * scale;
  ctx.moveTo(radius, 0);
  ctx.lineTo(size - radius, 0);
  ctx.quadraticCurveTo(size, 0, size, radius);
  ctx.lineTo(size, size - radius);
  ctx.quadraticCurveTo(size, size, size - radius, size);
  ctx.lineTo(radius, size);
  ctx.quadraticCurveTo(0, size, 0, size - radius);
  ctx.lineTo(0, radius);
  ctx.quadraticCurveTo(0, 0, radius, 0);
  ctx.fill();

  // Draw "M" for Markdown
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${64 * scale}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('M', size / 2, size / 2);

  // Small down arrow
  ctx.beginPath();
  const arrowX = size * 0.72;
  const arrowY = size * 0.68;
  const arrowSize = 10 * scale;
  ctx.moveTo(arrowX - arrowSize, arrowY - arrowSize / 2);
  ctx.lineTo(arrowX, arrowY + arrowSize / 2);
  ctx.lineTo(arrowX + arrowSize, arrowY - arrowSize / 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, 3 * scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

sizes.forEach(size => {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  drawIcon(ctx, size);

  const buffer = canvas.toBuffer('image/png');
  const filepath = path.join(iconsDir, `icon${size}.png`);
  fs.writeFileSync(filepath, buffer);
  console.log(`Created: ${filepath}`);
});

console.log('Icons generated successfully!');

function createPlaceholderIcons() {
  // Create minimal 1x1 PNG placeholders (they'll work but won't look good)
  // This is just so the extension can load without canvas module
  const minimalPng = Buffer.from([
    0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, // PNG signature
    0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52, // IHDR chunk
    0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
    0xDE, 0x00, 0x00, 0x00, 0x0C, 0x49, 0x44, 0x41, // IDAT chunk
    0x54, 0x08, 0xD7, 0x63, 0x28, 0xCD, 0xC8, 0xF0,
    0x0F, 0x00, 0x01, 0x59, 0x00, 0xC6, 0x5C, 0xF4,
    0x71, 0x4C, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, // IEND chunk
    0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82
  ]);

  sizes.forEach(size => {
    const filepath = path.join(iconsDir, `icon${size}.png`);
    if (!fs.existsSync(filepath)) {
      fs.writeFileSync(filepath, minimalPng);
      console.log(`Created placeholder: ${filepath}`);
    }
  });

  console.log('\nNote: These are placeholder icons. For proper icons:');
  console.log('1. Open generate-icons.html in a browser');
  console.log('2. Click "Download All Icons" and save them to the icons/ folder');
  console.log('Or install canvas: npm install canvas && node create-icons.js');
}
