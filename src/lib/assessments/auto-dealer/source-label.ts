/** Drops the internal research-note prefix that older saved gaps carry in `source`. */
export function cleanSource(source: string): string {
  return source.replace(/^Research §[^,]*,\s*/, '')
}
