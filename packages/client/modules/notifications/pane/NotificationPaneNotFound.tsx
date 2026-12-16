import DetailPaneMessage from '../../../components/DetailPaneMessage'
import {cn} from '../../../ui/cn'
import useFocusOnNarrowMount from '../useFocusOnNarrowMount'
import centredPaneMessageClassName from './centredPaneMessageClassName'

interface Props {
  message?: string
}

const NotificationPaneNotFound = ({message = 'That notification was not found.'}: Props) => {
  const messageRef = useFocusOnNarrowMount<HTMLDivElement>()
  return (
    <div ref={messageRef} tabIndex={-1} className={cn(centredPaneMessageClassName, 'outline-none')}>
      <DetailPaneMessage message={message} />
    </div>
  )
}

export default NotificationPaneNotFound
