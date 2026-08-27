import Tesseract from 'tesseract.js';
import fs from 'fs';
import path from 'path';

async function testOCR(imagePath) {
    try {
        const worker = await Tesseract.createWorker('eng');
        await worker.setParameters({
            tessedit_pageseg_mode: Tesseract.PSM.AUTO,
        });

        const { data } = await worker.recognize(imagePath);
        
        const lines = (data.lines || []).filter(l => l.text && l.text.trim().length > 0).map(l => l.text.trim());
        const text = data.text || "";
        
        await worker.terminate();
        
        // Let's run our heuristic
        const hasLetters = /[a-zA-Z]/.test(text);
        const hasNumbers = /\d/.test(text);
        const hasCurrency = /[₹$€£]|Rs|INR/i.test(text);
        
        const isUsable = text.trim().length >= 5 && hasLetters && (hasNumbers || hasCurrency);
        
        if (hasCurrency || text.toLowerCase().includes("paid") || text.toLowerCase().includes("upi")) {
            console.log(`\n--- Testing UPI Candidate: ${path.basename(imagePath)} ---`);
            console.log("================ OCR RAW TEXT ================");
            console.log(text);
            console.log("==============================================");
            console.log("Is text usable? ", isUsable);
        }

    } catch (err) {
        // console.error("OCR Failed", err);
    }
}

async function run() {
    const dir1 = "/Users/saikiranmediga/.gemini/antigravity-ide/brain/ee351917-02ca-4612-b5b1-738505d8afc5/.user_uploaded";
    const dir2 = "/Users/saikiranmediga/.gemini/antigravity-ide/brain/ee351917-02ca-4612-b5b1-738505d8afc5/.tempmediaStorage";
    
    let files = [];
    if (fs.existsSync(dir1)) {
        files = files.concat(fs.readdirSync(dir1).filter(f => f.endsWith('.png') || f.endsWith('.jpg')).map(f => path.join(dir1, f)));
    }
    if (fs.existsSync(dir2)) {
        files = files.concat(fs.readdirSync(dir2).filter(f => f.endsWith('.png') || f.endsWith('.jpg')).map(f => path.join(dir2, f)));
    }
    
    console.log(`Testing ${files.length} images...`);
    for (const file of files) {
        await testOCR(file);
    }
    console.log("Done.");
}

run();
