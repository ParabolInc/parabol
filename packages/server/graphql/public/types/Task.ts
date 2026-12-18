import GitHubRepoId from '../../../../client/integrations/github/shared/GitHubRepoId'
import refreshAzureDevOpsEstimates from '../../../integrations/azureDevOps/refreshAzureDevOpsEstimates'
import getGitHubRequest from '../../../integrations/github/getGitHubRequest'
import {estimatePushColumns} from '../../../integrations/platform/estimatePushColumns'
import {previousPushLabelName} from '../../../integrations/platform/previousPushLabel'
import {NestedRequestRefusedError} from '../../../integrations/platform/toNestedRequestError'
import getKysely from '../../../postgres/getKysely'
import {selectTaskEstimate} from '../../../postgres/select'
import type {GetIssueLabelsQuery, GetIssueLabelsQueryVariables} from '../../../types/githubTypes'
import {getUserId, isSuperUser, isTeamMember} from '../../../utils/authorization'
import getIssueLabels from '../../../utils/githubQueries/getIssueLabels.graphql'
import logError from '../../../utils/logError'
import type {GQLContext} from '../../graphql'
import isValid from '../../isValid'
import {
  resolveTaskIntegration,
  resolveTaskIntegrationLink
} from '../../resolvers/resolveTaskIntegration'
import type {ResolversInterfaceTypes, ResolversTypes} from '../resolverTypes'
import type {ReqResolvers} from './ReqResolvers'

// A task keeps its meeting and discussion when it moves to another team, so check the team each one belongs to.
// A redacting rule in permissions.ts would also hide the missing-scope error from the Task '*' rule
const loadReadableDiscussion = async (
  discussionId: string | null,
  {authToken, dataLoader}: GQLContext
) => {
  if (!discussionId) return null
  const discussion = await dataLoader.get('discussions').load(discussionId)
  if (!discussion) return null
  const canRead = isSuperUser(authToken) || isTeamMember(authToken, discussion.teamId)
  return canRead ? discussion : null
}

