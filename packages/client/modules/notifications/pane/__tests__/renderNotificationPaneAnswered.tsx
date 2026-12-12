import {act, type ReactNode, Suspense} from 'react'
import {loadQuery, RelayEnvironmentProvider} from 'react-relay'
import type {GraphQLResponse} from 'relay-runtime'
import notificationDetailPaneQuery, {
  type NotificationDetailPaneQuery
} from '../../../../__generated__/NotificationDetailPaneQuery.graphql'
import createHandAnsweredEnvironment from '../../../../mutations/__tests__/createHandAnsweredEnvironment'
import sleep from '../../../../utils/sleep'
import NotificationDetailPane from '../NotificationDetailPane'

const renderNotificationPaneAnswered = async (
  renderPaneInRouter: (element: ReactNode) => Promise<unknown>,
  container: HTMLElement,
  response: GraphQLResponse
) => {
  const {environment, sentVariables, answer} = createHandAnsweredEnvironment({})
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
  await act(async () => {
    answer(response)
    await sleep(10)
  })
  return sentVariables
}

export default renderNotificationPaneAnswered
