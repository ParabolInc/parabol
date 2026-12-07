import type {DataLoaderWorker} from '../graphql/graphql'
import type {SubOptions} from '../utils/publish'
import publishSupportThreadEvent from './publishSupportThreadEvent'
import type {SupportTypingChange} from './setSupportTypingState'

export default async function publishSupportTypingChange(
  threadId: number,
  {isReplyChanged, isNoteChanged}: SupportTypingChange,
  dataLoader: DataLoaderWorker,
  subOptions: SubOptions
): Promise<void> {
  if (!isReplyChanged && !isNoteChanged) return
  await publishSupportThreadEvent(
    'SetSupportTypingPayload',
    {threadId},
    {isStaffOnly: !isReplyChanged, dataLoader, subOptions}
  )
}
