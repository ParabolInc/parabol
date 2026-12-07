import DetailPaneMessage from '../../../components/DetailPaneMessage'
import centredPaneMessageClassName from './centredPaneMessageClassName'

interface Props {
  message?: string
}

const NotificationPaneNotFound = ({message = 'That notification was not found.'}: Props) => (
  <div className={centredPaneMessageClassName}>
    <DetailPaneMessage message={message} />
  </div>
)

export default NotificationPaneNotFound
