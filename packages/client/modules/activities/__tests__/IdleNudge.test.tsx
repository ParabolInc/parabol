import IdleNudge from '../IdleNudge'
import renderAtRoute, {linkHref} from './renderAtRoute'

const idleNudgeCounts = {readyCount: 10, needsLookCount: 1, recentCount: 7}

test('leads with the count and opens the review with the team filter', async () => {
  const {container} = await renderAtRoute('/meetings?teamIds=teamA', {
    '/meetings': <IdleNudge idleNudgeCounts={idleNudgeCounts} />
  })
  expect(container.querySelector('h2')!.textContent).toBe('10 meetings are ready to end')
  expect(container.querySelector('p')!.textContent).toBe(
    'They have had no activity for a month or more, and ending them saves what was shared to their summaries. 1 more old one needs a look first; 7 have been idle under a month.'
  )
  expect(linkHref('Review and end')).toBe('/meetings/idle?teamIds=teamA')
})

test('has no Dismiss and takes no focus: the nudge has no snooze', async () => {
  const {container} = await renderAtRoute('/meetings', {
    '/meetings': <IdleNudge idleNudgeCounts={idleNudgeCounts} />
  })
  const title = container.querySelector('h2')!
  expect(container.querySelector('button[aria-label="Dismiss"]')).toBeNull()
  expect(title.hasAttribute('tabindex')).toBe(false)
  expect(document.activeElement).not.toBe(title)
})
