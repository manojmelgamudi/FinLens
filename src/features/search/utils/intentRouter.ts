export type QueryIntent = "SEARCH" | "ASK" | "UNKNOWN";

const ASK_TRIGGER_WORDS = [
  "how",
  "what",
  "why",
  "when",
  "where",
  "who",
  "which",
  "can i",
  "should i",
  "do i",
  "am i",
  "summarize",
  "analyze",
  "compare",
  "trend",
  "project",
  "forecast",
  "explain"
];

const SEARCH_TRIGGER_WORDS = [
  "transaction",
  "transactions",
  "expense",
  "expenses",
  "income",
  "payment",
  "payments",
  "bill",
  "bills"
];

export function detectQueryIntent(query: string): QueryIntent {
  const q = query.trim().toLowerCase();
  
  if (!q) return "UNKNOWN";

  const words = q.split(/\s+/);
  
  // Check for explicit "Ask FinLens" triggers
  const hasQuestionWord = ASK_TRIGGER_WORDS.some(word => 
    q.startsWith(word + " ") || q === word
  );
  
  if (hasQuestionWord) {
    return "ASK";
  }

  // If it contains analytical verbs somewhere in the middle
  const hasAnalyticalVerbs = [
    "summarize", "analyze", "explain", "compare", "afford", "project"
  ].some(word => q.includes(word));
  
  if (hasAnalyticalVerbs) {
    return "ASK";
  }

  // If it's structured like "Food transactions" or "Expenses this month", it's a search
  const hasSearchKeyword = SEARCH_TRIGGER_WORDS.some(word => q.includes(word));
  if (hasSearchKeyword && !hasQuestionWord && !hasAnalyticalVerbs) {
    return "SEARCH";
  }

  // Length heuristic: Questions are usually longer. Searches are usually shorter.
  // "House Rent", "HDFC", "Amazon", "500" -> Search
  if (words.length <= 3) {
    return "SEARCH";
  }

  // If it's a longer phrase without question words, it might be an ambiguous search like "rent next month"
  // Default to SEARCH for safety unless it has question marks
  if (q.includes("?")) {
    return "ASK";
  }

  return "SEARCH";
}
