import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import {
  Environment,
  type GraphQLResponse,
  type GraphQLTaggedNode,
  Network,
  RecordSource,
  type RequestParameters,
  Store,
  type Variables
} from 'relay-runtime'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import waitUntilInAct from '../../../../utils/__tests__/waitUntilInAct'
import sleep from '../../../../utils/sleep'
import SupportThreadAddPerson from '../SupportThreadAddPerson'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (strings: TemplateStringsArray) => {
    const [, name] = strings.join('').match(/(?:fragment|query|mutation|subscription)\s+(\w+)/)!
    return jest.requireActual(`../../../../__generated__/${name}.graphql`).default
  }
}))
jest.mock('../../../../hooks/useQueryLoaderNow', () => ({
  __esModule: true,
  default: (query: GraphQLTaggedNode, variables: Variables) => {
    const {loadQuery, useRelayEnvironment} = jest.requireActual('react-relay')
    const environment = useRelayEnvironment()
    const [queryRef] = jest
      .requireActual('react')
      .useState(() => loadQuery(environment, query, variables))
    return queryRef
  }
}))
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: jest.fn()}})
}))

const toOrganizationUser = ([userId, preferredName]: [string, string]) => ({
  node: {
    id: `orgUser:${userId}`,
    role: null,
    user: {
      id: userId,
      preferredName,
      email: `${userId}@acme.co`,
      picture: `https://parabol.test/${userId}.png`
    }
  }
})

const acmePeopleResponse = {
  data: {
    viewer: {
      id: 'user-jordan',
      organization: {
        id: 'org-acme',
        name: 'Acme',
        organizationUsers: {
          edges: (
            [
              ['user-jordan', 'Jordan'],
              ['user-ana', 'Ana Lopez'],
              ['user-bryan', 'Bryan Lee']
            ] as [string, string][]
          ).map(toOrganizationUser)
        }
      }
    }
  }
}

let root: Root
let container: HTMLElement
let fetchFn: jest.Mock

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(async () => {
  fetchFn = jest.fn((request: RequestParameters) =>
    request.name === 'AddSupportPersonMenuQuery'
      ? Promise.resolve(acmePeopleResponse)
      : new Promise<GraphQLResponse>(() => {})
  )
  const environment = new Environment({
    network: Network.create(fetchFn),
    store: new Store(new RecordSource())
  })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <SupportThreadAddPerson
          threadId='supportThread:open'
          orgId='org-acme'
          orgName='Acme'
          memberUserIds={['user-jordan']}
        />
      </RelayEnvironmentProvider>
    )
  )
})

afterEach(async () => {
  await act(async () => root.unmount())
  await act(() => sleep(0))
  document.body.replaceChildren()
})

const variablesSentBy = (operationName: string) =>
  fetchFn.mock.calls
    .filter(([request]) => request.name === operationName)
    .map(([, variables]) => variables)
const menuItems = () => Array.from(document.querySelectorAll<HTMLElement>('[role=menuitem]'))

test('Add someone from Acme lists people not in the thread and adds the one picked', async () => {
  const trigger = container.querySelector('button')!
  expect(trigger.textContent).toBe('Add someone from Acme')
  await act(async () => {
    trigger.dispatchEvent(
      new happyWindow.PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        button: 0
      }) as unknown as Event
    )
  })
  await waitUntilInAct(() => menuItems().length > 0)
  expect(variablesSentBy('AddSupportPersonMenuQuery')).toEqual([{orgId: 'org-acme'}])
  const shownPeople = menuItems().map(({textContent}) => textContent)
  expect(shownPeople).toHaveLength(2)
  expect(shownPeople[0]).toContain('Ana Lopez')
  expect(shownPeople[1]).toContain('Bryan Lee')
  await act(async () => menuItems()[1]!.click())
  await waitUntilInAct(() => variablesSentBy('useAddSupportThreadMemberMutation').length > 0)
  expect(variablesSentBy('useAddSupportThreadMemberMutation')).toEqual([
    {threadId: 'supportThread:open', userId: 'user-bryan'}
  ])
})
