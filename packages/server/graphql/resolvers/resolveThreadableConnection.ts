import type {Comment, Poll, Task} from '../../postgres/types'
import {CipherId} from '../../utils/CipherId'
import type {DataLoaderWorker} from './../graphql'
import type {ThreadableSource} from '../public/types/Threadable'

const isPoll = (threadable: ThreadableSource): threadable is ThreadableSource & Poll =>
  'allowMultiple' in threadable

const getThreadableKey = (threadable: ThreadableSource) =>
  isPoll(threadable) ? CipherId.toClient(threadable.id, 'poll') : String(threadable.id)

const isThreadableActive = (threadable: ThreadableSource) => {
  if (isPoll(threadable)) return threadable.deletedAt === null
  return !!((threadable as Task).status || (threadable as Comment).isActive)
}

const resolveThreadableConnection = async (
  discussionId: string,
  {dataLoader}: {dataLoader: DataLoaderWorker}
) => {
  const [comments, tasks, polls] = await Promise.all([
    dataLoader.get('commentsByDiscussionId').load(discussionId),
    dataLoader.get('tasksByDiscussionId').load(discussionId),
    dataLoader.get('pollsByDiscussionId').load(discussionId)
  ])
  const titledPolls = polls.filter(({title}) => title !== null)
  const threadables = [...comments, ...tasks, ...titledPolls] as ThreadableSource[]
  const threadablesByParentId = {} as {
    [parentId: string]: ThreadableSource[]
  }

  const rootThreadables = [] as ThreadableSource[]
  const filteredThreadables = [] as ThreadableSource[]

  threadables.forEach((threadable) => {
    const {threadParentId} = threadable
    if (!threadParentId) {
      rootThreadables.push(threadable)
    } else if (isThreadableActive(threadable)) {
      threadablesByParentId[threadParentId] = threadablesByParentId[threadParentId] || []
      threadablesByParentId[threadParentId]!.push(threadable)
    }
  })

  rootThreadables.sort((a, b) => (a.threadSortOrder < b.threadSortOrder ? -1 : 1))
  rootThreadables.forEach((threadable) => {
    const replies = threadablesByParentId[getThreadableKey(threadable)]
    if (!isThreadableActive(threadable) && !replies) return
    filteredThreadables.push(threadable)
    if (replies) {
      replies.sort((a, b) => (a.threadSortOrder < b.threadSortOrder ? -1 : 1))
      threadable.replies = replies
    } else {
      threadable.replies = []
    }
  })

  const edges = filteredThreadables.map((node) => ({
    cursor: node.createdAt.toISOString(),
    node
  }))

  const lastEdge = edges[edges.length - 1]
  return {
    edges,
    pageInfo: {
      endCursor: lastEdge?.cursor,
      hasNextPage: false,
      hasPreviousPage: false
    }
  }
}

export default resolveThreadableConnection
