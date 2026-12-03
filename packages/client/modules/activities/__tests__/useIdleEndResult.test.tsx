import {act} from 'react'
import sleep from '../../../utils/sleep'
import type {IdleEndResult} from '../idleEndRun'
import useIdleEndResult, {type IdleEndResultState} from '../useIdleEndResult'
import {idleRunMeeting} from './idleMeetingFixtures'
import renderAtRoute from './renderAtRoute'

const latestState: {current: IdleEndResultState | null} = {current: null}

const IdleEndResultProbe = () => {
  latestState.current = useIdleEndResult()
  return null
}

const idleEndResult: IdleEndResult = {
  endedMeetings: [idleRunMeeting('first')],
  failedMeetings: [idleRunMeeting('second')]
}

const landOnActivities = async (landingResult: IdleEndResult) => {
  const {router} = await renderAtRoute('/meetings/idle?teamIds=teamA', {
    '/meetings': <IdleEndResultProbe />,
    '/meetings/idle': null
  })
  await act(async () => {
    await router.navigate({to: '/meetings', search: true, state: {idleEndResult: landingResult}})
    await sleep(10)
  })
  return router
}

afterEach(() => {
  latestState.current = null
})

test('holds the result the review landed with and clears it from history, keeping the team filter', async () => {
  const router = await landOnActivities(idleEndResult)
  expect(latestState.current).toMatchObject({idleEndResult, hasLandedWithResult: true})
  expect(router.state.location.state.idleEndResult).toBeUndefined()
  expect(router.state.location.search).toEqual({teamIds: 'teamA'})
})

test('a dismissed result stays dismissed, and the visit still counts as a landing', async () => {
  await landOnActivities(idleEndResult)
  act(() => latestState.current!.dismissIdleEndResult())
  expect(latestState.current).toMatchObject({idleEndResult: null, hasLandedWithResult: true})
})

test('the next visit has no result', async () => {
  const router = await landOnActivities(idleEndResult)
  await act(async () => {
    router.history.back()
    await sleep(10)
  })
  expect(router.state.location.pathname).toBe('/meetings/idle')
  await act(async () => {
    router.history.forward()
    await sleep(10)
  })
  expect(router.state.location.pathname).toBe('/meetings')
  expect(latestState.current).toMatchObject({idleEndResult: null, hasLandedWithResult: false})
})

test('ignores a result with no meetings in it', async () => {
  const router = await landOnActivities({endedMeetings: [], failedMeetings: []})
  expect(latestState.current).toMatchObject({idleEndResult: null, hasLandedWithResult: false})
  expect(router.state.location.state.idleEndResult).toBeUndefined()
})
