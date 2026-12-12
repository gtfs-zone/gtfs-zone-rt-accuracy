/**
 * The Check modal's issues: what keeps a loaded package's rows out of the
 * scores or the map. Read only: each issue lists its instances, none has a
 * fix.
 */

import type { IssueListRow } from 'gtfs-zone-web-common/ui/issue-list';
import type { IssueInstance } from 'gtfs-zone-web-common/ui/instance-list';
import type { GTFSScheduled } from 'gtfs-zone-web-common/gtfs/scheduled';
import { formatNumber } from 'gtfs-zone-web-common/i18n/fmt';
import { t } from '../i18n/messages';
import type { DropReason, DroppedPredictions } from '../metrics/dataset';

export interface CheckIssue {
  row: IssueListRow;
  instances: IssueInstance[];
}

export interface CheckInput {
  /** The GTFS snapshot the packages name, or null when they name none. */
  snapshot: string | null;
  /** Why the snapshot is missing ('' when unknown); null when it loaded. */
  scheduleMissing: string | null;
  dropped: DroppedPredictions[];
  /** [trip_id, service_date] of the package trips the snapshot lacks. */
  tripsNotInSchedule: [string, string][];
}

type IssueKey = 'schedule' | 'unresolved' | 'offVisit' | 'notInSchedule';

function issue(key: IssueKey, instances: IssueInstance[]): CheckIssue {
  return {
    row: {
      key,
      severity: 'warning',
      labelHtml: t.html(`check.${key}.label` as const),
      whyHtml: t.html(`check.${key}.why` as const),
      count: instances.length,
    },
    instances,
  };
}

function droppedInstance(d: DroppedPredictions): IssueInstance {
  return {
    id: `${d.serviceDate}|${d.tripId}|${d.reason}`,
    label: d.tripId || t('check.noTripId'),
    detail: t('check.droppedDetail', {
      date: d.serviceDate,
      rows: formatNumber(d.rows),
      count: d.rows,
      reason: t(`check.reason.${d.reason}` as const),
    }),
  };
}

const UNRESOLVED: DropReason[] = ['trip', 'sequence', 'timestamp'];

/** The issues of one load, every kind present even when empty. */
export function checkIssues(input: CheckInput): CheckIssue[] {
  const byDate = new Map<string, string[]>();
  for (const [tripId, date] of input.tripsNotInSchedule) {
    const dates = byDate.get(tripId) ?? [];
    dates.push(date);
    byDate.set(tripId, dates);
  }
  const sorted = (list: DroppedPredictions[]): DroppedPredictions[] =>
    [...list].sort(
      (a, b) =>
        a.serviceDate.localeCompare(b.serviceDate) ||
        a.tripId.localeCompare(b.tripId) ||
        a.reason.localeCompare(b.reason)
    );
  return [
    issue(
      'schedule',
      input.scheduleMissing === null
        ? []
        : [
            {
              id: 'schedule',
              label: input.snapshot ?? t('check.schedule.none'),
              detail: input.scheduleMissing || undefined,
            },
          ]
    ),
    issue(
      'unresolved',
      sorted(input.dropped.filter((d) => UNRESOLVED.includes(d.reason))).map(
        droppedInstance
      )
    ),
    issue(
      'offVisit',
      sorted(input.dropped.filter((d) => d.reason === 'visit')).map(
        droppedInstance
      )
    ),
    issue(
      'notInSchedule',
      [...byDate]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([tripId, dates]) => ({
          id: tripId,
          label: tripId,
          detail: [...new Set(dates)].sort().join(', '),
        }))
    ),
  ];
}

/** The [trip_id, service_date] pairs whose trip_id the snapshot lacks. */
export async function tripsNotInSchedule(
  gtfs: GTFSScheduled,
  trips: [string, string][]
): Promise<[string, string][]> {
  const ids = [...new Set(trips.map(([id]) => id).filter(Boolean))];
  let known: (id: string) => boolean;
  if (gtfs.tripsComplete) {
    known = (id) => gtfs.trips.has(id);
  } else {
    const info = await gtfs.store.call('tripsInfo', ids, false);
    known = (id) => info.trips[id] !== undefined;
  }
  const missing = trips.filter(([id]) => id && !known(id));
  console.log(
    `[Check] ${missing.length} of ${trips.length} package trips not in the snapshot`
  );
  return missing;
}
