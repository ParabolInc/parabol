import {act} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {CALLOUT_TONE_STYLES} from '../../../tiptap/extensions/callout/calloutToneStyles'
import CheckCircle from '../../../ui/icons/CheckCircle'
import type {IconComponent} from '../../../ui/icons/IconComponent'
import Warning from '../../../ui/icons/Warning'
import sleep from '../../../utils/sleep'
import IdleEndedBanner from '../IdleEndedBanner'
import type {IdleEndResult} from '../idleEndRun'
import {idleRunMeeting} from './idleMeetingFixtures'
import renderAtRoute, {linkHref} from './renderAtRoute'

const endedRun = {
  endedMeetings: [idleRunMeeting('first'), idleRunMeeting('second')],
  failedMeetings: []
}
const partialRun = {
  endedMeetings: [idleRunMeeting('first')],
  failedMeetings: [idleRunMeeting('second')]
}

test('says what ended and moves focus to its title on arrival', async () => {
  const {container} = await renderAtRoute('/meetings', {
    '/meetings': <IdleEndedBanner idleEndResult={endedRun} onDismiss={jest.fn()} />
  })
  const title = container.querySelector('h2')!
  expect(title.textContent).toBe('Ended 2 meetings')
  expect(container.querySelector('p')!.textContent).toBe('Their summaries are in History.')
  expect(document.activeElement).toBe(title)
  expect(linkHref('Try again')).toBeUndefined()
})

test.each<{
  runLabel: string
  idleEndResult: IdleEndResult
  tone: 'tip' | 'warning'
  Icon: IconComponent
}>([
  {runLabel: 'done', idleEndResult: endedRun, tone: 'tip', Icon: CheckCircle},
  {runLabel: 'partial', idleEndResult: partialRun, tone: 'warning', Icon: Warning}
])('draws a $runLabel run in the $tone tone with its icon', async ({idleEndResult, tone, Icon}) => {
  const {container} = await renderAtRoute('/meetings', {
    '/meetings': <IdleEndedBanner idleEndResult={idleEndResult} onDismiss={jest.fn()} />
  })
  const {frameClass, iconClass} = CALLOUT_TONE_STYLES[tone]
  const banner = container.querySelector('section')!
  const toneIcon = banner.querySelector('svg')!
  expect([...banner.classList]).toEqual(expect.arrayContaining(frameClass.split(' ')))
  expect([...toneIcon.classList]).toEqual(expect.arrayContaining(iconClass.split(' ')))
  expect(renderToStaticMarkup(<Icon />)).toContain(
    `d="${toneIcon.querySelector('path')!.getAttribute('d')}"`
  )
})

test('offers Try again with the meeting that could not end picked, keeping the team filter', async () => {
  const {router, container} = await renderAtRoute('/meetings?teamIds=teamA', {
    '/meetings': <IdleEndedBanner idleEndResult={partialRun} onDismiss={jest.fn()} />,
    '/meetings/idle': null
  })
  expect(container.querySelector('h2')!.textContent).toBe('Ended 1 of 2 meetings')
  expect(container.textContent).toContain('Retro second could not be ended.')
  const tryAgainLink = [...container.querySelectorAll('a')].find(
    ({textContent}) => textContent === 'Try again'
  )!
  expect(tryAgainLink.getAttribute('href')).toBe('/meetings/idle?teamIds=teamA')
  await act(async () => {
    tryAgainLink.click()
    await sleep(10)
  })
  expect(router.state.location.pathname).toBe('/meetings/idle')
  expect(router.state.location.state.idleRetryMeetingIds).toEqual(['second'])
})

test('Dismiss hands the page back', async () => {
  const onDismiss = jest.fn()
  const {container} = await renderAtRoute('/meetings', {
    '/meetings': <IdleEndedBanner idleEndResult={endedRun} onDismiss={onDismiss} />
  })
  act(() => container.querySelector<HTMLButtonElement>('button[aria-label="Dismiss"]')!.click())
  expect(onDismiss).toHaveBeenCalledTimes(1)
})
