import {Info} from '../../../ui/icons'
import NotificationPaneNote from '../pane/NotificationPaneNote'

interface Props {
  orgName: string
}

const SupportThreadSeeLine = ({orgName}: Props) => (
  <div role='note'>
    <NotificationPaneNote icon={Info}>
      {`Parabol Support can see your name and email, and ${orgName}'s name, plan and the people in this thread.`}
    </NotificationPaneNote>
  </div>
)

export default SupportThreadSeeLine
