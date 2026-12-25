/**
 * Assessment and results pages are designed in light colours only, while the
 * site defaults to dark. Without this their headings are dark-on-dark.
 */
export function forcedThemeFor(pathname: string | null): 'light' | undefined {
  return pathname && /^\/(assessment|results)\//.test(pathname) ? 'light' : undefined
}
