import '../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import {
  Environment,
  type GraphQLResponse,
  Network,
  RecordSource,
  type RequestParameters,
  Store,
  type Variables
} from 'relay-runtime'
import useAddSupportMessageMutation from '../useAddSupportMessageMutation'

const mockAtmosphere = {eventEmitter: {emit: jest.fn()}}

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () =>
    jest.requireActual('../../__generated__/useAddSupportMessageMutation.graphql').default
}))
jest.mock('../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => mockAtmosphere
}))

const createdAt = '2026-11-30T14:40:00.000Z'
const staffAuthor = {
  userId: null,
  name: 'Maya',
  picture: 'https://parabol.test/maya.png',
  isStaff: true
}
const addedNote = {
  addSupportMessage: {
    thread: {
      id: 't',
      subject: 'Billing',
      status: 'open',
      threadStatus: 'open',
      isStaffStarted: false,
      lastMessageAt: createdAt,
      resolvedAt: null,
      resolvedBy: null,
      unreadCount: 0,
      isStaffOnline: true,
      organization: {id: 'o', name: 'Acme', picture: null, tier: 'team', billingTier: 'team'},
      startedBy: {name: 'Jo'},
      lastMessage: {
        id: 'm0',
        author: {userId: 'user2', name: 'Ana', isStaff: false},
        plaintextContent: 'Billing'
      },
      members: [],
      typingAuthors: [],
      messages: [
        {id: 'm', isInternal: true, createdAt, editedAt: null, content: '{}', author: staffAuthor}
      ]
    },
    user: {
      id: 'u',
      unreadNotificationCount: 2,
      supportInbox: {openCount: 3, waitingOnUsCount: 1}
    }
  }
}

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

test('a note sends isInternal, success runs onSuccess, and both kinds of error snack instead', async () => {
  const responses: Array<() => Promise<GraphQLResponse>> = [
    async () => ({data: addedNote}),
    async () => ({
      data: {addSupportMessage: null},
      errors: [{name: 'GraphQLError', message: 'Not Parabol Admin'}]
    }),
    async () => {
      throw new Error('This message is too long')
    }
  ]
  const fetchFn = jest.fn((_request: RequestParameters, _variables: Variables) =>
    responses.shift()!()
  )
  const environment = new Environment({
    network: Network.create(fetchFn),
    store: new Store(new RecordSource())
  })
  let execute: ReturnType<typeof useAddSupportMessageMutation>[0] | undefined
  const Probe = () => {
    ;[execute] = useAddSupportMessageMutation()
    return null
  }
  act(() =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <Probe />
      </RelayEnvironmentProvider>
    )
  )
  const onSuccess = jest.fn()
  const sendNote = () =>
    act(async () => {
      execute!({variables: {threadId: 't', content: '{}', isInternal: true}}, {onSuccess})
    })
  const {emit} = mockAtmosphere.eventEmitter

  await sendNote()
  expect(fetchFn.mock.calls[0]![1]).toEqual({threadId: 't', content: '{}', isInternal: true})
  expect(onSuccess).toHaveBeenCalledTimes(1)
  expect(emit).not.toHaveBeenCalled()
  expect(environment.getStore().getSource().get('u')?.unreadNotificationCount).toBe(2)

  await sendNote()
  expect(onSuccess).toHaveBeenCalledTimes(1)
  expect(emit).toHaveBeenCalledWith(
    'addSnackbar',
    expect.objectContaining({message: 'Not Parabol Admin'})
  )

  await sendNote()
  expect(onSuccess).toHaveBeenCalledTimes(1)
  expect(emit).toHaveBeenCalledWith(
    'addSnackbar',
    expect.objectContaining({message: 'This message is too long'})
  )
})
