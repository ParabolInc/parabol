import {sql} from 'kysely'
import {DataLoaderInstance} from '../../../../dataloader/RootDataLoader'
import getKysely from '../../../../postgres/getKysely'
import {blacklistEveryJWT} from '../../../../utils/blacklistJWT'
import {broadcastUserMentionUpdate} from '../../../../utils/tiptap/hocusPocusHub'
import {DataLoaderWorker} from '../../../graphql'
import softDeleteUser from '../../../mutations/helpers/softDeleteUser'

const setFacilitatedUserIdOrDelete = async (
  userIdToDelete: string,
  teamIds: string[],
  dataLoader: DataLoaderInstance
) => {
  const pg = getKysely()
  const facilitatedMeetings = await pg
    .selectFrom('NewMeeting')
    .select('id')
    .where('teamId', 'in', teamIds)
    .where('createdBy', '=', userIdToDelete)
    .execute()

  await Promise.all(
    facilitatedMeetings.map(async (meeting) => {
      const {id: meetingId} = meeting
      const meetingMembers = await dataLoader.get('meetingMembersByMeetingId').load(meetingId)
      const otherMember = meetingMembers.find(({userId}) => userId !== userIdToDelete)
      if (otherMember) {
        await pg
          .updateTable('NewMeeting')
          .set({facilitatorUserId: otherMember.userId})
          .where('id', '=', meetingId)
          .execute()
      } else {
        // single-person meeting must be deleted because facilitatorUserId must be non-null
        await pg.deleteFrom('NewMeeting').where('id', '=', meetingId).execute()
      }
    })
  )
}

export const hardDeleteUser = async (
  userToDelete: {id: string; email: string},
  dataLoader: DataLoaderWorker
) => {
  const {id: userIdToDelete} = userToDelete
  // get team ids and meetingIds
  const teamMembers = await dataLoader.get('teamMembersByUserId').load(userIdToDelete)
  const teamIds = teamMembers.map(({teamId}) => teamId)

  // Capture pages before softDeleteUser removes PageAccess records
  const pageIds = (await dataLoader.get('pageAccessByUserId').load(userIdToDelete)).map(
    (p) => p.pageId
  )

  // soft delete first for side effects
  await softDeleteUser(userIdToDelete, dataLoader)

  const pg = getKysely()
  // all other writes
  if (teamIds.length > 0) {
    await setFacilitatedUserIdOrDelete(userIdToDelete, teamIds, dataLoader)
    await pg
      .updateTable('NewMeeting')
      .set({createdBy: null})
      .where('teamId', 'in', teamIds)
      .where('createdBy', '=', userIdToDelete)
      .execute()
  }

  await pg
    .updateTable('PollOption')
    .set({voteUserIds: sql`array_remove("voteUserIds", ${userIdToDelete})`})
    .where(
      'pollId',
      'in',
      pg
        .selectFrom('PollOption')
        .select('pollId')
        .where(sql<boolean>`${userIdToDelete} = ANY("voteUserIds")`)
    )
    .execute()

  // User needs to be deleted after children
  await pg.deleteFrom('User').where('id', '=', userIdToDelete).execute()

  await broadcastUserMentionUpdate(userIdToDelete, 'Deleted User', dataLoader, pageIds)

  await blacklistEveryJWT(userIdToDelete)
  return {}
}
