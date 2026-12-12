import '../../../tiptap/extensions/__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider, useLazyLoadQuery} from 'react-relay'
import {Environment, Network, RecordSource, Store} from 'relay-runtime'
import staffThreadViewQuery, {
  type StaffThreadViewQuery
} from '../../../__generated__/StaffThreadViewQuery.graphql'
import {plaintextToTipTap} from '../../../shared/tiptap/plaintextToTipTap'
import SupportMessageList from '../SupportMessageList'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (strings: TemplateStringsArray) => {
    const [, name] = strings.join('').match(/(?:fragment|query|mutation|subscription)\s+(\w+)/)!
    return jest.requireActual(`../../../__generated__/${name}.graphql`).default
  }
}))

const maya = {userId: null, name: 'Maya', picture: 'https://parabol.test/maya.png', isStaff: true}
const jo = {userId: 'user-jo', name: 'Jo', picture: 'https://parabol.test/jo.png', isStaff: false}
const threadWithANote = {
  viewer: {
    id: 'v',
    supportThread: {
      id: 't',
      status: 'open',
      isStaffStarted: false,
      organization: {id: 'o', name: 'Acme', tier: 'team', billingTier: 'team', picture: null},
      startedBy: {name: 'Jo', email: 'jo@acme.co', orgRole: null},
      members: [],
      typingAuthors: [],
      messages: [
        {
          id: 'm1',
          isInternal: false,
          createdAt: new Date(2026, 10, 30, 9, 5).toISOString(),
          editedAt: null,
          content: JSON.stringify(plaintextToTipTap('Can you check our invoice?')),
          author: jo
        },
        {
          id: 'm2',
          isInternal: true,
          createdAt: new Date(2026, 10, 30, 9, 12).toISOString(),
          editedAt: null,
          content: JSON.stringify(plaintextToTipTap('Their card expired last week')),
          author: maya
        }
      ]
    }
  }
}

const ThreadMessages = ({viewerId}: {viewerId?: string}) => {
  const data = useLazyLoadQuery<StaffThreadViewQuery>(staffThreadViewQuery, {threadId: 't'})
  const messages = data.viewer.supportThread?.messages
  return messages ? <SupportMessageList messages={messages} viewerId={viewerId} /> : null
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
  jest.useRealTimers()
})

const threadEnvironment = (data: Record<string, unknown> = threadWithANote) =>
  new Environment({
    network: Network.create(() => ({data})),
    store: new Store(new RecordSource())
  })

const renderThreadMessages = (environment: Environment, viewerId?: string) => {
  act(() => {
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <TooltipProvider>
          <ThreadMessages viewerId={viewerId} />
        </TooltipProvider>
      </RelayEnvironmentProvider>
    )
  })
}

test('an internal note is framed as one only staff see, and a reply is not', () => {
  renderThreadMessages(threadEnvironment())
  expect(container.textContent).toContain('Can you check our invoice?')
  const noteFrameLabels = Array.from(container.querySelectorAll('p')).filter(
    ({textContent}) => textContent === 'Internal note · only staff see this:'
  )
  expect(noteFrameLabels).toHaveLength(1)
  const noteFrameText = noteFrameLabels[0]!.parentElement!.textContent
  expect(noteFrameText).toContain('Their card expired last week')
  expect(noteFrameText).not.toContain('Can you check our invoice?')
})

test('a note from a deleted account is signed Deleted User, as the app names one', () => {
  const {supportThread} = threadWithANote.viewer
  const noteByDeletedAuthor = {...supportThread.messages[1]!, author: null}
  renderThreadMessages(
    threadEnvironment({
      viewer: {id: 'v', supportThread: {...supportThread, messages: [noteByDeletedAuthor]}}
    })
  )
  expect(container.textContent).toContain('Deleted User · 9:12 AM')
})

