/**
 * Assessment, results and How it works pages are designed in light colours only, while the
 * site defaults to dark. Without this their headings are dark-on-dark.
 */
export function forcedThemeFor(pathname: string | null): 'light' | undefined {
  return pathname && /^\/((assessment|results)\/|how-it-works$)/.test(pathname) ? 'light' : undefined
}
