const TeamMemberIntegrationAuthId = {
  join: (integrationId: number, teamId: string) =>
    `TeamMemberIntegrationAuth:${teamId}:${integrationId}`
}

export default TeamMemberIntegrationAuthId
