import JiraServerIssueId from '~/integrations/jiraServer/shared/JiraServerIssueId'
import {
  VOTE_FIELD_ALLOWED_TYPES,
  VOTE_FIELD_ID_BLACKLIST
} from '../../../integrations/jiraServer/jiraServerVoteFields'
import type {JiraServerIssue as JiraServerRestIssue} from '../../../integrations/jiraServer/loadJiraServerIssues'
import toJiraServerIssueUrl from '../../../integrations/jiraServer/toJiraServerIssueUrl'
import type {JiraServerIssueResolvers} from '../resolverTypes'

export type JiraServerIssueSource = JiraServerRestIssue & {
  userId: string
  teamId: string
  providerId: number
}

const JiraServerIssue: JiraServerIssueResolvers = {
  __isTypeOf: ({service}) => service === 'jiraServer',
  id: ({id, projectId, providerId}) => {
    return JiraServerIssueId.join(providerId, projectId, id)
  },

  url: ({issueKey, self}) => toJiraServerIssueUrl(self, issueKey),

  title: ({summary}) => summary,

  status: ({status}) => (status ? {name: status.name} : null),

  possibleEstimationFieldNames: async (
    {teamId, userId, providerId, issueType, projectId},
    _args,
    {dataLoader}
  ) => {
    const issueMeta = await dataLoader
      .get('jiraServerFieldTypes')
      .load({teamId, userId, projectId, issueType, providerId})
    if (!issueMeta) return []
    const fieldNames = issueMeta
      .filter(
        ({fieldId, operations, schema}) =>
          !VOTE_FIELD_ID_BLACKLIST.includes(fieldId) &&
          operations.includes('set') &&
          VOTE_FIELD_ALLOWED_TYPES.includes(schema.type)
      )
      .map(({name}) => name)
    return fieldNames
  }
}

export default JiraServerIssue
