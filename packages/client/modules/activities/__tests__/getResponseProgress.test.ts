import getResponseProgress, {type ResponseProgressMeeting} from '../getResponseProgress'

const standup = (
  responseCount: number | undefined,
  teamMembersCount: number | undefined
): ResponseProgressMeeting => ({meetingType: 'teamPrompt', responseCount, team: {teamMembersCount}})

const teamHealth = (fields: Partial<ResponseProgressMeeting> = {}): ResponseProgressMeeting => ({
  meetingType: 'teamHealth',
  respondentCount: 4,
  team: {teamMembersCount: 7},
  meetingMembers: [],
  ...fields
})

test('a standup counts the members who shared an answer, out of the whole team', () => {
  expect(getResponseProgress(standup(4, 7))).toEqual({
    respondedCount: 4,
    expectedCount: 7,
    label: '4 of 7 responded'
  })
  expect(getResponseProgress(standup(0, 7))?.label).toBe('0 of 7 responded')
})

test('a Team Health check leaves its spectators out of the total, as the meeting does', () => {
  const meetingMembers = [{isSpectating: true}, {isSpectating: false}, {}]
  expect(getResponseProgress(teamHealth({meetingMembers}))).toEqual({
    respondedCount: 4,
    expectedCount: 6,
    label: '4 of 6 responded'
  })
})

test('never shows fewer expected than responded', () => {
  expect(getResponseProgress(standup(5, 4))?.label).toBe('5 of 5 responded')
  const leadAnsweredThenSpectated = teamHealth({
    respondentCount: 2,
    team: {teamMembersCount: 2},
    meetingMembers: [{isSpectating: true}]
  })
  expect(getResponseProgress(leadAnsweredThenSpectated)?.label).toBe('2 of 2 responded')
})

test('retros, sprint poker and check-ins have no response progress', () => {
  const meetingTypes = ['retrospective', 'poker', 'action'] as const
  meetingTypes.forEach((meetingType) => {
    expect(getResponseProgress({meetingType, team: {teamMembersCount: 7}})).toBeNull()
  })
})

test('a missing count means no progress', () => {
  expect(getResponseProgress(standup(undefined, 7))).toBeNull()
  expect(getResponseProgress(standup(4, undefined))).toBeNull()
  expect(getResponseProgress({meetingType: 'teamPrompt', responseCount: 4})).toBeNull()
  expect(getResponseProgress(teamHealth({respondentCount: undefined}))).toBeNull()
  expect(getResponseProgress(teamHealth({meetingMembers: undefined}))).toBeNull()
})
