import { OcrLine } from "./TransactionOcrService";

export class TransactionGroupingService {
  /**
   * Groups OCR lines based on vertical proximity.
   * Useful for table-like structures where a row represents a single transaction.
   */
  static groupLines(lines: OcrLine[], sourceDetected: string): OcrLine[][] {
    if (lines.length === 0) return [];

    // If this is a single transaction screenshot (PhonePe, GPay, etc), the whole image is one group
    if (sourceDetected === 'phonepe' || sourceDetected === 'generic') {
      return [lines];
    }

    // Simple heuristic: group lines that overlap or are very close vertically.
    // We sort lines by vertical position first.
    const sortedLines = [...lines].sort((a, b) => a.bbox.y0 - b.bbox.y0);

    const groups: OcrLine[][] = [];
    let currentGroup: OcrLine[] = [sortedLines[0]];
    
    // Threshold for vertical distance to be considered the same row
    const ROW_THRESHOLD = 20;

    for (let i = 1; i < sortedLines.length; i++) {
      const line = sortedLines[i];
      const prevLine = currentGroup[currentGroup.length - 1];

      // If the top of this line is close to the top of the previous line (or within its bounds)
      if (Math.abs(line.bbox.y0 - prevLine.bbox.y0) < ROW_THRESHOLD) {
        currentGroup.push(line);
      } else {
        groups.push([...currentGroup]);
        currentGroup = [line];
      }
    }
    
    if (currentGroup.length > 0) {
      groups.push(currentGroup);
    }

    // Advanced sources might have complex multi-row grouping.
    // For now, this generic row-based grouping works for statements.
    // If it's a single receipt or PhonePe screenshot, it might be one transaction overall.
    // In parsers, if they see multiple dates and amounts, they can split further if needed.
    
    return groups;
  }
}
