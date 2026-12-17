import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import {Menu} from '~/ui/icons'
import type {MobileDashTopBar_query$key} from '../__generated__/MobileDashTopBar_query.graphql'
import useFeatureLaunch from '../hooks/useFeatureLaunch'
import useIsNewActivityEnabled from '../hooks/useIsNewActivityEnabled'
import useIsNotificationsEnabled from '../hooks/useIsNotificationsEnabled'
import useSupportStartOrgs from '../hooks/useSupportStartOrgs'
import LaunchMenuGlow from './LaunchMenuGlow'
import OpenNotifsRedirect from './OpenNotifsRedirect'
import PlainButton from './PlainButton/PlainButton'
import TopBarHelp from './TopBarHelp'
import TopBarIcon from './TopBarIcon'
import TopBarNotifications from './TopBarNotifications'

interface Props {
  toggle: () => void
  queryRef: MobileDashTopBar_query$key | null
}

const MobileDashTopBar = (props: Props) => {
  const {toggle, queryRef} = props
  const data = useFragment(
    graphql`
      fragment MobileDashTopBar_query on Query {
        ...TopBarNotifications_query
        viewer {
          ...useIsNotificationsEnabled_viewer
          ...useIsNewActivityEnabled_viewer
          ...useSupportStartOrgs_viewer
          pageName
          lastMetAt
        }
      }
    `,
    queryRef
  )
  const viewer = data?.viewer
  const pageName = viewer?.pageName ?? 'Parabol'
  const [reportsLaunch] = useFeatureLaunch('reports', !!viewer?.lastMetAt)
  const isNotificationsEnabled = useIsNotificationsEnabled(viewer)
  // learned here because this bar is on every dashboard page, and layouts without the viewer need it
  useIsNewActivityEnabled(viewer)
  const startOrgs = useSupportStartOrgs(viewer)
  return (
    <div className='flex h-14 max-w-full bg-surface-topbar print:hidden'>
      <div className='flex min-w-0 flex-1 items-center text-fg-topbar'>
        <PlainButton
          onClick={toggle}
          aria-label={
            reportsLaunch === 'new'
              ? 'Toggle dashboard menu. New: Reports'
              : 'Toggle dashboard menu'
          }
          className='relative isolate pl-4 text-[24px] leading-4'
        >
          <LaunchMenuGlow status={reportsLaunch} className='-inset-y-1 -right-1 left-3' />
          <Menu />
        </PlainButton>
        <div className='overflow-hidden text-ellipsis whitespace-nowrap pl-4 text-[20px]'>
          {pageName}
        </div>
      </div>
      <div className='flex max-w-[560px] items-center justify-end pr-4 text-fg-topbar'>
        {/* Disable search in mobile for now
            <TopBarIcon icon={'search'} ariaLabel={'Search'} /> */}
        <TopBarHelp isMessageParabolShown={isNotificationsEnabled && startOrgs.length > 0} />
        {!isNotificationsEnabled &&
          (data ? (
            <TopBarNotifications queryRef={data} />
          ) : (
            <TopBarIcon inert icon='notifications' ariaLabel='Notifications' />
          ))}
        {isNotificationsEnabled && viewer && <OpenNotifsRedirect />}
      </div>
    </div>
  )
}

export default MobileDashTopBar
