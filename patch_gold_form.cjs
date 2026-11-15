const fs = require('fs');
const file = 'src/features/investments/components/forms/GoldForm.tsx';
let content = fs.readFileSync(file, 'utf8');

const subtypeRegex = /(<div>\s*<label[^>]*>Subtype<\/label>[\s\S]*?<\/div>)/;
const categoryRegex = /(\{!editingInvestment && \(\s*<div className="mb-4">[\s\S]*?<label[^>]*>\s*Category\s*<\/label>[\s\S]*?<\/div>\s*\)\})/;
const assetNameRegex = /(<div>\s*<label[^>]*>Asset Name<\/label>[\s\S]*?<\/div>)/;
const amountsRegex = /(<div className="grid grid-cols-2 gap-3">\s*<div>\s*<label[^>]*>Total Cost<\/label>[\s\S]*?<\/div>\s*<\/div>)/;
const weightPurityRegex = /(<div className="grid grid-cols-2 gap-3">\s*<div>\s*<label[^>]*>Weight \(grams\)<\/label>[\s\S]*?<\/div>\s*<\/div>)/;
const attachmentRegex = /(<div>\s*<label[^>]*>\s*Attachment\s*<\/label>[\s\S]*?<\/div>)/;
const notesRegex = /(<div>\s*<label[^>]*>Transaction Label \/ Notes \(Optional\)<\/label>[\s\S]*?<\/div>)/;

const subtype = content.match(subtypeRegex)[0];
const category = content.match(categoryRegex)[0];
const assetName = content.match(assetNameRegex)[0];
const amounts = content.match(amountsRegex)[0];
const weightPurity = content.match(weightPurityRegex)[0];
const attachment = content.match(attachmentRegex)[0];
const notes = content.match(notesRegex)[0];

const topSectionStart = content.indexOf('<div className="bg-surface p-4 rounded-[32px] border border-border shadow-sm flex flex-col gap-6">');
const bottomSectionStart = content.indexOf('<div className="flex flex-col gap-4">', topSectionStart);
const bottomSectionEnd = content.indexOf('</div>\n\n      {showReceiptPicker', bottomSectionStart);

const newTopSection = `<div className="bg-surface p-4 rounded-[32px] border border-border shadow-sm flex flex-col gap-6">\n        ${amounts}\n        ${assetName}\n        ${subtype}\n        ${category}\n        ${weightPurity}\n      </div>`;

const newBottomSection = `<div className="flex flex-col gap-4">\n        ${notes}\n        ${attachment}\n      </div>`;

content = content.substring(0, topSectionStart) + newTopSection + '\n      ' + newBottomSection + content.substring(bottomSectionEnd + 6);

fs.writeFileSync(file, content);
