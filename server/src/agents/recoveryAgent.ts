import crypto from 'node:crypto';
import { Type } from '@google/genai';
import { GEMINI_MODEL, getGeminiClient, safeJsonParse } from '../lib/gemini.js';
import { getSupabaseAdmin } from '../lib/supabase.js';
import { ItemRecord } from '../types/domain.js';

interface HandoffPlanOutput {
  suggested_meetup_plan: string;
  recommended_location: string;
}

export class RecoveryCoordinatorAgent {
  readonly name = 'RecoveryCoordinatorAgent';

  async dispatchMatchNotifications(params: {
    matchId: string;
    lostItem: ItemRecord;
    foundItem: ItemRecord;
    confidenceScore: number;
    matchReasoning: string;
  }): Promise<void> {
    const admin = getSupabaseAdmin();
    const { matchId, lostItem, foundItem, confidenceScore, matchReasoning } = params;

    // Never include private_details in notifications
    const notifications = [
      {
        user_id: lostItem.user_id,
        type: 'match_found',
        title: `Potential Match Found (${confidenceScore}% confidence)`,
        message: `FindIt AI matched your lost "${lostItem.item_name}" (${lostItem.tracking_code}) with a found "${foundItem.item_name}" reported near ${foundItem.location}. ${matchReasoning}`,
        related_item_id: lostItem.id,
        related_match_id: matchId,
      },
      {
        user_id: foundItem.user_id,
        type: 'match_found',
        title: `Owner Lead Detected (${confidenceScore}% confidence)`,
        message: `A lost "${lostItem.item_name}" (${lostItem.tracking_code}) matches the "${foundItem.item_name}" you found near ${foundItem.location}. Ownership verification will protect item privacy before handoff.`,
        related_item_id: foundItem.id,
        related_match_id: matchId,
      },
    ];

    // Skip duplicate notifications if same user reported both during testing
    const uniqueNotifications =
      lostItem.user_id === foundItem.user_id ? [notifications[0]] : notifications;

    await admin.from('notifications').insert(uniqueNotifications);
  }

  async initiateHandoff(params: {
    matchId: string;
    verificationSessionId: string;
    lostItem: ItemRecord;
    foundItem: ItemRecord;
    aiScore: number;
  }): Promise<{ handoffId: string; handoffCode: string; suggestedPlan: string }> {
    const admin = getSupabaseAdmin();
    const { matchId, verificationSessionId, lostItem, foundItem, aiScore } = params;

    const handoffCode = `RCV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    let plan: HandoffPlanOutput = {
      suggested_meetup_plan: `Meet during daytime at a staffed public location near ${foundItem.location} (such as a campus security desk, reception counter, or busy cafe). Confirm the handoff code ${handoffCode} in person before completing recovery.`,
      recommended_location: `Public security/reception desk near ${foundItem.location}`,
    };

    try {
      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `You are Agent 4 (Recovery Coordinator Agent) in FindIt AI.
Ownership verification has PASSED (${aiScore}%). Suggest a concise, practical, safety-first public meetup plan to hand over the item.
Lost location: ${lostItem.location}
Found location: ${foundItem.location}
Item: ${foundItem.item_name} (${foundItem.category})
Safety rules: recommend daytime hours, a staffed public venue or security/lost-and-found desk near ${foundItem.location}, and verifying the handoff code ${handoffCode}.`,
        config: {
          temperature: 0.3,
          responseMimeType: 'application/json',
          responseJsonSchema: {
            type: Type.OBJECT,
            properties: {
              suggested_meetup_plan: { type: Type.STRING },
              recommended_location: { type: Type.STRING },
            },
            required: ['suggested_meetup_plan', 'recommended_location'],
          },
        },
      });
      plan = safeJsonParse<HandoffPlanOutput>(response.text, plan);
    } catch {
      // Fall back to safe deterministic plan if Gemini call fails
    }

    const initialMessages = [
      {
        id: crypto.randomUUID(),
        sender_id: 'system',
        sender_name: 'FindIt Recovery Agent',
        text: `Ownership verified (${aiScore}%). Handoff code ${handoffCode} generated. Suggested plan: ${plan.suggested_meetup_plan}`,
        created_at: new Date().toISOString(),
      },
    ];

    const { data: existing } = await admin
      .from('recovery_handoffs')
      .select('id, handoff_code, suggested_meetup_plan')
      .eq('match_id', matchId)
      .maybeSingle();

    if (existing) {
      return {
        handoffId: existing.id,
        handoffCode: existing.handoff_code,
        suggestedPlan: existing.suggested_meetup_plan || plan.suggested_meetup_plan,
      };
    }

    const { data: handoff, error } = await admin
      .from('recovery_handoffs')
      .insert({
        match_id: matchId,
        verification_session_id: verificationSessionId,
        lost_user_id: lostItem.user_id,
        found_user_id: foundItem.user_id,
        handoff_code: handoffCode,
        suggested_meetup_plan: plan.suggested_meetup_plan,
        meetup_location: plan.recommended_location,
        status: 'coordinating',
        messages: initialMessages,
      })
      .select('id')
      .single();

    if (error || !handoff) {
      throw new Error(`Failed to initialize recovery handoff: ${error?.message || 'Unknown error'}`);
    }

    const notifications = [
      {
        user_id: lostItem.user_id,
        type: 'verification_passed',
        title: 'Ownership Verified — Ready for Recovery!',
        message: `You passed ownership verification (${aiScore}%) for "${foundItem.item_name}". Open AI Matches / Recovery Handoff to coordinate pickup using code ${handoffCode}.`,
        related_item_id: lostItem.id,
        related_match_id: matchId,
      },
      {
        user_id: foundItem.user_id,
        type: 'verification_passed',
        title: 'Owner Verified for Your Found Item!',
        message: `The claimant verified ownership (${aiScore}%) of "${foundItem.item_name}". Coordinate a safe public handoff with code ${handoffCode}.`,
        related_item_id: foundItem.id,
        related_match_id: matchId,
      },
    ];

    await admin
      .from('notifications')
      .insert(lostItem.user_id === foundItem.user_id ? [notifications[0]] : notifications);

    return {
      handoffId: handoff.id,
      handoffCode,
      suggestedPlan: plan.suggested_meetup_plan,
    };
  }
}
