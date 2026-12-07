import type {RefObject} from 'react'
import DetailPaneMessage from '../../../components/DetailPaneMessage'
import {cn} from '../../../ui/cn'
import centredPaneMessageClassName from './centredPaneMessageClassName'

interface Props {
  message?: string
  focusRef?: RefObject<HTMLDivElement | null>
}

const NotificationPaneNotFound = ({
  message = 'That notification was not found.',
  focusRef
}: Props) => (
  <div
    ref={focusRef}
    tabIndex={focusRef ? -1 : undefined}
    className={cn(centredPaneMessageClassName, focusRef && 'outline-none')}
  >
    <DetailPaneMessage message={message} />
  </div>
)

export default NotificationPaneNotFound
