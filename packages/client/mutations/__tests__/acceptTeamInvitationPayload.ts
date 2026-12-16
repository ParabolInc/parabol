const acceptTeamInvitationPayload = {
  acceptTeamInvitation: {
    meetingId: null,
    team: {
      id: 'team1',
      name: 'Gamma',
      orgId: 'org1',
      isViewerOnTeam: true,
      tier: 'starter',
      activeMeetings: [],
      activeMeetingSeries: [],
      agendaItems: [],
      membersByName: [
        {id: 'user1::team1', userId: 'user1', user: {id: 'user1', preferredName: 'Jo'}}
      ],
      organization: {
        id: 'org1',
        name: 'Acme',
        isPaid: true,
        lockedAt: null,
        isBillingLeader: false,
        orgUserCount: {activeUserCount: 3, inactiveUserCount: 0},
        picture: null,
        tier: 'starter',
        billingTier: 'starter',
        teams: [{id: 'team1', isViewerOnTeam: true}]
      }
    },
    meeting: null,
    teamMember: {
      id: 'user1::team1',
      isSelf: true,
      isLead: false,
      userId: 'user1',
      teamId: 'team1',
      user: {
        id: 'user1',
        preferredName: 'Jo',
        picture: 'https://parabol.test/jo.png',
        isConnected: true
      },
      team: {id: 'team1', isOrgAdmin: false, teamLead: null}
    },
    teamLead: null,
    notifications: [
      {
        id: 'notification1',
        status: 'CLICKED',
        invitation: {id: 'invitation1', acceptedAt: '2026-12-05T10:00:00.000'}
      }
    ]
  }
}

export default acceptTeamInvitationPayload
