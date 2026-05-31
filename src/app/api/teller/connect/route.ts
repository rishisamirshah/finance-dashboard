import { NextResponse } from 'next/server';
import { addEnrollment, readEnrollments } from '../../../../lib/teller-tokens';

// POST — store the access token after Teller Connect enrollment.
// Writes via addEnrollment so it lands in the multi-token file that
// /api/teller/sync actually reads (readEnrollments prefers teller_tokens.json).
export async function POST(req: Request) {
  const { accessToken, enrollmentId, institution } = await req.json();
  if (!accessToken) {
    return NextResponse.json({ error: 'Missing accessToken' }, { status: 400 });
  }

  const enrollments = addEnrollment({
    accessToken,
    enrollmentId: enrollmentId ?? '',
    institution: institution ?? 'Unknown',
  });

  return NextResponse.json({ ok: true, institutions: enrollments.map(e => e.institution) });
}

// GET — report stored enrollments (reads the same source sync uses)
export async function GET() {
  const enrollments = readEnrollments();
  if (enrollments.length === 0) {
    return NextResponse.json({ connected: false });
  }
  const latest = enrollments[enrollments.length - 1];
  return NextResponse.json({
    connected: true,
    institution: latest.institution,
    institutions: enrollments.map(e => e.institution),
    savedAt: latest.savedAt,
  });
}
