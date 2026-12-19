import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { applicationsToCsv, type DashboardApplication } from '@/lib/dashboard/applications';

export async function GET() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data, error } = await supabase
    .from('applications')
    .select('id, job_title, company, source_portal, job_url, match_score, score_label, status, applied_at, updated_at')
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .order('applied_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const csv = applicationsToCsv((data ?? []) as DashboardApplication[]);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="jobmedaddy-applications.csv"',
      'Cache-Control': 'no-store',
    },
  });
}
