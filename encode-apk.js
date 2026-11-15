const fs = require('fs');
const apk = fs.readFileSync('android/release/app-release.apk');
const base64 = apk.toString('base64');
const content = `export const apkData = "data:application/vnd.android.package-archive;base64,${base64}";`;
fs.writeFileSync('src/features/landing/pages/apk-data.js', content);
console.log('Encoded APK to JS');
