import getTeamInvitationCardLine from '../getTeamInvitationCardLine'
import type {TeamInvitationState} from '../getTeamInvitationState'

const now = new Date('2026-12-05T10:00:00').getTime()

test.each<[TeamInvitationState, string, string | null, string]>([
  ['open', '2026-12-21T09:00:00', null, 'Invited by Ana Lopez · the invitation expires Dec 21'],
  [
    'joined',
    '2026-12-21T09:00:00',
    '2026-12-05T09:59:30',
    'Invited by Ana Lopez · you joined just now'
  ],
  [
    'joined',
    '2026-12-21T09:00:00',
    '2026-12-03T10:00:00',
    'Invited by Ana Lopez · you joined 2 days ago'
  ],
  ['joined', '2026-12-21T09:00:00', null, 'Invited by Ana Lopez'],
  ['expired', '2026-12-01T09:00:00', null, 'Invited by Ana Lopez · the invitation expired Dec 1'],
  ['used', '2026-12-21T09:00:00', '2026-11-20T09:00:00', 'Invited by Ana Lopez']
])(
  'an invitation that is %s, expiring %s and accepted %s, reads "%s"',
  (state, expiresAt, acceptedAt, cardLine) => {
    const invitation = {expiresAt, acceptedAt, inviter: {preferredName: 'Ana Lopez'}}
    expect(getTeamInvitationCardLine(state, invitation, now)).toBe(cardLine)
  }
)
