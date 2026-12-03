import type {PreloadedQuery} from 'react-relay'
import {Menu} from '~/ui/icons'
import type {DashboardQuery} from '../__generated__/DashboardQuery.graphql'
import DashboardQueryData from './DashboardQueryData'
import DashMenuButtonLabel from './DashMenuButtonLabel'
import PlainButton from './PlainButton/PlainButton'
import TopBarHelp from './TopBarHelp'
import TopBarIcon from './TopBarIcon'
import TopBarNotifications from './TopBarNotifications'

interface Props {
  toggle: () => void
  queryRef: PreloadedQuery<DashboardQuery>
}

const MobileDashTopBar = (props: Props) => {
  const {toggle, queryRef} = props
  return (
    <div className='flex h-14 max-w-full bg-surface-topbar print:hidden'>
      <div className='flex min-w-0 flex-1 items-center text-fg-topbar'>
        <PlainButton onClick={toggle} className='relative isolate pl-4 text-[24px] leading-4'>
          <DashboardQueryData queryRef={queryRef} fallback={<DashMenuButtonLabel hasMet={false} />}>
            {({viewer}) => (
              <DashMenuButtonLabel
                hasMet={!!viewer.lastMetAt}
                glowClassName='-inset-y-1 -right-1 left-3'
              />
            )}
          </DashboardQueryData>
          <Menu />
        </PlainButton>
        <div className='overflow-hidden text-ellipsis whitespace-nowrap pl-4 text-[20px]'>
          <DashboardQueryData queryRef={queryRef} fallback='Parabol'>
            {({viewer}) => viewer.pageName ?? 'Parabol'}
          </DashboardQueryData>
        </div>
      </div>
      <div className='flex max-w-[560px] items-center justify-end pr-4 text-fg-topbar'>
        {/* Disable search in mobile for now
            <TopBarIcon icon={'search'} ariaLabel={'Search'} /> */}
        <TopBarHelp />
        <DashboardQueryData
          queryRef={queryRef}
          fallback={
            <div inert className='contents'>
              <TopBarIcon icon='notifications' ariaLabel='Notifications' />
            </div>
          }
        >
          {(data) => <TopBarNotifications queryRef={data} />}
        </DashboardQueryData>
      </div>
    </div>
  )
}

export default MobileDashTopBar
