import type {AnyMeeting} from '../../../../postgres/types/Meeting'
import type {DataLoaderWorker} from '../../../graphql'
import calculateEngagement from '../calculateEngagement'

const retro = {
  id: 'meeting1',
  meetingType: 'retrospective',
  facilitatorUserId: 'facilitator',
  phases: [{phaseType: 'discuss', stages: [{discussionId: 'discussion1'}]}]
} as unknown as AnyMeeting

const makeDataLoader = (pollAuthorIds: (string | null)[]) => {
  const rowsByLoader: Record<string, unknown[]> = {
    meetingMembersByMeetingId: ['facilitator', 'author', 'voter', 'quiet'].map((userId) => ({
      id: `${userId}::team1`
    })),
    pollsByMeetingId: pollAuthorIds.map((createdById) => ({createdById}))
  }
  return {
    get: (loaderName: string) => ({
      load: async () => rowsByLoader[loaderName] ?? [],
      loadMany: async (ids: string[]) => ids.map(() => [])
    })
  } as unknown as DataLoaderWorker
}

test('starting a poll counts as taking part', async () => {
  expect(await calculateEngagement(retro, makeDataLoader([]))).toBe(0.25)
  expect(await calculateEngagement(retro, makeDataLoader(['author']))).toBe(0.5)
})

test('a poll whose author was hard-deleted counts for nobody', async () => {
  expect(await calculateEngagement(retro, makeDataLoader([null]))).toBe(0.25)
})
