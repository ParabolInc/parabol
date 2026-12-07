import getCommentThreadExcerpt, {type ThreadComment} from './getCommentThreadExcerpt'

interface SortedThreadable {
  readonly id: string
  readonly threadSortOrder?: number | null
  readonly replies?: ReadonlyArray<{readonly threadSortOrder?: number | null}> | null
}

const getHighestSortOrder = (items: ReadonlyArray<{readonly threadSortOrder?: number | null}>) =>
  Math.max(0, ...items.map(({threadSortOrder}) => threadSortOrder ?? 0))

const getMaxThreadSortOrder = (
  threadables: readonly SortedThreadable[],
  replyTarget: ThreadComment | null
) => {
  if (!replyTarget) return getHighestSortOrder(threadables)
  const [rootRow] = getCommentThreadExcerpt(threadables, replyTarget, false)
  return getHighestSortOrder(rootRow?.replies ?? [])
}

export default getMaxThreadSortOrder
