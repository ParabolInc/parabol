import type {ResolversParentTypes, ThreadableResolvers} from '../resolverTypes'

export type ThreadableSource = (
  | ResolversParentTypes['Task']
  | ResolversParentTypes['Comment']
  | ResolversParentTypes['Poll']
) & {
  threadParentId: string
  threadSortOrder: number
  replies?: ThreadableSource[]
}

const Threadable: ThreadableResolvers = {
  __resolveType: (type) => {
    if ('status' in type) return 'Task'
    if ('allowMultiple' in type) return 'Poll'
    return 'Comment'
  },
  createdByUser: (threadable, _args, {dataLoader}) => {
    const createdBy = 'createdById' in threadable ? threadable.createdById : threadable.createdBy
    return createdBy ? dataLoader.get('users').loadNonNull(createdBy) : null
  },
  replies: ({replies}) => replies || [],
  // Can remove after Comment is in PG
  threadSortOrder: ({threadSortOrder}) => {
    return isNaN(threadSortOrder) ? 0 : Math.trunc(threadSortOrder)
  }
}

export default Threadable
