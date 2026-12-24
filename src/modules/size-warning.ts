/** Asks before a load that may take more memory than a tab gets. */

import { formatNumber } from 'gtfs-zone-web-common/i18n/fmt';
import { showModal } from 'gtfs-zone-web-common/ui/modal-utils';
import { escapeHtml } from 'gtfs-zone-web-common/util/escape-html';
import { CONFIG } from '../config';
import { t } from '../i18n/messages';

/** Whether to load `rows` prediction rows; asks only when they are many. */
export async function confirmRows(rows: number): Promise<boolean> {
  if (rows <= CONFIG.WARN_ROWS) {
    return true;
  }
  let go = false;
  const one = { maximumFractionDigits: 1 };
  await showModal({
    title: escapeHtml(t('load.bigTitle')),
    body: `<p class="text-sm" id="size-warning">${escapeHtml(
      t('load.big', {
        rows: formatNumber(rows / 1e6, one),
        memory: formatNumber(
          (CONFIG.MEMORY_BASE + rows * CONFIG.BYTES_PER_ROW) / 1e9,
          one
        ),
      })
    )}</p>`,
    escapeAction: 1,
    enterAction: 0,
    actions: [
      {
        label: t('load.bigConfirm'),
        className: 'btn-primary',
        onClick: () => {
          go = true;
        },
      },
      { label: t('load.cancel'), className: 'btn-ghost', onClick: () => {} },
    ],
  });
  return go;
}
