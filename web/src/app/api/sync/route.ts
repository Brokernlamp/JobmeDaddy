import { NextRequest, NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/server';
import { resolveAuthContext } from '@/lib/auth/resolve-user';
import {
  mergeLastWriteWins,
  SyncApplication,
  SyncLearnedAnswer,
  SyncOutreachLog,
  SyncResumeProfile,
} from '@/lib/sync/merge';

interface SyncPayload {
  resumeProfiles?: SyncResumeProfile[];
  applications?: SyncApplication[];
  learnedAnswers?: SyncLearnedAnswer[];
  outreachLogs?: SyncOutreachLog[];
}

export async function POST(req: NextRequest) {
  const auth = await resolveAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as SyncPayload;
  const incomingResumes = Array.isArray(body.resumeProfiles) ? body.resumeProfiles : [];
  const incomingApps = Array.isArray(body.applications) ? body.applications : [];
  const incomingLearned = Array.isArray(body.learnedAnswers) ? body.learnedAnswers : [];
  const incomingOutreach = Array.isArray(body.outreachLogs) ? body.outreachLogs : [];

  const admin = createAdminSupabase();
  const userId = auth.userId;

  // 1. Fetch current server state for this user
  const [resumesRes, appsRes, learnedRes, outreachRes] = await Promise.all([
    admin.from('resume_profiles').select('*').eq('user_id', userId),
    admin.from('applications').select('*').eq('user_id', userId),
    admin.from('learned_answers').select('*').eq('user_id', userId),
    admin.from('outreach_logs').select('*').eq('user_id', userId),
  ]);

  if (resumesRes.error || appsRes.error || learnedRes.error || outreachRes.error) {
    return NextResponse.json(
      {
        error:
          resumesRes.error?.message ||
          appsRes.error?.message ||
          learnedRes.error?.message ||
          outreachRes.error?.message,
      },
      { status: 500 },
    );
  }

  const remoteResumes: SyncResumeProfile[] = (resumesRes.data || []).map((row) => ({
    clientId: row.client_id,
    label: row.label,
    parsedJson: row.parsed_json || {},
    rawFileName: row.raw_file_name,
    rawFileType: row.raw_file_type,
    isDefault: Boolean(row.is_default),
    updatedAt: new Date(row.updated_at).getTime(),
    deletedAt: row.deleted_at ? new Date(row.deleted_at).getTime() : null,
  }));

  const remoteApps: SyncApplication[] = (appsRes.data || []).map((row) => ({
    clientId: row.client_id,
    url: row.job_url,
    title: row.job_title,
    company: row.company,
    source: row.source_portal,
    score: row.match_score,
    label: row.score_label,
    status: row.status,
    appliedAt: new Date(row.applied_at).getTime(),
    jdRawText: row.jd_raw_text,
    jdScrapedAt: row.jd_scraped_at ? new Date(row.jd_scraped_at).getTime() : null,
    updatedAt: new Date(row.updated_at).getTime(),
    deletedAt: row.deleted_at ? new Date(row.deleted_at).getTime() : null,
  }));

  const remoteLearned: SyncLearnedAnswer[] = (learnedRes.data || []).map((row) => ({
    clientId: row.client_id,
    labelKey: row.label_key,
    nameKey: row.name_key,
    contextKey: row.context_key,
    kind: row.kind,
    label: row.label,
    value: row.answer_text,
    site: row.site,
    confirmed: Boolean(row.confirmed),
    confidence: row.confidence,
    lastUsedAt: new Date(row.last_used_at).getTime(),
    updatedAt: new Date(row.updated_at).getTime(),
    deletedAt: row.deleted_at ? new Date(row.deleted_at).getTime() : null,
  }));

  const remoteOutreach: SyncOutreachLog[] = (outreachRes.data || []).map((row) => ({
    clientId: row.client_id,
    channel: row.channel === 'whatsapp' ? 'whatsapp' : 'email',
    recipient: row.recipient,
    recipientName: row.recipient_name || '',
    roleTitle: row.role_title || '',
    postUrl: row.post_url || '',
    subject: row.subject || '',
    messageBody: row.message_body || '',
    matchScore: row.match_score,
    status: row.status || 'sent',
    sentAt: new Date(row.sent_at).getTime(),
    updatedAt: new Date(row.updated_at).getTime(),
    deletedAt: row.deleted_at ? new Date(row.deleted_at).getTime() : null,
  }));

  // 2. Last-write-wins merge
  const mergedResumes = mergeLastWriteWins(remoteResumes, incomingResumes);
  const mergedApps = mergeLastWriteWins(remoteApps, incomingApps);
  const mergedLearned = mergeLastWriteWins(remoteLearned, incomingLearned);
  const mergedOutreach = mergeLastWriteWins(remoteOutreach, incomingOutreach);

  // 3. Persist merged records back to Postgres
  if (mergedResumes.length > 0) {
    const { error } = await admin.from('resume_profiles').upsert(
      mergedResumes.map((r) => ({
        user_id: userId,
        client_id: r.clientId,
        label: r.label || 'Default',
        parsed_json: r.parsedJson || {},
        raw_file_name: r.rawFileName ?? null,
        raw_file_type: r.rawFileType ?? null,
        is_default: Boolean(r.isDefault),
        updated_at: new Date(r.updatedAt).toISOString(),
        deleted_at: r.deletedAt ? new Date(r.deletedAt).toISOString() : null,
      })),
      { onConflict: 'user_id,client_id' },
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (mergedApps.length > 0) {
    const { error } = await admin.from('applications').upsert(
      mergedApps.map((a) => ({
        user_id: userId,
        client_id: a.clientId,
        job_url: a.url,
        job_title: a.title || 'Untitled role',
        company: a.company || '',
        source_portal: a.source || '',
        match_score: a.score,
        score_label: a.label,
        status: a.status || 'applied',
        applied_at: new Date(a.appliedAt || a.updatedAt).toISOString(),
        status_updated_at: new Date(a.updatedAt).toISOString(),
        jd_raw_text: a.jdRawText ?? null,
        jd_scraped_at: a.jdScrapedAt ? new Date(a.jdScrapedAt).toISOString() : null,
        updated_at: new Date(a.updatedAt).toISOString(),
        deleted_at: a.deletedAt ? new Date(a.deletedAt).toISOString() : null,
      })),
      { onConflict: 'user_id,client_id' },
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (mergedLearned.length > 0) {
    const { error } = await admin.from('learned_answers').upsert(
      mergedLearned.map((l) => ({
        user_id: userId,
        client_id: l.clientId,
        label_key: l.labelKey || '',
        name_key: l.nameKey || '',
        context_key: l.contextKey || '',
        kind: l.kind === 'textarea' ? 'textarea' : 'text',
        question_text_normalized: l.labelKey || l.nameKey || '',
        label: l.label || '',
        answer_text: l.value,
        source: l.confirmed ? 'corrected' : 'typed',
        confirmed: Boolean(l.confirmed),
        confidence: Number(l.confidence) || 1,
        site: l.site || '',
        last_used_at: new Date(l.lastUsedAt || l.updatedAt).toISOString(),
        updated_at: new Date(l.updatedAt).toISOString(),
        deleted_at: l.deletedAt ? new Date(l.deletedAt).toISOString() : null,
      })),
      { onConflict: 'user_id,client_id' },
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (mergedOutreach.length > 0) {
    const { error } = await admin.from('outreach_logs').upsert(
      mergedOutreach.map((o) => ({
        user_id: userId,
        client_id: o.clientId,
        channel: o.channel === 'whatsapp' ? 'whatsapp' : 'email',
        recipient: o.recipient || '',
        recipient_name: o.recipientName || '',
        role_title: o.roleTitle || '',
        post_url: o.postUrl || '',
        subject: o.subject || '',
        message_body: o.messageBody || '',
        match_score: o.matchScore ?? null,
        status: o.status || 'sent',
        sent_at: new Date(o.sentAt || o.updatedAt).toISOString(),
        updated_at: new Date(o.updatedAt).toISOString(),
        deleted_at: o.deletedAt ? new Date(o.deletedAt).toISOString() : null,
      })),
      { onConflict: 'user_id,client_id' },
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (auth.extensionSessionId) {
    await admin
      .from('extension_sessions')
      .update({ last_used_at: new Date().toISOString() })
      .eq('id', auth.extensionSessionId);
  }

  return NextResponse.json({
    syncedAt: Date.now(),
    resumeProfiles: mergedResumes,
    applications: mergedApps,
    learnedAnswers: mergedLearned,
    outreachLogs: mergedOutreach,
  });
}
