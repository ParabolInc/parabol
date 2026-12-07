import getMentionedDiscussionHref from '../getMentionedDiscussionHref'

jest.mock('../fromStageIdToUrl', () => ({
  __esModule: true,
  default: (stageId: string) =>
    stageId === 'stage:1' ? '/meet/meeting1/responses' : '/meet/meeting1/discuss/1'
}))

const meetingRef = {} as never

test('without a stage, opens the meeting', () => {
  expect(getMentionedDiscussionHref('meeting1', meetingRef, null)).toBe('/meet/meeting1')
})

test('a standup response stage adds the stage id', () => {
  expect(
    getMentionedDiscussionHref('meeting1', meetingRef, {
      __typename: 'TeamPromptResponseStage',
      id: 'stage:1'
    })
  ).toBe('/meet/meeting1/responses?stageId=stage%3A1')
})

test('any other stage uses its own URL', () => {
  expect(
    getMentionedDiscussionHref('meeting1', meetingRef, {
      __typename: 'DiscussPhaseStage',
      id: 'discuss1'
    })
  ).toBe('/meet/meeting1/discuss/1')
})
