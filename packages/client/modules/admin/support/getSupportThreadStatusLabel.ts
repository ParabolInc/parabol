import type {SupportThreadStatusEnum} from '../../../__generated__/SupportInboxRow_thread.graphql'

type SupportThreadStatusLabel = 'Waiting on us' | 'Open' | 'Resolved'

const getSupportThreadStatusLabel = (thread: {
  status: SupportThreadStatusEnum
  lastMessage: {author: {isStaff: boolean} | null | undefined} | null | undefined
}): SupportThreadStatusLabel => {
  const {status, lastMessage} = thread
  if (status === 'resolved') return 'Resolved'
  if (lastMessage && !lastMessage.author?.isStaff) return 'Waiting on us'
  return 'Open'
}

export default getSupportThreadStatusLabel
