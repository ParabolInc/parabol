import getTeamInvitationState from '../getTeamInvitationState'

const now = new Date('2026-12-05T12:00:00').getTime()
const openInvitation = {
  isViewerOnTeam: false,
  acceptedAt: null,
  expiresAt: '2026-12-21T12:00:00'
}

test('an invitation nobody has used is open', () => {
  expect(getTeamInvitationState(openInvitation, now)).toBe('open')
})

test('joined wins over expired', () => {
  const joinedInvitation = {
    isViewerOnTeam: true,
    acceptedAt: '2026-11-20T09:00:00',
    expiresAt: '2026-12-01T12:00:00'
  }
  expect(getTeamInvitationState(joinedInvitation, now)).toBe('joined')
})

test('used when accepted but off the team, even once it has expired', () => {
  const usedInvitation = {...openInvitation, acceptedAt: '2026-11-20T09:00:00'}
  expect(getTeamInvitationState(usedInvitation, now)).toBe('used')
  expect(getTeamInvitationState({...usedInvitation, expiresAt: '2026-12-01T12:00:00'}, now)).toBe(
    'used'
  )
})

test('expired one minute past expiresAt', () => {
  const expiredInvitation = {...openInvitation, expiresAt: '2026-12-05T11:59:00'}
  expect(getTeamInvitationState(expiredInvitation, now)).toBe('expired')
})

test('still open one minute before expiresAt', () => {
  const expiringInvitation = {...openInvitation, expiresAt: '2026-12-05T12:01:00'}
  expect(getTeamInvitationState(expiringInvitation, now)).toBe('open')
})
