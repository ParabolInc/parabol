import {getTeamHealthRevealers} from '../getTeamHealthRevealers'

const teamMembers = [
  {userId: 'admin', isLead: false, isOrgAdmin: true},
  {userId: 'facilitator', isLead: false, isOrgAdmin: false},
  {userId: 'lead', isLead: true, isOrgAdmin: false},
  {userId: 'member', isLead: false, isOrgAdmin: false}
]

const getRevealerIds = (
  facilitatorUserId: string,
  seriesOwnerUserId?: string | null,
  members = teamMembers
) => getTeamHealthRevealers(members, facilitatorUserId, seriesOwnerUserId).map(({userId}) => userId)

test('the facilitator comes first, then org admins and the series owner', () => {
  expect(getRevealerIds('facilitator')).toEqual(['facilitator', 'admin'])
  expect(getRevealerIds('facilitator', 'member')).toEqual(['facilitator', 'admin', 'member'])
})

test('someone with several of those roles is listed once', () => {
  expect(getRevealerIds('admin', 'admin')).toEqual(['admin'])
})

test('a series owner who is not on the team is left out, since they cannot open the check', () => {
  expect(getRevealerIds('facilitator', 'ownerOnAnotherTeam')).toEqual(['facilitator', 'admin'])
})

test('the lead takes over only when a departed facilitator leaves nobody who can reveal', () => {
  expect(getRevealerIds('departed')).toEqual(['admin'])
  const membersWithoutAdmin = teamMembers.filter(({isOrgAdmin}) => !isOrgAdmin)
  expect(getRevealerIds('departed', null, membersWithoutAdmin)).toEqual(['lead'])
  expect(getRevealerIds('facilitator', null, membersWithoutAdmin)).toEqual(['facilitator'])
})
