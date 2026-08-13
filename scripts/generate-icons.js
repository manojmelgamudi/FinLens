import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const ORIGINAL_LOGO = './public/logo.png';
const MASTER_ICON = './public/app-icon-master.png';
const PUBLIC_DIR = './public';

const SIZES = [192, 512];

async function generateMasterIcon() {
  const size = 1024;
  
  // Use the full logo directly, trimming any black background first
  const squareBuffer = await sharp(ORIGINAL_LOGO)
    .trim({
      background: { r: 0, g: 0, b: 0, alpha: 1 },
      threshold: 20
    })
    .resize(size, size, { fit: 'cover' })
    .toBuffer();

  // Create rounded corner mask (Continuous curve / squircle approximation)
  // Standard iOS icon corner radius is ~22.5% of the size
  const rx = Math.round(size * 0.225);
  const maskSvg = Buffer.from(
    `<svg width="${size}" height="${size}">
      <rect x="0" y="0" width="${size}" height="${size}" rx="${rx}" ry="${rx}" fill="white" />
    </svg>`
  );

  // Apply the mask
  await sharp(squareBuffer)
    .composite([{ input: maskSvg, blend: 'dest-in' }])
    .toFile(MASTER_ICON);

  console.log('Created master icon at:', MASTER_ICON);
}

async function generateIcons() {
  if (!fs.existsSync(ORIGINAL_LOGO)) {
    console.error(`Error: Could not find ${ORIGINAL_LOGO}. Please upload it to the public folder.`);
    process.exit(1);
  }

  await generateMasterIcon();

  console.log('Generating PWA icons from master...');
  
  for (const size of SIZES) {
    await sharp(MASTER_ICON)
      .resize(size, size, { fit: 'contain' })
      .toFile(path.join(PUBLIC_DIR, `pwa-${size}x${size}.png`));
    console.log(`Created pwa-${size}x${size}.png`);
  }

  // Apple touch icon
  await sharp(MASTER_ICON)
    .resize(180, 180, { fit: 'contain' })
    .toFile(path.join(PUBLIC_DIR, 'apple-touch-icon.png'));
  console.log('Created apple-touch-icon.png');
  
  // Favicon (32x32)
  await sharp(MASTER_ICON)
    .resize(32, 32, { fit: 'contain' })
    .toFile(path.join(PUBLIC_DIR, 'favicon-32x32.png'));
  console.log('Created favicon-32x32.png');
  
  // Favicon (16x16)
  await sharp(MASTER_ICON)
    .resize(16, 16, { fit: 'contain' })
    .toFile(path.join(PUBLIC_DIR, 'favicon-16x16.png'));
  console.log('Created favicon-16x16.png');
  
  // Create maskable icon (must not have transparent corners for Android, so we use a black background instead of transparent)
  const maskableBuffer = await sharp(ORIGINAL_LOGO)
    .trim({
      background: { r: 0, g: 0, b: 0, alpha: 1 },
      threshold: 20
    })
    .resize(512, 512, { fit: 'cover' })
    .png()
    .toBuffer();

  await sharp(maskableBuffer)
    .toFile(path.join(PUBLIC_DIR, 'pwa-maskable-512x512.png'));
  console.log('Created pwa-maskable-512x512.png');
  
  // Create 192x192 maskable icon
  await sharp(maskableBuffer)
    .resize(192, 192)
    .toFile(path.join(PUBLIC_DIR, 'pwa-maskable-192x192.png'));
  console.log('Created pwa-maskable-192x192.png');

  console.log('All branding assets updated successfully!');
}

generateIcons().catch(console.error);
