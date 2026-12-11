import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  extractInviteToken,
  fromLocalDateTimeInputs,
  getInitials,
  getSafeNextPath,
  isUpcomingSession,
  isValidHttpUrl,
  normalizeUrl,
  toLocalDateTimeInputs,
} from '../src/lib/format.js';

test('extractInviteToken handles full URLs and raw tokens', () => {
  assert.equal(extractInviteToken('https://circle.app/join/abc123_XYZ'), 'abc123_XYZ');
  assert.equal(extractInviteToken('  http://localhost:5173/join/token99?x=1  '), 'token99');
  assert.equal(extractInviteToken('deadbeef1234'), 'deadbeef1234');
  assert.equal(extractInviteToken('   '), '');
});

test('getSafeNextPath blocks open redirects and keeps internal paths', () => {
  assert.equal(getSafeNextPath('/join/abc123'), '/join/abc123');
  assert.equal(getSafeNextPath('/dashboard?action=idea'), '/dashboard?action=idea');
  assert.equal(getSafeNextPath('https://evil.example.com'), '/dashboard');
  assert.equal(getSafeNextPath('//evil.example.com'), '/dashboard');
  assert.equal(getSafeNextPath(null), '/dashboard');
});

test('normalizeUrl and isValidHttpUrl validate links safely', () => {
  assert.equal(normalizeUrl('example.com/guide'), 'https://example.com/guide');
  assert.equal(normalizeUrl('https://canva.com'), 'https://canva.com');
  assert.equal(isValidHttpUrl('https://canva.com'), true);
  assert.equal(isValidHttpUrl('javascript:alert(1)'), false);
});

test('local date/time inputs round-trip cleanly and classify upcoming vs past', () => {
  const iso = fromLocalDateTimeInputs('2030-05-15', '17:30');
  assert.ok(iso);
  const back = toLocalDateTimeInputs(iso);
  assert.equal(back.dateValue, '2030-05-15');
  assert.equal(back.timeValue, '17:30');

  const now = Date.parse('2026-06-01T12:00:00Z');
  assert.equal(
    isUpcomingSession({ starts_at: '2026-06-01T13:00:00Z', duration_minutes: 30 }, now),
    true,
  );
  assert.equal(
    isUpcomingSession({ starts_at: '2026-06-01T10:00:00Z', duration_minutes: 60 }, now),
    false,
  );
});

test('getInitials generates readable initials', () => {
  assert.equal(getInitials('Maya Patel'), 'MP');
  assert.equal(getInitials('Alex'), 'AL');
  assert.equal(getInitials(''), 'C');
});

test('all SQL migrations enable RLS on every app table', () => {
  const migrationsDir = path.resolve('supabase/migrations');
  const sql = fs
    .readdirSync(migrationsDir)
    .sort()
    .map((f) => fs.readFileSync(path.join(migrationsDir, f), 'utf8'))
    .join('\n');

  const requiredTables = [
    'public.profiles',
    'public.circles',
    'public.circle_members',
    'public.circle_invites',
    'public.ideas',
    'public.sessions',
    'public.session_rsvps',
    'public.resources',
    'public.questions',
    'public.answers',
  ];

  for (const table of requiredTables) {
    assert.match(
      sql,
      new RegExp(`alter table ${table.replace('.', '\\.')} enable row level security;`, 'i'),
      `Expected RLS enabled on ${table}`,
    );
  }
});
