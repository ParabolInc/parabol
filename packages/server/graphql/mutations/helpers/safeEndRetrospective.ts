import type {GraphQLResolveInfo} from 'graphql'
import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import findStageById from 'parabol-client/utils/meetings/findStageById'
import getEndMeetingEffects from 'parabol-client/utils/meetings/getEndMeetingEffects'
import TimelineEventRetroComplete from '../../../database/types/TimelineEventRetroComplete'
import {sendSummaryEmail} from '../../../email/sendSummaryEmail'
import {meetingsEnded} from '../../../metricsHandler'
import getKysely from '../../../postgres/getKysely'
import type {RetrospectiveMeeting} from '../../../postgres/types/Meeting'
import archiveDoneTasksForMeeting from '../../../safeMutations/archiveDoneTasksForMeeting'
import removeSuggestedAction from '../../../safeMutations/removeSuggestedAction'
import {Logger} from '../../../utils/Logger'
import logError from '../../../utils/logError'
import publish from '../../../utils/publish'
import type {InternalContext} from '../../graphql'
import claimMeetingEnd from './claimMeetingEnd'
import gatherInsights, {gatherRetroInsights} from './gatherInsights'
import {generateRetroSummary} from './generateRetroSummary'
import generateWholeMeetingSentimentScore from './generateWholeMeetingSentimentScore'
import getRetroTeamHealthPhase from './getRetroTeamHealthPhase'
import handleCompletedStage from './handleCompletedStage'
import keepRetroTeamHealthMeeting from './keepRetroTeamHealthMeeting'
import {IntegrationNotifier} from './notifications/IntegrationNotifier'
import removeEmptyTasks from './removeEmptyTasks'
import {publishSummaryPage} from './summaryPage/publishSummaryPage'
import updateQualAIMeetingsCount from './updateQualAIMeetingsCount'
import updateTeamGroupingBriefing from './updateTeamGroupingBriefing'

const summarizeRetroMeeting = async (meeting: RetrospectiveMeeting, context: InternalContext) => {
  const {dataLoader} = context
  const {id: meetingId, teamId} = meeting
  const pg = getKysely()

  const [sentimentScore] = await Promise.all([
    generateWholeMeetingSentimentScore(meetingId, dataLoader),
    generateRetroSummary(meetingId)
  ])
  if (sentimentScore) {
    await pg
      .updateTable('NewMeeting')
      .set({
        sentimentScore
      })
      .where('id', '=', meetingId)
      .execute()
  }
  dataLoader.clearAll('newMeetings')
  // wait for whole meeting summary to be generated before sending summary email and updating qualAIMeetingCount
  await updateQualAIMeetingsCount(meetingId, teamId, dataLoader).catch((e) =>
    logError(e instanceof Error ? e : new Error(`updateQualAIMeetingsCount failed: ${e}`), {
      tags: {meetingId, op: 'updateQualAIMeetingsCount'}
    })
  )
  // wait for meeting stats to be generated before sending Slack notification
  await IntegrationNotifier.endMeeting(dataLoader, meetingId, teamId).catch(Logger.log)
}

