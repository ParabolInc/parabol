import type {GraphQLResolveInfo} from 'graphql'
import {sql} from 'kysely'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import findStageById from 'parabol-client/utils/meetings/findStageById'
import getEndMeetingEffects, {
  type EndMeetingEffects
} from 'parabol-client/utils/meetings/getEndMeetingEffects'
import {positionAfter} from '../../../../client/shared/sortOrder'
// TODO: TimelineEventCheckinComplete is from the deprecated /database directory
import TimelineEventCheckinComplete from '../../../database/types/TimelineEventCheckinComplete'
import type {DataLoaderInstance} from '../../../dataloader/RootDataLoader'
import {sendSummaryEmail} from '../../../email/sendSummaryEmail'
import generateUID from '../../../generateUID'
import {meetingsEnded} from '../../../metricsHandler'
import getKysely from '../../../postgres/getKysely'
import {selectTasks} from '../../../postgres/select'
import type {AgendaItem, Task} from '../../../postgres/types'
import type {CheckInMeeting} from '../../../postgres/types/Meeting'
import archiveTasksForDB from '../../../safeMutations/archiveTasksForDB'
import removeSuggestedAction from '../../../safeMutations/removeSuggestedAction'
import getPhase from '../../../utils/getPhase'
import {Logger} from '../../../utils/Logger'
import logError from '../../../utils/logError'
import publish from '../../../utils/publish'
import type {DataLoaderWorker, InternalContext} from '../../graphql'
import isValid from '../../isValid'
import claimMeetingEnd from './claimMeetingEnd'
import gatherInsights from './gatherInsights'
import {IntegrationNotifier} from './notifications/IntegrationNotifier'
import removeEmptyTasks from './removeEmptyTasks'
import {publishSummaryPage} from './summaryPage/publishSummaryPage'
import updateQualAIMeetingsCount from './updateQualAIMeetingsCount'

type SortOrderTask = Pick<Task, 'id' | 'sortOrder'>
const updateTaskSortOrders = async (userIds: string[], tasks: SortOrderTask[]) => {
  if (userIds.length === 0 || tasks.length === 0) return tasks
  const pg = getKysely()
  const taskMaxRes = await pg
    .selectFrom('Task')
    .select(({fn}) => fn.max<bigint>('sortOrder').as('maxSortOrder'))
    .where('userId', 'in', userIds)
    .where(sql<boolean>`'archived' != ALL(tags)`)
    .executeTakeFirst()
  const maxSortOrder = Number(taskMaxRes?.maxSortOrder ?? 0)
  tasks.forEach((task, idx) => {
    task.sortOrder = maxSortOrder + idx + 1
  })
  await Promise.all(
    tasks.map((task) =>
      pg.updateTable('Task').set({sortOrder: task.sortOrder}).where('id', '=', task.id).execute()
    )
  )
  return tasks
}

const clearAgendaItems = async (teamId: string, dataLoader: DataLoaderInstance) => {
  await getKysely()
    .updateTable('AgendaItem')
    .set({isActive: false})
    .where('teamId', '=', teamId)
    .execute()
  dataLoader.clearAll('agendaItems')
}

const getPinnedAgendaItems = async (teamId: string, dataLoader: DataLoaderInstance) => {
  const agendaItems = await dataLoader.get('agendaItemsByTeamId').load(teamId)
  return agendaItems.filter((agendaItem) => agendaItem.pinned)
}

const clonePinnedAgendaItems = async (
  pinnedAgendaItems: AgendaItem[],
  dataLoader: DataLoaderInstance
) => {
  if (!pinnedAgendaItems.length) return
  let curSortOrder = ''
  const clonedPins = pinnedAgendaItems.map((agendaItem) => {
    const agendaItemId = `${agendaItem.teamId}::${generateUID()}`
    const sortOrder = positionAfter(curSortOrder)
    curSortOrder = sortOrder
    return {
      id: agendaItemId,
      content: agendaItem.content,
      pinned: agendaItem.pinned,
      pinnedParentId: agendaItem.pinnedParentId ? agendaItem.pinnedParentId : agendaItemId,
      sortOrder,
      teamId: agendaItem.teamId,
      teamMemberId: agendaItem.teamMemberId
    }
  })
  await getKysely().insertInto('AgendaItem').values(clonedPins).execute()
  dataLoader.clearAll('agendaItems')
}

const loadCheckInSummary = async (meeting: CheckInMeeting, dataLoader: DataLoaderWorker) => {
  const {id: meetingId, teamId, phases} = meeting
  const agendaItemPhase = getPhase(phases, 'agendaitems')
  const {stages} = agendaItemPhase
  const discussionIds = stages.map((stage) => stage.discussionId)
  const [meetingMembers, tasks, doneTasks, activeAgendaItems, commentCounts] = await Promise.all([
    dataLoader.get('meetingMembersByMeetingId').load(meetingId),
    dataLoader.get('tasksByMeetingId').load(meetingId),
    selectTasks()
      .where('teamId', '=', teamId)
      .where('status', '=', 'done')
      .where(sql<boolean>`'archived' != ALL(tags)`)
      .execute(),
    dataLoader.get('agendaItemsByTeamId').load(teamId),
    dataLoader.get('commentCountByDiscussionId').loadMany(discussionIds)
  ])
  const commentCount = commentCounts.filter(isValid).reduce((cumSum, count) => cumSum + count, 0)
  return {meetingMembers, tasks, doneTasks, activeAgendaItems, commentCount}
}

