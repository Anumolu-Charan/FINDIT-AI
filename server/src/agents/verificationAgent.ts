import { Type } from '@google/genai';
import {
  GEMINI_MODEL,
  generateContentWithTimeout,
  safeJsonParse,
  truncatePromptText,
} from '../lib/gemini.js';
import {
  ItemRecord,
  VerificationAnswerInput,
  VerificationEvaluation,
  VerificationQuestion,
} from '../types/domain.js';

export class OwnershipVerificationAgent {
  readonly name = 'OwnershipVerificationAgent';

  async generateChallenge(
    lostItem: ItemRecord,
    foundItem: ItemRecord,
    privateDetails: string | null
  ): Promise<VerificationQuestion[]> {
    const fallback: VerificationQuestion[] = [
      {
        id: 'q1',
        question: 'Please describe any unique scratches, stickers, engravings, or hidden markings on the item.',
        hint: 'Mention exact placement or design if any.',
      },
      {
        id: 'q2',
        question: 'Were there any contents, accessories, or attachments with the item when you lost it?',
        hint: 'Examples: keychains, cards, cables, cases, or notes.',
      },
      {
        id: 'q3',
        question: 'Provide specific details about the exact spot and circumstances where you last had the item.',
        hint: 'Include room, seat, counter, or time window.',
      },
    ];

    const prompt = `You are Agent 3 (Ownership Verification Agent) in FindIt AI.
A claimant says their lost item matches a found item. You must generate 3 clear, fair, non-leading verification questions to verify true ownership.

CRITICAL PRIVACY RULE:
You have access to the finder's PRIVATE identifying details below. NEVER reveal, quote, or give away the secret details inside the questions or hints!
For example, if the private detail says "Has a blue Pikachu sticker inside the front pocket", ask: "Are there any stickers, decals, or markings inside any pockets or compartments? If so, describe them."

Found Item Public Info:
- Name: ${truncatePromptText(foundItem.item_name, 120)}
- Category: ${foundItem.category}
- Color: ${truncatePromptText(foundItem.color, 60)}
- Brand: ${truncatePromptText(foundItem.brand || 'Not specified', 80)}
- Location Found: ${truncatePromptText(foundItem.location, 200)}
- Date Found: ${foundItem.event_date}
- Public Description: ${truncatePromptText(foundItem.description, 800)}
- Visual Features: ${JSON.stringify(foundItem.ai_analysis?.visual_features || [])}

Finder's SECRET Private Details (DO NOT EXPOSE IN OUTPUT):
${truncatePromptText(privateDetails, 1200) || 'No separate private note provided — derive questions from subtle physical details, contents, wear marks, or exact loss context.'}

Lost Item Claim Context:
- Name: ${truncatePromptText(lostItem.item_name, 120)}
- Location Lost: ${truncatePromptText(lostItem.location, 200)}
- Date Lost: ${lostItem.event_date}
- Description: ${truncatePromptText(lostItem.description, 800)}

Generate exactly 3 distinct verification questions (id: "q1", "q2", "q3") that only the true owner would know.`;

    try {
      const response = await generateContentWithTimeout({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          temperature: 0.3,
          responseMimeType: 'application/json',
          responseJsonSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING, description: 'Question identifier like q1, q2, q3.' },
                question: { type: Type.STRING, description: 'Verification question without leaking private details.' },
                hint: { type: Type.STRING, description: 'Short neutral guidance on what kind of detail to provide.' },
              },
              required: ['id', 'question', 'hint'],
            },
          },
        },
      });

      const parsed = safeJsonParse<VerificationQuestion[]>(response.text, fallback);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        return fallback;
      }

      return parsed.slice(0, 3).map((q, idx) => ({
        id: q.id || `q${idx + 1}`,
        question: q.question,
        hint: q.hint || 'Be as specific as possible.',
      }));
    } catch (err) {
      console.error('[OwnershipVerificationAgent] Challenge generation fallback:', err);
      return fallback;
    }
  }

  async evaluateAnswers(
    foundItem: ItemRecord,
    privateDetails: string | null,
    questions: VerificationQuestion[],
    answers: VerificationAnswerInput[]
  ): Promise<VerificationEvaluation> {
    const answerMap = new Map(answers.map((a) => [a.question_id, truncatePromptText(a.answer, 800)]));
    const qaPairs = questions.map((q) => ({
      question_id: q.id,
      question: q.question,
      claimant_answer: answerMap.get(q.id) || '(No answer provided)',
    }));

    const fallback: VerificationEvaluation = {
      passed: false,
      ai_score: 0,
      ai_feedback: 'Unable to verify ownership from the provided responses.',
      per_question_assessment: questions.map((q) => ({
        question_id: q.id,
        matched: false,
        note: 'Evaluation unavailable',
      })),
    };

    const prompt = `You are Agent 3 (Ownership Verification Agent) in FindIt AI.
Evaluate whether the claimant's answers prove genuine ownership of the found item.

Ground Truth — Found Item & Secret Private Details:
- Item: ${truncatePromptText(foundItem.item_name, 120)} (${foundItem.category}, ${truncatePromptText(foundItem.color, 60)}, Brand: ${truncatePromptText(foundItem.brand || 'Unknown', 80)})
- Location Found: ${truncatePromptText(foundItem.location, 200)} on ${foundItem.event_date}
- Public Description: ${truncatePromptText(foundItem.description, 800)}
- AI Visual Features: ${JSON.stringify(foundItem.ai_analysis?.visual_features || [])}
- SECRET PRIVATE DETAILS (Ground Truth): ${truncatePromptText(privateDetails, 1200) || 'None recorded — evaluate consistency with visual features and found context.'}

Claimant Q&A:
${JSON.stringify(qaPairs, null, 2)}

Evaluation Rules:
- Be fair to natural phrasing/synonyms (e.g., "navy" vs "dark blue", "sticker on back" vs "decal on rear").
- Reject vague guesses like "it's normal" or contradictory details.
- Set passed = true if ai_score >= 70 and key private/identifying facts align convincingly.
- IMPORTANT PRIVACY RULE: In ai_feedback and notes, NEVER leak exact secret details the claimant failed to mention! Keep feedback protective if failed.`;

    try {
      const response = await generateContentWithTimeout({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          temperature: 0.1,
          responseMimeType: 'application/json',
          responseJsonSchema: {
            type: Type.OBJECT,
            properties: {
              passed: { type: Type.BOOLEAN, description: 'True if ownership is convincingly verified (score >= 70).' },
              ai_score: { type: Type.INTEGER, description: 'Overall verification confidence score from 0 to 100.' },
              ai_feedback: { type: Type.STRING, description: 'Privacy-safe explanation of the verification outcome.' },
              per_question_assessment: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question_id: { type: Type.STRING },
                    matched: { type: Type.BOOLEAN },
                    note: { type: Type.STRING },
                  },
                  required: ['question_id', 'matched', 'note'],
                },
              },
            },
            required: ['passed', 'ai_score', 'ai_feedback', 'per_question_assessment'],
          },
        },
      });

      const parsed = safeJsonParse<VerificationEvaluation>(response.text, fallback);
      const score = Math.max(0, Math.min(100, Math.round(parsed.ai_score ?? 0)));
      return {
        passed: Boolean(parsed.passed) && score >= 70,
        ai_score: score,
        ai_feedback: parsed.ai_feedback || fallback.ai_feedback,
        per_question_assessment: Array.isArray(parsed.per_question_assessment)
          ? parsed.per_question_assessment
          : fallback.per_question_assessment,
      };
    } catch (err) {
      console.error('[OwnershipVerificationAgent] Answer evaluation failed:', err);
      throw err;
    }
  }
}
