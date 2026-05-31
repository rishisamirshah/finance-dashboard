import fs from 'fs';
import path from 'path';

const SINGLE_PATH = path.join(process.cwd(), 'certs', 'teller_token.json');
const MULTI_PATH = path.join(process.cwd(), 'certs', 'teller_tokens.json');

export interface TellerEnrollment {
  accessToken: string;
  enrollmentId: string;
  institution: string;
  savedAt: string;
}

/**
 * Read all enrollments. Auto-migrates the legacy single-token file to the
 * new multi-token format on first read so existing deploys keep working.
 * Returns [] if no tokens exist anywhere.
 */
export function readEnrollments(): TellerEnrollment[] {
  if (fs.existsSync(MULTI_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(MULTI_PATH, 'utf-8'));
      if (Array.isArray(parsed.enrollments)) return parsed.enrollments;
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // fall through to legacy path
    }
  }

  if (fs.existsSync(SINGLE_PATH)) {
    try {
      const legacy = JSON.parse(fs.readFileSync(SINGLE_PATH, 'utf-8'));
      if (legacy.accessToken) {
        const migrated: TellerEnrollment = {
          accessToken: legacy.accessToken,
          enrollmentId: legacy.enrollmentId ?? '',
          institution: legacy.institution ?? 'Unknown',
          savedAt: legacy.savedAt ?? new Date().toISOString(),
        };
        // Write to multi-token file so future calls hit the fast path.
        writeEnrollments([migrated]);
        return [migrated];
      }
    } catch {
      return [];
    }
  }

  return [];
}

export function writeEnrollments(enrollments: TellerEnrollment[]): void {
  fs.mkdirSync(path.dirname(MULTI_PATH), { recursive: true });
  fs.writeFileSync(MULTI_PATH, JSON.stringify({ enrollments }, null, 2));
}

export function addEnrollment(enrollment: Omit<TellerEnrollment, 'savedAt'> & { savedAt?: string }): TellerEnrollment[] {
  const existing = readEnrollments();
  const withTimestamp: TellerEnrollment = {
    accessToken: enrollment.accessToken,
    enrollmentId: enrollment.enrollmentId,
    institution: enrollment.institution,
    savedAt: enrollment.savedAt ?? new Date().toISOString(),
  };
  // Replace any existing enrollment with the same institution (latest wins).
  const filtered = existing.filter(e => e.institution !== withTimestamp.institution);
  filtered.push(withTimestamp);
  writeEnrollments(filtered);
  return filtered;
}

export function removeEnrollment(institution: string): TellerEnrollment[] {
  const existing = readEnrollments();
  const filtered = existing.filter(e => e.institution !== institution);
  writeEnrollments(filtered);
  return filtered;
}
