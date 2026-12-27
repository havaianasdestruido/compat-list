import useBaseUrl from '@docusaurus/useBaseUrl';
import {useLocation} from '@docusaurus/router';

/**
 * The BCD identifier of the current page.
 *
 * Pages are registered without props so that all 21 000+ routes share a single
 * webpack chunk; the identifier is simply the part of the pathname after
 * `/compat/` (or `/browsers/`).
 */
export function useRouteId(kind) {
  const baseUrl = useBaseUrl('/');
  const {pathname} = useLocation();
  const prefix = kind === 'browser' ? 'browsers/' : 'compat/';
  let path = pathname;
  if (baseUrl !== '/' && path.startsWith(baseUrl)) path = path.slice(baseUrl.length);
  path = path.replace(/^\/+/, '');
  if (path.startsWith(prefix)) path = path.slice(prefix.length);
  path = path.replace(/\/+$/, '');
  try {
    return decodeURI(path);
  } catch (error) {
    return path;
  }
}
