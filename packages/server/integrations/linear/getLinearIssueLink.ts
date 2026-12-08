import type {IssueLinkCtx} from '../platform/ServerIntegrationDefinition'
import resolveLinearTaskIntegration from './resolveLinearTaskIntegration'

interface LinearIssueLinkData {
  issue: {identifier: string; url: string; title: string} | null
}

const getLinearIssueLink = async (ctx: IssueLinkCtx) => {
  const data: LinearIssueLinkData | null = await resolveLinearTaskIntegration({
    ...ctx,
    fieldsToFetch: 'identifier url title'
  })
  const issue = data?.issue
  if (!issue) return null
  const {identifier, url, title} = issue
  return {identifier, url, title}
}

export default getLinearIssueLink
