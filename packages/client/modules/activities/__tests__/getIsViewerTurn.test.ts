import getIsViewerTurn, {type ViewerTurnMeeting} from '../getIsViewerTurn'

const viewerId = 'viewer'
const sharedAt = '2026-11-30T09:00:00.000Z'

const standup = (responses: ViewerTurnMeeting['responses']): ViewerTurnMeeting => ({
  meetingType: 'teamPrompt',
  endedAt: null,
  responses
})

const teamHealth = (fields: Partial<ViewerTurnMeeting> = {}): ViewerTurnMeeting => ({
  meetingType: 'teamHealth',
  endedAt: null,
  isViewerComplete: false,
  viewerMeetingMember: null,
  ...fields
})

test('a standup is your turn until you share an answer', () => {
  expect(getIsViewerTurn(standup([]), viewerId)).toBe(true)
  expect(getIsViewerTurn(standup([{userId: viewerId, sharedAt: null}]), viewerId)).toBe(true)
  expect(getIsViewerTurn(standup([{userId: 'teammate', sharedAt}]), viewerId)).toBe(true)
  expect(getIsViewerTurn(standup([{userId: viewerId, sharedAt}]), viewerId)).toBe(false)
})

test('sharing any one answer of a multi-prompt standup ends your turn', () => {
  const responses = [
    {userId: viewerId, sharedAt: null},
    {userId: viewerId, sharedAt}
  ]
  expect(getIsViewerTurn(standup(responses), viewerId)).toBe(false)
})

test('a Team Health check is your turn until you answer every question', () => {
  expect(getIsViewerTurn(teamHealth(), viewerId)).toBe(true)
  expect(getIsViewerTurn(teamHealth({isViewerComplete: true}), viewerId)).toBe(false)
})

test('a Team Health spectator has no turn, and a lead who has not joined yet does', () => {
  const spectator = teamHealth({viewerMeetingMember: {isSpectating: true}})
  const respondent = teamHealth({viewerMeetingMember: {isSpectating: false}})
  expect(getIsViewerTurn(spectator, viewerId)).toBe(false)
  expect(getIsViewerTurn(respondent, viewerId)).toBe(true)
  expect(getIsViewerTurn(teamHealth({viewerMeetingMember: null}), viewerId)).toBe(true)
})

test('retros, sprint poker and check-ins are never your turn', () => {
  const meetingTypes = ['retrospective', 'poker', 'action'] as const
  meetingTypes.forEach((meetingType) => {
    expect(getIsViewerTurn({meetingType, endedAt: null}, viewerId)).toBe(false)
  })
})

test('an ended meeting is never your turn', () => {
  expect(getIsViewerTurn({...standup([]), endedAt: sharedAt}, viewerId)).toBe(false)
  expect(getIsViewerTurn(teamHealth({endedAt: sharedAt}), viewerId)).toBe(false)
})

test('a missing field means not your turn', () => {
  expect(getIsViewerTurn(standup(undefined), viewerId)).toBe(false)
  expect(getIsViewerTurn({...standup([]), endedAt: undefined}, viewerId)).toBe(false)
  expect(getIsViewerTurn(teamHealth({isViewerComplete: undefined}), viewerId)).toBe(false)
  expect(getIsViewerTurn(teamHealth({viewerMeetingMember: undefined}), viewerId)).toBe(false)
  expect(getIsViewerTurn(teamHealth({viewerMeetingMember: {}}), viewerId)).toBe(false)
})
