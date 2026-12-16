import {Outlet, useRouterState} from '@tanstack/react-router'
import {Suspense} from 'react'
import 'react-day-picker/dist/style.css'
import useNavigationBreadcrumbs from '../../hooks/useNavigationBreadcrumbs'
import useOldBrowserSnack from '../../hooks/useOldBrowserSnack'
import useQuietUpdate from '../../hooks/useQuietUpdate'
import useServiceWorkerUpdater from '../../hooks/useServiceWorkerUpdater'
import {cn} from '../../ui/cn'
import lazyPreload from '../../utils/lazyPreload'
import ErrorBoundary from '../ErrorBoundary'
import Banner from '../GlobalBanner'
import Snackbar from '../Snackbar'

// Its code loads as the app starts, so it renders at once when the first page shows. A lazy component whose code
// hasn't loaded shows a fallback, and React then holds every Suspense reveal on the page for up to 300ms. A failed
// load is left to the render, which loads it again
const AnalyticsPage = lazyPreload(
  () => import(/* webpackChunkName: 'AnalyticsPage' */ '../AnalyticsPage')
)
AnalyticsPage.preload().catch(() => {})

const Action = () => {
  useServiceWorkerUpdater()
  useQuietUpdate()
  useNavigationBreadcrumbs()
  useOldBrowserSnack()
  const hasShownPage = useRouterState({select: (state) => !!state.resolvedLocation})
  // Global Banner
  const isGlobalBannerEnabled = window.__ACTION__.GLOBAL_BANNER_ENABLED
  const bannerText = window.__ACTION__.GLOBAL_BANNER_TEXT
  const bannerBgColor = window.__ACTION__.GLOBAL_BANNER_BG_COLOR
  const bannerColor = window.__ACTION__.GLOBAL_BANNER_COLOR

  return (
    <>
      <ErrorBoundary>
        <Snackbar />
        <Suspense fallback={null}>
          {/* Waits for the first page, and its own boundary keeps it from holding up any page */}
          {hasShownPage && (
            <Suspense fallback={null}>
              <AnalyticsPage />
            </Suspense>
          )}
          {isGlobalBannerEnabled && (
            <Banner bgColor={bannerBgColor} color={bannerColor} text={bannerText} />
          )}
          <div
            className={cn(
              'flex h-screen w-full flex-col print:h-auto',
              isGlobalBannerEnabled && `h-[calc(100vh-var(--global-banner-height))]`
            )}
          >
            <Outlet />
          </div>
        </Suspense>
      </ErrorBoundary>
    </>
  )
}

export default Action
