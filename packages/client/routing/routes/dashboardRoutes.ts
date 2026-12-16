import {createRoute, lazyRouteComponent, redirect} from '@tanstack/react-router'
import dashboardQuery, {type DashboardQuery} from '../../__generated__/DashboardQuery.graphql'
import historyRouteQuery, {
  type HistoryRouteQuery
} from '../../__generated__/HistoryRouteQuery.graphql'
import idleMeetingsRouteQuery, {
  type IdleMeetingsRouteQuery
} from '../../__generated__/IdleMeetingsRouteQuery.graphql'
import meetingsDashRouteQuery, {
  type MeetingsDashRouteQuery
} from '../../__generated__/MeetingsDashRouteQuery.graphql'
import newMeetingSummaryQuery, {
  type NewMeetingSummaryQuery
} from '../../__generated__/NewMeetingSummaryQuery.graphql'
import newTeamQuery, {type NewTeamQuery} from '../../__generated__/NewTeamQuery.graphql'
import notificationsRouteQuery, {
  type NotificationsRouteQuery
} from '../../__generated__/NotificationsRouteQuery.graphql'
import pageEntryQuery, {type PageEntryQuery} from '../../__generated__/PageEntryQuery.graphql'
import reportPinQuery, {type ReportPinQuery} from '../../__generated__/ReportPinQuery.graphql'
import reportsHomeQuery, {type ReportsHomeQuery} from '../../__generated__/ReportsHomeQuery.graphql'
import reportsRedirectQuery, {
  type ReportsRedirectQuery
} from '../../__generated__/ReportsRedirectQuery.graphql'
import shareTopicModalQuery, {
  type ShareTopicModalQuery
} from '../../__generated__/ShareTopicModalQuery.graphql'
import getIsActivitiesEnabled from '../../modules/activities/getIsActivitiesEnabled'
import getIsNotificationsEnabled from '../../modules/notifications/getIsNotificationsEnabled'
import {
  getHistoryScopeVariables,
  HISTORY_FIRST
} from '../../modules/notifications/history/historyQueryVariables'
import {getInboxReadAfter, INBOX_FIRST} from '../../modules/notifications/inboxQueryVariables'
import findReportPin from '../../modules/reports/findReportPin'
import loadReportPageQuery from '../../modules/reports/loadReportPageQuery'
import {parseReportPeriodParam} from '../../modules/reports/reportPeriodParam'
import {readReportSpecParams} from '../../modules/reports/reportSpecParam'
import toReportsHomeVariables from '../../modules/reports/toReportsHomeVariables'
import {GQLID} from '../../utils/GQLID'
import {getStoredReportsOrgId} from '../../utils/reportsOrgPreference'
import {hasStoredThemePreference} from '../../utils/themePreference'
import {privateLayoutRoute} from './privateRoutes'

