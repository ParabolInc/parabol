import {useNavigate} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {DashTopBar_query$key} from '~/__generated__/DashTopBar_query.graphql'
import useFeatureLaunch from '~/hooks/useFeatureLaunch'
import useIsNewActivityEnabled from '~/hooks/useIsNewActivityEnabled'
import useIsNotificationsEnabled from '~/hooks/useIsNotificationsEnabled'
import useSupportStartOrgs from '~/hooks/useSupportStartOrgs'
import {Menu} from '~/ui/icons'
import parabolLogo from '../styles/theme/images/brand/lockup_color_mark_white_type.svg'
import LaunchMenuGlow from './LaunchMenuGlow'
import OpenNotifsRedirect from './OpenNotifsRedirect'
import PinnedSnackbarNotifications from './PinnedSnackbarNotifications'
import PlainButton from './PlainButton/PlainButton'
import TopBarAvatar from './TopBarAvatar'
import TopBarHelp from './TopBarHelp'
import TopBarIcon from './TopBarIcon'
import TopBarNotifications from './TopBarNotifications'
import TopBarSearch from './TopBarSearch'

interface Props {
  toggle: () => void
  isSidebarOpen: boolean
  queryRef: DashTopBar_query$key | null
}

const DashTopBar = (props: Props) => {
  const {toggle, isSidebarOpen, queryRef} = props
  const data = useFragment(
    graphql`
      fragment DashTopBar_query on Query {
        ...TopBarNotifications_query
        ...PinnedSnackbarNotifications_query
        viewer {
          ...TopBarAvatar_viewer
          ...TopBarSearch_viewer
          ...useIsNotificationsEnabled_viewer
          ...useIsNewActivityEnabled_viewer
          ...useSupportStartOrgs_viewer
          picture
          lastMetAt
        }
      }
    `,
    queryRef
  )
  const [reportsLaunch] = useFeatureLaunch('reports', !!data?.viewer?.lastMetAt)
  const isNotificationsEnabled = useIsNotificationsEnabled(data?.viewer)
  // learned here because this bar is on every dashboard page, and layouts without the viewer need it
  useIsNewActivityEnabled(data?.viewer)
  const startOrgs = useSupportStartOrgs(data?.viewer)
  const menuLaunch = isSidebarOpen ? 'off' : reportsLaunch
  const navigate = useNavigate()
  const gotoHome = () => {
    navigate({to: '/meetings'})
  }
  return (
    <div className='flex h-14 w-full justify-between bg-surface-topbar dashboard-widest:pr-64 print:hidden'>
      <div className='flex w-64 shrink-0 items-center text-fg-topbar'>
        <PlainButton
          onClick={toggle}
          aria-label={
            menuLaunch === 'new' ? 'Toggle dashboard menu. New: Reports' : 'Toggle dashboard menu'
          }
          className='relative isolate m-3 rounded-md p-1 text-[24px] leading-4 focus:shadow-[0_0_0_2px_var(--color-sky-400)]'
        >
          <LaunchMenuGlow status={menuLaunch} />
          <Menu />
        </PlainButton>
        <button
          type='button'
          onClick={gotoHome}
          className='-ml-2 my-2 mr-0 cursor-pointer rounded border-none bg-transparent px-2 pt-2 pb-1 focus:shadow-[0_0_0_2px_var(--color-sky-400)] focus:outline-none'
        >
          <img crossOrigin='' src={parabolLogo} alt='Parabol logo' />
        </button>
      </div>
      <div className='dashboard-widest:mx-auto flex h-14 w-full dashboard-widest:max-w-[1360px] flex-1 items-center justify-between'>
        <TopBarSearch viewer={data?.viewer ?? null} />
        <div className='flex max-w-[560px] items-center justify-end pr-4 text-fg-topbar'>
          <TopBarHelp isMessageParabolShown={isNotificationsEnabled && startOrgs.length > 0} />
          {!isNotificationsEnabled &&
            (data ? (
              <TopBarNotifications queryRef={data} />
            ) : (
              <TopBarIcon inert icon='notifications' ariaLabel='Notifications' />
            ))}
          {isNotificationsEnabled && data?.viewer && <OpenNotifsRedirect />}
          {data && <PinnedSnackbarNotifications queryRef={data} />}
          <TopBarAvatar viewer={data?.viewer ?? null} />
        </div>
      </div>
    </div>
  )
}

export default DashTopBar
