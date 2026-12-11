import {Link} from '@tanstack/react-router'
import accentTextLinkClassName from '../../../../ui/accentTextLinkClassName'

const NotificationSettingsLink = () => (
  <p className='m-0 text-fg-secondary text-sm leading-5'>
    You choose what this team sends you, and where, in your own settings.{' '}
    <Link to='/me/notifications' className={accentTextLinkClassName}>
      Notification settings
    </Link>
  </p>
)

export default NotificationSettingsLink
