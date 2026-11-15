const fs = require('fs');
const file = 'src/features/investments/components/forms/GoldForm.tsx';
let content = fs.readFileSync(file, 'utf8');

const topContainerStart = content.indexOf('<div className="bg-surface p-4 rounded-[32px] border border-border shadow-sm flex flex-col gap-6">');
const bottomContainerEndMatch = content.indexOf('</div>\n\n      {showReceiptPicker && (');

if (topContainerStart !== -1 && bottomContainerEndMatch !== -1) {
  // Extract all the fields
  const subtypeBlockRegex = /(<div>\s*<label[^>]*>Subtype<\/label>[\s\S]*?<\/select>\s*<\/div>)/;
  const categoryBlockRegex = /(\{!editingInvestment && \(\s*<div className="mb-4">[\s\S]*?<\/div>\s*\)\})/;
  const assetNameBlockRegex = /(<div>\s*<label[^>]*>Asset Name<\/label>[\s\S]*?<\/div>)/;
  const amountsBlockRegex = /(<div className="grid grid-cols-2 gap-3">\s*<div>\s*<label[^>]*>Total Cost<\/label>[\s\S]*?<\/div>\s*<\/div>)/;
  const weightPurityBlockRegex = /(<div className="grid grid-cols-2 gap-3">\s*<div>\s*<label[^>]*>Weight \(grams\)<\/label>[\s\S]*?<\/div>\s*<\/div>)/;
  const attachmentBlockRegex = /(<div>\s*<label[^>]*>\s*Attachment\s*<\/label>[\s\S]*?<\/div>)/;
  const notesBlockRegex = /(<div>\s*<label[^>]*>Transaction Label \/ Notes \(Optional\)<\/label>[\s\S]*?<\/div>)/;

  const getAndRemove = (regex) => {
    const match = content.match(regex);
    if (match) {
      content = content.replace(regex, '___PLACEHOLDER___');
      return match[1];
    }
    return '';
  };

  const subtype = getAndRemove(subtypeBlockRegex);
  const category = getAndRemove(categoryBlockRegex);
  const assetName = getAndRemove(assetNameBlockRegex);
  const amounts = getAndRemove(amountsBlockRegex);
  const weightPurity = getAndRemove(weightPurityBlockRegex);
  const attachment = getAndRemove(attachmentBlockRegex);
  const notes = getAndRemove(notesBlockRegex);

  const newOrder = [
    amounts,
    assetName,
    subtype,
    category,
    weightPurity,
    notes,
    attachment
  ].filter(Boolean).join('\n\n        ');

  content = content.replace(/___PLACEHOLDER___/g, '').replace(/\n\s*\n/g, '\n');
  
  const injectRegex = /(<div className="bg-surface p-4 rounded-\[32px\] border border-border shadow-sm flex flex-col gap-6">)[\s\S]*?(<\/div>\s*<div className="flex flex-col gap-4">)/;
  // wait, wait... I just replaced the blocks themselves. Where are they located? 
  // Let's just manually replace the entire div's contents.
}

