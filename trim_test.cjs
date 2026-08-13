const sharp = require('sharp');

async function run() {
  // Trim away black pixels
  await sharp('./public/logo.png')
    .trim({
      background: { r: 0, g: 0, b: 0, alpha: 1 },
      threshold: 10 // tolerance
    })
    .resize(1024, 1024, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 1 } })
    .toFile('./public/trimmed_logo.png');
    
  console.log('Trimmed logo created');
}
run();
