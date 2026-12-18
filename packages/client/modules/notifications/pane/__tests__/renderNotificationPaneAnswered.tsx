import {act, type ReactNode, Suspense} from 'react'
import {loadQuery, RelayEnvironmentProvider} from 'react-relay'
import type {GraphQLResponse} from 'relay-runtime'
import notificationDetailPaneQuery, {
  type NotificationDetailPaneQuery
} from '../../../../__generated__/NotificationDetailPaneQuery.graphql'
import createHandAnsweredEnvironment from '../../../../mutations/__tests__/createHandAnsweredEnvironment'
import sleep from '../../../../utils/sleep'
import NotificationDetailPane from '../NotificationDetailPane'

const SETTLE_LIMIT_MS = 2000

const waitForPaneToSettle = async (container: HTMLElement) => {
  const deadline = performance.now() + SETTLE_LIMIT_MS
  let previousMarkup: string | null = null
  while (performance.now() < deadline) {
    await act(() => sleep(10))
    const markup = container.innerHTML
    if (container.querySelector('h2') && markup === previousMarkup) return
    previousMarkup = markup
  }
  throw new Error(`The pane did not settle within ${SETTLE_LIMIT_MS} ms`)
}

const renderNotificationPaneAnswered = async (
  renderPaneInRouter: (element: ReactNode) => Promise<unknown>,
  container: HTMLElement,
  response: GraphQLResponse
) => {
  const {environment, answer} = createHandAnsweredEnvironment({})
  const queryRef = loadQuery<NotificationDetailPaneQuery>(
    environment,
    notificationDetailPaneQuery,
    {notificationId: 'notification1'}
  )
  await renderPaneInRouter(
    <RelayEnvironmentProvider environment={environment}>
      <Suspense fallback={null}>
        <NotificationDetailPane queryRef={queryRef} burst={null} />
      </Suspense>
    </RelayEnvironmentProvider>
  )
  expect(container.innerHTML).toBe('')
  await act(async () => answer(response))
  await waitForPaneToSettle(container)
}

export default renderNotificationPaneAnswered
