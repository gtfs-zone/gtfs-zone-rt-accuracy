import { CONFIG } from './config';

/**
 * Where the archive is read from. `VITE_ARCHIVE_BASE` points a dev server at
 * another one, such as replay output that is not published; builds ignore it.
 */
const ARCHIVE_BASE: string = (
  (import.meta.env.DEV && import.meta.env.VITE_ARCHIVE_BASE) ||
  CONFIG.ARCHIVE_BASE
).replace(/\/$/, '');

/** The URL of a file of the archive, by path or by its published URL. */
export function archiveUrl(pathOrUrl: string): string {
  const published = `${CONFIG.ARCHIVE_BASE}/`;
  if (pathOrUrl.startsWith('https://') && !pathOrUrl.startsWith(published)) {
    return pathOrUrl;
  }
  return `${ARCHIVE_BASE}/${pathOrUrl.replace(published, '')}`;
}

/** The path of a file of one feed's day. */
export function dayPath(feed: string, date: string, file: string): string {
  return `tides/${encodeURIComponent(feed)}/${date}/${file}`;
}
