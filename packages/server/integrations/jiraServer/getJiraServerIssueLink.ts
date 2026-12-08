import type {IssueLinkCtx} from '../platform/ServerIntegrationDefinition'
import resolveJiraServerTaskIntegration from './resolveJiraServerTaskIntegration'
import toJiraServerIssueUrl from './toJiraServerIssueUrl'

const getJiraServerIssueLink = async (ctx: IssueLinkCtx) => {
  const issue = await resolveJiraServerTaskIntegration({...ctx, fieldsToFetch: ''})
  if (issue?.service !== 'jiraServer') return null
  const {issueKey, self, summary} = issue
  return {identifier: issueKey, url: toJiraServerIssueUrl(self, issueKey), title: summary}
}

export default getJiraServerIssueLink
