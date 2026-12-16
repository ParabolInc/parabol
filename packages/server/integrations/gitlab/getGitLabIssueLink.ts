import type {IssueLinkCtx} from '../platform/ServerIntegrationDefinition'
import resolveGitLabTaskIntegration from './resolveGitLabTaskIntegration'

interface GitLabIssueLinkData {
  issue: {reference: string; webUrl: string; title: string} | null
}

const getGitLabIssueLink = async (ctx: IssueLinkCtx) => {
  const data: GitLabIssueLinkData | null = await resolveGitLabTaskIntegration({
    ...ctx,
    fieldsToFetch: 'reference(full: true) webUrl title'
  })
  const issue = data?.issue
  if (!issue) return null
  const {reference, webUrl, title} = issue
  return {identifier: reference, url: webUrl, title}
}

export default getGitLabIssueLink
