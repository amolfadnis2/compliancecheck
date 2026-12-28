/**
 * After a blocked Step 0 submit, bring the first error message into view and
 * focus its field: on a phone the errors can all be above the start button.
 * Call it right after setting the errors; it waits for them to render.
 */
export function focusFirstError(form: HTMLElement) {
  requestAnimationFrame(() => {
    const alert = form.querySelector('[role="alert"]')
    if (!alert) return
    alert.scrollIntoView({ block: 'center' })
    alert.parentElement?.querySelector<HTMLElement>('button, input')?.focus({ preventScroll: true })
  })
}
