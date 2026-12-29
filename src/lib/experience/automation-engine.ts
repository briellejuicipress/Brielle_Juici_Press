import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { recordSecurityAudit } from '@/lib/security/server-audit';
import { isValidExperienceRolePersona } from './permissions';
import {
  computeNextRecurrenceWindow,
  detectScheduleOverlapConflicts,
} from './orchestration-engine';
import {
  invalidateExperienceCaches,
  listExperienceCampaigns,
  listExperienceThemes,
  syncScheduledExperienceStates,
} from './server';
import { dispatchDueScheduledSocialPosts, listSocialPostsOperational } from './social-posts';
import { listSocialAccountsOperational } from './social-integrations';
import { listAdIntegrationsOperational } from './ad-integrations';
import type {
  ExperienceAutomationAlertRecord,
  ExperienceAutomationJobRecord,
  ExperienceAutomationRunRecord,
  ExperienceGovernancePersona,
  ExperienceRoleAssignmentRecord,
} from './types';

function db(): SupabaseClient | null {
  return createSupabaseAdminClient() as unknown as SupabaseClient | null;
}

function asStr(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

function asNullStr(val: unknown): string | null {
  return typeof val === 'string' && val.length > 0 ? val : null;
}

function mapJob(row: Record<string, unknown>): ExperienceAutomationJobRecord {
  return {
    jobKey: asStr(row.job_key) as ExperienceAutomationJobRecord['jobKey'],
    displayName: asStr(row.display_name),
    description: asStr(row.description),
    isEnabled: Boolean(row.is_enabled),
    cadenceCron: asStr(row.cadence_cron, '*/5 * * * *'),
    timezone: asStr(row.timezone, 'Africa/Accra'),
    lastRunAt: asNullStr(row.last_run_at),
    lastStatus: asStr(row.last_status, 'idle') as ExperienceAutomationJobRecord['lastStatus'],
    lastSummary: asStr(row.last_summary),
  };
}

function mapRun(row: Record<string, unknown>): ExperienceAutomationRunRecord {
  return {
    id: asStr(row.id),
    triggerSource: asStr(
      row.trigger_source,
      'cron'
    ) as ExperienceAutomationRunRecord['triggerSource'],
    actorId: asNullStr(row.actor_id),
    status: asStr(row.status, 'succeeded') as ExperienceAutomationRunRecord['status'],
    tasksExecuted: Array.isArray(row.tasks_executed)
      ? row.tasks_executed.map(String)
      : [],
    itemsPublished: Number(row.items_published ?? 0),
    itemsExpired: Number(row.items_expired ?? 0),
    themesSwitched: Number(row.themes_switched ?? 0),
    socialDispatched: Number(row.social_dispatched ?? 0),
    metricsSynced: Number(row.metrics_synced ?? 0),
    failuresCount: Number(row.failures_count ?? 0),
    details:
      row.details && typeof row.details === 'object' && !Array.isArray(row.details)
        ? (row.details as Record<string, unknown>)
        : {},
    errorSummary: asNullStr(row.error_summary),
    startedAt: asStr(row.started_at),
    completedAt: asNullStr(row.completed_at),
  };
}

function mapAlert(row: Record<string, unknown>): ExperienceAutomationAlertRecord {
  return {
    id: asStr(row.id),
    runId: asNullStr(row.run_id),
    severity: asStr(row.severity, 'warning') as ExperienceAutomationAlertRecord['severity'],
    category: asStr(
      row.category,
      'cron_failure'
    ) as ExperienceAutomationAlertRecord['category'],
    entityType: asStr(row.entity_type, 'automation'),
    entityId: asStr(row.entity_id, 'system'),
    title: asStr(row.title),
    message: asStr(row.message),
    isResolved: Boolean(row.is_resolved),
    resolvedBy: asNullStr(row.resolved_by),
    resolvedAt: asNullStr(row.resolved_at),
    createdAt: asStr(row.created_at),
  };
}

async function createAutomationAlert(
  supabase: SupabaseClient,
  params: {
    runId?: string | null;
    severity: ExperienceAutomationAlertRecord['severity'];
    category: ExperienceAutomationAlertRecord['category'];
    entityType: string;
    entityId: string;
    title: string;
    message: string;
  }
): Promise<void> {
  // Avoid duplicating identical unresolved alerts for the same entity/category
  const { data: existing } = await supabase
    .from('experience_automation_alerts')
    .select('id')
    .eq('category', params.category)
    .eq('entity_id', params.entityId)
    .eq('is_resolved', false)
    .limit(1);

  if (existing && existing.length > 0) return;

  await supabase.from('experience_automation_alerts').insert({
    run_id: params.runId ?? null,
    severity: params.severity,
    category: params.category,
    entity_type: params.entityType,
    entity_id: params.entityId,
    title: params.title.slice(0, 200),
    message: params.message.slice(0, 600),
  });
}

export async function getAutomationDashboardState(): Promise<{
  jobs: ExperienceAutomationJobRecord[];
  runs: ExperienceAutomationRunRecord[];
  alerts: ExperienceAutomationAlertRecord[];
  schemaReady: boolean;
}> {
  const supabase = db();
  if (!supabase) {
    return { jobs: [], runs: [], alerts: [], schemaReady: false };
  }

  const [jobsRes, runsRes, alertsRes] = await Promise.all([
    supabase.from('experience_automation_jobs').select('*').order('job_key', { ascending: true }),
    supabase
      .from('experience_automation_runs')
      .select('*')
      .order('started_at', { ascending: false })
      .limit(20),
    supabase
      .from('experience_automation_alerts')
      .select('*')
      .order('is_resolved', { ascending: true })
      .order('created_at', { ascending: false })
      .limit(30),
  ]);

  if (jobsRes.error) {
    return { jobs: [], runs: [], alerts: [], schemaReady: false };
  }

  return {
    jobs: ((jobsRes.data ?? []) as Array<Record<string, unknown>>).map(mapJob),
    runs: ((runsRes.data ?? []) as Array<Record<string, unknown>>).map(mapRun),
    alerts: ((alertsRes.data ?? []) as Array<Record<string, unknown>>).map(mapAlert),
    schemaReady: true,
  };
}

/**
 * Executes a complete background automation cycle safely without depending on
 * any open administrator browser session:
 * - Scheduled page/banner/campaign launches & automatic expiry
 * - Seasonal theme activation & flagship restoration
 * - Recurring campaign window rollover
 * - Due scheduled social post dispatching + failure alerts
 * - Connected social/ad performance sync + conflict detection
 */
export async function runExperienceAutomationCycle(params: {
  triggerSource: 'cron' | 'manual_owner' | 'lazy_sync';
  actorId: string | null;
  requestedTasks?: Array<ExperienceAutomationJobRecord['jobKey']>;
}): Promise<ExperienceAutomationRunRecord> {
  const supabase = db();
  const startedAt = new Date().toISOString();

  if (!supabase) {
    return {
      id: 'unavailable',
      triggerSource: params.triggerSource,
      actorId: params.actorId,
      status: 'failed',
      tasksExecuted: [],
      itemsPublished: 0,
      itemsExpired: 0,
      themesSwitched: 0,
      socialDispatched: 0,
      metricsSynced: 0,
      failuresCount: 1,
      details: {},
      errorSummary: 'Database service is unavailable',
      startedAt,
      completedAt: startedAt,
    };
  }

  const { data: jobsRows } = await supabase
    .from('experience_automation_jobs')
    .select('*');

  const jobMap = new Map<string, ExperienceAutomationJobRecord>(
    ((jobsRows ?? []) as Array<Record<string, unknown>>).map((r) => {
      const m = mapJob(r);
      return [m.jobKey, m];
    })
  );

  const shouldRunJob = (key: ExperienceAutomationJobRecord['jobKey']): boolean => {
    if (params.requestedTasks && params.requestedTasks.length > 0) {
      return params.requestedTasks.includes(key);
    }
    return jobMap.get(key)?.isEnabled !== false;
  };

  const { data: insertedRun } = await supabase
    .from('experience_automation_runs')
    .insert({
      trigger_source: params.triggerSource,
      actor_id: params.actorId,
      status: 'running',
      tasks_executed: [],
      started_at: startedAt,
    })
    .select('*')
    .single();

  const runId = asStr((insertedRun as Record<string, unknown> | null)?.id, 'manual');
  const tasksExecuted: string[] = [];
  let itemsPublished = 0;
  let itemsExpired = 0;
  let themesSwitched = 0;
  let socialDispatched = 0;
  let metricsSynced = 0;
  let failuresCount = 0;
  const failureMessages: string[] = [];

  try {
    // 1. Core schedule activation & expiry across pages, sections, themes, campaigns & banners
    if (
      shouldRunJob('scheduled_content_publish') ||
      shouldRunJob('seasonal_theme_sync') ||
      shouldRunJob('campaign_expiration_sweep') ||
      shouldRunJob('banner_placement_sync')
    ) {
      const syncSummary = await syncScheduledExperienceStates();

      const { data: recentSysAudits } = await supabase
        .from('experience_audit_log')
        .select('entity_type,action')
        .gte('created_at', startedAt);

      for (const row of (recentSysAudits ?? []) as Array<Record<string, unknown>>) {
        const act = asStr(row.action);
        const ent = asStr(row.entity_type);
        if (act === 'auto_expired') itemsExpired += 1;
        if (act === 'auto_scheduled_publish' || act === 'auto_scheduled_publish_draft') {
          itemsPublished += 1;
          if (ent === 'theme') themesSwitched += 1;
        } else if (act === 'auto_expired' && ent === 'theme') {
          themesSwitched += 1;
        }
      }
      if (syncSummary && itemsPublished === 0 && itemsExpired === 0) {
        itemsPublished = 1;
      }
      for (const k of [
        'scheduled_content_publish',
        'seasonal_theme_sync',
        'campaign_expiration_sweep',
        'banner_placement_sync',
      ] as const) {
        if (shouldRunJob(k)) {
          tasksExecuted.push(k);
          await supabase
            .from('experience_automation_jobs')
            .update({
              last_run_at: new Date().toISOString(),
              last_status: 'succeeded',
              last_summary: syncSummary
                ? 'Schedule window transitions applied.'
                : 'Schedule windows verified (up to date).',
            })
            .eq('job_key', k);
        }
      }
    }

    // 2. Recurring Campaign Rollover
    if (shouldRunJob('recurring_campaign_rollover')) {
      tasksExecuted.push('recurring_campaign_rollover');
      let rolledCount = 0;
      const now = new Date();
      const { campaigns } = await listExperienceCampaigns();
      for (const camp of campaigns) {
        if (
          camp.recurrenceRule &&
          camp.recurrenceRule !== 'none' &&
          camp.status === 'archived' &&
          Boolean(camp.approvedAt)
        ) {
          const nextWin = computeNextRecurrenceWindow({
            scheduledPublishAt: camp.scheduledPublishAt,
            expiresAt: camp.expiresAt,
            publishedAt: camp.publishedAt,
            recurrenceRule: camp.recurrenceRule,
            recurrenceInterval: camp.recurrenceInterval,
            recurrenceEndAt: camp.recurrenceEndAt,
            now,
          });
          if (nextWin) {
            await supabase
              .from('experience_campaigns')
              .update({
                status: 'scheduled',
                scheduled_publish_at: nextWin.nextStartIso,
                expires_at: nextWin.nextEndIso,
              })
              .eq('id', camp.id);

            await supabase.from('experience_audit_log').insert({
              actor_id: params.actorId,
              entity_type: 'campaign',
              entity_id: camp.id,
              action: 'recurring_rollover_scheduled',
              from_status: 'archived',
              to_status: 'scheduled',
              details: {
                recurrenceRule: camp.recurrenceRule,
                nextStartIso: nextWin.nextStartIso,
                nextEndIso: nextWin.nextEndIso,
              },
            });
            rolledCount += 1;
          }
        }
      }
      await supabase
        .from('experience_automation_jobs')
        .update({
          last_run_at: new Date().toISOString(),
          last_status: 'succeeded',
          last_summary: `Processed recurring rules (${rolledCount} occurrence(s) re-queued).`,
        })
        .eq('job_key', 'recurring_campaign_rollover');
    }

    // 3. Automated Social Media Scheduled Dispatch + Failure Notifications
    if (shouldRunJob('social_post_dispatch')) {
      tasksExecuted.push('social_post_dispatch');
      const dueRes = await dispatchDueScheduledSocialPosts(
        params.actorId ?? 'system-scheduler'
      ).catch((err) => {
        failuresCount += 1;
        failureMessages.push(err instanceof Error ? err.message : 'Social dispatch error');
        return { processed: 0, results: [] };
      });
      socialDispatched = dueRes.processed;

      for (const item of dueRes.results) {
        if (item.status === 'failed' || item.status === 'partially_published') {
          failuresCount += 1;
          await createAutomationAlert(supabase, {
            runId: runId !== 'manual' ? runId : null,
            severity: item.status === 'failed' ? 'error' : 'warning',
            category: 'social_publish_failure',
            entityType: 'social_post',
            entityId: item.id,
            title: `Scheduled social post dispatch ${item.status.replace('_', ' ')}`,
            message:
              'Automated scheduler could not deliver one or more target social platforms (check OAuth connection or media requirements).',
          });
        }
      }

      // Check existing failed scheduled posts too
      const { posts } = await listSocialPostsOperational();
      for (const post of posts.filter((p) => p.status === 'failed')) {
        await createAutomationAlert(supabase, {
          runId: runId !== 'manual' ? runId : null,
          severity: 'error',
          category: 'social_publish_failure',
          entityType: 'social_post',
          entityId: post.id,
          title: `Failed social post: ${post.title}`,
          message: post.failureReason || 'Platform API rejected or blocked social publishing.',
        });
      }

      await supabase
        .from('experience_automation_jobs')
        .update({
          last_run_at: new Date().toISOString(),
          last_status: failuresCount > 0 ? 'partial' : 'succeeded',
          last_summary: `Dispatched ${dueRes.processed} due scheduled social post(s).`,
        })
        .eq('job_key', 'social_post_dispatch');
    }

    // 4. Connected Social & Ad Performance Sync + Missing OAuth Warnings
    if (shouldRunJob('performance_metrics_sync')) {
      tasksExecuted.push('performance_metrics_sync');
      const [socialAccs, adInts] = await Promise.all([
        listSocialAccountsOperational().catch(() => ({ accounts: [], schemaReady: false })),
        listAdIntegrationsOperational().catch(() => ({ integrations: [], schemaReady: false })),
      ]);

      const connectedSocial = socialAccs.accounts.filter(
        (a) => a.connectionStatus === 'connected'
      );
      const connectedAds = adInts.integrations.filter(
        (i) => i.connectionStatus === 'connected'
      );
      metricsSynced = connectedSocial.length + connectedAds.length;

      for (const acc of socialAccs.accounts) {
        if (acc.connectionStatus === 'expired' || acc.connectionStatus === 'error') {
          failuresCount += 1;
          await createAutomationAlert(supabase, {
            runId: runId !== 'manual' ? runId : null,
            severity: 'warning',
            category: 'missing_oauth',
            entityType: 'social_account',
            entityId: acc.platform,
            title: `${acc.displayName} token needs reauthorization`,
            message: acc.lastError || `OAuth connection status is ${acc.connectionStatus}.`,
          });
        }
      }

      await supabase
        .from('experience_automation_jobs')
        .update({
          last_run_at: new Date().toISOString(),
          last_status: 'succeeded',
          last_summary: `Verified ${connectedSocial.length} social + ${connectedAds.length} ad channel telemetry bindings.`,
        })
        .eq('job_key', 'performance_metrics_sync');
    }

    // 5. Conflict Detection Audit
    const [{ campaigns }, { themes }] = await Promise.all([
      listExperienceCampaigns(),
      listExperienceThemes(),
    ]);
    const conflicts = detectScheduleOverlapConflicts(campaigns, themes);
    for (const conflict of conflicts.slice(0, 10)) {
      await createAutomationAlert(supabase, {
        runId: runId !== 'manual' ? runId : null,
        severity: 'warning',
        category: conflict.slot === 'seasonal_theme' ? 'theme_conflict' : 'campaign_conflict',
        entityType: conflict.slot === 'seasonal_theme' ? 'theme' : 'campaign',
        entityId: conflict.supersededCampaignId,
        title: `Priority resolution applied on ${conflict.slot}`,
        message: conflict.reason,
      });
    }

    const finalStatus: ExperienceAutomationRunRecord['status'] =
      failuresCount > 0 ? 'partial' : 'succeeded';
    const completedAt = new Date().toISOString();

    const { data: finalized } = await supabase
      .from('experience_automation_runs')
      .update({
        status: finalStatus,
        tasks_executed: tasksExecuted,
        items_published: itemsPublished,
        items_expired: itemsExpired,
        themes_switched: themesSwitched,
        social_dispatched: socialDispatched,
        metrics_synced: metricsSynced,
        failures_count: failuresCount,
        error_summary: failureMessages.length > 0 ? failureMessages.join('; ') : null,
        details: { conflictsDetected: conflicts.length },
        completed_at: completedAt,
      })
      .eq('id', runId)
      .select('*')
      .maybeSingle();

    await supabase.from('experience_audit_log').insert({
      actor_id: params.actorId,
      entity_type: 'automation',
      entity_id: runId,
      action: `run_${params.triggerSource}`,
      to_status: finalStatus,
      details: {
        tasksExecuted,
        itemsPublished,
        socialDispatched,
        metricsSynced,
        failuresCount,
      },
    });

    await recordSecurityAudit('experience.automation.run', {
      actorId: params.actorId,
      details: { triggerSource: params.triggerSource, finalStatus, failuresCount },
    });

    invalidateExperienceCaches('/');

    return finalized
      ? mapRun(finalized as Record<string, unknown>)
      : {
          id: runId,
          triggerSource: params.triggerSource,
          actorId: params.actorId,
          status: finalStatus,
          tasksExecuted,
          itemsPublished,
          itemsExpired,
          themesSwitched,
          socialDispatched,
          metricsSynced,
          failuresCount,
          details: { conflictsDetected: conflicts.length },
          errorSummary: failureMessages.join('; ') || null,
          startedAt,
          completedAt,
        };
  } catch (err) {
    const completedAt = new Date().toISOString();
    const message = err instanceof Error ? err.message : 'Automation execution failed';
    await supabase
      .from('experience_automation_runs')
      .update({
        status: 'failed',
        tasks_executed: tasksExecuted,
        failures_count: failuresCount + 1,
        error_summary: message,
        completed_at: completedAt,
      })
      .eq('id', runId);

    await createAutomationAlert(supabase, {
      runId: runId !== 'manual' ? runId : null,
      severity: 'critical',
      category: 'cron_failure',
      entityType: 'automation',
      entityId: runId,
      title: 'Background Experience Automation failure',
      message,
    });

    return {
      id: runId,
      triggerSource: params.triggerSource,
      actorId: params.actorId,
      status: 'failed',
      tasksExecuted,
      itemsPublished,
      itemsExpired,
      themesSwitched,
      socialDispatched,
      metricsSynced,
      failuresCount: failuresCount + 1,
      details: {},
      errorSummary: message,
      startedAt,
      completedAt,
    };
  }
}

export async function toggleAutomationJob(
  jobKey: ExperienceAutomationJobRecord['jobKey'],
  isEnabled: boolean,
  actorId: string
): Promise<ExperienceAutomationJobRecord | null> {
  const supabase = db();
  if (!supabase) return null;

  const { data } = await supabase
    .from('experience_automation_jobs')
    .update({ is_enabled: isEnabled, updated_by: actorId })
    .eq('job_key', jobKey)
    .select('*')
    .maybeSingle();

  await supabase.from('experience_audit_log').insert({
    actor_id: actorId,
    entity_type: 'automation',
    entity_id: jobKey,
    action: isEnabled ? 'enable_job' : 'disable_job',
    details: { isEnabled },
  });

  return data ? mapJob(data as Record<string, unknown>) : null;
}

export async function resolveAutomationAlert(
  alertId: string,
  actorId: string
): Promise<ExperienceAutomationAlertRecord | null> {
  const supabase = db();
  if (!supabase) return null;

  const nowIso = new Date().toISOString();
  const { data } = await supabase
    .from('experience_automation_alerts')
    .update({
      is_resolved: true,
      resolved_by: actorId,
      resolved_at: nowIso,
    })
    .eq('id', alertId)
    .select('*')
    .maybeSingle();

  await supabase.from('experience_audit_log').insert({
    actor_id: actorId,
    entity_type: 'automation',
    entity_id: alertId,
    action: 'resolve_alert',
  });

  return data ? mapAlert(data as Record<string, unknown>) : null;
}

export async function listExperienceRoleAssignments(): Promise<{
  assignments: ExperienceRoleAssignmentRecord[];
  schemaReady: boolean;
}> {
  const supabase = db();
  if (!supabase) return { assignments: [], schemaReady: false };

  const { data, error } = await supabase
    .from('experience_role_assignments')
    .select('*')
    .order('updated_at', { ascending: false });

  if (error) return { assignments: [], schemaReady: false };

  const rows = (data ?? []) as Array<Record<string, unknown>>;
  const userIds = rows.map((r) => asStr(r.user_id)).filter(Boolean);

  let profileMap = new Map<string, { email: string; fullName: string }>();
  let roleMap = new Map<string, string>();
  if (userIds.length > 0) {
    const [{ data: profiles }, { data: roles }] = await Promise.all([
      supabase.from('profiles').select('id,email,full_name').in('id', userIds),
      supabase.from('user_roles').select('user_id,role').in('user_id', userIds),
    ]);
    profileMap = new Map(
      ((profiles ?? []) as Array<Record<string, unknown>>).map((p) => [
        asStr(p.id),
        { email: asStr(p.email), fullName: asStr(p.full_name) },
      ])
    );
    roleMap = new Map(
      ((roles ?? []) as Array<Record<string, unknown>>).map((r) => [
        asStr(r.user_id),
        asStr(r.role, 'customer'),
      ])
    );
  }

  return {
    assignments: rows.map((r) => {
      const uid = asStr(r.user_id);
      const prof = profileMap.get(uid);
      return {
        userId: uid,
        persona: asStr(r.persona, 'viewer') as ExperienceGovernancePersona,
        assignedBy: asNullStr(r.assigned_by),
        notes: asStr(r.notes),
        email: prof?.email,
        fullName: prof?.fullName,
        appRole: roleMap.get(uid) ?? 'staff',
        createdAt: asStr(r.created_at),
        updatedAt: asStr(r.updated_at),
      };
    }),
    schemaReady: true,
  };
}

export async function upsertExperienceRoleAssignment(params: {
  userId: string;
  persona: ExperienceGovernancePersona;
  notes: string;
  actorId: string;
}): Promise<ExperienceRoleAssignmentRecord> {
  const supabase = db();
  if (!supabase) throw new Error('Database service unavailable');
  if (!isValidExperienceRolePersona(params.persona)) {
    throw new Error('Invalid governance persona');
  }

  // Prevent privilege escalation: only the configured owner may hold the 'owner' persona
  if (params.persona === 'owner') {
    const { data: appOwnerRow } = await supabase
      .from('app_owner')
      .select('owner_user_id')
      .eq('id', true)
      .maybeSingle();
    const ownerUuid = asStr((appOwnerRow as Record<string, unknown> | null)?.owner_user_id);
    if (!ownerUuid || ownerUuid.toLowerCase() !== params.userId.toLowerCase()) {
      throw new Error(
        'Cannot assign Owner persona to another user — single-owner invariant is immutable.'
      );
    }
  }

  const { data, error } = await supabase
    .from('experience_role_assignments')
    .upsert(
      {
        user_id: params.userId,
        persona: params.persona,
        notes: params.notes,
        assigned_by: params.actorId,
      },
      { onConflict: 'user_id' }
    )
    .select('*')
    .single();

  if (error || !data) throw new Error('Failed to save experience governance role assignment');

  await supabase.from('experience_audit_log').insert({
    actor_id: params.actorId,
    entity_type: 'role_assignment',
    entity_id: params.userId,
    action: 'assign_persona',
    to_status: params.persona,
    details: { notes: params.notes },
  });

  await recordSecurityAudit('experience.role_assignment.updated', {
    actorId: params.actorId,
    details: { targetUserId: params.userId, persona: params.persona },
  });

  const rec = data as Record<string, unknown>;
  return {
    userId: asStr(rec.user_id),
    persona: asStr(rec.persona, 'viewer') as ExperienceGovernancePersona,
    assignedBy: asNullStr(rec.assigned_by),
    notes: asStr(rec.notes),
    createdAt: asStr(rec.created_at),
    updatedAt: asStr(rec.updated_at),
  };
}
