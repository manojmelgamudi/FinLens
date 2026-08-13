const sharp = require('sharp');
const fs = require('fs');

async function run() {
  const paddings = [64, 96, 128, 160];
  for (const p of paddings) {
    const size = 1024 - (p * 2);
    await sharp('./public/logo.png')
      .extract({ left: p, top: p, width: size, height: size })
      .resize(1024, 1024)
      .toFile(`/Users/saikiranmediga/.gemini/antigravity-ide/brain/11e9ae71-910d-47e1-bcee-ab544a9ad98c/scratch/crop_${p}.png`);
    console.log(`Saved crop_${p}.png`);
  }
}
run();
