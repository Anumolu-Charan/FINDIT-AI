import { getSupabaseAdmin } from '../lib/supabase.js';
import {
  ItemAnalysis,
  ItemRecord,
  VerificationAnswerInput,
  VerificationEvaluation,
  VerificationQuestion,
} from '../types/domain.js';
import { ItemDetectiveAgent } from './itemDetective.js';
import { MatchmakerAgent } from './matchmaker.js';
import { RecoveryCoordinatorAgent } from './recoveryAgent.js';
import { OwnershipVerificationAgent } from './verificationAgent.js';

export interface PipelineResult {
  analysis: ItemAnalysis;
  matchesCreated: number;
  topConfidence: number | null;
  stages: Array<{ agent: string; stage: string; status: string; summary: string; duration_ms: number }>;
}

export class AgentOrchestrator {
  private readonly detective = new ItemDetectiveAgent();
  private readonly matchmaker = new MatchmakerAgent();
  private readonly verifier = new OwnershipVerificationAgent();
  private readonly recovery = new RecoveryCoordinatorAgent();

  private async logStage(params: {
    itemId?: string;
    matchId?: string;
    agentName: string;
    stage: string;
    status: 'completed' | 'failed';
    summary: string;
    payload?: Record<string, unknown>;
    durationMs: number;
  }): Promise<void> {
    try {
      const admin = getSupabaseAdmin();
      await admin.from('agent_logs').insert({
        item_id: params.itemId || null,
        match_id: params.matchId || null,
        agent_name: params.agentName,
        stage: params.stage,
        status: params.status,
        summary: params.summary,
        payload: params.payload || null,
        duration_ms: params.durationMs,
      });
    } catch {
      // Logging should never crash primary workflow
    }
  }

