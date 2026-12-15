import { expect } from '@playwright/test'

// Check individual controls as well as page width. A wrapped label is fine,
// clipped text and controls that extend outside the viewport are not.
export async function checkControls(page, screen) {
  const problems = await page.evaluate(() => {
    const controls = document.querySelectorAll('button, summary, nav a, .primary-btn, .secondary-btn, .event-link, .check-line, input:not([type="checkbox"]), select, textarea')
    return Array.from(controls).flatMap(control => {
      const box = control.getBoundingClientRect()
      if (!box.width || !box.height) return []
      const field = control.matches('input,select,textarea')
      if (box.width >= 43.9 && box.height >= 43.9 && box.left >= -1 && box.right <= innerWidth + 1 &&
          (field || (control.scrollWidth <= control.clientWidth + 1 && control.scrollHeight <= control.clientHeight + 1))) return []
      // Keep account data out of failure logs.
      return [[control.tagName, control.className, Math.round(box.width), Math.round(box.height)]]
    })
  })
  expect.soft(problems, screen + ' target size or clipping').toEqual([])
}
