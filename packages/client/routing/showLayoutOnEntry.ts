import type {AnyRoute, AnyRouter} from '@tanstack/react-router'

// A first load has no old page to keep up, and one outside the app's layouts, like sign-in, isn't worth keeping. From
// either, the layout shows as soon as it's ready, and the page inside it as soon as its data arrives. From any other
// page, each route inside the layout waits as long as it says it does
const showLayoutOnEntry = (router: AnyRouter, layoutRoute: AnyRoute) => {
  const layoutPath = `${layoutRoute.id}/`
  const routes: AnyRoute[] = Object.values(router.routesById)
  const layouts = routes.filter(({id}) => layoutPath.startsWith(`${id}/`))
  // The router shows nothing inside a route it has shown as pending until the whole page loads, so it never shows one
  // of these as pending
  for (const layout of layouts) layout.update({pendingMs: Number.POSITIVE_INFINITY})

  const layoutIds = new Set(layouts.map(({id}) => id))
  const pages = routes
    .filter(({id}) => id.startsWith(layoutPath))
    .map((route) => {
      const {pendingMs, pendingMinMs} = route.options
      return {route, ownWait: {pendingMs, pendingMinMs}}
    })
  const setWaits = () => {
    const isInApp = router.state.matches.some(({routeId}) => layoutIds.has(routeId))
    for (const {route, ownWait} of pages) {
      route.update(isInApp ? ownWait : {pendingMs: 0, pendingMinMs: 0})
    }
  }
  setWaits()
  router.subscribe('onResolved', setWaits)
}

export default showLayoutOnEntry
