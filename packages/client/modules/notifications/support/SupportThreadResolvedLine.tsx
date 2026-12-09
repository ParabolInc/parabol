import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {SupportThreadResolvedLine_thread$key} from '../../../__generated__/SupportThreadResolvedLine_thread.graphql'
import {CheckCircle} from '../../../ui/icons'
import DELETED_USER_NAME from '../../support/DELETED_USER_NAME'
import formatSupportDate from '../../support/formatSupportDate'

interface Props {
  thread: SupportThreadResolvedLine_thread$key
  viewerId: string
}

const SupportThreadResolvedLine = ({thread: threadRef, viewerId}: Props) => {
  const thread = useFragment(
    graphql`
      fragment SupportThreadResolvedLine_thread on SupportThread {
        resolvedAt
        resolvedBy {
          userId
          name
        }
      }
    `,
    threadRef
  )
  const {resolvedAt, resolvedBy} = thread
  if (!resolvedAt) return null
  const resolverName =
    resolvedBy?.userId === viewerId ? 'You' : (resolvedBy?.name ?? DELETED_USER_NAME)
  return (
    <p className='mx-0 my-2 flex items-center gap-1.5 self-center text-fg-secondary text-xs'>
      <CheckCircle className='text-sm' />
      {`${resolverName} marked this resolved · ${formatSupportDate(new Date(resolvedAt), new Date(Date.now()))}`}
    </p>
  )
}

export default SupportThreadResolvedLine
