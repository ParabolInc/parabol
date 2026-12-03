import getKysely from '../postgres/getKysely'

export const getActiveTeamIds = async (userId: string) => {
  const teamMembers = await getKysely()
    .selectFrom('TeamMember')
    .innerJoin('Team', 'Team.id', 'TeamMember.teamId')
    .select('TeamMember.teamId')
    .where('TeamMember.userId', '=', userId)
    .where('TeamMember.isNotRemoved', '=', true)
    .where('Team.isArchived', '=', false)
    .execute()
  return teamMembers.map(({teamId}) => teamId)
}
