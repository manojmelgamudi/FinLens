import { StatementTransaction } from "@/src/features/core/types/statement";

export interface PaginatedTransaction extends StatementTransaction {
  monthHeading?: string;
}

export interface StatementPage {
  pageNumber: number;
  items: PaginatedTransaction[];
}

export const PAGE_CONSTANTS = {
  USABLE_HEIGHT: 1051, // A4 height at 800px width with margins
  PAGE_1_HEADER_HEIGHT: 450, // Large header + summary
  SUBSEQUENT_HEADER_HEIGHT: 150, // Small header
  FOOTER_HEIGHT: 50,
  MONTH_HEADING_HEIGHT: 50,
  TRANSACTION_ROW_HEIGHT: 52, // Height of the tr element
};

export function paginateStatementData(
  transactions: StatementTransaction[],
  page1HeaderHeight: number = 450
): StatementPage[] {
  const pages: StatementPage[] = [];
  
  let currentPageNumber = 1;
  let currentItems: PaginatedTransaction[] = [];
  
  // Available space on current page
  let remainingHeight = 
    PAGE_CONSTANTS.USABLE_HEIGHT - 
    page1HeaderHeight - 
    PAGE_CONSTANTS.FOOTER_HEIGHT;

  let currentMonthKey = "";

  for (let i = 0; i < transactions.length; i++) {
    const t = transactions[i];
    const dateObj = new Date(t.date.includes("T") ? t.date : `${t.date}T00:00:00`);
    const monthKey = dateObj.toLocaleString('default', { month: 'long', year: 'numeric' }).toUpperCase();
    
    let isNewMonth = monthKey !== currentMonthKey;
    
    // Calculate space needed
    let spaceNeeded = PAGE_CONSTANTS.TRANSACTION_ROW_HEIGHT;
    if (isNewMonth) {
      spaceNeeded += PAGE_CONSTANTS.MONTH_HEADING_HEIGHT;
    }

    // Check if it fits
    if (remainingHeight < spaceNeeded) {
      // Doesn't fit, finalize current page
      pages.push({
        pageNumber: currentPageNumber,
        items: currentItems,
      });

      // Start new page
      currentPageNumber++;
      currentItems = [];
      remainingHeight = 
        PAGE_CONSTANTS.USABLE_HEIGHT - 
        PAGE_CONSTANTS.SUBSEQUENT_HEADER_HEIGHT - 
        PAGE_CONSTANTS.FOOTER_HEIGHT;
        
      // If we broke the page on a new month, we need the heading on the new page.
      // If we broke in the middle of a month, we DO NOT need a heading, unless we want to repeat it.
      // Usually, we don't repeat month headings.
      // However, if the new month heading *caused* the break, it will be naturally handled here.
      // But wait! If `isNewMonth` was true, the previous page ended cleanly. The new page starts with the new month.
      // If `isNewMonth` was false, we split a month across pages. No heading needed.
      // BUT, what if the remaining space was enough for the month heading, but NOT the first transaction?
      // Our check `remainingHeight < spaceNeeded` correctly triggers BEFORE pushing the heading.
      // So the heading and its first transaction ALWAYS move together to the new page.
    }

    // Now we have enough space (either on old page or new page)
    const paginatedItem: PaginatedTransaction = {
      ...t,
      monthHeading: isNewMonth ? monthKey : undefined,
    };

    currentItems.push(paginatedItem);
    remainingHeight -= spaceNeeded;
    
    if (isNewMonth) {
      currentMonthKey = monthKey;
    }
  }

  // Push the final page
  if (currentItems.length > 0 || pages.length === 0) {
    pages.push({
      pageNumber: currentPageNumber,
      items: currentItems,
    });
  }

  return pages;
}
