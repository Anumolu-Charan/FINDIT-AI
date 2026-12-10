import { Type } from '@google/genai';
import { dedupeInFlight, TtlCache } from '../lib/cache.js';
import {
  GEMINI_MODEL,
  generateContentWithTimeout,
  safeJsonParse,
  truncatePromptText,
} from '../lib/gemini.js';
import { ItemRecord, MatchCandidateResult } from '../types/domain.js';

const matchCache = new TtlCache<MatchCandidateResult[]>(100);
const MATCH_TTL_MS = 60 * 1000;

export class MatchmakerAgent {
  readonly name = 'MatchmakerAgent';
  readonly minConfidenceThreshold = 55;

  async findMatches(
    targetItem: ItemRecord,
    candidates: ItemRecord[]
  ): Promise<MatchCandidateResult[]> {
    if (candidates.length === 0) {
      return [];
    }

    const cacheKey = `${targetItem.id}:${targetItem.updated_at}:${candidates.map((c) => `${c.id}@${c.updated_at}`).join(',')}`;
    const cached = matchCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    return dedupeInFlight(`matchmaker:${cacheKey}`, async () => {
      const formatItemForPrompt = (item: ItemRecord) => ({
        id: item.id,
        tracking_code: item.tracking_code,
        type: item.type,
        item_name: truncatePromptText(item.item_name, 120),
        category: item.category,
        color: truncatePromptText(item.color, 60),
        brand: truncatePromptText(item.brand || 'Unknown', 80),
        location: truncatePromptText(item.location, 200),
        event_date: item.event_date,
        approximate_time: item.approximate_time || 'Unknown',
        description: truncatePromptText(item.description, 500),
        ai_analysis: item.ai_analysis,
      });

      const prompt = `You are Agent 2 (Semantic Matchmaker) in FindIt AI.
Your job is to compare a newly analyzed ${targetItem.type.toUpperCase()} item against candidate ${
        targetItem.type === 'lost' ? 'FOUND' : 'LOST'
      } items and score how likely they are the exact same physical item.

Scoring Criteria (0 to 100):
- Object type, category, brand & model alignment (high weight)
- Color and distinctive visual_features overlap (high weight)
- Location proximity / plausibility (medium weight)
- Chronological plausibility: a found event should typically occur on or after the lost event, or within a tight reasonable window if approximate (medium weight)
- Do NOT assume private details; rely strictly on public attributes provided below.

Target Item:
${JSON.stringify(formatItemForPrompt(targetItem), null, 2)}

Candidate Items:
${JSON.stringify(candidates.map(formatItemForPrompt), null, 2)}

Return an array of match evaluations for candidates that have at least some plausible overlap (confidence_score >= 30). Be realistic and calibrated: 85-100 = very strong match, 65-84 = solid candidate, 55-64 = possible match worth verifying, <55 = weak/unlikely.`;

      try {
        const response = await generateContentWithTimeout({
          model: GEMINI_MODEL,
          contents: prompt,
          config: {
            temperature: 0.15,
            responseMimeType: 'application/json',
            responseJsonSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  candidate_item_id: { type: Type.STRING, description: 'UUID of the candidate item.' },
                  confidence_score: { type: Type.INTEGER, description: 'Match score from 0 to 100.' },
                  match_reasoning: { type: Type.STRING, description: 'Concise explanation of why these items may match.' },
                  matching_factors: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'Specific matching attributes (color, brand, location, visual feature, timeline).',
                  },
                  discrepancies: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'Any notable differences or missing details to be cautious about.',
                  },
                },
                required: [
                  'candidate_item_id',
                  'confidence_score',
                  'match_reasoning',
                  'matching_factors',
                  'discrepancies',
                ],
              },
            },
          },
        });

        const parsed = safeJsonParse<MatchCandidateResult[]>(response.text, []);
        const validIds = new Set(candidates.map((c) => c.id));

        const results = parsed
          .filter((m) => validIds.has(m.candidate_item_id))
          .map((m) => ({
            ...m,
            confidence_score: Math.max(0, Math.min(100, Math.round(m.confidence_score))),
            matching_factors: Array.isArray(m.matching_factors) ? m.matching_factors : [],
            discrepancies: Array.isArray(m.discrepancies) ? m.discrepancies : [],
          }))
          .filter((m) => m.confidence_score >= this.minConfidenceThreshold)
          .sort((a, b) => b.confidence_score - a.confidence_score);

        matchCache.set(cacheKey, results, MATCH_TTL_MS);
        return results;
      } catch (err) {
        console.error('[MatchmakerAgent] Falling back to empty matches due to Gemini error:', err);
        return [];
      }
    });
  }
}
