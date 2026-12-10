import { getSupabaseAdmin } from '../lib/supabase.js';
import {
  ITEM_FULL_COLUMNS,
  ItemAnalysis,
  ItemRecord,
  VerificationAnswerInput,
  VerificationEvaluation,
  VerificationQuestion,
  VerificationSessionRecord,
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
      .select(ITEM_FULL_COLUMNS)
      .eq('id', itemId)
      .single<ItemRecord>();

    if (itemError || !item) {
      throw new Error(`Item not found for orchestration: ${itemError?.message || itemId}`);
    }

    // Stage 1: Agent 1 — Item Detective
    const t1 = Date.now();
    const analysis = await this.detective.analyze(item);
    const d1 = Date.now() - t1;

    const stage1Summary = `Identified "${analysis.item_name}" (${analysis.category}, ${analysis.color}) with ${analysis.visual_features.length} visual features.`;
    stages.push({
      agent: this.detective.name,
      stage: 'image_and_attribute_extraction',
      status: 'completed',
      summary: stage1Summary,
      duration_ms: d1,
    });

    // Parallelize item update, stage log, and candidate pool fetch
    const oppositeType = item.type === 'lost' ? 'found' : 'lost';
    const [, , candidateRes] = await Promise.all([
      admin
        .from('items')
        .update({
          ai_analysis: analysis,
          ai_analyzed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', item.id),
      this.logStage({
        itemId: item.id,
        agentName: this.detective.name,
        stage: 'image_and_attribute_extraction',
        status: 'completed',
        summary: stage1Summary,
        payload: {
          category: analysis.category,
          color: analysis.color,
          feature_count: analysis.visual_features.length,
        },
        durationMs: d1,
      }),
      admin
        .from('items')
        .select(ITEM_FULL_COLUMNS)
        .eq('type', oppositeType)
        .in('status', ['open', 'matched', 'verifying'])
        .neq('user_id', item.user_id)
        .order('created_at', { ascending: false })
        .limit(20),
    ]);

    const updatedItem: ItemRecord = { ...item, ai_analysis: analysis };
    const candidatePool = candidateRes.data;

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

    const matchUpserts = matchResults
      .map((match) => {
        const candidate = sortedCandidates.find((c) => c.id === match.candidate_item_id);
        if (!candidate) return null;
        const lostItem = item.type === 'lost' ? updatedItem : candidate;
        const foundItem = item.type === 'found' ? updatedItem : candidate;
        return { match, lostItem, foundItem };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

    const upsertResponses = await Promise.all(
      matchUpserts.map(({ match, lostItem, foundItem }) =>
        admin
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
          .single()
          .then((res) => ({ res, match, lostItem, foundItem }))
      )
    );

    for (const { res, match, lostItem, foundItem } of upsertResponses) {
      if (!res.error && res.data) {
        matchesCreated++;
        if (topConfidence === null || match.confidence_score > topConfidence) {
          topConfidence = match.confidence_score;
        }
        createdMatchesForNotify.push({
          matchId: res.data.id,
          lostItem,
          foundItem,
          confidenceScore: match.confidence_score,
          matchReasoning: match.match_reasoning,
        });
      }
    }

    const stage2Summary = `Evaluated ${sortedCandidates.length} opposite-type items; found ${matchesCreated} match(es) >= ${this.matchmaker.minConfidenceThreshold}%.`;
    stages.push({
      agent: this.matchmaker.name,
      stage: 'semantic_matching',
      status: 'completed',
      summary: stage2Summary,
      duration_ms: d2,
    });

    // Stage 3/4: Parallelize item status update, stage 2 log, and notification dispatches
    const t4 = Date.now();
    await Promise.all([
      matchesCreated > 0
        ? admin
            .from('items')
            .update({ status: 'matched', updated_at: new Date().toISOString() })
            .eq('id', item.id)
            .eq('status', 'open')
        : Promise.resolve(),
      this.logStage({
        itemId: item.id,
        agentName: this.matchmaker.name,
        stage: 'semantic_matching',
        status: 'completed',
        summary: stage2Summary,
        payload: {
          candidates_checked: sortedCandidates.length,
          matches_created: matchesCreated,
          top_confidence: topConfidence,
        },
        durationMs: d2,
      }),
      ...createdMatchesForNotify.map((notifyItem) =>
        this.recovery.dispatchMatchNotifications(notifyItem)
      ),
    ]);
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

    // Reuse active awaiting_answers session or fetch private details in parallel
    const [{ data: existingSession }, { data: privateRow }] = await Promise.all([
      admin
        .from('verification_sessions')
        .select('id, match_id, claimant_id, finder_id, questions, answers, ai_score, ai_feedback, passed, status, attempts, created_at')
        .eq('match_id', matchId)
        .eq('claimant_id', claimantUserId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      admin
        .from('item_private_details')
        .select('private_details')
        .eq('item_id', foundItem.id)
        .maybeSingle(),
    ]);

    if (existingSession && (existingSession.status === 'awaiting_answers' || existingSession.status === 'passed')) {
      return existingSession;
    }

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
        attempts: existingSession?.attempts || 0,
      })
      .select('id, match_id, claimant_id, finder_id, questions, answers, ai_score, ai_feedback, passed, status, attempts, created_at')
      .single();

    if (sessionErr || !session) {
      throw new Error(`Could not create verification session: ${sessionErr?.message}`);
    }

    await Promise.all([
      admin
        .from('matches')
        .update({ status: 'verification_started', updated_at: new Date().toISOString() })
        .eq('id', matchId),
      admin
        .from('items')
        .update({ status: 'verifying', updated_at: new Date().toISOString() })
        .in('id', [lostItem.id, foundItem.id]),
      this.logStage({
        matchId,
        itemId: foundItem.id,
        agentName: this.verifier.name,
        stage: 'challenge_generation',
        status: 'completed',
        summary: `Generated ${questions.length} privacy-preserving verification questions.`,
        durationMs,
      }),
    ]);

    return session;
  }

  async submitVerification(
    matchId: string,
    claimantUserId: string,
    answers: VerificationAnswerInput[]
  ): Promise<{
    session: VerificationSessionRecord;
    evaluation: VerificationEvaluation;
    handoff?: { handoffId: string; handoffCode: string; suggestedPlan: string };
  }> {
    const admin = getSupabaseAdmin();

    const { data: match, error: matchErr } = await admin
      .from('matches')
      .select(`id, lost_item_id, found_item_id, status, lost_item:items!matches_lost_item_id_fkey(${ITEM_FULL_COLUMNS}), found_item:items!matches_found_item_id_fkey(${ITEM_FULL_COLUMNS})`)
      .eq('id', matchId)
      .single();

    if (matchErr || !match) {
      throw new Error('Match not found.');
    }

    const lostItem = match.lost_item as unknown as ItemRecord;
    const foundItem = match.found_item as unknown as ItemRecord;

    if (lostItem.user_id !== claimantUserId) {
      throw new Error('Only the lost item owner can submit verification answers.');
    }

    const [{ data: session }, { data: privateRow }] = await Promise.all([
      admin
        .from('verification_sessions')
        .select('id, match_id, claimant_id, finder_id, questions, answers, ai_score, ai_feedback, passed, status, attempts, created_at')
        .eq('match_id', matchId)
        .eq('claimant_id', claimantUserId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      admin
        .from('item_private_details')
        .select('private_details')
        .eq('item_id', foundItem.id)
        .maybeSingle(),
    ]);

    if (!session) {
      throw new Error('No active verification session found. Start verification first.');
    }

    if (session.status === 'passed') {
      throw new Error('Ownership has already been verified for this match.');
    }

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
      .select('id, match_id, claimant_id, finder_id, questions, answers, ai_score, ai_feedback, passed, status, attempts, created_at')
      .single<VerificationSessionRecord>();

    if (updateErr || !updatedSession) {
      throw new Error(`Failed to save verification result: ${updateErr?.message}`);
    }

    if (evaluation.passed) {
      const tHandoff = Date.now();
      const [, , , handoff] = await Promise.all([
        this.logStage({
          matchId,
          itemId: foundItem.id,
          agentName: this.verifier.name,
          stage: 'ownership_evaluation',
          status: 'completed',
          summary: `Verification ${newStatus.toUpperCase()} with AI score ${evaluation.ai_score}%.`,
          payload: { ai_score: evaluation.ai_score, passed: evaluation.passed },
          durationMs: evalDuration,
        }),
        admin
          .from('matches')
          .update({ status: 'verified', updated_at: new Date().toISOString() })
          .eq('id', matchId),
        admin
          .from('items')
          .update({ status: 'verified', updated_at: new Date().toISOString() })
          .in('id', [lostItem.id, foundItem.id]),
        this.recovery.initiateHandoff({
          matchId,
          verificationSessionId: session.id,
          lostItem,
          foundItem,
          aiScore: evaluation.ai_score,
        }),
      ]);

      await this.logStage({
        matchId,
        agentName: this.recovery.name,
        stage: 'handoff_initiation',
        status: 'completed',
        summary: `Initialized recovery handoff ${handoff.handoffCode} after verified ownership.`,
        durationMs: Date.now() - tHandoff,
      });

      return { session: updatedSession, evaluation, handoff };
    }

    await Promise.all([
      this.logStage({
        matchId,
        itemId: foundItem.id,
        agentName: this.verifier.name,
        stage: 'ownership_evaluation',
        status: 'completed',
        summary: `Verification ${newStatus.toUpperCase()} with AI score ${evaluation.ai_score}%.`,
        payload: { ai_score: evaluation.ai_score, passed: evaluation.passed },
        durationMs: evalDuration,
      }),
      admin
        .from('matches')
        .update({ status: 'rejected', updated_at: new Date().toISOString() })
        .eq('id', matchId),
      admin.from('notifications').insert({
        user_id: lostItem.user_id,
        type: 'verification_failed',
        title: 'Ownership Verification Did Not Pass',
        message: `Verification score was ${evaluation.ai_score}%. ${evaluation.ai_feedback}`,
        related_item_id: lostItem.id,
        related_match_id: matchId,
      }),
    ]);

    return { session: updatedSession, evaluation };
  }
}

export const agentOrchestrator = new AgentOrchestrator();
