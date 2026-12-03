import getKysely from '../../../postgres/getKysely'
import {removeMeetingTOCAccess} from './summaryPage/removeMeetingTOCAccess'

// Not removeTeamMembers, which deletes the tasks of a team its last member leaves
const removeFromArchivedTeams = async (userIds: string[], orgId: string) => {
  const pg = getKysely()
  const archivedTeams = await pg
    .selectFrom('TeamMember')
    .innerJoin('Team', 'Team.id', 'TeamMember.teamId')
    .select('TeamMember.teamId')
    .distinct()
    .where('TeamMember.userId', 'in', userIds)
    .where('TeamMember.isNotRemoved', '=', true)
    .where('Team.orgId', '=', orgId)
    .where('Team.isArchived', '=', true)
    .execute()
  for (const {teamId} of archivedTeams) {
    const departure = await pg.transaction().execute(async (trx) => {
      await trx.selectFrom('Team').select('id').where('id', '=', teamId).forNoKeyUpdate().execute()
      const activeTeamMembers = await trx
        .selectFrom('TeamMember')
        .select(['id', 'userId', 'isLead'])
        .where('teamId', '=', teamId)
        .where('isNotRemoved', '=', true)
        .orderBy('createdAt')
        .execute()
      const departingMembers = activeTeamMembers.filter(({userId}) => userIds.includes(userId))
      if (departingMembers.length === 0) return null
      const remainingMembers = activeTeamMembers.filter(({userId}) => !userIds.includes(userId))
      // Team.teamLead is non-null, so a team that keeps members keeps a lead
      const nextTeamLead = remainingMembers.find(({isLead}) => isLead) ?? remainingMembers[0]
      if (nextTeamLead && !nextTeamLead.isLead) {
        await trx
          .updateTable('TeamMember')
          .set({isLead: true})
          .where('id', '=', nextTeamLead.id)
          .execute()
      }
      await trx
        .updateTable('TeamMember')
        .set({isNotRemoved: false, isLead: false})
        .where(
          'id',
          'in',
          departingMembers.map(({id}) => id)
        )
        .execute()
      return {
        departingUserIds: departingMembers.map(({userId}) => userId),
        nextTeamLeadId: nextTeamLead?.userId
      }
    })
    const nextTeamLeadId = departure?.nextTeamLeadId
    if (!nextTeamLeadId) continue
    for (const userId of departure.departingUserIds) {
      await removeMeetingTOCAccess(teamId, userId, nextTeamLeadId)
    }
  }
}

export default removeFromArchivedTeams