const safeEndRetrospective = async ({
  meeting,
  context,
  info,
  isSeriesEnd,
  isAutoEnd = false
}: {
  meeting: RetrospectiveMeeting
  context: InternalContext
  info: GraphQLResolveInfo
  isSeriesEnd: boolean
  isAutoEnd?: boolean
}) => {
  const {socketId: mutatorId, dataLoader} = context
  const {id: meetingId, phases, facilitatorStageId, teamId} = meeting
  const operationId = dataLoader.share()
  const subOptions = {mutatorId, operationId}

  // RESOLUTION
  await claimMeetingEnd(meetingId, isAutoEnd)
  // a retro that reached Team Health keeps the check it showed, completed or not
  const teamHealthStage = getRetroTeamHealthPhase(phases)?.stages[0]
  if (teamHealthStage?.startAt && !teamHealthStage.isComplete) {
    await keepRetroTeamHealthMeeting(meeting, dataLoader)
  }
  const currentStageRes = findStageById(phases, facilitatorStageId)
  if (currentStageRes) {
    const {stage} = currentStageRes
    await handleCompletedStage(stage, meeting, dataLoader)
    stage.isComplete = true
    stage.endAt = new Date()
  }
  const {isKill, archivesDoneTasks} = getEndMeetingEffects(meeting)
  const emptyTasksRemoved = removeEmptyTasks(meetingId)
  const [insights, retroInsights, team, teamMembers, removedTaskIds] = await Promise.all([
    gatherInsights(meeting, dataLoader),
    // count the tasks once the empty ones are gone
    emptyTasksRemoved.then(() => gatherRetroInsights(meeting, dataLoader)),
    dataLoader.get('teams').loadNonNull(teamId),
    dataLoader.get('teamMembersByTeamId').load(teamId),
    emptyTasksRemoved
  ])
  const {commentCount, taskCount, topicCount, reflectionCount} = retroInsights
  const {engagement, usedReactjis} = insights
  await getKysely()
    .updateTable('NewMeeting')
    .set({
      phases: JSON.stringify(phases),
      usedReactjis: JSON.stringify(usedReactjis),
      engagement,
      commentCount,
      taskCount,
      topicCount,
      reflectionCount,
      summary: '<loading>' // set as "<loading>" while the AI summary is being generated
    })
    .where('id', '=', meetingId)
    .executeTakeFirst()
  dataLoader.clearAll('newMeetings')
  // archiveDoneTasksForMeeting reaches every done task the team owns, not just this meeting's, so a
  // team that is busy elsewhere keeps its work when one dormant retro is swept away
  const doneTasksArchived =
    archivesDoneTasks && !isAutoEnd
      ? archiveDoneTasksForMeeting(teamId, meetingId)
      : Promise.resolve<string[]>([])
  const events = teamMembers.map(
    (teamMember) =>
      new TimelineEventRetroComplete({
        userId: teamMember.userId,
        teamId,
        orgId: team.orgId,
        meetingId
      })
  )
  const removeTryRetroSuggestedAction = async () => {
    if (!team.isOnboardTeam) return
    // an onboarding team that never finished onboarding can have no lead, and throwing here would
    // leave the meeting ended with no summary page
    const teamLeadUserId = teamMembers.find((teamMember) => teamMember.isLead)?.userId
    if (!teamLeadUserId) return

    const removedSuggestedActionId = await removeSuggestedAction(teamLeadUserId, 'tryRetroMeeting')
    if (removedSuggestedActionId) {
      publish(
        SubscriptionChannel.NOTIFICATION,
        teamLeadUserId,
        'EndRetrospectivePayload',
        {removedSuggestedActionId},
        subOptions
      )
    }
  }
  const [page, updatedTaskIds] = await Promise.all([
    // the promise only creates the initial page, the page blocks are generated and sent after resolving
    publishSummaryPage(meetingId, context, info, {
      lastActivityAt: meeting.lastActivityAt,
      isSeriesEnd,
      contentReady: doneTasksArchived
    }).catch((e) => {
      logError(e instanceof Error ? e : new Error(`publishSummaryPage failed: ${e}`), {
        tags: {meetingId, op: 'publishSummaryPage'}
      })
      return null
    }),
    doneTasksArchived,
    events.length ? getKysely().insertInto('TimelineEvent').values(events).execute() : undefined,
    removeTryRetroSuggestedAction()
  ])
  if (page) meeting.summaryPageId = page.id
  const data = {
    meetingId,
    teamId,
    isKill,
    removedTaskIds,
    updatedTaskIds
  }
  publish(SubscriptionChannel.TEAM, teamId, 'EndRetrospectivePayload', data, subOptions)
  // wait for removeEmptyTasks before summarizeRetroMeeting
  // don't await these, but put them after both "publish" calls so the dataloader has the same data
  summarizeRetroMeeting(meeting, context).catch(Logger.log)
  updateTeamGroupingBriefing(teamId).catch(Logger.log)
  // do not await sending the email
  // nobody has touched this meeting for months, so a summary in everyone's inbox is noise
  if (page && !isAutoEnd) sendSummaryEmail(meetingId, page.id, context, info).catch(Logger.log)
  meetingsEnded.inc({meeting_type: meeting.meetingType})

  return data
}

export default safeEndRetrospective
