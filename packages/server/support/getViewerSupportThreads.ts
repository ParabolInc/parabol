import type {DataLoaderWorker} from '../graphql/graphql'
import type {SupportThread, SupportThreadMember} from '../postgres/types'
import getSupportThreadMember from './getSupportThreadMember'

export default async function getViewerSupportThreads(
  viewerId: string,
  dataLoader: DataLoaderWorker
): Promise<{thread: SupportThread; member: SupportThreadMember}[]> {
  const threads = await dataLoader.get('supportThreadsByUserId').load(viewerId)
  const customerMembers = await Promise.all(
    threads.map(({id}) => getSupportThreadMember(id, viewerId, null, dataLoader))
  )
  return threads.flatMap((thread, threadIndex) => {
    const member = customerMembers[threadIndex]
    return member ? [{thread, member}] : []
  })
}
