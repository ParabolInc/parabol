import type {IssueLinkCtx} from '../platform/ServerIntegrationDefinition'
import getJiraIssueUrl from './getJiraIssueUrl'
import resolveJiraTaskIntegration from './resolveJiraTaskIntegration'

const getJiraIssueLink = async (ctx: IssueLinkCtx) => {
  const issue = await resolveJiraTaskIntegration({...ctx, fieldsToFetch: ''})
  if (!issue) return null
  const url = await getJiraIssueUrl(ctx.dataLoader, issue)
  return {identifier: issue.issueKey, url, title: issue.summary}
}

export default getJiraIssueLink