const Task: Omit<ReqResolvers<'Task'>, 'replies'> = {
  __isTypeOf: ({status}) => !!status,
  agendaItem: async ({discussionId}, _args, context) => {
    const discussion = await loadReadableDiscussion(discussionId, context)
    if (discussion?.discussionTopicType !== 'agendaItem') return null
    return context.dataLoader.get('agendaItems').loadNonNull(discussion.discussionTopicId)
  },

  taskService: ({integration}, _args) => {
    return integration?.service ?? null
  },

  createdByUser: ({createdBy}, _args, {dataLoader}) => {
    return dataLoader.get('users').loadNonNull(createdBy)
  },

  estimates: async ({id: taskId, integration, teamId}, _args, context, info) => {
    const {dataLoader, authToken} = context
    const viewerId = getUserId(authToken)
    if (integration?.service === 'jira') {
      const {accessUserId, cloudId, issueKey} = integration
      // this dataloader has the side effect of guaranteeing fresh estimates
      await dataLoader.get('jiraIssue').load({
        teamId,
        userId: accessUserId,
        cloudId,
        issueKey,
        taskId,
        viewerId
      })
    } else if (integration?.service === 'azureDevOps') {
      const issue = await dataLoader.get('integrationIssue').load({teamId, integration})
      if (issue?.service === 'azureDevOps') {
        await refreshAzureDevOpsEstimates(dataLoader, taskId, issue)
      }
    } else if (integration?.service === 'github') {
      const {accessUserId, nameWithOwner, issueNumber} = integration
      const [githubAuth, estimates] = await Promise.all([
        dataLoader.get('githubAuth').load({userId: accessUserId, teamId}),
        dataLoader.get('latestTaskEstimates').load(taskId)
      ])
      if (estimates.length === 0) return estimates
      // TODO schedule this work to be done & pump in the updates via subcription
      if (!githubAuth) return estimates
      // fetch fresh estimates from GH
      const {accessToken} = githubAuth
      const {repoOwner, repoName} = GitHubRepoId.split(nameWithOwner)
      const githubRequest = getGitHubRequest(info, context, {accessToken})
      const [labelsData, labelsError] = await githubRequest<
        GetIssueLabelsQuery,
        GetIssueLabelsQueryVariables
      >(getIssueLabels, {
        first: 100,
        repoName,
        repoOwner,
        issueNumber
      })
      if (!labelsData) {
        if (labelsError && !(labelsError instanceof NestedRequestRefusedError)) {
          logError(labelsError, {userId: accessUserId})
        }
        return estimates
      }
      const labelNodes = labelsData.repository?.issue?.labels?.nodes
      if (!labelNodes) return estimates
      const ghIssueLabels = labelNodes.map((node) => node?.name).filter(isValid)
      if (ghIssueLabels.length === 0) return estimates
      await Promise.all(
        estimates.map(async (estimate) => {
          const {name: dimensionName} = estimate
          const previousLabelName = previousPushLabelName(estimate)
          if (previousLabelName && ghIssueLabels.includes(previousLabelName)) return
          // VERY EXPENSIVE. We do this only if we're darn sure we need to
          const taskIds = await dataLoader
            .get('taskIdsByTeamAndIntegration')
            .load({teamId, integration: {service: 'github', nameWithOwner}})
          if (taskIds.length === 0) return
          const similarEstimate = await selectTaskEstimate()
            .where('taskId', 'in', taskIds)
            .where('name', '=', dimensionName)
            .where('pushService', '=', 'github')
            .where('pushTargetId', 'in', ghIssueLabels)
            .limit(1)
            .executeTakeFirst()
          if (!similarEstimate) return
          dataLoader.get('latestTaskEstimates').clear(taskId)
          return getKysely()
            .insertInto('TaskEstimate')
            .values({
              changeSource: 'external',
              // keep the link to the discussion alive, if possible
              discussionId: estimate.discussionId,
              label: similarEstimate.label,
              name: estimate.name,
              meetingId: null,
              stageId: null,
              taskId,
              userId: accessUserId,
              ...estimatePushColumns(
                similarEstimate.pushTargetId
                  ? {service: 'github', target: 'label', targetId: similarEstimate.pushTargetId}
                  : null
              )
            })
            .execute()
        })
      )
    }
    return dataLoader.get('latestTaskEstimates').load(taskId)
  },

  editors: () => [],

  integration: async (source, _args, context, info) =>
    (await resolveTaskIntegration(source, context, info)) as
      | ResolversInterfaceTypes<ResolversTypes>['TaskIntegration']
      | null,

  integrationLink: (task, _args, context, info) => resolveTaskIntegrationLink(task, context, info),

  team: ({teamId}, _args, {dataLoader}) => {
    return dataLoader.get('teams').loadNonNull(teamId)
  },

  title: ({plaintextContent}) => {
    const firstBreak = plaintextContent.trim().indexOf('\n')
    const endIndex = firstBreak > -1 ? firstBreak : plaintextContent.length
    return plaintextContent.slice(0, endIndex)
  },

  user: ({userId}, _args, {dataLoader}) => {
    if (!userId) return null
    return dataLoader.get('users').loadNonNull(userId)
  },

  isHighlighted: async ({id: taskId}, {meetingId}, {dataLoader}) => {
    if (!meetingId) return false
    const highlightedTaskId = await dataLoader.get('meetingHighlightedTaskId').load(meetingId)
    return taskId === highlightedTaskId
  },

  meeting: async ({meetingId}, _args, {authToken, dataLoader}) => {
    if (!meetingId) return null
    const meeting = await dataLoader.get('newMeetings').load(meetingId)
    if (!meeting) return null
    const canRead = isSuperUser(authToken) || isTeamMember(authToken, meeting.teamId)
    return canRead ? meeting : null
  },

  discussion: ({discussionId}, _args, context) => loadReadableDiscussion(discussionId, context)
}

export default Task
