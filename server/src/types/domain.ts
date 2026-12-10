export const ITEM_CATEGORIES = [
  'Electronics',
  'Wallets and Accessories',
  'Bags',
  'Books and Documents',
  'Clothing',
  'Jewellery',
  'Keys',
  'ID Cards',
  'Other',
] as const;

export type ItemCategory = (typeof ITEM_CATEGORIES)[number];
export type ItemType = 'lost' | 'found';
export type ItemStatus = 'open' | 'matched' | 'verifying' | 'verified' | 'recovered' | 'closed';

export interface ItemAnalysis {
  item_name: string;
  category: ItemCategory | string;
  color: string;
  brand: string;
  visual_features: string[];
  description: string;
}

export interface ItemRecord {
  id: string;
  tracking_code: string;
  user_id: string;
  type: ItemType;
  item_name: string;
  category: ItemCategory;
  description: string;
  color: string;
  brand: string | null;
  location: string;
  latitude?: number | null;
  longitude?: number | null;
  event_date: string;
  approximate_time: string | null;
  image_url: string | null;
  image_path: string | null;
  status: ItemStatus;
  ai_analysis: ItemAnalysis | null;
  ai_analyzed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MatchCandidateResult {
  candidate_item_id: string;
  confidence_score: number;
  match_reasoning: string;
  matching_factors: string[];
  discrepancies: string[];
}

export interface VerificationQuestion {
  id: string;
  question: string;
  hint: string;
}

export interface VerificationAnswerInput {
  question_id: string;
  answer: string;
}

export interface VerificationEvaluation {
  passed: boolean;
  ai_score: number;
  ai_feedback: string;
  per_question_assessment: Array<{
    question_id: string;
    matched: boolean;
    note: string;
  }>;
}

export interface MatchMessageRecord {
  id: string;
  match_id: string;
  sender_id: string;
  sender_name?: string;
  message: string;
  created_at: string;
}
