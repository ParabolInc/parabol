import type {GraphQLResolveInfo} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import findStageById from 'parabol-client/utils/meetings/findStageById'
import getEndMeetingEffects from 'parabol-client/utils/meetings/getEndMeetingEffects'
// TODO: TimelineEventPokerComplete is from the deprecated /database directory
import TimelineEventPokerComplete from '../../../database/types/TimelineEventPokerComplete'
import {sendSummaryEmail} from '../../../email/sendSummaryEmail'
import {meetingsEnded} from '../../../metricsHandler'
import getKysely from '../../../postgres/getKysely'
import type {PokerMeeting} from '../../../postgres/types/Meeting'
import getPhase from '../../../utils/getPhase'
import getRedis from '../../../utils/getRedis'
import {Logger} from '../../../utils/Logger'
import logError from '../../../utils/logError'
import publish from '../../../utils/publish'
import type {InternalContext} from '../../graphql'
import isValid from '../../isValid'
import claimMeetingEnd from './claimMeetingEnd'
import gatherInsights from './gatherInsights'
import {IntegrationNotifier} from './notifications/IntegrationNotifier'
import removeEmptyTasks from './removeEmptyTasks'
import {publishSummaryPage} from './summaryPage/publishSummaryPage'
import updateQualAIMeetingsCount from './updateQualAIMeetingsCount'

const safeEndSprintPoker = async ({
  meeting,
  context,
  info,
  isSeriesEnd,
  isAutoEnd = false
}: {
  meeting: PokerMeeting
  context: InternalContext
  info: GraphQLResolveInfo
  isSeriesEnd: boolean
  isAutoEnd?: boolean
}) => {
  const {socketId: mutatorId, dataLoader} = context
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}
  const now = new Date()
  const {id: meetingId, facilitatorStageId, phases, teamId} = meeting

  await claimMeetingEnd(meetingId, isAutoEnd)
  const estimatePhase = getPhase(phases, 'ESTIMATE')
  const {stages: estimateStages} = estimatePhase
  if (estimateStages.length > 0) {
    const redisKeys = estimateStages.map((stage) => `pokerHover:${stage.id}`)
    // an unhandled rejection in a cron context can take the whole process down
    await getRedis()
      .del(...redisKeys)
      .catch((e) =>
        logError(e instanceof Error ? e : new Error(`pokerHover cleanup failed: ${e}`), {
          tags: {meetingId, op: 'pokerHoverCleanup'}
        })
      )
  }
  const currentStageRes = findStageById(phases, facilitatorStageId)
  if (currentStageRes) {
    const {stage} = currentStageRes
    stage.isComplete = true
    stage.endAt = now
  }
  const {isKill} = getEndMeetingEffects(meeting)
  const storyCount = new Set(estimateStages.map(({taskId}) => taskId)).size
  const discussionIds = estimateStages.map((stage) => stage.discussionId)
  const [insights, commentCounts, team, teamMembers, removedTaskIds] = await Promise.all([
    gatherInsights(meeting, dataLoader),
    dataLoader.get('commentCountByDiscussionId').loadMany(discussionIds),
    dataLoader.get('teams').loadNonNull(teamId),
    dataLoader.get('teamMembersByTeamId').load(teamId),
    removeEmptyTasks(meetingId)
  ])
  const commentCount = commentCounts.filter(isValid).reduce((cumSum, count) => cumSum + count, 0)
  const pg = getKysely()
  await pg
    .updateTable('NewMeeting')
    .set({
      phases: JSON.stringify(phases),
      commentCount,
      storyCount,
      usedReactjis: JSON.stringify(insights.usedReactjis),
      engagement: insights.engagement
    })
    .where('id', '=', meetingId)
    .execute()
  dataLoader.clearAll('newMeetings')
  const events = teamMembers.map(
    (teamMember) =>
      new TimelineEventPokerComplete({
        userId: teamMember.userId,
        teamId,
        orgId: team.orgId,
        meetingId
      })
  )
  const [page] = await Promise.all([
    publishSummaryPage(meetingId, context, info, {
      lastActivityAt: meeting.lastActivityAt,
      isSeriesEnd
    }).catch((e) => {
      logError(e instanceof Error ? e : new Error(`publishSummaryPage failed: ${e}`), {
        tags: {meetingId, op: 'publishSummaryPage'}
      })
      return null
    }),
    events.length ? pg.insertInto('TimelineEvent').values(events).execute() : undefined
  ])
  if (page) meeting.summaryPageId = page.id
  // it loads the meeting into the shared cache, so it waits until the summary page is saved
  updateQualAIMeetingsCount(meetingId, teamId, dataLoader).catch((e) =>
    logError(e instanceof Error ? e : new Error(`updateQualAIMeetingsCount failed: ${e}`), {
      tags: {meetingId, op: 'updateQualAIMeetingsCount'}
    })
  )
  const data = {meetingId, teamId, isKill, removedTaskIds}
  publish(SubscriptionChannel.TEAM, teamId, 'EndSprintPokerPayload', data, subOptions)
  // nobody has touched this meeting for months, so a summary in everyone's inbox is noise
  if (page && !isAutoEnd) sendSummaryEmail(meetingId, page.id, context, info).catch(Logger.log)
  IntegrationNotifier.endMeeting(dataLoader, meetingId, teamId).catch(Logger.log)
  meetingsEnded.inc({meeting_type: meeting.meetingType})
  return data
}

export default safeEndSprintPoker
