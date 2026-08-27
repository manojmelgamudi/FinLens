import { OcrLine, OcrBBox } from "../../services/TransactionOcrService";

export interface OcrBlock {
  text: string;
  normalizedText: string;
  confidence: number;
  bbox: OcrBBox;
  rowIndex?: number;
}

export interface SemanticRow {
  index: number;
  blocks: OcrBlock[];
  fullText: string;
  minY: number;
  maxY: number;
}

export class OcrLayoutEngine {
  /**
   * Converts raw OCR lines into structured semantic blocks grouped by visual rows.
   */
  static buildLayout(lines: OcrLine[]): SemanticRow[] {
    if (!lines || lines.length === 0) return [];

    const blocks: OcrBlock[] = lines.map(l => ({
      text: l.text,
      normalizedText: l.text.toLowerCase().trim(),
      confidence: l.confidence,
      bbox: l.bbox,
    }));

    // Sort by Y-coordinate
    blocks.sort((a, b) => a.bbox.y0 - b.bbox.y0);

    const rows: SemanticRow[] = [];
    let currentRow: OcrBlock[] = [blocks[0]];
    const ROW_Y_TOLERANCE = 15; // pixels difference to be considered same row

    for (let i = 1; i < blocks.length; i++) {
      const block = blocks[i];
      const prevBlock = currentRow[currentRow.length - 1];

      if (Math.abs(block.bbox.y0 - prevBlock.bbox.y0) <= ROW_Y_TOLERANCE) {
        currentRow.push(block);
      } else {
        rows.push(this.finalizeRow(currentRow, rows.length));
        currentRow = [block];
      }
    }

    if (currentRow.length > 0) {
      rows.push(this.finalizeRow(currentRow, rows.length));
    }

    return rows;
  }

  private static finalizeRow(blocks: OcrBlock[], index: number): SemanticRow {
    // Sort blocks in the row by X-coordinate
    blocks.sort((a, b) => a.bbox.x0 - b.bbox.x0);
    
    // Assign row index
    blocks.forEach(b => (b.rowIndex = index));

    const fullText = blocks.map(b => b.text).join(" ");
    const minY = Math.min(...blocks.map(b => b.bbox.y0));
    const maxY = Math.max(...blocks.map(b => b.bbox.y1));

    return {
      index,
      blocks,
      fullText,
      minY,
      maxY,
    };
  }

  /**
   * Finds the closest row below a given row that is not empty.
   */
  static getRowBelow(rows: SemanticRow[], currentIndex: number, maxDistance: number = 3): SemanticRow | null {
    for (let i = currentIndex + 1; i <= Math.min(currentIndex + maxDistance, rows.length - 1); i++) {
      if (rows[i].blocks.length > 0 && rows[i].fullText.trim().length > 0) {
        return rows[i];
      }
    }
    return null;
  }

  /**
   * Finds a row containing specific text.
   */
  static findRow(rows: SemanticRow[], query: string | RegExp): SemanticRow | null {
    for (const row of rows) {
      if (typeof query === "string") {
        if (row.fullText.toLowerCase().includes(query.toLowerCase())) return row;
      } else {
        if (query.test(row.fullText)) return row;
      }
    }
    return null;
  }
}