  async runNewItemPipeline(itemId: string): Promise<PipelineResult> {
    const admin = getSupabaseAdmin();
    const stages: PipelineResult['stages'] = [];

    const { data: item, error: itemError } = await admin
      .from('items')
      .select('*')
      .eq('id', itemId)
      .single<ItemRecord>();

    if (itemError || !item) {
      throw new Error(`Item not found for orchestration: ${itemError?.message || itemId}`);
    }

    // Stage 1: Agent 1 — Item Detective
    const t1 = Date.now();
    const analysis = await this.detective.analyze(item);
    const d1 = Date.now() - t1;

    await admin
      .from('items')
      .update({
        ai_analysis: analysis,
        ai_analyzed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', item.id);

    const updatedItem: ItemRecord = { ...item, ai_analysis: analysis };

    const stage1Summary = `Identified "${analysis.item_name}" (${analysis.category}, ${analysis.color}) with ${analysis.visual_features.length} visual features.`;
    stages.push({
      agent: this.detective.name,
      stage: 'image_and_attribute_extraction',
      status: 'completed',
      summary: stage1Summary,
      duration_ms: d1,
    });
    await this.logStage({
      itemId: item.id,
      agentName: this.detective.name,
      stage: 'image_and_attribute_extraction',
      status: 'completed',
      summary: stage1Summary,
      payload: { category: analysis.category, color: analysis.color, feature_count: analysis.visual_features.length },
      durationMs: d1,
    });

    // Stage 2: Agent 2 — Matchmaker
    const oppositeType = item.type === 'lost' ? 'found' : 'lost';
    const { data: candidatePool } = await admin
      .from('items')
      .select('*')
      .eq('type', oppositeType)
      .in('status', ['open', 'matched', 'verifying'])
      .neq('user_id', item.user_id)
      .order('created_at', { ascending: false })
      .limit(20);

    // Prioritize same-category candidates first, then others up to 15
    const sortedCandidates = ((candidatePool || []) as ItemRecord[])
      .sort((a, b) => {
        const aSame = a.category === analysis.category || a.category === item.category ? 0 : 1;
        const bSame = b.category === analysis.category || b.category === item.category ? 0 : 1;
        return aSame - bSame;
      })
      .slice(0, 15);

    const t2 = Date.now();
    const matchResults = await this.matchmaker.findMatches(updatedItem, sortedCandidates);
    const d2 = Date.now() - t2;

    let matchesCreated = 0;
    let topConfidence: number | null = null;
    const createdMatchesForNotify: Array<{
      matchId: string;
      lostItem: ItemRecord;
      foundItem: ItemRecord;
      confidenceScore: number;
      matchReasoning: string;
    }> = [];

    for (const match of matchResults) {
      const candidate = sortedCandidates.find((c) => c.id === match.candidate_item_id);
      if (!candidate) continue;

      const lostItem = item.type === 'lost' ? updatedItem : candidate;
      const foundItem = item.type === 'found' ? updatedItem : candidate;

      const { data: upserted, error: matchErr } = await admin
        .from('matches')
        .upsert(
          {
            lost_item_id: lostItem.id,
            found_item_id: foundItem.id,
            confidence_score: match.confidence_score,
            match_reasoning: match.match_reasoning,
            matching_factors: match.matching_factors,
            discrepancies: match.discrepancies,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'lost_item_id,found_item_id' }
        )
        .select('id')
        .single();

      if (!matchErr && upserted) {
        matchesCreated++;
        if (topConfidence === null || match.confidence_score > topConfidence) {
          topConfidence = match.confidence_score;
        }
        createdMatchesForNotify.push({
          matchId: upserted.id,
          lostItem,
          foundItem,
          confidenceScore: match.confidence_score,
          matchReasoning: match.match_reasoning,
        });
      }
    }

    if (matchesCreated > 0) {
      await admin
        .from('items')
        .update({ status: 'matched', updated_at: new Date().toISOString() })
        .eq('id', item.id)
        .eq('status', 'open');
    }

    const stage2Summary = `Evaluated ${sortedCandidates.length} opposite-type items; found ${matchesCreated} match(es) >= ${this.matchmaker.minConfidenceThreshold}%.`;
    stages.push({
      agent: this.matchmaker.name,
      stage: 'semantic_matching',
      status: 'completed',
      summary: stage2Summary,
      duration_ms: d2,
    });
    await this.logStage({
      itemId: item.id,
      agentName: this.matchmaker.name,
      stage: 'semantic_matching',
      status: 'completed',
      summary: stage2Summary,
      payload: { candidates_checked: sortedCandidates.length, matches_created: matchesCreated, top_confidence: topConfidence },
      durationMs: d2,
    });

    // Stage 3/4: Agent 4 — Dispatch privacy-safe notifications
    const t4 = Date.now();
    for (const notifyItem of createdMatchesForNotify) {
      await this.recovery.dispatchMatchNotifications(notifyItem);
    }
    const d4 = Date.now() - t4;

    const stage4Summary =
      createdMatchesForNotify.length > 0
        ? `Dispatched ${createdMatchesForNotify.length} privacy-safe match notification pair(s).`
        : 'No matches met threshold yet; item indexed for future incoming reports.';
    stages.push({
      agent: this.recovery.name,
      stage: 'notification_dispatch',
      status: 'completed',
      summary: stage4Summary,
      duration_ms: d4,
    });
    await this.logStage({
      itemId: item.id,
      agentName: this.recovery.name,
      stage: 'notification_dispatch',
      status: 'completed',
      summary: stage4Summary,
      durationMs: d4,
    });

    return {
      analysis,
      matchesCreated,
      topConfidence,
      stages,
    };
  }

  async startVerification(matchId: string, claimantUserId: string) {
    const admin = getSupabaseAdmin();

    const { data: match, error: matchErr } = await admin
      .from('matches')
      .select('*, lost_item:items!matches_lost_item_id_fkey(*), found_item:items!matches_found_item_id_fkey(*)')
      .eq('id', matchId)
      .single();

    if (matchErr || !match) {
      throw new Error('Match not found.');
    }

    const lostItem = match.lost_item as ItemRecord;
    const foundItem = match.found_item as ItemRecord;

    if (lostItem.user_id !== claimantUserId) {
      throw new Error('Only the owner of the lost item can initiate ownership verification.');
    }

    // Reuse active awaiting_answers session if one exists
    const { data: existingSession } = await admin
      .from('verification_sessions')
      .select('*')
      .eq('match_id', matchId)
      .eq('claimant_id', claimantUserId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingSession && existingSession.status === 'awaiting_answers') {
      return existingSession;
    }
    if (existingSession && existingSession.status === 'passed') {
      return existingSession;
    }

    // Securely fetch private details server-side ONLY
    const { data: privateRow } = await admin
      .from('item_private_details')
      .select('private_details')
      .eq('item_id', foundItem.id)
      .maybeSingle();

    const tStart = Date.now();
    const questions = await this.verifier.generateChallenge(
      lostItem,
      foundItem,
      privateRow?.private_details || null
    );
    const durationMs = Date.now() - tStart;

    const { data: session, error: sessionErr } = await admin
      .from('verification_sessions')
      .insert({
        match_id: matchId,
        claimant_id: claimantUserId,
        finder_id: foundItem.user_id,
        questions,
        status: 'awaiting_answers',
        attempts: (existingSession?.attempts || 0),
      })
      .select('*')
      .single();

    if (sessionErr || !session) {
      throw new Error(`Could not create verification session: ${sessionErr?.message}`);
    }

    await admin
      .from('matches')
      .update({ status: 'verification_started', updated_at: new Date().toISOString() })
      .eq('id', matchId);

    await admin
      .from('items')
      .update({ status: 'verifying', updated_at: new Date().toISOString() })
      .in('id', [lostItem.id, foundItem.id]);

    await this.logStage({
      matchId,
      itemId: foundItem.id,
      agentName: this.verifier.name,
      stage: 'challenge_generation',
      status: 'completed',
      summary: `Generated ${questions.length} privacy-preserving verification questions.`,
      durationMs,
    });

    return session;
  }

  async submitVerification(
    matchId: string,
    claimantUserId: string,
    answers: VerificationAnswerInput[]
  ): Promise<{
    session: Record<string, unknown>;
    evaluation: VerificationEvaluation;
    handoff?: { handoffId: string; handoffCode: string; suggestedPlan: string };
  }> {
    const admin = getSupabaseAdmin();

    const { data: match, error: matchErr } = await admin
      .from('matches')
      .select('*, lost_item:items!matches_lost_item_id_fkey(*), found_item:items!matches_found_item_id_fkey(*)')
      .eq('id', matchId)
      .single();

    if (matchErr || !match) {
      throw new Error('Match not found.');
    }

    const lostItem = match.lost_item as ItemRecord;
    const foundItem = match.found_item as ItemRecord;

    if (lostItem.user_id !== claimantUserId) {
      throw new Error('Only the lost item owner can submit verification answers.');
    }

    const { data: session } = await admin
      .from('verification_sessions')
      .select('*')
      .eq('match_id', matchId)
      .eq('claimant_id', claimantUserId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!session) {
      throw new Error('No active verification session found. Start verification first.');
    }

    if (session.status === 'passed') {
      throw new Error('Ownership has already been verified for this match.');
    }

    const { data: privateRow } = await admin
      .from('item_private_details')
      .select('private_details')
      .eq('item_id', foundItem.id)
      .maybeSingle();

    const tEval = Date.now();
    const evaluation = await this.verifier.evaluateAnswers(
      foundItem,
      privateRow?.private_details || null,
      session.questions as VerificationQuestion[],
      answers
    );
    const evalDuration = Date.now() - tEval;

    const newStatus = evaluation.passed ? 'passed' : 'failed';

    const { data: updatedSession, error: updateErr } = await admin
      .from('verification_sessions')
      .update({
        answers,
        ai_score: evaluation.ai_score,
        ai_feedback: evaluation.ai_feedback,
        passed: evaluation.passed,
        status: newStatus,
        attempts: Number(session.attempts || 0) + 1,
        updated_at: new Date().toISOString(),
      })
      .eq('id', session.id)
      .select('*')
      .single();

    if (updateErr || !updatedSession) {
      throw new Error(`Failed to save verification result: ${updateErr?.message}`);
    }

    await this.logStage({
      matchId,
      itemId: foundItem.id,
      agentName: this.verifier.name,
      stage: 'ownership_evaluation',
      status: 'completed',
      summary: `Verification ${newStatus.toUpperCase()} with AI score ${evaluation.ai_score}%.`,
      payload: { ai_score: evaluation.ai_score, passed: evaluation.passed },
      durationMs: evalDuration,
    });

    if (evaluation.passed) {
      await admin
        .from('matches')
        .update({ status: 'verified', updated_at: new Date().toISOString() })
        .eq('id', matchId);

      await admin
        .from('items')
        .update({ status: 'verified', updated_at: new Date().toISOString() })
        .in('id', [lostItem.id, foundItem.id]);

      const tHandoff = Date.now();
      const handoff = await this.recovery.initiateHandoff({
        matchId,
        verificationSessionId: session.id,
        lostItem,
        foundItem,
        aiScore: evaluation.ai_score,
      });
      await this.logStage({
        matchId,
        agentName: this.recovery.name,
        stage: 'handoff_initiation',
        status: 'completed',
        summary: `Initialized recovery handoff ${handoff.handoffCode} after verified ownership.`,
        durationMs: Date.now() - tHandoff,
      });

      return { session: updatedSession, evaluation, handoff };
    } else {
      await admin
        .from('matches')
        .update({ status: 'rejected', updated_at: new Date().toISOString() })
        .eq('id', matchId);

      await admin.from('notifications').insert({
        user_id: lostItem.user_id,
        type: 'verification_failed',
        title: 'Ownership Verification Did Not Pass',
        message: `Verification score was ${evaluation.ai_score}%. ${evaluation.ai_feedback}`,
        related_item_id: lostItem.id,
        related_match_id: matchId,
      });

      return { session: updatedSession, evaluation };
    }
  }
}

export const agentOrchestrator = new AgentOrchestrator();
