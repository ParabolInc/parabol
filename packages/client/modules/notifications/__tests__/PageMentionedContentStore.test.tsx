import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import {
  commitLocalUpdate,
  createOperationDescriptor,
  Environment,
  type GraphQLResponse,
  Network,
  Observable,
  RecordSource,
  Store
} from 'relay-runtime'
import NotificationsRouteQuery from '../../../__generated__/NotificationsRouteQuery.graphql'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import type {NotificationContent} from '../content/NotificationContent'
import PageMentionedContent from '../content/PageMentionedContent'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (strings: TemplateStringsArray) => {
    const [, name] = strings.join('').match(/(?:fragment|query|mutation|subscription)\s+(\w+)/)!
    return jest.requireActual(`../../../__generated__/${name}.graphql`).default
  }
}))

const pageAccessRecordId = 'client:page:7:access'

const mentionRecord = (notificationId: string) => ({
  __id: notificationId,
  __typename: 'NotifyPageMentioned',
  id: notificationId,
  author: {__ref: 'user:ana'},
  page: {__ref: 'page:7'}
})

const mentionFragmentRef = (notificationId: string) => ({
  __id: notificationId,
  __fragments: {PageMentionedContent_notification: {}},
  __fragmentOwner: createOperationDescriptor(NotificationsRouteQuery, {
    first: 500,
    readAfter: '2026-12-01T00:00:00'
  }).request
})

let root: Root
let container: HTMLElement
let consoleError: jest.SpyInstance
let environment: Environment
let renderedContents: Record<string, NotificationContent>

const contentOf = (notificationId: string) => {
  const content = renderedContents[notificationId]
  if (!content) throw new Error(`${notificationId} never rendered`)
  return content
}

const MentionContent = ({notificationId}: {notificationId: string}) => (
  <PageMentionedContent notification={mentionFragmentRef(notificationId) as never}>
    {(content) => {
      renderedContents[notificationId] = content
      return null
    }}
  </PageMentionedContent>
)

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(async () => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  renderedContents = {}
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  environment = new Environment({
    network: Network.create(() => Observable.create<GraphQLResponse>(() => {})),
    store: new Store(
      new RecordSource({
        'client:root': {__id: 'client:root', __typename: '__Root'},
        notification1: mentionRecord('notification1'),
        notification2: mentionRecord('notification2'),
        'user:ana': {
          __id: 'user:ana',
          __typename: 'User',
          id: 'user:ana',
          preferredName: 'Ana Lopez',
          picture: 'ana.png'
        },
        'page:7': {
          __id: 'page:7',
          __typename: 'Page',
          id: 'page:7',
          title: 'Roadmap',
          isSyncedBlock: false,
          viewerAccessRequestedAt: null,
          access: {__ref: pageAccessRecordId}
        },
        [pageAccessRecordId]: {
          __id: pageAccessRecordId,
          __typename: 'PageAccess',
          viewer: null,
          public: null
        }
      })
    )
  })
  await act(async () =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <MentionContent notificationId='notification1' />
        <MentionContent notificationId='notification2' />
      </RelayEnvironmentProvider>
    )
  )
})

afterEach(async () => {
  try {
    await act(async () => root.unmount())
    container.remove()
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

test('asking for a Page resolves every mention of it', async () => {
  expect(contentOf('notification1').resolvedLabel).toBeUndefined()
  expect(contentOf('notification2').resolvedLabel).toBeUndefined()
  await act(async () =>
    commitLocalUpdate(environment, (store) =>
      store.get('page:7')!.setValue('2026-12-08T09:00:00', 'viewerAccessRequestedAt')
    )
  )
  expect(contentOf('notification1').resolvedLabel).toBe('Access requested')
  expect(contentOf('notification2').resolvedLabel).toBe('Access requested')
})

test('access granted later clears both', async () => {
  await act(async () =>
    commitLocalUpdate(environment, (store) =>
      store.get('page:7')!.setValue('2026-12-08T09:00:00', 'viewerAccessRequestedAt')
    )
  )
  await act(async () =>
    commitLocalUpdate(environment, (store) =>
      store.get(pageAccessRecordId)!.setValue('viewer', 'viewer')
    )
  )
  for (const notificationId of ['notification1', 'notification2']) {
    expect(contentOf(notificationId).resolvedLabel).toBeUndefined()
    expect(contentOf(notificationId).action).toEqual({
      label: 'Open the Page',
      href: '/pages/roadmap-7#mention'
    })
  }
})
