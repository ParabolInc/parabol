import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import {
  Environment,
  type GraphQLResponse,
  Network,
  RecordSource,
  Store,
  type Variables
} from 'relay-runtime'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import GraphQLServerError from '../../../../utils/relay/GraphQLServerError'
import PageAccessRequestButtons from '../PageAccessRequestButtons'

const mockEmit = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () =>
    jest.requireActual('../../../../__generated__/useUpdatePageAccessMutation.graphql').default
}))
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: mockEmit}})
}))

let root: Root
let container: HTMLElement
let sentVariables: Variables[]
let refuseAnswer: (error: Error) => void

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(async () => {
  mockEmit.mockClear()
  sentVariables = []
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  const environment = new Environment({
    network: Network.create(
      (_request, variables) =>
        new Promise<GraphQLResponse>((_resolve, reject) => {
          sentVariables.push(variables)
          refuseAnswer = reject
        })
    ),
    store: new Store(new RecordSource())
  })
  await act(async () =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <PageAccessRequestButtons pageId='page:9' requesterId='user:riley' />
      </RelayEnvironmentProvider>
    )
  )
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const button = (label: string) =>
  Array.from(container.querySelectorAll('button')).find(({textContent}) => textContent === label)!
const click = async (label: string) => {
  await act(async () => button(label).click())
}
const buttonStates = () =>
  Array.from(container.querySelectorAll('button'), (answerButton) => [
    answerButton.textContent,
    answerButton.getAttribute('aria-disabled'),
    answerButton.disabled
  ])

test.each([
  ['Grant edit instead', 'editor'],
  ['Deny', null]
])('Grant edit instead grants edit and Deny denies (%s)', async (label, role) => {
  await click(label)
  expect(sentVariables).toEqual([
    {pageId: 'page:9', role, subjectType: 'user', subjectId: 'user:riley', unlinkApproved: false}
  ])
})

test('both wait while a call is in flight', async () => {
  await click('Deny')
  expect(buttonStates()).toEqual([
    ['Grant edit instead', 'true', false],
    ['Deny', 'true', false]
  ])
  expect(button('Deny').className).toContain('aria-disabled:opacity-50')
  expect(button('Grant edit instead').className).toContain('aria-disabled:opacity-50')
  expect(button('Deny').className).toContain('aria-disabled:focus-visible:opacity-100')
  expect(button('Grant edit instead').className).toContain(
    'aria-disabled:focus-visible:opacity-100'
  )
  await click('Grant edit instead')
  expect(sentVariables).toHaveLength(1)
})

test('a refused answer shows why, keeps focus on the pressed button, and both can be pressed again', async () => {
  const refusal = 'Restore this page from the trash before changing who can access it'
  act(() => button('Deny').focus())
  await click('Deny')
  expect(document.activeElement).toBe(button('Deny'))
  await act(async () =>
    refuseAnswer(
      new GraphQLServerError([
        {name: 'GraphQLError', message: refusal, extensions: {code: 'CONFLICT'}}
      ])
    )
  )
  expect(mockEmit).toHaveBeenCalledWith('addSnackbar', {
    key: 'answerPageAccessRequest',
    message: refusal,
    autoDismiss: 5
  })
  expect(buttonStates()).toEqual([
    ['Grant edit instead', 'false', false],
    ['Deny', 'false', false]
  ])
  expect(document.activeElement).toBe(button('Deny'))
})
