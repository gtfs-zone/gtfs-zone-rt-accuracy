/**
 * The Check modal: the issue list of the last load, then one issue's
 * instances. Read only, so the instance list has no checkboxes or actions.
 * Also owns the navbar Check badge.
 */

import {
  issueBadgeCount,
  renderIssueList,
} from 'gtfs-zone-web-common/ui/issue-list';
import {
  mountInstanceList,
  type InstanceListHandle,
} from 'gtfs-zone-web-common/ui/instance-list';
import { showModal } from 'gtfs-zone-web-common/ui/modal-utils';
import { t as tCommon } from 'gtfs-zone-web-common/i18n/messages';
import { t } from '../i18n/messages';
import type { CheckIssue } from './check';

const BODY_ID = 'check-modal-body';

/** Set the navbar badge to the open warnings; hidden at zero. */
export function updateCheckBadge(issues: CheckIssue[]): void {
  const el = document.getElementById('check-count-badge');
  if (!el) {
    return;
  }
  const count = issueBadgeCount(issues.map((issue) => issue.row));
  el.textContent = String(count);
  el.classList.toggle('hidden', count === 0);
}

export async function showCheckModal(issues: CheckIssue[]): Promise<void> {
  let instanceList: InstanceListHandle | null = null;
  const body = (): HTMLElement | null => document.getElementById(BODY_ID);
  const dropInstanceList = (): void => {
    instanceList?.destroy();
    instanceList = null;
  };

  const showList = (root: HTMLElement): void => {
    dropInstanceList();
    console.log('[CheckModal] showing the issue list');
    root.innerHTML = `<div class="flex-1 min-h-0 overflow-y-auto space-y-4">${renderIssueList(issues.map((issue) => issue.row))}</div>`;
  };

  const showIssue = (root: HTMLElement, issue: CheckIssue): void => {
    console.log(
      `[CheckModal] showing ${issue.row.key} (${issue.instances.length})`
    );
    root.innerHTML = `<div class="flex flex-col flex-1 min-h-0" data-check-instances></div>`;
    instanceList = mountInstanceList(
      root.querySelector<HTMLElement>('[data-check-instances]')!,
      {
        titleHtml: issue.row.labelHtml,
        severity: issue.row.severity,
        whyHtml: issue.row.whyHtml,
        instances: issue.instances,
        onBack: () => showList(root),
      }
    );
  };

  const onClick = (event: Event): void => {
    const root = body();
    const row = (event.target as Element).closest<HTMLElement>(
      '[data-issue-open]'
    );
    const issue = issues.find((i) => i.row.key === row?.dataset.issueOpen);
    if (root && issue) {
      showIssue(root, issue);
    }
  };

  try {
    await showModal({
      title: t('check.title'),
      body: `<div id="${BODY_ID}" class="flex flex-col flex-1 min-h-0"></div>`,
      boxClassName: 'max-w-3xl h-[80vh]',
      bodyScroll: false,
      escapeAction: 0,
      actions: [{ label: tCommon('common.close'), onClick: () => {} }],
      onMount: () => {
        const root = body();
        if (root) {
          root.addEventListener('click', onClick);
          showList(root);
        }
      },
    });
  } finally {
    dropInstanceList();
  }
}
