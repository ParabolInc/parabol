import {createBrowserHistory, createRouter, lazyRouteComponent} from '@tanstack/react-router'
import NavigationProgress from '../components/NavigationProgress'
import type {TeamInviteeResult} from '../hooks/useTeamInviteeDrafts'
import type {IdleEndResult} from '../modules/activities/idleEndRun'
import type {CalendarPicks, NewActivitySnapshot} from '../modules/newActivity/newActivitySnapshot'
import type {NavigateFn} from '../types/relayMutations'
import matchReportedRoute from '../utils/matchReportedRoute'
import {noteRouteResolved, startNavigation} from '../utils/navigationTimings'
import appAtmosphere from './appAtmosphere'
import {createQueryRefs} from './queryRefs'
import RethrowRouteError from './RethrowRouteError'
import {dashboardLayoutRoute} from './routes/dashboardRoutes'
import {routeTree} from './routeTree'
import {parseSearch, stringifySearch} from './searchParams'
import showLayoutOnEntry from './showLayoutOnEntry'

const queryRefs = createQueryRefs(appAtmosphere, appAtmosphere.retries)
const navigate: NavigateFn = (options) => appRouter.navigate(options)

const appRouter = createRouter({
  routeTree,
  history: createBrowserHistory(),
  context: {atmosphere: appAtmosphere, navigate, queryRefs},
  parseSearch,
  stringifySearch,
  // A link starts loading its page's code and data when the pointer rests on it, or on touch or focus. The wait lets a
  // pointer passing over the sidebar go by without fetching pages like History or Tasks, which can be large
  defaultPreload: 'intent',
  defaultPreloadDelay: 200,
  // The registry caches route queries, so the router keeps no loader data of its own
  defaultGcTime: 0,
  defaultPreloadStaleTime: 0,
  defaultPreloadGcTime: 30_000,
  // The old page stays up this long while the new one loads, then the new one shows its pending state
  defaultPendingMs: 300,
  defaultPendingMinMs: 300,
  defaultPendingComponent: () => null,
  // Outside the routes, so it shows while the first page's layouts are still loading
  InnerWrap: ({children}) => (
    <>
      <NavigationProgress />
      {children}
    </>
  ),
  defaultErrorComponent: RethrowRouteError,
  defaultNotFoundComponent: lazyRouteComponent(
    () => import(/* webpackChunkName: 'NotFound' */ '../components/NotFound/NotFound')
  )
})

showLayoutOnEntry(appRouter, dashboardLayoutRoute)
appRouter.subscribe('onResolved', queryRefs.sweep)

// A navigation is timed from the moment the router starts loading it, so the queries its loaders start count toward it
let reportedRouteKey: string | undefined
appRouter.subscribe('onBeforeNavigate', ({toLocation}) => {
  const {route, key} = matchReportedRoute(toLocation.pathname)
  if (key === reportedRouteKey) return
  reportedRouteKey = key
  startNavigation(route)
})
// and it lasts at least until the router has rendered the route
appRouter.subscribe('onResolved', noteRouteResolved)

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof appRouter
  }
  interface HistoryState {
    calendarPicks?: CalendarPicks
    edit?: boolean
    fromNewActivity?: boolean
    idleEndResult?: IdleEndResult
    idleRetryMeetingIds?: readonly string[]
    inviteResults?: readonly TeamInviteeResult[]
    isSignInRequired?: boolean
    newActivity?: NewActivitySnapshot
    notificationsArrivalKey?: string
    notificationsTabFocus?: boolean
    orgJoinRequestId?: string
    prevCategory?: string
  }
}

export default appRouter
