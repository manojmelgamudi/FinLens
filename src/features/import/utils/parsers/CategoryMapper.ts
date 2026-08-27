export class CategoryMapper {
  private static dictionary: Record<string, string> = {
    "swiggy": "Food & Dining",
    "zomato": "Food & Dining",
    "blinkit": "Groceries",
    "zepto": "Groceries",
    "instamart": "Groceries",
    "uber": "Transportation",
    "ola": "Transportation",
    "rapido": "Transportation",
    "amazon": "Shopping",
    "flipkart": "Shopping",
    "myntra": "Shopping",
    "ajio": "Shopping",
    "netflix": "Entertainment",
    "spotify": "Entertainment",
    "prime": "Entertainment",
    "disney": "Entertainment",
    "hotstar": "Entertainment",
    "jio": "Bills & Utilities",
    "airtel": "Bills & Utilities",
    "vi": "Bills & Utilities",
    "bescom": "Bills & Utilities",
    "dth": "Bills & Utilities",
    "irctc": "Travel",
    "makemytrip": "Travel",
    "cleartrip": "Travel",
    "bookmyshow": "Entertainment",
    "apollo": "Health & Medical",
    "pharmeasy": "Health & Medical",
    "1mg": "Health & Medical",
    "cred": "Credit Card",
    "d-mart": "Groceries",
    "reliance smart": "Groceries",
    "starbucks": "Food & Dining",
    "mcdonalds": "Food & Dining",
    "kfc": "Food & Dining",
    "dominos": "Food & Dining",
    "pizza hut": "Food & Dining"
  };

  /**
   * Deterministically maps a merchant name to a standard category.
   * If no mapping is found, returns 'Other'.
   */
  static mapCategory(merchant: string | null): string {
    if (!merchant) return "Other";
    const lower = merchant.toLowerCase();

    for (const [key, category] of Object.entries(this.dictionary)) {
      if (lower.includes(key)) {
        return category;
      }
    }

    return "Other";
  }
}
