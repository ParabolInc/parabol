import type {IssueLinkCtx} from '../platform/ServerIntegrationDefinition'
import resolveClickUpTaskIntegration from './resolveClickUpTaskIntegration'

const getClickUpIssueLink = async (ctx: IssueLinkCtx) => {
  const issue = await resolveClickUpTaskIntegration({...ctx, fieldsToFetch: ''})
  if (issue?.service !== 'clickup') return null
  const {customId, taskId, url, title} = issue
  return {identifier: customId ?? taskId, url, title}
}

export default getClickUpIssueLink
