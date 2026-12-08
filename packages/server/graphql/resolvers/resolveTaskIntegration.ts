import type {GraphQLResolveInfo} from 'graphql'
import {getServerIntegration} from '../../integrations/platform/registry'
import type {Task} from '../../postgres/types'
import {getUserId} from '../../utils/authorization'
import type {InternalContext} from '../graphql'

const getIssueReader = (task: Task, context: InternalContext, info: GraphQLResolveInfo) => {
  const {integration, teamId} = task
  if (!integration) return null
  const {dataLoader, authToken} = context
  const {issueRead} = getServerIntegration(integration.service).capabilities
  const ctx = {
    dataLoader,
    teamId,
    userId: integration.accessUserId,
    context,
    info,
    task,
    viewerId: getUserId(authToken)
  }
  return {service: integration.service, issueRead, ctx}
}

export const resolveTaskIntegration = async (
  task: Task,
  context: InternalContext,
  info: GraphQLResolveInfo,
  fieldsToFetch = '...info'
) => {
  const reader = getIssueReader(task, context, info)
  if (!reader) return null
  const {issueRead, ctx} = reader
  return issueRead.getIssue({...ctx, fieldsToFetch})
}

export const resolveTaskIntegrationLink = async (
  task: Task,
  context: InternalContext,
  info: GraphQLResolveInfo
) => {
  const reader = getIssueReader(task, context, info)
  if (!reader) return null
  const {service, issueRead, ctx} = reader
  const link = await issueRead.getIssueLink(ctx)
  return link ? {service, ...link} : null
}
