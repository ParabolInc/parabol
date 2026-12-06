import getJoinRequestState from '../getJoinRequestState'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))

const requestSentAt = '2026-06-04T07:00:00'
const requesterId = 'user:kai'
const leadMember = {userId: 'user:lead', createdAt: '2025-01-10T09:00:00'}
const teammateMember = {userId: 'user:sam', createdAt: '2025-03-02T09:00:00'}
const requesterBeforeRequest = {userId: requesterId, createdAt: '2026-05-01T09:00:00'}
const requesterAfterRequest = {userId: requesterId, createdAt: '2026-06-04T09:30:00'}

const platformTeam = {
  id: 'team:platform',
  name: 'Platform',
  teamMembers: [leadMember, teammateMember]
}
const cTeam = {id: 'team:c', name: 'C Team', teamMembers: [leadMember]}
const growthTeamWithRequester = {
  id: 'team:growth',
  name: 'Growth',
  teamMembers: [leadMember, requesterBeforeRequest]
}

const joinRequestFor = (teams: (typeof platformTeam)[]) => ({
  createdAt: requestSentAt,
  requestCreatedBy: requesterId,
  domainJoinRequest: {teams}
})

const addRequester = (team: typeof platformTeam, requesterMember: typeof leadMember) => ({
  ...team,
  teamMembers: [...team.teamMembers, requesterMember]
})

test('a missing request', () => {
  const missingRequest = {
    createdAt: requestSentAt,
    requestCreatedBy: requesterId,
    domainJoinRequest: null
  }
  expect(getJoinRequestState(missingRequest)).toEqual({kind: 'missing'})
})

test('a request with no team you lead', () => {
  expect(getJoinRequestState(joinRequestFor([]))).toEqual({kind: 'noTeams'})
})

test('open, with member counts and a team the requester was already on', () => {
  expect(getJoinRequestState(joinRequestFor([platformTeam, growthTeamWithRequester]))).toEqual({
    kind: 'open',
    teams: [
      {id: 'team:growth', name: 'Growth', memberCount: 2, isRequesterOn: true},
      {id: 'team:platform', name: 'Platform', memberCount: 2, isRequesterOn: false}
    ]
  })
})

test('joined once the requester joins a team after the request', () => {
  const platformWithRequester = addRequester(platformTeam, requesterAfterRequest)
  expect(
    getJoinRequestState(joinRequestFor([platformWithRequester, growthTeamWithRequester]))
  ).toEqual({
    kind: 'joined',
    joinedTeams: [{id: 'team:platform', name: 'Platform', joinedAt: '2026-06-04T09:30:00'}]
  })
})

test("a join on a team you don't lead changes nothing", () => {
  const yourTeamsWithoutTheRequester = [platformTeam, cTeam]
  expect(getJoinRequestState(joinRequestFor(yourTeamsWithoutTheRequester))).toEqual({
    kind: 'open',
    teams: [
      {id: 'team:c', name: 'C Team', memberCount: 1, isRequesterOn: false},
      {id: 'team:platform', name: 'Platform', memberCount: 2, isRequesterOn: false}
    ]
  })
})

test('teams are sorted by name', () => {
  const openState = getJoinRequestState(
    joinRequestFor([platformTeam, growthTeamWithRequester, cTeam])
  )
  expect(openState.kind === 'open' && openState.teams.map(({name}) => name)).toEqual([
    'C Team',
    'Growth',
    'Platform'
  ])
  const joinedState = getJoinRequestState(
    joinRequestFor([
      addRequester(platformTeam, requesterAfterRequest),
      addRequester(cTeam, requesterAfterRequest)
    ])
  )
  expect(joinedState.kind === 'joined' && joinedState.joinedTeams.map(({name}) => name)).toEqual([
    'C Team',
    'Platform'
  ])
})

test('the same instant counts as after the request', () => {
  const requesterAtRequestTime = {userId: requesterId, createdAt: requestSentAt}
  expect(
    getJoinRequestState(joinRequestFor([addRequester(cTeam, requesterAtRequestTime)])).kind
  ).toBe('joined')
  const requesterOneSecondBefore = {userId: requesterId, createdAt: '2026-06-04T06:59:59'}
  expect(
    getJoinRequestState(joinRequestFor([addRequester(cTeam, requesterOneSecondBefore)])).kind
  ).toBe('open')
})
