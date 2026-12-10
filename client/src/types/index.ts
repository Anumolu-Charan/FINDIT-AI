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
  category: string;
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
  image_path?: string | null;
  status: ItemStatus;
  ai_analysis: ItemAnalysis | null;
  ai_analyzed_at: string | null;
  created_at: string;
  item_private_details?: Array<{ private_details: string }> | { private_details: string } | null;
}

export interface MatchRecord {
  id: string;
  lost_item_id: string;
  found_item_id: string;
  confidence_score: number;
  match_reasoning: string;
  matching_factors: string[];
  discrepancies: string[];
  status: 'pending' | 'verification_started' | 'verified' | 'rejected' | 'recovered' | 'dismissed';
  created_at: string;
  updated_at: string;
  lost_item: ItemRecord;
  found_item: ItemRecord;
}

export interface VerificationQuestion {
  id: string;
  question: string;
  hint: string;
}

export interface VerificationSession {
  id: string;
  match_id: string;
  claimant_id: string;
  finder_id: string;
  questions: VerificationQuestion[];
  answers?: Array<{ question_id: string; answer: string }> | null;
  ai_score?: number | null;
  ai_feedback?: string | null;
  passed?: boolean | null;
  status: 'awaiting_answers' | 'passed' | 'failed';
  attempts: number;
  created_at: string;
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

export interface RecoveryMessage {
  id: string;
  sender_id: string;
  sender_name: string;
  text: string;
  created_at: string;
}

export interface RecoveryHandoff {
  id: string;
  match_id: string;
  lost_user_id: string;
  found_user_id: string;
  handoff_code: string;
  suggested_meetup_plan: string | null;
  meetup_location: string | null;
  meetup_time: string | null;
  claimant_confirmed: boolean;
  finder_confirmed: boolean;
  status: 'coordinating' | 'scheduled' | 'completed' | 'cancelled';
  messages: RecoveryMessage[];
  updated_at: string;
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  related_item_id: string | null;
  related_match_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface AgentLogRecord {
  id: string;
  item_id: string | null;
  match_id: string | null;
  agent_name: string;
  stage: string;
  status: string;
  summary: string;
  duration_ms: number | null;
  created_at: string;
}

export interface PlatformStats {
  total_lost: number;
  total_found: number;
  total_matches: number;
  total_recovered: number;
  active_reports: number;
}

export interface MatchMessage {
  id: string;
  match_id: string;
  sender_id: string;
  sender_name: string;
  sender_role: 'owner' | 'finder';
  message: string;
  created_at: string;
}

export interface AdminItemRecord extends ItemRecord {
  reporter: {
    id: string;
    full_name: string;
    email: string;
  } | null;
  verification_flags: {
    has_private_details: boolean;
    ai_analyzed: boolean;
    match_count: number;
    verification_status: string | null;
    latest_ai_score: number | null;
    flags: string[];
  };
}

export interface DashboardData {
  stats: {
    total_lost: number;
    total_found: number;
    potential_matches: number;
    recovered_items: number;
  };
  recent_items: ItemRecord[];
  notifications: NotificationRecord[];
  agent_logs: AgentLogRecord[];
}
