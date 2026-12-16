import type {IssueLinkCtx} from '../platform/ServerIntegrationDefinition'
import resolveGitHubTaskIntegration from './resolveGitHubTaskIntegration'

interface GitHubIssueLinkData {
  repository: {
    issue: {
      number: number
      url: string
      title: string
      repository: {nameWithOwner: string}
    } | null
  } | null
}

const getGitHubIssueLink = async (ctx: IssueLinkCtx) => {
  const data: GitHubIssueLinkData | null = await resolveGitHubTaskIntegration({
    ...ctx,
    fieldsToFetch: 'number url title repository { nameWithOwner }'
  })
  const issue = data?.repository?.issue
  if (!issue) return null
  const {number, url, title, repository} = issue
  return {identifier: `${repository.nameWithOwner}#${number}`, url, title}
}

export default getGitHubIssueLink
