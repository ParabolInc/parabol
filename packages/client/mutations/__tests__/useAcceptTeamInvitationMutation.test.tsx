import '../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import {
  Environment,
  type GraphQLResponse,
  Network,
  Observable,
  RecordSource,
  Store,
  type Variables
} from 'relay-runtime'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import {LOCKED_MESSAGE} from '../../types/constEnums'
import GraphQLServerError from '../../utils/relay/GraphQLServerError'
import useAcceptTeamInvitationMutation from '../useAcceptTeamInvitationMutation'
import acceptTeamInvitationPayload from './acceptTeamInvitationPayload'

const mockEmit = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () =>
    jest.requireActual('../../__generated__/useAcceptTeamInvitationMutation.graphql').default
}))
jest.mock('../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: mockEmit}})
}))

const acceptVariables = {invitationToken: 'invitationToken1', notificationId: 'notification1'}
const expiredInvitation = () =>
  new GraphQLServerError([
    {
      name: 'GraphQLError',
      message: 'The invitation has expired',
      extensions: {code: 'CONFLICT'}
    }
  ])
const lockedOrganization = () =>
  new GraphQLServerError([
    {
      name: 'GraphQLError',
      message: LOCKED_MESSAGE.TEAM_INVITE,
      extensions: {code: 'ORGANIZATION_LOCKED'}
    }
  ])

let root: Root
let container: HTMLElement
let environment: Environment
let consoleError: jest.SpyInstance
let sentVariables: Variables[]
let answerAccept: (response: GraphQLResponse) => void
let refuseAccept: (error: Error) => void
let executeAccept: ReturnType<typeof useAcceptTeamInvitationMutation>[0]
let isAccepting: boolean

const AcceptTeamInvitationProbe = () => {
  ;[executeAccept, isAccepting] = useAcceptTeamInvitationMutation()
  return null
}

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(async () => {
  mockEmit.mockClear()
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  sentVariables = []
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  environment = new Environment({
    network: Network.create((_request, variables) =>
      Observable.create<GraphQLResponse>((sink) => {
        sentVariables.push(variables)
        answerAccept = (response) => {
          sink.next(response)
          sink.complete()
        }
        refuseAccept = (error) => sink.error(error)
      })
    ),
    store: new Store(
      new RecordSource({
        'client:root': {
          __id: 'client:root',
          __typename: '__Root',
          viewer: {__ref: 'client:root:viewer'}
        },
        'client:root:viewer': {
          __id: 'client:root:viewer',
          __typename: 'User',
          id: 'user1',
          teams: {__refs: []},
          organizations: {__refs: []}
        },
        team1: {
          __id: 'team1',
          __typename: 'Team',
          id: 'team1',
          name: 'Gamma',
          isViewerOnTeam: false
        },
        notification1: {
          __id: 'notification1',
          __typename: 'NotificationTeamInvitation',
          id: 'notification1',
          status: 'UNREAD',
          invitation: {__ref: 'invitation1'}
        },
        invitation1: {
          __id: 'invitation1',
          __typename: 'TeamInvitation',
          id: 'invitation1',
          acceptedAt: null
        }
      })
    )
  })
  await act(async () =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <AcceptTeamInvitationProbe />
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

const storedRecord = (recordId: string) => environment.getStore().getSource().get(recordId)

test('sends the invitation token and the notification', async () => {
  await act(async () => {
    executeAccept({variables: acceptVariables})
  })
  expect(sentVariables).toEqual([acceptVariables])
})

test('reports that it is submitting until the server answers', async () => {
  expect(isAccepting).toBe(false)
  await act(async () => {
    executeAccept({variables: acceptVariables})
  })
  expect(isAccepting).toBe(true)
  await act(async () => answerAccept({data: acceptTeamInvitationPayload}))
  expect(isAccepting).toBe(false)
})

test('joins the team and marks the invitation used, without leaving the page', async () => {
  await act(async () => {
    executeAccept({variables: acceptVariables})
  })
  await act(async () => answerAccept({data: acceptTeamInvitationPayload}))
  expect(storedRecord('team1')?.isViewerOnTeam).toBe(true)
  expect(storedRecord('invitation1')?.acceptedAt).toBe('2026-12-05T10:00:00.000')
  expect(storedRecord('notification1')?.status).toBe('CLICKED')
  expect(storedRecord('client:root:viewer')?.teams).toEqual({__refs: ['team1']})
  expect(mockEmit).not.toHaveBeenCalledWith('addSnackbar', expect.anything())
})

test('snacks a locked organization with Contact Sales', async () => {
  await act(async () => {
    executeAccept({variables: acceptVariables})
  })
  await act(async () => refuseAccept(lockedOrganization()))
  expect(mockEmit).toHaveBeenCalledTimes(1)
  expect(mockEmit).toHaveBeenCalledWith('addSnackbar', {
    autoDismiss: 0,
    key: `acceptTeamInvitation:${LOCKED_MESSAGE.TEAM_INVITE}`,
    message: LOCKED_MESSAGE.TEAM_INVITE,
    action: {label: 'Contact Sales', callback: expect.any(Function)}
  })
  expect(storedRecord('team1')?.isViewerOnTeam).toBe(false)
})

test("snacks an expired invitation in the server's words", async () => {
  await act(async () => {
    executeAccept({variables: acceptVariables})
  })
  await act(async () => refuseAccept(expiredInvitation()))
  expect(mockEmit).toHaveBeenCalledTimes(1)
  expect(mockEmit).toHaveBeenCalledWith('addSnackbar', {
    autoDismiss: 0,
    key: 'acceptTeamInvitation:The invitation has expired',
    message: 'The invitation has expired',
    action: undefined
  })
  expect(storedRecord('invitation1')?.acceptedAt).toBeNull()
})

test('lets the caller replace the handlers', async () => {
  const callerOnError = jest.fn()
  await act(async () => {
    executeAccept({variables: acceptVariables, onError: callerOnError})
  })
  const refusal = expiredInvitation()
  await act(async () => refuseAccept(refusal))
  expect(callerOnError).toHaveBeenCalledWith(refusal)
  expect(mockEmit).not.toHaveBeenCalled()
})
