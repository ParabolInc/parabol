import {act} from 'react'
import sleep from '../../../utils/sleep'
import IdleEndedBanner from '../IdleEndedBanner'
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
  const {container} = await renderAtRoute(
    '/meetings',
    <IdleEndedBanner idleEndResult={endedRun} onDismiss={jest.fn()} />
  )
  const title = container.querySelector('h2')!
  expect(title.textContent).toBe('Ended 2 meetings')
  expect(container.querySelector('p')!.textContent).toBe('Their summaries are in History.')
  expect(document.activeElement).toBe(title)
  expect(linkHref('Try again')).toBeUndefined()
})

test('offers Try again with the meeting that could not end picked, keeping the team filter', async () => {
  const {router, container} = await renderAtRoute(
    '/meetings?teamIds=teamA',
    <IdleEndedBanner idleEndResult={partialRun} onDismiss={jest.fn()} />,
    null
  )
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
  const {container} = await renderAtRoute(
    '/meetings',
    <IdleEndedBanner idleEndResult={endedRun} onDismiss={onDismiss} />
  )
  act(() => container.querySelector<HTMLButtonElement>('button[aria-label="Dismiss"]')!.click())
  expect(onDismiss).toHaveBeenCalledTimes(1)
})
