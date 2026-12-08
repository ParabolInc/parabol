import type {IssueLinkCtx} from '../platform/ServerIntegrationDefinition'
import resolveAzureDevOpsTaskIntegration from './resolveAzureDevOpsTaskIntegration'

const getAzureDevOpsIssueLink = async (ctx: IssueLinkCtx) => {
  const issue = await resolveAzureDevOpsTaskIntegration({...ctx, fieldsToFetch: ''})
  if (issue?.service !== 'azureDevOps') return null
  const {id, url, title} = issue
  return {identifier: id, url, title}
}

export default getAzureDevOpsIssueLink