const resetTeamAfterCheckIn = async (
  meeting: CheckInMeeting,
  summary: Awaited<ReturnType<typeof loadCheckInSummary>>,
  {archivesDoneTasks, clearsAgenda}: EndMeetingEffects,
  dataLoader: DataLoaderWorker
) => {
  const {id: meetingId, teamId} = meeting
  const {meetingMembers, tasks, doneTasks} = summary
  const userIds = meetingMembers.map(({userId}) => userId)
  const pinnedAgendaItems = await getPinnedAgendaItems(teamId, dataLoader)
  await Promise.all([
    archivesDoneTasks ? archiveTasksForDB(doneTasks, meetingId) : undefined,
    clearsAgenda
      ? clearAgendaItems(teamId, dataLoader).then(() =>
          clonePinnedAgendaItems(pinnedAgendaItems, dataLoader)
        )
      : undefined,
    updateTaskSortOrders(userIds, tasks)
  ])
}

const safeEndCheckIn = async ({
  meeting,
  context,
  info,
  isSeriesEnd,
  isAutoEnd = false
}: {
  meeting: CheckInMeeting
  context: InternalContext
  info: GraphQLResolveInfo
  isSeriesEnd: boolean
  isAutoEnd?: boolean
}) => {
  const {socketId: mutatorId, dataLoader} = context
  const pg = getKysely()
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}
  const now = new Date()
  const {id: meetingId, facilitatorStageId, phases, teamId} = meeting

  await claimMeetingEnd(meetingId, isAutoEnd)
  const currentStageRes = findStageById(phases, facilitatorStageId)
  if (currentStageRes) {
    const {stage} = currentStageRes
    stage.isComplete = true
    stage.endAt = now
  }
  // the team reset reaches every done task and agenda item the team owns, not just this meeting's,
  // so a team that is busy elsewhere keeps its work when one dormant check-in is swept away
  const {isKill, archivesDoneTasks, clearsAgenda} = getEndMeetingEffects(meeting)
  const endMeetingEffects = {
    isKill,
    archivesDoneTasks: archivesDoneTasks && !isAutoEnd,
    clearsAgenda: clearsAgenda && !isAutoEnd
  }
  const [insights, team, teamMembers, removedTaskIds] = await Promise.all([
    gatherInsights(meeting, dataLoader),
    dataLoader.get('teams').loadNonNull(teamId),
    dataLoader.get('teamMembersByTeamId').load(teamId),
    removeEmptyTasks(meetingId)
  ])
  const summary = await loadCheckInSummary(meeting, dataLoader)
  const {tasks, doneTasks, activeAgendaItems, commentCount} = summary

  await pg
    .updateTable('NewMeeting')
    .set({
      phases: JSON.stringify(phases),
      usedReactjis: JSON.stringify(insights.usedReactjis),
      engagement: insights.engagement,
      agendaItemCount: activeAgendaItems.length,
      commentCount,
      taskCount: tasks.length
    })
    .where('id', '=', meetingId)
    .execute()
  dataLoader.clearAll('newMeetings')

  const teamReset = resetTeamAfterCheckIn(meeting, summary, endMeetingEffects, dataLoader)
  const updatedTaskIds = [...tasks, ...doneTasks].map(({id}) => id)

  const events = teamMembers.map(
    (teamMember) =>
      new TimelineEventCheckinComplete({
        userId: teamMember.userId,
        teamId,
        orgId: team.orgId,
        meetingId
      })
  )
  const removeTryCheckInSuggestedAction = async () => {
    if (!team.isOnboardTeam) return
    // an onboarding team that never finished onboarding can have no lead, and throwing here would
    // leave the meeting ended with no summary page
    const teamLeadUserId = teamMembers.find(({isLead}) => isLead)?.userId
    if (!teamLeadUserId) return

    const removedSuggestedActionId = await removeSuggestedAction(teamLeadUserId, 'tryActionMeeting')
    if (removedSuggestedActionId) {
      publish(
        SubscriptionChannel.NOTIFICATION,
        teamLeadUserId,
        'EndCheckInPayload',
        {removedSuggestedActionId},
        subOptions
      )
    }
  }

  const [page] = await Promise.all([
    publishSummaryPage(meetingId, context, info, {
      lastActivityAt: meeting.lastActivityAt,
      isSeriesEnd,
      contentReady: teamReset
    }).catch((e) => {
      logError(e instanceof Error ? e : new Error(`publishSummaryPage failed: ${e}`), {
        tags: {meetingId, op: 'publishSummaryPage'}
      })
      return null
    }),
    teamReset,
    events.length ? pg.insertInto('TimelineEvent').values(events).execute() : undefined,
    removeTryCheckInSuggestedAction()
  ])
  if (page) meeting.summaryPageId = page.id
  // it loads the meeting into the shared cache, so it waits until the summary page is saved
  updateQualAIMeetingsCount(meetingId, teamId, dataLoader).catch((e) =>
    logError(e instanceof Error ? e : new Error(`updateQualAIMeetingsCount failed: ${e}`), {
      tags: {meetingId, op: 'updateQualAIMeetingsCount'}
    })
  )
  const data = {
    meetingId,
    teamId,
    isKill: endMeetingEffects.isKill,
    updatedTaskIds,
    removedTaskIds
  }
  publish(SubscriptionChannel.TEAM, teamId, 'EndCheckInPayload', data, subOptions)
  // nobody has touched this meeting for months, so a summary in everyone's inbox is noise
  if (page && !isAutoEnd) sendSummaryEmail(meetingId, page.id, context, info).catch(Logger.log)
  IntegrationNotifier.endMeeting(dataLoader, meetingId, teamId).catch(Logger.log)
  meetingsEnded.inc({meeting_type: meeting.meetingType})
  return data
}

export default safeEndCheckIn
