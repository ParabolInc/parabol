export interface ThreadComment {
  readonly id: string
  readonly threadParentId: string | null | undefined
}

const getCommentThreadExcerpt = <T extends {readonly id: string}>(
  threadables: readonly T[],
  comment: ThreadComment,
  hasItemBefore: boolean
): T[] => {
  const rootId = comment.threadParentId || comment.id
  const rootIndex = threadables.findIndex(({id}) => id === rootId)
  if (rootIndex === -1) return []
  const root = threadables[rootIndex]!
  if (hasItemBefore && !comment.threadParentId && rootIndex > 0) {
    return [threadables[rootIndex - 1]!, root]
  }
  return [root]
}

export default getCommentThreadExcerpt
