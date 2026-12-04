import DetailPaneMessage from '../../../components/DetailPaneMessage'
import centredPaneMessageClassName from './centredPaneMessageClassName'

const NotificationPaneNotFound = () => (
  <div className={centredPaneMessageClassName}>
    <DetailPaneMessage message='That notification was not found.' />
  </div>
)

export default NotificationPaneNotFound
