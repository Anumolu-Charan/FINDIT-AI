import { describe, expect, it, vi } from 'vitest';
import { ItemDetectiveAgent } from '../agents/itemDetective.js';
import { MatchmakerAgent } from '../agents/matchmaker.js';
import { OwnershipVerificationAgent } from '../agents/verificationAgent.js';
import { ItemRecord } from '../types/domain.js';

const mockGenerateContent = vi.fn();

vi.mock('../lib/gemini.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/gemini.js')>();
  return {
    ...actual,
    fetchImageAsPart: vi.fn().mockResolvedValue(null),
    generateContentWithTimeout: (...args: unknown[]) => mockGenerateContent(...args),
    getGeminiClient: () => ({
      models: {
        generateContent: mockGenerateContent,
      },
    }),
  };
});

const baseLostItem: ItemRecord = {
  id: '11111111-1111-4111-8111-111111111111',
  tracking_code: 'LST-AB12CD',
  user_id: 'user-lost-1',
  type: 'lost',
  item_name: 'Sony WH-1000XM5 Headphones',
  category: 'Electronics',
  description: 'Matte black over-ear wireless headphones in carrying case',
  color: 'Black',
  brand: 'Sony',
  location: 'Central Library 2nd Floor',
  latitude: 37.7749,
  longitude: -122.4194,
  event_date: '2026-12-09',
  approximate_time: '15:00',
  image_url: null,
  image_path: null,
  status: 'open',
  ai_analysis: null,
  ai_analyzed_at: null,
  created_at: '2026-12-09T10:00:00Z',
  updated_at: '2026-12-09T10:00:00Z',
};

const baseFoundItem: ItemRecord = {
  ...baseLostItem,
  id: '22222222-2222-4222-8222-222222222222',
  tracking_code: 'FND-EF34GH',
  user_id: 'user-found-2',
  type: 'found',
  location: 'Central Library Study Desk',
  event_date: '2026-12-09',
};

describe('FindIt AI Multi-Agent Pipeline', () => {
  it('Agent 1 (ItemDetectiveAgent) extracts normalized structured JSON and validates category', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify({
        item_name: 'Sony WH-1000XM5 Wireless Headphones',
        category: 'Electronics',
        color: 'Matte Black',
        brand: 'Sony',
        visual_features: ['over-ear padded cups', 'matte black finish', 'zippered case'],
        description: 'Black Sony WH-1000XM5 wireless headphones inside a protective case.',
      }),
    });

    const detective = new ItemDetectiveAgent();
    const result = await detective.analyze(baseLostItem);

    expect(result.item_name).toBe('Sony WH-1000XM5 Wireless Headphones');
    expect(result.category).toBe('Electronics');
    expect(result.visual_features).toHaveLength(3);
  });

  it('Agent 2 (MatchmakerAgent) filters matches below threshold and ranks descending', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify([
        {
          candidate_item_id: baseFoundItem.id,
          confidence_score: 91,
          match_reasoning: 'Same model, color, and library location on the same day.',
          matching_factors: ['Sony WH-1000XM5', 'Black', 'Central Library'],
          discrepancies: [],
        },
        {
          candidate_item_id: '33333333-3333-4333-8333-333333333333',
          confidence_score: 35,
          match_reasoning: 'Weak match',
          matching_factors: [],
          discrepancies: ['Different category'],
        },
      ]),
    });

    const matchmaker = new MatchmakerAgent();
    const matches = await matchmaker.findMatches(baseLostItem, [baseFoundItem]);

    expect(matches).toHaveLength(1);
    expect(matches[0].candidate_item_id).toBe(baseFoundItem.id);
    expect(matches[0].confidence_score).toBe(91);
  });

  it('Agent 3 (OwnershipVerificationAgent) generates questions and grades claimant answers', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify([
        {
          id: 'q1',
          question: 'Are there any stickers inside the headphone carrying case?',
          hint: 'Describe the sticker design and placement.',
        },
        {
          id: 'q2',
          question: 'What cable or accessory is inside the interior pouch?',
          hint: 'Describe condition or color.',
        },
        {
          id: 'q3',
          question: 'Are there any scuffs on the earcup exterior?',
          hint: 'Specify left or right.',
        },
      ]),
    });

    const verifier = new OwnershipVerificationAgent();
    const questions = await verifier.generateChallenge(
      baseLostItem,
      baseFoundItem,
      'Lightning bolt sticker inside lid; frayed white USB-C cable in pouch'
    );
    expect(questions).toHaveLength(3);

    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify({
        passed: true,
        ai_score: 92,
        ai_feedback: 'Claimant accurately described both the hidden sticker and cable condition.',
        per_question_assessment: [
          { question_id: 'q1', matched: true, note: 'Correct sticker description' },
          { question_id: 'q2', matched: true, note: 'Correct USB-C cable note' },
          { question_id: 'q3', matched: true, note: 'Consistent' },
        ],
      }),
    });

    const evalResult = await verifier.evaluateAnswers(
      baseFoundItem,
      'Lightning bolt sticker inside lid; frayed white USB-C cable in pouch',
      questions,
      [
        { question_id: 'q1', answer: 'Yellow lightning bolt sticker under the lid' },
        { question_id: 'q2', answer: 'A frayed white USB-C charging cable' },
        { question_id: 'q3', answer: 'Small scuff on right earcup' },
      ]
    );

    expect(evalResult.passed).toBe(true);
    expect(evalResult.ai_score).toBe(92);
  });

  it('Agents gracefully fall back on Gemini timeout/error and empty candidate pools', async () => {
    const uniqueItem: ItemRecord = {
      ...baseLostItem,
      id: '44444444-4444-4444-8444-444444444444',
      item_name: 'Unique Timeout Test Backpack',
    };

    mockGenerateContent.mockRejectedValueOnce(new Error('Gemini API request timed out after 15000ms.'));
    const detective = new ItemDetectiveAgent();
    const fallbackAnalysis = await detective.analyze(uniqueItem);
    expect(fallbackAnalysis.item_name).toBe('Unique Timeout Test Backpack');
    expect(fallbackAnalysis.category).toBe('Electronics');

    const matchmaker = new MatchmakerAgent();
    expect(await matchmaker.findMatches(uniqueItem, [])).toEqual([]);

    mockGenerateContent.mockRejectedValueOnce(new Error('Gemini API request timed out after 15000ms.'));
    const timeoutMatches = await matchmaker.findMatches(uniqueItem, [baseFoundItem]);
    expect(timeoutMatches).toEqual([]);

    mockGenerateContent.mockRejectedValueOnce(new Error('Upstream timeout'));
    const verifier = new OwnershipVerificationAgent();
    const fallbackQuestions = await verifier.generateChallenge(uniqueItem, baseFoundItem, 'secret');
    expect(fallbackQuestions).toHaveLength(3);
    expect(fallbackQuestions[0].id).toBe('q1');
  });
});
