import {useMatchRoute} from '@tanstack/react-router'
import type {PreloadedQuery} from 'react-relay'
import {
  Add as AddIcon,
  AppRegistration as AppRegistrationIcon,
  ArrowBack as ArrowBackIcon,
  CreditScore as CreditScoreIcon,
  Forum as ForumIcon,
  Group as GroupIcon,
  Groups as GroupsIcon,
  Key as KeyIcon,
  PlaylistAddCheck as PlaylistAddCheckIcon,
  PollOutlined as PollOutlinedIcon,
  Timeline as TimelineIcon,
  Work as WorkIcon
} from '~/ui/icons'
import type {DashboardQuery} from '../../__generated__/DashboardQuery.graphql'
import {SearchDialog} from '../../modules/search/SearchDialog'
import {cn} from '../../ui/cn'
import {
  AUTHENTICATION_PAGE,
  BILLING_PAGE,
  MEMBERS_PAGE,
  ORG_INTEGRATIONS_PAGE,
  ORG_SETTINGS_PAGE,
  TEAMS_PAGE
} from '../../utils/constants'
import {markFeatureLaunchSeen} from '../../utils/featureLaunches'
import DashboardQueryData from '../DashboardQueryData'
import DashNavList from '../DashNavList/DashNavList'
import SideBarStartMeetingButton from '../SideBarStartMeetingButton'
import LeftDashNavItem from './LeftDashNavItem'
import MeetingsNavLabel from './MeetingsNavLabel'
import ReportsLaunchNavGlow from './ReportsLaunchNavGlow'

const navClassName = (isOpen: boolean) =>
  cn(
    // 70px is total height of 'Add meeting' block
    'h-[calc(100%-70px)] select-none transition-all duration-300 ease-[ease]',
    isOpen ? 'w-64' : '-translate-x-64 w-[70px]'
  )

interface Props {
  isOpen: boolean
  queryRef: PreloadedQuery<DashboardQuery>
}

const DashSidebar = (props: Props) => {
  const {isOpen, queryRef} = props
  const matchRoute = useMatchRoute()
  const match = matchRoute({to: '/me/organizations/$orgId', fuzzy: true})

  if (match) {
    const {orgId} = match
    return (
      <div className='flex flex-col bg-surface-app print:hidden'>
        <SideBarStartMeetingButton isOpen={isOpen} />
        <nav className={navClassName(isOpen)}>
          <div className='flex h-full w-64 flex-col p-0'>
            <div className='px-3'>
              <div className='pr-2'>
                <LeftDashNavItem
                  Icon={ArrowBackIcon}
                  href={'/me/organizations'}
                  label={'Organizations'}
                  exact
                />
                <div className='mt-4 mb-1 flex min-h-[32px] items-center'>
                  <span className='flex-1 pl-3 font-semibold text-base text-fg-nav leading-6'>
                    <DashboardQueryData queryRef={queryRef}>
                      {({viewer}) => viewer.organizations.find((org) => org.id === orgId)?.name}
                    </DashboardQueryData>
                  </span>
                </div>
                <LeftDashNavItem
                  Icon={CreditScoreIcon}
                  href={`/me/organizations/${orgId}/${BILLING_PAGE}`}
                  label={'Plans & Billing'}
                />
                <LeftDashNavItem
                  Icon={GroupsIcon}
                  href={`/me/organizations/${orgId}/${TEAMS_PAGE}`}
                  label={'Teams'}
                />
                <LeftDashNavItem
                  Icon={GroupIcon}
                  href={`/me/organizations/${orgId}/${MEMBERS_PAGE}`}
                  label={'Members'}
                />
                <LeftDashNavItem
                  Icon={WorkIcon}
                  href={`/me/organizations/${orgId}/${ORG_SETTINGS_PAGE}`}
                  label={'Organization Settings'}
                />
                <LeftDashNavItem
                  Icon={AppRegistrationIcon}
                  href={`/me/organizations/${orgId}/${ORG_INTEGRATIONS_PAGE}`}
                  label={'Integration Settings'}
                />
                <LeftDashNavItem
                  Icon={KeyIcon}
                  href={`/me/organizations/${orgId}/${AUTHENTICATION_PAGE}`}
                  label={'Authentication'}
                />
              </div>
            </div>
          </div>
        </nav>
      </div>
    )
  }

  return (
    <div className='flex flex-col bg-surface-app print:hidden'>
      <SideBarStartMeetingButton isOpen={isOpen} />
      <nav className={navClassName(isOpen)}>
        <div className='flex h-full w-64 flex-col p-0'>
          <div className='px-3'>
            <LeftDashNavItem
              Icon={ForumIcon}
              href={'/meetings'}
              label={
                <DashboardQueryData
                  queryRef={queryRef}
                  fallback={<MeetingsNavLabel viewerRef={null} />}
                >
                  {({viewer}) => <MeetingsNavLabel viewerRef={viewer} />}
                </DashboardQueryData>
              }
            />
            <SearchDialog />
            <LeftDashNavItem Icon={TimelineIcon} href={'/me'} label={'History'} exact />
            <LeftDashNavItem Icon={PlaylistAddCheckIcon} href={'/me/tasks'} label={'Tasks'} />
            <LeftDashNavItem
              onClick={() => markFeatureLaunchSeen('reports')}
              Icon={PollOutlinedIcon}
              href={'/reports'}
              label={'Reports'}
              decoration={
                <DashboardQueryData queryRef={queryRef}>
                  {({viewer}) => <ReportsLaunchNavGlow hasMet={!!viewer.lastMetAt} />}
                </DashboardQueryData>
              }
            />
            <LeftDashNavItem Icon={AddIcon} href={'/newteam'} label={'Add a Team'} />
          </div>
          <div className='overflow-y-auto'>
            <DashboardQueryData queryRef={queryRef}>
              {({viewer}) => <DashNavList viewerRef={viewer} />}
            </DashboardQueryData>
          </div>
        </div>
      </nav>
    </div>
  )
}

export default DashSidebar
