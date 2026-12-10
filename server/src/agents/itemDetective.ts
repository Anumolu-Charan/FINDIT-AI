import { Part, Type } from '@google/genai';
import { dedupeInFlight, TtlCache } from '../lib/cache.js';
import {
  fetchImageAsPart,
  GEMINI_MODEL,
  generateContentWithTimeout,
  safeJsonParse,
  truncatePromptText,
} from '../lib/gemini.js';
import { ITEM_CATEGORIES, ItemAnalysis, ItemRecord } from '../types/domain.js';

const analysisCache = new TtlCache<ItemAnalysis>(100);
const ANALYSIS_TTL_MS = 5 * 60 * 1000;

export class ItemDetectiveAgent {
  readonly name = 'ItemDetectiveAgent';

  async analyze(item: ItemRecord): Promise<ItemAnalysis> {
    const cacheKey = [
      item.type,
      item.item_name,
      item.category,
      item.color,
      item.brand || '',
      item.description,
      item.location,
      item.image_url || '',
    ].join('|');

    const cached = analysisCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    return dedupeInFlight(`detective:${cacheKey}`, async () => {
      const parts: Array<string | Part> = [];
      if (item.image_url) {
        const imagePart = await fetchImageAsPart(item.image_url);
        if (imagePart) {
          parts.push(imagePart);
        }
      }

      const prompt = `You are Agent 1 (Item Detective) in FindIt AI, an intelligent Lost & Found platform.
Analyze the uploaded item image (if provided) together with the user-submitted report metadata.
Extract accurate, objective visual and descriptive attributes for matching against other reports.

Allowed categories (pick the single closest): ${ITEM_CATEGORIES.join(', ')}.

User Report Context:
- Report Type: ${item.type}
- Item Name: ${truncatePromptText(item.item_name, 120)}
- User Selected Category: ${item.category}
- User Color: ${truncatePromptText(item.color, 60)}
- Brand: ${truncatePromptText(item.brand || 'Not specified', 80)}
- Description: ${truncatePromptText(item.description, 1000)}
- Location: ${truncatePromptText(item.location, 200)}

Instructions:
1. Identify the primary object clearly.
2. Confirm or refine the category from the allowed categories list.
3. Identify primary and secondary visible colors.
4. Identify brand/model if visible in image or mentioned.
5. Extract 3 to 8 concrete visible characteristics or distinctive features (material, texture, scratches, stickers, pattern, accessories, case, strap, logo placement).
6. Write a concise, objective summary description combining visual evidence and reported facts.`;

      parts.push(prompt);

      const fallback: ItemAnalysis = {
        item_name: item.item_name,
        category: item.category,
        color: item.color,
        brand: item.brand || 'Unknown',
        visual_features: [],
        description: item.description,
      };

      try {
        const response = await generateContentWithTimeout({
          model: GEMINI_MODEL,
          contents: parts,
          config: {
            temperature: 0.2,
            responseMimeType: 'application/json',
            responseJsonSchema: {
              type: Type.OBJECT,
              properties: {
                item_name: { type: Type.STRING, description: 'Clear normalized name of the item.' },
                category: { type: Type.STRING, description: 'One of the allowed item categories.' },
                color: { type: Type.STRING, description: 'Dominant and secondary colors.' },
                brand: { type: Type.STRING, description: 'Brand or manufacturer if identifiable, else Unknown.' },
                visual_features: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'List of distinctive visible characteristics.',
                },
                description: { type: Type.STRING, description: 'Concise normalized summary of the item.' },
              },
              required: ['item_name', 'category', 'color', 'brand', 'visual_features', 'description'],
            },
          },
        });

        const parsed = safeJsonParse<ItemAnalysis>(response.text, fallback);
        const validCategory = ITEM_CATEGORIES.includes(
          parsed.category as (typeof ITEM_CATEGORIES)[number]
        )
          ? parsed.category
          : item.category;

        const normalized: ItemAnalysis = {
          item_name: parsed.item_name || item.item_name,
          category: validCategory,
          color: parsed.color || item.color,
          brand: parsed.brand || item.brand || 'Unknown',
          visual_features: Array.isArray(parsed.visual_features)
            ? parsed.visual_features.slice(0, 8)
            : [],
          description: parsed.description || item.description,
        };

        analysisCache.set(cacheKey, normalized, ANALYSIS_TTL_MS);
        return normalized;
      } catch (err) {
        console.error('[ItemDetectiveAgent] Falling back to metadata due to Gemini error:', err);
        return fallback;
      }
    });
  }
}
