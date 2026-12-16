import getResponseStage from '../getResponseStage'

const answer = (id: string, sharedAt: string | null) => ({
  id,
  sharedAt,
  updatedAt: '2026-12-06T09:00:00'
})
const stageOf = (userId: string, responses: ReturnType<typeof answer>[]) => ({
  id: `stage-${userId}`,
  teamMember: {userId},
  responses
})

const leeStage = stageOf('lee', [
  answer('response1', '2026-12-06T08:00:00'),
  answer('response2', null)
])
const anaStage = stageOf('ana', [answer('response3', '2026-12-06T08:30:00')])
const stages = [anaStage, leeStage]

test("finds the author's stage and their mentioned answer", () => {
  expect(getResponseStage(stages, 'lee', 'response1')).toEqual({stage: leeStage, isShared: true})
})

test("an un-shared mentioned answer isn't shared, even with others shared", () => {
  const {stage, isShared} = getResponseStage(stages, 'lee', 'response2')
  expect(stage).toBe(leeStage)
  expect(isShared).toBe(false)
})

test('your own stage counts as shared while any answer is', () => {
  expect(getResponseStage(stages, 'lee', null)).toEqual({stage: leeStage, isShared: true})
})

test('nothing shared', () => {
  const unsharedStage = stageOf('lee', [answer('response1', null)])
  expect(getResponseStage([unsharedStage], 'lee', null)).toEqual({
    stage: unsharedStage,
    isShared: false
  })
  expect(getResponseStage([unsharedStage], 'lee', 'response1').isShared).toBe(false)
})

test('an author with no stage', () => {
  expect(getResponseStage(stages, 'kai', 'response1')).toEqual({stage: null, isShared: false})
  expect(getResponseStage([], 'kai', null)).toEqual({stage: null, isShared: false})
})