export const dashboardLayoutRoute = createRoute({
  getParentRoute: () => privateLayoutRoute,
  id: 'dashboardLayout',
  loader: async ({context: {atmosphere, queryRefs}}) => {
    // Only a public page reaches the dashboard signed out, and it renders without it
    if (!atmosphere.authObj) return {queryRef: null}
    // relay-compiler strips null literals (facebook/relay#4488), so null rides in as a variable
    const variables = {first: 5, nullId: null}
    // The top bar and sidebar draw at once and fill in as the shell's query answers, so no page waits for it.
    // A device with no stored theme waits anyway, because the shell says which theme to draw in
    if (!hasStoredThemePreference()) {
      return {queryRef: await queryRefs.load<DashboardQuery>(dashboardQuery, variables)}
    }
    return {queryRef: queryRefs.start<DashboardQuery>(dashboardQuery, variables)}
  },
  component: lazyRouteComponent(
    () => import(/* webpackChunkName: 'DashboardLayout' */ '../../components/DashboardLayout')
  )
})
export const meetingsRoute = createRoute({
  getParentRoute: () => dashboardLayoutRoute,
  path: 'meetings',
  loader: async ({context: {queryRefs}}) => ({
    queryRef: await queryRefs.load<MeetingsDashRouteQuery>(meetingsDashRouteQuery, {})
  }),
  // The page that links home stays up until the meetings arrive
  pendingMs: Number.POSITIVE_INFINITY,
  component: lazyRouteComponent(
    () => import(/* webpackChunkName: 'MeetingsDash' */ '../../components/MeetingsDashRoute')
  )
})
export const meetingsIdleRoute = createRoute({
  getParentRoute: () => dashboardLayoutRoute,
  path: 'meetings/idle',
  // the page always asks for fresh data, so a preload would only fetch it twice
  preload: false,
  loader: async ({context: {atmosphere, queryRefs}}) => {
    const queryRef = await queryRefs.load<IdleMeetingsRouteQuery>(
      idleMeetingsRouteQuery,
      {},
      {fetchPolicy: 'network-only'}
    )
    const flagRead = await atmosphere.fetchQuery<IdleMeetingsRouteQuery>(idleMeetingsRouteQuery, {})
    if (flagRead instanceof Error || !getIsActivitiesEnabled(flagRead.viewer.organizations)) {
      throw redirect({to: '/meetings', search: true, replace: true})
    }
    return {queryRef}
  },
  component: lazyRouteComponent(
    () =>
      import(
        /* webpackChunkName: 'IdleMeetingsRoute' */ '../../modules/activities/IdleMeetingsRoute'
      )
  )
})
export const notificationsRoute = createRoute({
  getParentRoute: () => dashboardLayoutRoute,
  path: 'inbox',
  loaderDeps: () => ({}),
  loader: async ({context: {atmosphere, queryRefs}}) => {
    const variables = {first: INBOX_FIRST, readAfter: getInboxReadAfter(new Date())}
    const queryRef = await queryRefs.load<NotificationsRouteQuery>(
      notificationsRouteQuery,
      variables,
      {fetchPolicy: 'network-only'}
    )
    const flagRead = await atmosphere.fetchQuery<NotificationsRouteQuery>(
      notificationsRouteQuery,
      variables
    )
    if (flagRead instanceof Error || !getIsNotificationsEnabled(flagRead.viewer.organizations)) {
      throw redirect({to: '/meetings', replace: true})
    }
    return {queryRef}
  },
  staleTime: Number.POSITIVE_INFINITY,
  pendingMs: Number.POSITIVE_INFINITY,
  component: lazyRouteComponent(
    () =>
      import(
        /* webpackChunkName: 'NotificationsRoute' */ '../../modules/notifications/NotificationsRoute'
      )
  )
})
export const notificationsHistoryRoute = createRoute({
  getParentRoute: () => dashboardLayoutRoute,
  path: 'inbox/history',
  loaderDeps: ({search}) => getHistoryScopeVariables(search),
  loader: async ({context: {atmosphere, queryRefs}, deps}) => {
    const variables = {
      first: HISTORY_FIRST,
      scope: deps.scope,
      meetingTypes: deps.meetingTypes,
      includeNotifications: deps.includeNotifications,
      pageSearch: null
    }
    const queryRef = await queryRefs.load<HistoryRouteQuery>(historyRouteQuery, variables, {
      fetchPolicy: 'network-only'
    })
    const flagRead = await atmosphere.fetchQuery<HistoryRouteQuery>(historyRouteQuery, variables)
    if (flagRead instanceof Error || !getIsNotificationsEnabled(flagRead.viewer.organizations)) {
      throw redirect({to: '/meetings', replace: true})
    }
    return {queryRef}
  },
  staleTime: Number.POSITIVE_INFINITY,
  pendingMs: Number.POSITIVE_INFINITY,
  component: lazyRouteComponent(
    () =>
      import(
        /* webpackChunkName: 'HistoryRoute' */ '../../modules/notifications/history/HistoryRoute'
      )
  )
})
export const notificationsRedirectRoute = createRoute({
  getParentRoute: () => dashboardLayoutRoute,
  path: 'notifications',
  beforeLoad: () => {
    throw redirect({to: '/inbox', search: true, replace: true})
  }
})
export const notificationsHistoryRedirectRoute = createRoute({
  getParentRoute: () => dashboardLayoutRoute,
  path: 'notifications/history',
  beforeLoad: () => {
    throw redirect({to: '/inbox/history', search: true, replace: true})
  }
})
// Outside the team route, whose query sends people without access to the team elsewhere
export const requestToJoinTeamRoute = createRoute({
  getParentRoute: () => dashboardLayoutRoute,
  path: 'team/$teamId/requestToJoin',
  component: lazyRouteComponent(
    () => import(/* webpackChunkName: 'RequestToJoinRoute' */ '../../components/RequestToJoinRoute')
  )
})
export const newTeamRoute = createRoute({
  getParentRoute: () => dashboardLayoutRoute,
  path: 'newteam',
  loader: async ({context: {queryRefs}}) => ({
    queryRef: await queryRefs.load<NewTeamQuery>(newTeamQuery, {})
  }),
  component: lazyRouteComponent(
    () => import(/* webpackChunkName: 'NewTeamRoute' */ '../../modules/newTeam/NewTeamRoute')
  )
})
export const newTeamIndexRoute = createRoute({
  getParentRoute: () => newTeamRoute,
  path: '/'
})
export const newTeamInOrgRoute = createRoute({
  getParentRoute: () => newTeamRoute,
  path: '$defaultOrgId'
})
export const makePageRoute = createRoute({
  getParentRoute: () => dashboardLayoutRoute,
  path: 'pages',
  component: lazyRouteComponent(
    () => import(/* webpackChunkName: 'MakePage' */ '../../modules/pages/MakePage')
  )
})
// /pages/$pageSlug stays under the dashboard so the left nav keeps which teams & pages are expanded
export const pageRoute = createRoute({
  getParentRoute: () => dashboardLayoutRoute,
  path: 'pages/$pageSlug',
  // opening pages is rate limited per user, so only a visit spends one
  preload: false,
  // A public page loads signed out too
  loader: async ({context: {atmosphere, queryRefs}, params: {pageSlug}}) => {
    // The slug ends in the page's code, after a readable title
    const pageId = GQLID.toKey(pageSlug.slice(pageSlug.lastIndexOf('-') + 1), 'page')
    const variables = {pageId, isSignedIn: !!atmosphere.authObj}
    const pendingQueryRef = queryRefs.load<PageEntryQuery>(pageEntryQuery, variables)
    // Yjs is too big for the entry bundle, so its code loads alongside the page's query, and the page's doc opens as
    // soon as that query says the viewer can see it. A warm-up that fails leaves the doc to the page
    import(/* webpackChunkName: 'warmPageDoc' */ '../warmPageDoc')
      .then(async ({default: warmPageDoc}) => {
        await pendingQueryRef
        warmPageDoc(atmosphere, pageId)
      })
      .catch(() => {})
    return {pageId, queryRef: await pendingQueryRef}
  },
  component: lazyRouteComponent(
    () => import(/* webpackChunkName: 'PageRoute' */ '../../modules/pages/PageRoute')
  )
})
export const reportsRoute = createRoute({
  getParentRoute: () => dashboardLayoutRoute,
  path: 'reports',
  loader: async ({context: {queryRefs}, location}) => {
    // The redirect nearly always lands on the org last viewed, so its reports load while the redirect looks it up
    const storedOrgId = getStoredReportsOrgId()
    if (storedOrgId) {
      queryRefs.start<ReportsHomeQuery>(
        reportsHomeQuery,
        toReportsHomeVariables(storedOrgId, location.searchStr)
      )
    }
    return {queryRef: await queryRefs.load<ReportsRedirectQuery>(reportsRedirectQuery, {})}
  },
  component: lazyRouteComponent(
    () => import(/* webpackChunkName: 'ReportsRoute' */ '../../modules/reports/ReportsRoute')
  )
})
export const reportsHomeRoute = createRoute({
  getParentRoute: () => dashboardLayoutRoute,
  path: 'reports/$orgId',
  loaderDeps: ({search}) => ({search}),
  loader: async ({context: {queryRefs}, params: {orgId}, location}) => ({
    queryRef: await queryRefs.load<ReportsHomeQuery>(
      reportsHomeQuery,
      toReportsHomeVariables(orgId, location.searchStr)
    )
  }),
  // The last period's numbers stay up while the next period loads
  pendingMs: Number.POSITIVE_INFINITY,
  component: lazyRouteComponent(
    () =>
      import(/* webpackChunkName: 'ReportsHomeRoute' */ '../../modules/reports/ReportsHomeRoute')
  )
})
export const reportPageRoute = createRoute({
  getParentRoute: () => dashboardLayoutRoute,
  path: 'reports/$orgId/report',
  // The question only names the report, so naming it once the server answers keeps the results
  loaderDeps: ({search}) => ({...search, question: undefined}),
  loader: async ({context: {queryRefs}, params: {orgId}, location}) => {
    const searchParams = new URLSearchParams(location.searchStr)
    const spec = readReportSpecParams(searchParams)
    const period = parseReportPeriodParam(searchParams.get('period'))
    return {queryRef: spec ? await loadReportPageQuery(queryRefs, orgId, spec, period) : null}
  },
  // The last results stay up, marked out of date, while a changed report loads
  pendingMs: Number.POSITIVE_INFINITY,
  component: lazyRouteComponent(
    () => import(/* webpackChunkName: 'ReportPageRoute' */ '../../modules/reports/ReportPageRoute')
  )
})
export const reportPinRoute = createRoute({
  getParentRoute: () => dashboardLayoutRoute,
  path: 'reports/$orgId/pins/$pinParam',
  loaderDeps: ({search}) => ({search}),
  loader: async ({context: {atmosphere, queryRefs}, params: {orgId, pinParam}, location}) => {
    // The pin holds its report's spec, so the report's results wait for the pin
    const queryRef = await queryRefs.load<ReportPinQuery>(reportPinQuery, {orgId})
    const pinResponse = await atmosphere.fetchQuery<ReportPinQuery>(reportPinQuery, {orgId})
    const reportPin =
      pinResponse instanceof Error
        ? null
        : findReportPin(pinResponse.viewer.organization?.pinnedReports, pinParam)
    const period = parseReportPeriodParam(new URLSearchParams(location.searchStr).get('period'))
    return {
      queryRef,
      reportQueryRef: reportPin
        ? await loadReportPageQuery(queryRefs, orgId, reportPin.spec, period)
        : null
    }
  },
  // The last period's numbers stay up while the next period loads
  pendingMs: Number.POSITIVE_INFINITY,
  component: lazyRouteComponent(
    () => import(/* webpackChunkName: 'ReportPinRoute' */ '../../modules/reports/ReportPinRoute')
  )
})
export const meetingSummaryRoute = createRoute({
  getParentRoute: () => dashboardLayoutRoute,
  path: 'new-summary/$meetingId',
  loader: async ({context: {queryRefs}, params: {meetingId}}) => ({
    queryRef: await queryRefs.load<NewMeetingSummaryQuery>(newMeetingSummaryQuery, {meetingId})
  }),
  component: lazyRouteComponent(
    () =>
      import(
        /* webpackChunkName: 'NewMeetingSummaryRoute' */ '../../modules/summary/components/NewMeetingSummaryRoute'
      )
  )
})
export const meetingSummaryIndexRoute = createRoute({
  getParentRoute: () => meetingSummaryRoute,
  path: '/'
})
export const meetingSummaryActionRoute = createRoute({
  getParentRoute: () => meetingSummaryRoute,
  path: '$urlAction'
})
export const shareTopicRoute = createRoute({
  getParentRoute: () => dashboardLayoutRoute,
  path: 'new-summary/$meetingId/share/$stageId',
  loader: async ({context: {queryRefs}, params: {meetingId}}) => ({
    queryRef: await queryRefs.load<ShareTopicModalQuery>(
      shareTopicModalQuery,
      {meetingId},
      {fetchPolicy: 'network-only'}
    )
  }),
  component: lazyRouteComponent(
    () => import(/* webpackChunkName: 'ShareTopicRoute' */ '../../components/ShareTopicRoute')
  )
})
