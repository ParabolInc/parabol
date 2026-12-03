import {useMatchRoute} from '@tanstack/react-router'
import type {PreloadedQuery} from 'react-relay'
import {
  AccountBox as AccountBoxIcon,
  Add as AddIcon,
  AppRegistration as AppRegistrationIcon,
  ArrowBack as ArrowBackIcon,
  CreditScore as CreditScoreIcon,
  ExitToApp as ExitToAppIcon,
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
import StandardHub from '../StandardHub/StandardHub'
import LeftDashNavItem from './LeftDashNavItem'
import LeftDashParabol from './LeftDashNavParabol'
import MeetingsNavLabel from './MeetingsNavLabel'
import ReportsLaunchNavGlow from './ReportsLaunchNavGlow'

const isGlobalBannerEnabled = window.__ACTION__.GLOBAL_BANNER_ENABLED

interface Props {
  handleMenuClick: () => void
  queryRef: PreloadedQuery<DashboardQuery>
}

// NavSidebar.WIDTH = 256px (max-w-64/min-w-64); GlobalBanner.HEIGHT = 24px (pt-6)
const dashSidebarClassName = cn(
  'flex h-screen min-w-64 max-w-64 select-none flex-col overflow-hidden bg-surface-app text-fg-nav-muted',
  isGlobalBannerEnabled && 'pt-6'
)

const dashHRClassName = '-ml-2 w-[calc(100%+8px)] border-hairline-strong border-b'

const navBlockClassName = 'relative flex-1 overflow-y-auto p-2'

const navClassName = 'absolute top-0 left-0 flex h-full max-h-full w-full flex-col p-0'

const topNavItemsWrapClassName = 'px-3 py-2.5'

const navItemsWrapClassName = 'px-3 pt-2.5 pb-0'

// safari flexbox bug: https://stackoverflow.com/a/58720054/3155110
const footerClassName = 'mt-auto flex flex-col justify-end p-2'

const MobileDashSidebar = (props: Props) => {
  const {handleMenuClick, queryRef} = props
  const matchRoute = useMatchRoute()
  const match = matchRoute({to: '/me/organizations/$orgId', fuzzy: true})
  const standardHub = (
    <DashboardQueryData
      queryRef={queryRef}
      fallback={
        <div className='flex w-full bg-surface-topbar p-2'>
          <div className='h-10 w-10 rounded-full bg-search-bg' />
        </div>
      }
    >
      {({viewer}) => <StandardHub handleMenuClick={handleMenuClick} viewer={viewer} />}
    </DashboardQueryData>
  )

  if (match) {
    const {orgId} = match
    return (
      <div className={dashSidebarClassName}>
        {standardHub}
        <div className={navBlockClassName}>
          <nav className={navClassName}>
            <div className={topNavItemsWrapClassName}>
              <LeftDashNavItem
                onClick={handleMenuClick}
                Icon={AccountBoxIcon}
                href={'/me/profile'}
                label={'My Settings'}
              />
              <LeftDashNavItem
                onClick={handleMenuClick}
                Icon={ExitToAppIcon}
                href={'/signout'}
                label={'Sign Out'}
                exact
              />
            </div>
            <div className={dashHRClassName} />
            <div className={navItemsWrapClassName}>
              <LeftDashNavItem
                onClick={handleMenuClick}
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
                onClick={handleMenuClick}
                Icon={CreditScoreIcon}
                href={`/me/organizations/${orgId}/${BILLING_PAGE}`}
                label={'Plans & Billing'}
              />
              <LeftDashNavItem
                onClick={handleMenuClick}
                Icon={GroupsIcon}
                href={`/me/organizations/${orgId}/${TEAMS_PAGE}`}
                label={'Teams'}
              />
              <LeftDashNavItem
                onClick={handleMenuClick}
                Icon={GroupIcon}
                href={`/me/organizations/${orgId}/${MEMBERS_PAGE}`}
                label={'Members'}
              />
              <LeftDashNavItem
                onClick={handleMenuClick}
                Icon={WorkIcon}
                href={`/me/organizations/${orgId}/${ORG_SETTINGS_PAGE}`}
                label={'Organization Settings'}
              />
              <LeftDashNavItem
                onClick={handleMenuClick}
                Icon={AppRegistrationIcon}
                href={`/me/organizations/${orgId}/${ORG_INTEGRATIONS_PAGE}`}
                label={'Integration Settings'}
              />
              <LeftDashNavItem
                onClick={handleMenuClick}
                Icon={KeyIcon}
                href={`/me/organizations/${orgId}/${AUTHENTICATION_PAGE}`}
                label={'Authentication'}
              />
            </div>
          </nav>
        </div>
        <div className={dashHRClassName} />
        <div className={footerClassName}>
          <div>
            <LeftDashParabol />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={dashSidebarClassName}>
      {standardHub}
      <div className={navBlockClassName}>
        <nav className={navClassName}>
          <div className={topNavItemsWrapClassName}>
            <LeftDashNavItem
              onClick={handleMenuClick}
              Icon={AccountBoxIcon}
              href={'/me/profile'}
              label={'My Settings'}
            />
            <LeftDashNavItem
              onClick={handleMenuClick}
              Icon={ExitToAppIcon}
              href={'/signout'}
              label={'Sign Out'}
              exact
            />
          </div>
          <div className={dashHRClassName} />
          <div className={navItemsWrapClassName}>
            <LeftDashNavItem
              onClick={handleMenuClick}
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
            <LeftDashNavItem
              onClick={handleMenuClick}
              Icon={TimelineIcon}
              href={'/me'}
              label={'History'}
              exact
            />
            <LeftDashNavItem
              onClick={handleMenuClick}
              Icon={PlaylistAddCheckIcon}
              href={'/me/tasks'}
              label={'Tasks'}
            />
            <LeftDashNavItem
              onClick={() => {
                markFeatureLaunchSeen('reports')
                handleMenuClick()
              }}
              Icon={PollOutlinedIcon}
              href={'/reports'}
              label={'Reports'}
              decoration={
                <DashboardQueryData queryRef={queryRef}>
                  {({viewer}) => <ReportsLaunchNavGlow hasMet={!!viewer.lastMetAt} />}
                </DashboardQueryData>
              }
            />
            <LeftDashNavItem
              onClick={handleMenuClick}
              Icon={AddIcon}
              href={'/newteam'}
              label={'Add a Team'}
            />
          </div>
          <DashboardQueryData queryRef={queryRef}>
            {({viewer}) => <DashNavList closeMobileSidebar={handleMenuClick} viewerRef={viewer} />}
          </DashboardQueryData>
        </nav>
      </div>
      <div className={dashHRClassName} />
      <div className={footerClassName}>
        <div>
          <LeftDashParabol />
        </div>
      </div>
    </div>
  )
}

export default MobileDashSidebar
