import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import {
  createOperationDescriptor,
  Environment,
  type GraphQLResponse,
  type GraphQLTaggedNode,
  getRequest,
  Network,
  Observable,
  RecordSource,
  Store
} from 'relay-runtime'
import type {TaskFooterTeamAssigneeMenu_task$key} from '../../../../__generated__/TaskFooterTeamAssigneeMenu_task.graphql'
import taskFooterTeamAssigneeMenuQuery from '../../../../__generated__/TaskFooterTeamAssigneeMenuQuery.graphql'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import {Menu} from '../../../../ui/Menu/Menu'
import sleep from '../../../../utils/sleep'
import TaskFooterTeamAssigneeMenuRoot from '../TaskFooterTeamAssigneeMenuRoot'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (strings: TemplateStringsArray) => {
    const [, name] = strings.join('').match(/(?:fragment|query|mutation|subscription)\s+(\w+)/)!
    return jest.requireActual(`../../../../__generated__/${name}.graphql`).default
  }
}))
jest.mock('../../../../hooks/useQueryLoaderNow', () => ({
  __esModule: true,
  default: (query: GraphQLTaggedNode) => {
    const {loadQuery, useRelayEnvironment} = jest.requireActual('react-relay')
    const environment = useRelayEnvironment()
    const [queryRef] = jest.requireActual('react').useState(() => loadQuery(environment, query, {}))
    return queryRef
  }
}))

const teamsResponse = {
  data: {
    viewer: {
      id: 'user1',
      teams: ['Beta', 'Gamma'].map((name) => ({
        id: `team${name}`,
        name,
        orgId: 'org1',
        organization: {id: 'org1', name: 'Acme'},
        teamMembers: [{id: `team${name}::user1`, userId: 'user1'}]
      }))
    }
  }
}

const taskRef = {
  __id: 'task1',
  __fragments: {TaskFooterTeamAssigneeMenu_task: {}},
  __fragmentOwner: createOperationDescriptor(getRequest(taskFooterTeamAssigneeMenuQuery), {})
    .request
} as unknown as TaskFooterTeamAssigneeMenu_task$key

let root: Root
let container: HTMLElement
let answerTeamsQuery: (response: GraphQLResponse) => void

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(async () => {
  const environment = new Environment({
    network: Network.create(() =>
      Observable.create<GraphQLResponse>((sink) => {
        answerTeamsQuery = (response) => {
          sink.next(response)
          sink.complete()
        }
      })
    ),
    store: new Store(
      new RecordSource({
        task1: {
          __id: 'task1',
          __typename: 'Task',
          id: 'task1',
          userId: 'user1',
          team: {__ref: 'teamBeta'},
          taskService: null
        },
        teamBeta: {__id: 'teamBeta', __typename: 'Team', id: 'teamBeta'}
      })
    )
  })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <Menu trigger={<button type='button'>Beta</button>}>
          <TaskFooterTeamAssigneeMenuRoot
            task={taskRef}
            useTaskChild={() => {}}
            onRequestIntegration={() => {}}
          />
        </Menu>
      </RelayEnvironmentProvider>
    )
  )
})

afterEach(async () => {
  await act(async () => {
    root.unmount()
    await sleep(30)
  })
  document.body.replaceChildren()
})

const menuTrigger = () => container.querySelector('button')!
const openMenu = () => document.querySelector<HTMLElement>('[role=menu]')
const teamItemNames = () =>
  Array.from(document.querySelectorAll('[role^=menuitem]')).map(({textContent}) => textContent)

test('the menu stays open, with focus in it, when the teams arrive after it opens', async () => {
  await act(async () => {
    menuTrigger().dispatchEvent(
      new happyWindow.PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        button: 0
      }) as unknown as Event
    )
    await sleep(30)
  })
  const loadingMenu = openMenu()
  expect(loadingMenu).not.toBeNull()
  expect(teamItemNames()).toEqual([])
  await act(async () => {
    answerTeamsQuery(teamsResponse)
    await sleep(30)
  })
  expect(openMenu()).toBe(loadingMenu)
  expect(openMenu()!.textContent).toContain('Move to')
  expect(teamItemNames()).toEqual(['Beta', 'Gamma'])
  expect(openMenu()!.contains(document.activeElement)).toBe(true)
})
