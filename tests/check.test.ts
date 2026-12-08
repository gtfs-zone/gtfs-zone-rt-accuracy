/**
 * Check issues: every kind is present, counts are its instances, and each
 * dropped prediction tally lands under its reason's kind (see
 * `src/modules/check.ts`).
 */

import { describe, expect, it } from 'vitest';
import { checkIssues } from '../src/modules/check';
import { D } from './fixture';

describe('checkIssues', () => {
  it('lists every kind, empty for a clean load', () => {
    const issues = checkIssues({
      snapshot: 'gtfs.zip',
      scheduleMissing: null,
      dropped: [],
      tripsNotInSchedule: [],
    });
    expect(issues.map((i) => i.row.key)).toEqual([
      'schedule',
      'unresolved',
      'offVisit',
      'notInSchedule',
    ]);
    expect(issues.every((i) => i.row.count === 0)).toBe(true);
  });

  it('sorts dropped rows by reason and groups missing trips by id', () => {
    const issues = checkIssues({
      snapshot: null,
      scheduleMissing: 'fetch failed',
      dropped: [
        { serviceDate: D, tripId: 'T2', reason: 'visit', rows: 4 },
        { serviceDate: D, tripId: '', reason: 'trip', rows: 1 },
        { serviceDate: D, tripId: 'T1', reason: 'sequence', rows: 2 },
      ],
      tripsNotInSchedule: [
        ['T9', '2026-11-05'],
        ['T9', D],
        ['T8', D],
      ],
    });
    const by = new Map(issues.map((i) => [i.row.key, i]));
    expect(by.get('schedule')!.instances[0].detail).toBe('fetch failed');
    expect(by.get('unresolved')!.instances.map((i) => i.id)).toEqual([
      `${D}||trip`,
      `${D}|T1|sequence`,
    ]);
    expect(by.get('offVisit')!.row.count).toBe(1);
    expect(by.get('notInSchedule')!.instances).toEqual([
      { id: 'T8', label: 'T8', detail: D },
      { id: 'T9', label: 'T9', detail: `${D}, 2026-11-05` },
    ]);
  });
});
