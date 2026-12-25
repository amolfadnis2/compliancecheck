/** How a visitor left the contact step without submitting. */
export type ContactStepExit = 'page_closed' | 'left_in_app'

/**
 * Reports, at most once per view, a visitor leaving the contact step without
 * submitting. `pagehide` covers closing the tab or leaving the site. Browser
 * Back, "Review Answers" and site links stay inside the app and never fire it,
 * so call `stop()` from the effect cleanup to cover those.
 */
export function watchContactStepExit(onAbandon: (exit: ContactStepExit) => void) {
  let settled = false
  const report = (exit: ContactStepExit) => {
    if (settled) return
    settled = true
    onAbandon(exit)
  }
  const onPageHide = () => report('page_closed')
  window.addEventListener('pagehide', onPageHide)

  return {
    submitted: () => {
      settled = true
    },
    stop: () => {
      window.removeEventListener('pagehide', onPageHide)
      report('left_in_app')
    },
  }
}