test('at midnight a day relabels without remounting its messages', () => {
  jest.useFakeTimers({
    doNotFake: [
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'setImmediate',
      'clearImmediate',
      'nextTick',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'hrtime',
      'performance'
    ]
  })
  const environment = threadEnvironment()
  jest.setSystemTime(new Date(2026, 10, 30, 23, 59))
  renderThreadMessages(environment)
  expect(container.textContent).toContain('Today 9:05 AM')
  const replyEditor = container.querySelector('.ProseMirror')
  jest.setSystemTime(new Date(2026, 11, 1, 0, 1))
  renderThreadMessages(environment)
  expect(container.textContent).toContain('Yesterday 9:05 AM')
  expect(container.contains(replyEditor)).toBe(true)
})

const authorLines = () =>
  Array.from(container.querySelectorAll('span.font-semibold'), ({textContent}) => textContent)

test('the viewer’s own messages read You', () => {
  renderThreadMessages(threadEnvironment(), jo.userId)
  expect(authorLines()).toEqual(['You'])
})

test('the staff view still shows names', () => {
  renderThreadMessages(threadEnvironment())
  expect(authorLines()).toEqual(['Jo'])
})

test('a deleted author is never You, with or without a viewer', () => {
  const {supportThread} = threadWithANote.viewer
  const replyByDeletedAuthor = {...supportThread.messages[0]!, author: null}
  const environment = threadEnvironment({
    viewer: {id: 'v', supportThread: {...supportThread, messages: [replyByDeletedAuthor]}}
  })
  renderThreadMessages(environment)
  expect(authorLines()).toEqual(['Deleted User'])
  renderThreadMessages(environment, jo.userId)
  expect(authorLines()).toEqual(['Deleted User'])
})

const editedAt = new Date(2026, 10, 30, 10, 15).toISOString()
const {supportThread: threadWithANoteAndAReply} = threadWithANote.viewer

const threadWithMessages = (messages: Record<string, unknown>[]) => ({
  viewer: {id: 'v', supportThread: {...threadWithANoteAndAReply, messages}}
})

test('an edited reply reads "· Edited" right after its time', () => {
  const [reply] = threadWithANoteAndAReply.messages
  renderThreadMessages(threadEnvironment(threadWithMessages([{...reply, editedAt}])))
  expect(container.textContent).toContain('Jo9:05 AM · Edited')
})

test('a reply never edited shows no label', () => {
  renderThreadMessages(threadEnvironment())
  expect(container.textContent).not.toContain('Edited')
})

test('an edited internal note shows "· Edited" in its footer', () => {
  const [, note] = threadWithANoteAndAReply.messages
  renderThreadMessages(threadEnvironment(threadWithMessages([{...note, editedAt}])))
  expect(container.textContent).toContain('Maya · 9:12 AM · Edited')
})

test('the customer pane shows "· Edited" on an edited staff reply', () => {
  const [reply] = threadWithANoteAndAReply.messages
  const staffReply = {...reply, author: maya, editedAt}
  renderThreadMessages(threadEnvironment(threadWithMessages([staffReply])), jo.userId)
  expect(authorLines()).toEqual(['Maya'])
  expect(container.textContent).toContain('Parabol9:05 AM · Edited')
})

test('a row shows new content when its message changes, without remounting', () => {
  const environment = threadEnvironment()
  renderThreadMessages(environment)
  const replyEditor = container.querySelector('.ProseMirror')
  expect(container.textContent).not.toContain('Edited')
  act(() => {
    environment.commitUpdate((store) => {
      const reply = store.get('m1')!
      reply.setValue(
        JSON.stringify(plaintextToTipTap('Can you check our latest invoice?')),
        'content'
      )
      reply.setValue(editedAt, 'editedAt')
    })
  })
  expect(container.textContent).toContain('Can you check our latest invoice?')
  expect(container.textContent).not.toContain('Can you check our invoice?')
  expect(container.textContent).toContain('· Edited')
  expect(container.contains(replyEditor)).toBe(true)
})
