import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import {
  commitLocalUpdate,
  Environment,
  type GraphQLResponse,
  Network,
  RecordSource,
  type RequestParameters,
  Store,
  type Variables
} from 'relay-runtime'
import type {NotificationListRow_notification$key} from '../../../__generated__/NotificationListRow_notification.graphql'
import type {NotificationStatusEnum} from '../../../__generated__/useInboxNotifications_viewer.graphql'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import MarkAllReadButton from '../MarkAllReadButton'
import type {InboxNotification} from '../useInboxNotifications'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () =>
    jest.requireActual('../../../__generated__/useSetNotificationStatusMutation.graphql').default
}))
jest.mock('../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({authObj: {sub: 'user1', rol: null}, eventEmitter: {emit: jest.fn()}})
}))

const onMarkStarted = jest.fn()
const onMarked = jest.fn()

let root: Root
let container: HTMLElement

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  onMarkStarted.mockClear()
  onMarked.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const makeNotification = (id: string, status: NotificationStatusEnum): InboxNotification => ({
  id,
  status,
  searchText: '',
  notificationRef: {id} as unknown as NotificationListRow_notification$key
})

const createEnvironmentAwaitingServer = () => {
  let answerServer: (response: GraphQLResponse) => void = () => {}
  const fetchFn = jest.fn(
    (_request: RequestParameters, _variables: Variables) =>
      new Promise<GraphQLResponse>((resolve) => {
        answerServer = resolve
      })
  )
  const environment = new Environment({
    network: Network.create(fetchFn),
    store: new Store(new RecordSource())
  })
  commitLocalUpdate(environment, (store) => {
    store.create('n2', 'NotifyMentioned').setValue('n2', 'id').setValue('UNREAD', 'status')
  })
  return {environment, fetchFn, answerServer: (response: GraphQLResponse) => answerServer(response)}
}

test('a filtered mark changes nothing until the server answers', async () => {
  const {environment, fetchFn, answerServer} = createEnvironmentAwaitingServer()
  const readStatus = () => environment.getStore().getSource().get('n2')?.status
  await act(async () =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <MarkAllReadButton
          isFiltered
          displayedNotifications={[makeNotification('n2', 'UNREAD')]}
          newestLoadedCreatedAt='2026-12-03T10:00:00.000Z'
          onMarkStarted={onMarkStarted}
          onMarked={onMarked}
        />
      </RelayEnvironmentProvider>
    )
  )
  const button = container.querySelector('button')!
  await act(async () => button.click())
  expect(fetchFn).toHaveBeenCalledTimes(1)
  expect(fetchFn.mock.calls[0]![1]).toEqual(
    expect.objectContaining({notificationIds: ['n2'], status: 'READ'})
  )
  expect(readStatus()).toBe('UNREAD')
  expect(container.querySelector('button')).toBe(button)
  expect(button.getAttribute('aria-disabled')).toBe('true')
  expect(onMarked).not.toHaveBeenCalled()
  await act(async () =>
    answerServer({
      data: {
        setNotificationStatus: {
          notification: null,
          notifications: [{__typename: 'NotifyMentioned', id: 'n2', status: 'READ'}],
          user: {id: 'user1', unreadNotificationCount: 0}
        }
      }
    })
  )
  expect(readStatus()).toBe('READ')
  expect(onMarked).toHaveBeenCalledTimes(1)
  expect(button.getAttribute('aria-disabled')).toBe('false')
})
