/**
 * The menu link for the current page: the longest href that equals the path or is a parent
 * section of it, so /quotes/<id> highlights "My quotes" but /quotes/new highlights "New quote".
 */
export function activeHref(pathname: string, hrefs: string[]): string | undefined {
  return hrefs
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .toSorted((a, b) => b.length - a.length)[0];
}
