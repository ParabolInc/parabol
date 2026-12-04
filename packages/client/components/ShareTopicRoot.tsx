import {Suspense} from 'react'
import ShareTopicModal from '~/components/ShareTopicModal'
import shareTopicModalQuery, {
  type ShareTopicModalQuery
} from '../__generated__/ShareTopicModalQuery.graphql'
import useQueryLoaderNow from '../hooks/useQueryLoaderNow'

interface Props {
  isOpen: boolean
  onClose: () => void
  stageId: string
  meetingId: string
}

const ShareTopicRoot = (props: Props) => {
  const {isOpen, stageId, meetingId, onClose} = props

  const queryRef = useQueryLoaderNow<ShareTopicModalQuery>(
    shareTopicModalQuery,
    {meetingId},
    'network-only'
  )

  return (
    <Suspense fallback={null}>
      {queryRef && (
        <ShareTopicModal
          stageId={stageId}
          meetingId={meetingId}
          isOpen={isOpen}
          onClose={onClose}
          queryRef={queryRef}
        />
      )}
    </Suspense>
  )
}

export default ShareTopicRoot
