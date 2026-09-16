import { TransactionType } from "@/src/features/core/types/types";

export type ImportCandidateStatus = "ready" | "needs-review" | "possible-duplicate" | "invalid";

export interface ImportFieldStatus {
  isMissing: boolean;
  needsReview: boolean;
  originalText?: string;
  confidence?: number;
}

export interface ImportTransactionCandidate {
  id: string;
  name: string; // From merchant, person, etc.
  amount: number;
  type: TransactionType | "unknown";
  date: string; // ISO date string or empty if unknown
  category: string;
  
  // Extra details
  time?: string;
  referenceId?: string;
  source?: string; // e.g., 'phonepe', 'gpay', 'receipt'
  
  status: ImportCandidateStatus;
  
  // Track confidence/missing state for fields
  fieldStatus: {
    amount: ImportFieldStatus;
    date: ImportFieldStatus;
    name: ImportFieldStatus;
    type: ImportFieldStatus;
  };
}

export interface ImportExtractionResult {
  sourceDetected: string;
  candidates: ImportTransactionCandidate[];
  rawText?: string;
  previewUrl?: string;
}
