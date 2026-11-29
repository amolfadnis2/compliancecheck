/**
 * Remark plugin: inserts two CTA slots into every blog post's MDX tree so
 * existing posts need no manual edits.
 *
 *   <BlogCtaTop />     before the first H2 (i.e. right after the intro)
 *   <BlogCtaInline />  before the first later H2 that starts at or after
 *                      ~40% of the article (never the first H2)
 *
 * The page supplies the two components through MDXRemote's `components`.
 * Posts without H2s get the top slot after the intro paragraph(s) and the
 * inline slot ~40% of the way through their blocks.
 */

import type { Root, RootContent } from 'mdast'

export const TOP_SLOT = 'BlogCtaTop'
export const INLINE_SLOT = 'BlogCtaInline'
const INLINE_AT = 0.4

function slot(name: string): RootContent {
  return { type: 'mdxJsxFlowElement', name, attributes: [], children: [] } as unknown as RootContent
}

/** Indexes (into root.children) where the top and inline slots go. Exported for tests. */
export function ctaSlotIndexes(tree: Root): { top: number; inline: number | null } {
  const nodes = tree.children
  if (nodes.length === 0) return { top: 0, inline: null }

  const h2 = nodes
    .map((node, i) => (node.type === 'heading' && node.depth === 2 ? i : -1))
    .filter((i) => i >= 0)
  const end = nodes[nodes.length - 1].position?.end.offset ?? 0
  const startOf = (i: number) => nodes[i].position?.start.offset ?? 0

  if (h2.length > 0) {
    const top = h2[0]
    const later = h2.slice(1)
    const inline = later.find((i) => startOf(i) >= end * INLINE_AT) ?? later[later.length - 1] ?? null
    return { top, inline }
  }

  const top = Math.min(2, nodes.length)
  const inline = Math.floor(nodes.length * INLINE_AT)
  return { top, inline: inline > top + 1 ? inline : null }
}

export function remarkCtaSlots() {
  return (tree: Root) => {
    const { top, inline } = ctaSlotIndexes(tree)
    // Insert the later slot first so the earlier index stays valid.
    if (inline !== null) tree.children.splice(inline, 0, slot(INLINE_SLOT))
    tree.children.splice(top, 0, slot(TOP_SLOT))
  }
}
