import {useNavigate} from '@tanstack/react-router'
import type {PreloadedQuery} from 'react-relay'
import type {DashboardQuery} from '~/__generated__/DashboardQuery.graphql'
import {Menu} from '~/ui/icons'
import parabolLogo from '../styles/theme/images/brand/lockup_color_mark_white_type.svg'
import DashboardQueryData from './DashboardQueryData'
import DashMenuButtonLabel from './DashMenuButtonLabel'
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
  queryRef: PreloadedQuery<DashboardQuery>
}

const DashTopBar = (props: Props) => {
  const {toggle, isSidebarOpen, queryRef} = props
  const navigate = useNavigate()
  const gotoHome = () => {
    navigate({to: '/meetings'})
  }
  return (
    <div className='flex h-14 w-full justify-between bg-surface-topbar dashboard-widest:pr-64 print:hidden'>
      <div className='flex w-64 shrink-0 items-center text-fg-topbar'>
        <PlainButton
          onClick={toggle}
          className='relative isolate m-3 rounded-md p-1 text-[24px] leading-4 focus:shadow-[0_0_0_2px_var(--color-sky-400)]'
        >
          <DashboardQueryData queryRef={queryRef} fallback={<DashMenuButtonLabel hasMet={false} />}>
            {({viewer}) => (
              <DashMenuButtonLabel hasMet={!!viewer.lastMetAt} isLaunchHidden={isSidebarOpen} />
            )}
          </DashboardQueryData>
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
        <DashboardQueryData
          queryRef={queryRef}
          fallback={
            <div inert className='contents'>
              <TopBarSearch viewer={null} />
            </div>
          }
        >
          {({viewer}) => <TopBarSearch viewer={viewer} />}
        </DashboardQueryData>
        <div className='flex max-w-[560px] items-center justify-end pr-4 text-fg-topbar'>
          <TopBarHelp />
          <DashboardQueryData
            queryRef={queryRef}
            fallback={
              <div inert className='contents'>
                <TopBarIcon icon='notifications' ariaLabel='Notifications' />
                <div className='ml-2 p-1'>
                  <div className='h-10 w-10 rounded-full bg-search-bg' />
                </div>
              </div>
            }
          >
            {(data) => (
              <>
                <TopBarNotifications queryRef={data} />
                <PinnedSnackbarNotifications queryRef={data} />
                <TopBarAvatar viewer={data.viewer} />
              </>
            )}
          </DashboardQueryData>
        </div>
      </div>
    </div>
  )
}

export default DashTopBar
