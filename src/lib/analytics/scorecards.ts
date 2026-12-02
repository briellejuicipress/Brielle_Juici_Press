import { basicRangeArgs, callAnalyticsRpc, callAnalyticsRpcContract } from './client';
import type { AnalyticsRange, ScorecardsAnalytics, SetScorecardTargetInput } from './types';

export async function getAnalyticsScorecards(range: AnalyticsRange): Promise<ScorecardsAnalytics> {
  return callAnalyticsRpcContract<ScorecardsAnalytics>('analytics_scorecards', basicRangeArgs(range), 'scorecards');
}

export async function setScorecardTarget(input: SetScorecardTargetInput): Promise<void> {
  await callAnalyticsRpc<unknown>(
    'set_scorecard_target',
    {
      p_metric_key: input.metricKey,
      p_target: input.target,
      p_label: input.label,
      p_unit: input.unit,
      p_lower_is_better: input.lowerIsBetter,
      p_period: input.period,
      p_actor_id: input.actorId,
    },
    true
  );
}
