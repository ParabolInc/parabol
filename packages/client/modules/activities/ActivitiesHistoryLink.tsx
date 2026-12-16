import {Link} from '@tanstack/react-router'
import type {useIsNotificationsEnabled_viewer$key} from '../../__generated__/useIsNotificationsEnabled_viewer.graphql'
import useIsNotificationsEnabled from '../../hooks/useIsNotificationsEnabled'

interface Props {
  viewerRef: useIsNotificationsEnabled_viewer$key
}

const historyLinkClassName = 'font-semibold text-accent-strong underline'

const ActivitiesHistoryLink = ({viewerRef}: Props) => {
  const isNotificationsEnabled = useIsNotificationsEnabled(viewerRef)
  return (
    <p className='m-0 px-5 pt-1 text-fg-muted text-sm leading-5'>
      {'Looking for a past meeting? It is in '}
      {isNotificationsEnabled ? (
        <Link to='/notifications/history' className={historyLinkClassName}>
          History
        </Link>
      ) : (
        <Link to='/me' className={historyLinkClassName}>
          History
        </Link>
      )}
      {'.'}
    </p>
  )
}

export default ActivitiesHistoryLink
