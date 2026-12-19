import {GraphQLError} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import findStageById from 'parabol-client/utils/meetings/findStageById'
import getEndMeetingEffects from 'parabol-client/utils/meetings/getEndMeetingEffects'
// TODO: TimelineEventPokerComplete is from the deprecated /database directory
import TimelineEventPokerComplete from '../../../database/types/TimelineEventPokerComplete'
import {sendSummaryEmail} from '../../../email/sendSummaryEmail'
import {meetingsEnded} from '../../../metricsHandler'
import getKysely from '../../../postgres/getKysely'
import getPhase from '../../../utils/getPhase'
import getRedis from '../../../utils/getRedis'
import {Logger} from '../../../utils/Logger'
import logError from '../../../utils/logError'
import publish from '../../../utils/publish'
import isValid from '../../isValid'
import claimMeetingEnd from '../../mutations/helpers/claimMeetingEnd'
import closeOpenPolls from '../../mutations/helpers/closeOpenPolls'
import gatherInsights from '../../mutations/helpers/gatherInsights'
import {IntegrationNotifier} from '../../mutations/helpers/notifications/IntegrationNotifier'
import removeEmptyTasks from '../../mutations/helpers/removeEmptyTasks'
import {publishSummaryPage} from '../../mutations/helpers/summaryPage/publishSummaryPage'
import updateQualAIMeetingsCount from '../../mutations/helpers/updateQualAIMeetingsCount'
import type {MutationResolvers} from '../resolverTypes'

const endSprintPoker: MutationResolvers['endSprintPoker'] = async (
  _source,
  {meetingId},
  context,
  info
) => {
  const {socketId: mutatorId, dataLoader} = context
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}
  const now = new Date()

  // AUTH
  const meeting = await dataLoader.get('newMeetings').load(meetingId)
  if (!meeting) throw new GraphQLError('Meeting not found', {extensions: {code: 'NOT_FOUND'}})
  if (meeting.meetingType !== 'poker') {
    throw new GraphQLError('Meeting is not a poker meeting', {extensions: {code: 'BAD_USER_INPUT'}})
  }
  const {endedAt, facilitatorStageId, phases, teamId} = meeting

  // VALIDATION
  if (endedAt) throw new GraphQLError('Meeting already ended', {extensions: {code: 'CONFLICT'}})

  // RESOLUTION
  await claimMeetingEnd(meetingId)
  await closeOpenPolls(meetingId, dataLoader)
  const estimatePhase = getPhase(phases, 'ESTIMATE')
  const {stages: estimateStages} = estimatePhase
  if (estimateStages.length > 0) {
    const redisKeys = estimateStages.map((stage) => `pokerHover:${stage.id}`)
    const redis = getRedis()
    redis.del(...redisKeys)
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
      lastActivityAt: meeting.updatedAt,
      isSeriesEnd: false
    }).catch((e) => {
      logError(e instanceof Error ? e : new Error(`publishSummaryPage failed: ${e}`), {
        tags: {meetingId, op: 'publishSummaryPage'}
      })
      return null
    }),
    pg.insertInto('TimelineEvent').values(events).execute()
  ])
  if (page) meeting.summaryPageId = page.id
  // it loads the meeting into the shared cache, so it waits until the summary page is saved
  updateQualAIMeetingsCount(meetingId, teamId, dataLoader).catch(Logger.log)
  const data = {meetingId, teamId, isKill, removedTaskIds}
  publish(SubscriptionChannel.TEAM, teamId, 'EndSprintPokerPayload', data, subOptions)
  if (page) sendSummaryEmail(meetingId, page.id, context, info).catch(Logger.log)
  IntegrationNotifier.endMeeting(dataLoader, meetingId, teamId).catch(Logger.log)
  meetingsEnded.inc({meeting_type: meeting.meetingType})
  return data
}

export default endSprintPoker
