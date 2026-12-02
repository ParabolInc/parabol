import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
import type {Editor} from '@tiptap/core'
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
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import StaffReplyBox from '../StaffReplyBox'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (strings: TemplateStringsArray) => {
    const [, name] = strings.join('').match(/(?:fragment|query|mutation|subscription)\s+(\w+)/)!
    return jest.requireActual(`../../../../__generated__/${name}.graphql`).default
  }
}))
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: jest.fn()}})
}))

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {DOMRect: happyWindow.DOMRect})
})

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

test('after switching to Internal note, Enter sends a note', () => {
  const fetchFn = jest.fn(
    (_request: RequestParameters, _variables: Variables) => new Promise<GraphQLResponse>(() => {})
  )
  const environment = new Environment({
    network: Network.create(fetchFn),
    store: new Store(new RecordSource())
  })
  act(() => {
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <TooltipProvider>
          <StaffReplyBox threadId='t' onSent={() => {}} />
        </TooltipProvider>
      </RelayEnvironmentProvider>
    )
  })
  const noteButton = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === 'Internal note'
  )!
  act(() => noteButton.click())
  expect(container.querySelector('[data-placeholder]')?.getAttribute('data-placeholder')).toBe(
    'Write an internal note'
  )
  const editorElement = container.querySelector('.ProseMirror') as HTMLElement & {editor: Editor}
  act(() => {
    editorElement.editor.commands.insertContent('Psst')
  })
  act(() => {
    editorElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}))
  })
  expect(fetchFn.mock.calls[0]![1]).toEqual({
    threadId: 't',
    content: expect.stringContaining('Psst'),
    isInternal: true
  })
})
