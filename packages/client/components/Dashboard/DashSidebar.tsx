import {useMatchRoute} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import {
  Add as AddIcon,
  AppRegistration as AppRegistrationIcon,
  ArrowBack as ArrowBackIcon,
  CreditScore as CreditScoreIcon,
  Forum as ForumIcon,
  Group as GroupIcon,
  Groups as GroupsIcon,
  Key as KeyIcon,
  Notifications as NotificationsIcon,
  PlaylistAddCheck as PlaylistAddCheckIcon,
  PollOutlined as PollOutlinedIcon,
  Timeline as TimelineIcon,
  Work as WorkIcon
} from '~/ui/icons'
import type {DashSidebar_viewer$key} from '../../__generated__/DashSidebar_viewer.graphql'
import useFeatureLaunch from '../../hooks/useFeatureLaunch'
import useIsActivitiesEnabled from '../../hooks/useIsActivitiesEnabled'
import useIsNewActivityEnabled from '../../hooks/useIsNewActivityEnabled'
import useIsNotificationsEnabled from '../../hooks/useIsNotificationsEnabled'
import getMeetingsNavLabel from '../../modules/activities/getMeetingsNavLabel'
import getUnreadCountLabel from '../../modules/notifications/getUnreadCountLabel'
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
import DashNavList from '../DashNavList/DashNavList'
import SideBarStartMeetingButton from '../SideBarStartMeetingButton'
import LaunchNavGlow from './LaunchNavGlow'
import LeftDashNavItem from './LeftDashNavItem'
import MySettingsNav from './MySettingsNav'
import mySettingsNavItems from './mySettingsNavItems'

const navClassName = (isOpen: boolean) =>
  cn(
    // 70px is total height of 'Add meeting' block
    'h-[calc(100%-70px)] select-none transition-all duration-300 ease-[ease]',
    isOpen ? 'w-64' : '-translate-x-64 w-[70px]'
  )

interface Props {
  isOpen: boolean
  viewerRef: DashSidebar_viewer$key | null
}

const DashSidebar = (props: Props) => {
  const {isOpen, viewerRef} = props
  const matchRoute = useMatchRoute()
  const match = matchRoute({to: '/me/organizations/$orgId', fuzzy: true})
  const isMySettings = mySettingsNavItems.some(({href}) => matchRoute({to: href}))

  const viewer = useFragment(
    graphql`
      fragment DashSidebar_viewer on User {
        ...StandardHub_viewer
        ...DashNavList_viewer
        ...useIsActivitiesEnabled_viewer
        ...useIsNewActivityEnabled_viewer
        ...useIsNotificationsEnabled_viewer
        lastMetAt
        unreadNotificationCount
        organizations {
          id
          name
        }
      }
    `,
    viewerRef
  )
  const isActivitiesEnabled = useIsActivitiesEnabled(viewer)
  const isNewActivityEnabled = useIsNewActivityEnabled(viewer)
  const isNotificationsEnabled = useIsNotificationsEnabled(viewer)
  const [reportsLaunch, dismissReportsLaunch] = useFeatureLaunch('reports', !!viewer?.lastMetAt)

  if (match) {
    const {orgId} = match
    const name = viewer?.organizations.find((org) => org.id === orgId)?.name
    return (
      <div className='flex flex-col bg-surface-app print:hidden'>
        <SideBarStartMeetingButton isOpen={isOpen} isNewActivityEnabled={isNewActivityEnabled} />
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
                    {name}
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

  if (isMySettings) {
    return (
      <div className='flex flex-col bg-surface-app print:hidden'>
        <SideBarStartMeetingButton isOpen={isOpen} isNewActivityEnabled={isNewActivityEnabled} />
        <nav className={navClassName(isOpen)}>
          <div className='flex h-full w-64 flex-col p-0'>
            <div className='px-3'>
              <div className='pr-2'>
                <MySettingsNav />
              </div>
            </div>
          </div>
        </nav>
      </div>
    )
  }

  return (
    <div className='flex flex-col bg-surface-app print:hidden'>
      <SideBarStartMeetingButton isOpen={isOpen} isNewActivityEnabled={isNewActivityEnabled} />
      <nav className={navClassName(isOpen)}>
        <div className='flex h-full w-64 flex-col p-0'>
          <div className='px-3'>
            <LeftDashNavItem
              Icon={ForumIcon}
              href={'/meetings'}
              label={getMeetingsNavLabel(isActivitiesEnabled)}
            />
            {isNotificationsEnabled && (
              <LeftDashNavItem
                Icon={NotificationsIcon}
                href={'/notifications'}
                label={'Notifications'}
                count={
                  viewer
                    ? {
                        value: viewer.unreadNotificationCount,
                        label: getUnreadCountLabel(viewer.unreadNotificationCount)
                      }
                    : undefined
                }
              />
            )}
            <SearchDialog />
            {!isNotificationsEnabled && (
              <LeftDashNavItem Icon={TimelineIcon} href={'/me'} label={'History'} exact />
            )}
            <LeftDashNavItem Icon={PlaylistAddCheckIcon} href={'/me/tasks'} label={'Tasks'} />
            <LeftDashNavItem
              onClick={dismissReportsLaunch}
              Icon={PollOutlinedIcon}
              href={'/reports'}
              label={'Reports'}
              decoration={<LaunchNavGlow status={reportsLaunch} />}
            />
            <LeftDashNavItem Icon={AddIcon} href={'/newteam'} label={'Add a Team'} />
          </div>
          <div className='overflow-y-auto'>{viewer && <DashNavList viewerRef={viewer} />}</div>
        </div>
      </nav>
    </div>
  )
}

export default DashSidebar
