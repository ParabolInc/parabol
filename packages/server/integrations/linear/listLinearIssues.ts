import {Logger} from '../../utils/Logger'
import logError from '../../utils/logError'
import {
  type InspirationIssue,
  type IssuePage,
  MAX_ISSUE_COMMENTS
} from '../platform/InspirationIssue'
import type {GqlIntegrationCtx} from '../platform/ServerIntegrationDefinition'
import {NestedRequestRefusedError} from '../platform/toNestedRequestError'
import LinearServerManager from './LinearServerManager'

// Re-runs the Linear search the user saw in the Your Work drawer, server-side, fetching the full
// description + recent comments for each issue so the AI has enough context to draft a response.
// The client serializes its IssueFilter as JSON into searchQuery; we parse it back and re-run the
// same query. Returns the normalized issues, or [] if there's nothing.
const listLinearIssues = async (
  ctx: GqlIntegrationCtx,
  searchQuery: string,
  {before, first}: IssuePage
): Promise<InspirationIssue[]> => {
  const {context, dataLoader, info, teamId, userId} = ctx
  const auth = await dataLoader.get('freshAuth').load({service: 'linear', teamId, userId})
  if (!auth?.accessToken) return []

  let filter: Record<string, unknown> | undefined
  try {
    filter = searchQuery ? JSON.parse(searchQuery) : undefined
  } catch {
    Logger.error('listLinearIssues: could not parse searchQuery as a Linear filter')
    return []
  }
  const beforeFilter = before && {updatedAt: {lte: before.toISOString()}}

  const manager = new LinearServerManager(auth, context, info)
  const [data, error] = await manager.getIssues({
    filter: beforeFilter ? (filter ? {and: [filter, beforeFilter]} : beforeFilter) : filter,
    first,
    commentLast: MAX_ISSUE_COMMENTS
  })
  if (error) {
    if (!(error instanceof NestedRequestRefusedError)) logError(error, {userId})
    return []
  }

  const nodes = data?.issues.nodes ?? []
  const items = nodes.map((issue): InspirationIssue => {
    // completed / canceled workflow states are terminal; everything else is still in progress.
    const stateType = issue.state?.type
    const status =
      stateType === 'completed' ? 'complete' : stateType === 'canceled' ? 'canceled' : 'in progress'
    const subtitle =
      [issue.team?.displayName, issue.project?.name].filter(Boolean).join(' / ') || undefined
    const comments = (issue.comments.nodes ?? []).map((comment) => ({
      author: comment.user?.displayName ?? 'unknown',
      body: comment.body ?? ''
    }))
    return {
      kind: 'Issue',
      title: issue.title,
      reference: issue.identifier,
      subtitle,
      status,
      url: issue.url,
      updatedAt: new Date(issue.updatedAt),
      description: issue.description,
      comments,
      isOwnWork: !!(issue.creator?.isMe || issue.assignee?.isMe),
      isClosed: stateType === 'completed' || stateType === 'canceled',
      commentCount: comments.length
    }
  })

  return items
}

export default listLinearIssues
