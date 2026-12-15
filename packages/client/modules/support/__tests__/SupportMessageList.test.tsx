import '../../../tiptap/extensions/__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
import type {Editor} from '@tiptap/core'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider, useLazyLoadQuery} from 'react-relay'
import {Environment, Network, RecordSource, Store} from 'relay-runtime'
import staffThreadViewQuery, {
  type StaffThreadViewQuery
} from '../../../__generated__/StaffThreadViewQuery.graphql'
import type Atmosphere from '../../../Atmosphere'
import {useTipTapCommentEditor} from '../../../hooks/useTipTapCommentEditor'
import {plaintextToTipTap} from '../../../shared/tiptap/plaintextToTipTap'
import SupportMessageList from '../SupportMessageList'
import {discardPendingMessage, enqueueSupportMessage, getPendingMessages} from '../supportSendQueue'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (strings: TemplateStringsArray) => {
    const [, name] = strings.join('').match(/(?:fragment|query|mutation|subscription)\s+(\w+)/)!
    return jest.requireActual(`../../../__generated__/${name}.graphql`).default
  }
}))
const mockExecute = jest.fn()
jest.mock('../../../mutations/useUpdateSupportMessageMutation', () => ({
  __esModule: true,
  default: () => [mockExecute, false]
}))

jest.mock('../../../hooks/useSignInAndReturn', () => ({useSignInAndReturn: () => () => {}}))

jest.mock('../../../hooks/useTipTapCommentEditor', () => {
  const actual = jest.requireActual('../../../hooks/useTipTapCommentEditor')
  return {...actual, useTipTapCommentEditor: jest.fn(actual.useTipTapCommentEditor)}
})

const maya = {userId: null, name: 'Maya', picture: 'https://parabol.test/maya.png', isStaff: true}
const jo = {userId: 'user-jo', name: 'Jo', picture: 'https://parabol.test/jo.png', isStaff: false}
const threadWithANote = {
  viewer: {
    id: 'v',
    highestTier: 'starter',
    preferredName: 'Maya',
    picture: 'https://parabol.test/maya.png',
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

const ThreadMessages = ({
  viewerId,
  editableAuthorId,
  canSeeInternalNotes
}: {
  viewerId?: string
  editableAuthorId?: string
  canSeeInternalNotes?: boolean
}) => {
  const data = useLazyLoadQuery<StaffThreadViewQuery>(staffThreadViewQuery, {threadId: 't'})
  const messages = data.viewer.supportThread?.messages
  return messages ? (
    <SupportMessageList
      messages={messages}
      threadId='t'
      viewerId={viewerId}
      editableAuthorId={editableAuthorId}
      canSeeInternalNotes={canSeeInternalNotes}
    />
  ) : null
}

let root: Root
let container: HTMLElement

beforeEach(() => {
  mockExecute.mockReset()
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

const renderThreadMessages = (
  environment: Environment,
  viewerId?: string,
  editableAuthorId?: string
) => {
  act(() => {
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <TooltipProvider>
          <ThreadMessages viewerId={viewerId} editableAuthorId={editableAuthorId} />
        </TooltipProvider>
      </RelayEnvironmentProvider>
    )
  })
}

const renderThreadMessagesWithNodeViews = async (environment: Environment) => {
  await act(async () => {
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <ThreadMessages />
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
      viewer: {
        id: 'v',
        highestTier: 'starter',
        preferredName: 'Maya',
        picture: 'https://parabol.test/maya.png',
        supportThread: {...supportThread, messages: [noteByDeletedAuthor]}
      }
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
    viewer: {
      id: 'v',
      highestTier: 'starter',
      preferredName: 'Maya',
      picture: 'https://parabol.test/maya.png',
      supportThread: {...supportThread, messages: [replyByDeletedAuthor]}
    }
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

const staffViewerId = 'user-maya'
const mayaAsViewer = {...maya, userId: staffViewerId}
const sam = {
  userId: 'user-sam',
  name: 'Sam',
  picture: 'https://parabol.test/sam.png',
  isStaff: true
}
const staffMessage = (
  id: string,
  isInternal: boolean,
  text: string,
  author: Record<string, unknown>
) => ({
  id,
  isInternal,
  createdAt: new Date(2026, 10, 30, 9, 20).toISOString(),
  editedAt: null,
  content: JSON.stringify(plaintextToTipTap(text)),
  author
})
const threadWithStaffMessages = threadWithMessages([
  staffMessage('r1', false, 'We refunded it', mayaAsViewer),
  staffMessage('n1', true, 'Refund approved', mayaAsViewer),
  staffMessage('r2', false, 'Anything else?', sam),
  staffMessage('n2', true, 'Sam took over', sam)
])

const flushMenu = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 30)))
const actionButtons = () =>
  Array.from(container.querySelectorAll<HTMLButtonElement>('button[aria-label="Message actions"]'))
const rowOf = (text: string) =>
  Array.from(container.querySelectorAll<HTMLElement>('.group')).find(({textContent}) =>
    textContent?.includes(text)
  )!
const editorIn = (row: HTMLElement) =>
  row.querySelector('.ProseMirror') as HTMLElement & {editor: Editor}
const pressKey = (target: Element, key: string, shiftKey = false) =>
  act(() => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', {key, shiftKey, bubbles: true, cancelable: true})
    )
  })

const startEditing = async (text: string, threadData = threadWithStaffMessages) => {
  const environment = threadEnvironment(threadData)
  renderThreadMessages(environment, undefined, staffViewerId)
  const row = rowOf(text)
  const trigger = row.querySelector<HTMLButtonElement>('button[aria-label="Message actions"]')!
  act(() => trigger.focus())
  pressKey(trigger, 'Enter')
  await flushMenu()
  const editItem = Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(
    ({textContent}) => textContent === 'Edit'
  )!
  act(() => editItem.click())
  await flushMenu()
  const editorElement = editorIn(row)
  const {editor} = editorElement
  const typeAtEnd = (addedText: string) =>
    act(() => {
      editor
        .chain()
        .setTextSelection(editor.state.doc.content.size - 1)
        .insertContent(addedText)
        .run()
    })
  return {environment, row, editorElement, editor, typeAtEnd}
}

const isEditingIn = (row: HTMLElement) =>
  editorIn(row).getAttribute('contenteditable') === 'true' &&
  !!row.textContent?.includes('Enter to save · Esc to cancel')

test('your own reply and note have a ⋯ menu with Edit; another staff member’s have none', async () => {
  renderThreadMessages(threadEnvironment(threadWithStaffMessages), undefined, staffViewerId)
  const triggerRows = actionButtons().map((button) => button.closest('.group')!.textContent)
  expect(triggerRows).toHaveLength(2)
  expect(triggerRows[0]).toContain('We refunded it')
  expect(triggerRows[1]).toContain('Refund approved')
  expect(authorLines()).toEqual(['Maya', 'Sam'])
})

test('the customer view has no ⋯ menu, even on the viewer’s own messages', () => {
  renderThreadMessages(threadEnvironment(), jo.userId)
  expect(authorLines()).toEqual(['You'])
  expect(actionButtons()).toHaveLength(0)
})

test('Edit turns the message into an editor in place with "Enter to save · Esc to cancel"', async () => {
  const {row} = await startEditing('We refunded it')
  expect(isEditingIn(row)).toBe(true)
  expect(row.querySelector('button[aria-label="Message actions"]')).toBeNull()
  expect(isEditingIn(rowOf('Refund approved'))).toBe(false)
})

test('choosing Edit puts the caret in the editor, framed as a field', async () => {
  const {editorElement} = await startEditing('Refund approved')
  expect(editorElement.contains(document.activeElement)).toBe(true)
  expect(editorElement.parentElement!.className).toContain('border-hairline-field')
})

const actionsTriggerIn = (row: HTMLElement) =>
  row.querySelector<HTMLButtonElement>('button[aria-label="Message actions"]')

test('Enter saves the new text and closes the editor', async () => {
  const {row, editorElement, typeAtEnd} = await startEditing('Refund approved')
  typeAtEnd(' by finance')
  pressKey(editorElement, 'Enter')
  expect(mockExecute).toHaveBeenCalledTimes(1)
  const [{variables, onCompleted}] = mockExecute.mock.calls[0]
  expect(variables).toEqual({
    messageId: 'n1',
    content: expect.stringContaining('Refund approved by finance')
  })
  act(() => onCompleted())
  expect(isEditingIn(row)).toBe(false)
  expect(editorElement.getAttribute('contenteditable')).toBe('false')
  expect(editorElement.parentElement!.className).not.toContain('border-hairline-field')
  expect(document.activeElement).toBe(actionsTriggerIn(row))
})

test('Shift+Enter makes a new line and does not save', async () => {
  const {row, editorElement, editor} = await startEditing('We refunded it')
  pressKey(editorElement, 'Enter', true)
  expect(mockExecute).not.toHaveBeenCalled()
  expect(JSON.stringify(editor.getJSON())).toContain('hardBreak')
  expect(isEditingIn(row)).toBe(true)
})

test('Esc restores the old text and closes the editor, sending nothing', async () => {
  const {row, editorElement, typeAtEnd} = await startEditing('We refunded it')
  typeAtEnd(' twice')
  pressKey(editorElement, 'Escape')
  expect(mockExecute).not.toHaveBeenCalled()
  expect(isEditingIn(row)).toBe(false)
  expect(editorElement.textContent).toBe('We refunded it')
  expect(document.activeElement).toBe(actionsTriggerIn(row))
})

test('blur keeps the editor open and sends nothing', async () => {
  const {row, editor, typeAtEnd} = await startEditing('We refunded it')
  typeAtEnd(' today')
  act(() => {
    editor.commands.blur()
  })
  expect(mockExecute).not.toHaveBeenCalled()
  expect(isEditingIn(row)).toBe(true)
  expect(editor.getText()).toBe('We refunded it today')
})

test('Enter with nothing changed closes the editor and sends nothing', async () => {
  const {row, editorElement} = await startEditing('We refunded it')
  pressKey(editorElement, 'Enter')
  expect(mockExecute).not.toHaveBeenCalled()
  expect(isEditingIn(row)).toBe(false)
})

test('a refused save shows its error and keeps the editor open', async () => {
  const {row, editorElement, editor} = await startEditing('We refunded it')
  act(() => {
    editor.commands.clearContent()
  })
  pressKey(editorElement, 'Enter')
  const [{onError}] = mockExecute.mock.calls[0]
  act(() => onError(new Error('A message needs some text or an attachment')))
  expect(row.querySelector('[role="alert"]')?.textContent).toBe(
    'A message needs some text or an attachment'
  )
  expect(row.textContent).not.toContain('Enter to save · Esc to cancel')
  expect(editorElement.getAttribute('contenteditable')).toBe('true')
})

test('typing after a refused save clears its error', async () => {
  const {row, editorElement, editor, typeAtEnd} = await startEditing('We refunded it')
  act(() => {
    editor.commands.clearContent()
  })
  pressKey(editorElement, 'Enter')
  const [{onError}] = mockExecute.mock.calls[0]
  act(() => onError(new Error('A message needs some text or an attachment')))
  expect(row.querySelector('[role="alert"]')).not.toBeNull()
  typeAtEnd('W')
  expect(row.querySelector('[role="alert"]')).toBeNull()
  expect(row.textContent).toContain('Enter to save · Esc to cancel')
})

test('Enter and Esc do nothing while a message is not being edited', () => {
  renderThreadMessages(threadEnvironment(threadWithStaffMessages), undefined, staffViewerId)
  const editorElement = editorIn(rowOf('We refunded it'))
  pressKey(editorElement, 'Enter')
  pressKey(editorElement, 'Escape')
  expect(mockExecute).not.toHaveBeenCalled()
  expect(editorElement.textContent).toBe('We refunded it')
})

test('a live update while editing keeps the draft, and shows once the editor closes', async () => {
  const {environment, row, editor, editorElement, typeAtEnd} = await startEditing('We refunded it')
  typeAtEnd(' today')
  act(() => {
    environment.commitUpdate((store) => {
      store
        .get('r1')!
        .setValue(JSON.stringify(plaintextToTipTap('We refunded it in full')), 'content')
    })
  })
  expect(editor.getText()).toBe('We refunded it today')
  pressKey(editorElement, 'Escape')
  expect(isEditingIn(row)).toBe(false)
  expect(editorElement.textContent).toBe('We refunded it in full')
})

test('Enter on an untouched draft sends nothing, even after the message changed elsewhere', async () => {
  const {environment, row, editorElement} = await startEditing('We refunded it')
  act(() => {
    environment.commitUpdate((store) => {
      store
        .get('r1')!
        .setValue(JSON.stringify(plaintextToTipTap('We refunded it in full')), 'content')
    })
  })
  pressKey(editorElement, 'Enter')
  expect(mockExecute).not.toHaveBeenCalled()
  expect(isEditingIn(row)).toBe(false)
  expect(editorElement.textContent).toBe('We refunded it in full')
})

const chartSrc = (scope: string) => `https://parabol.test/assets/${scope}/1/assets/chart.avif`
const staffMessageWithImage = (id: string, isInternal: boolean, text: string, scope: string) => ({
  ...staffMessage(id, isInternal, text, mayaAsViewer),
  content: JSON.stringify({
    type: 'doc',
    content: [
      {type: 'paragraph', content: [{type: 'text', text}]},
      {type: 'imageBlock', attrs: {src: chartSrc(scope)}}
    ]
  })
})
const threadWithStaffImages = threadWithMessages([
  staffMessageWithImage('r1', false, 'See the chart', 'Support'),
  staffMessageWithImage('n1', true, 'Chart for finance', 'SupportNote')
])

test('Enter on an untouched message with an image sends nothing', async () => {
  const {row, editorElement} = await startEditing('See the chart', threadWithStaffImages)
  pressKey(editorElement, 'Enter')
  expect(mockExecute).not.toHaveBeenCalled()
  expect(isEditingIn(row)).toBe(false)
})

const attachmentContent = JSON.stringify({
  type: 'doc',
  content: [
    {type: 'paragraph', content: [{type: 'text', text: 'Here it is'}]},
    {type: 'imageBlock', attrs: {src: 'https://parabol.test/assets/Support/1/assets/a.avif'}},
    {
      type: 'fileBlock',
      attrs: {
        src: 'https://parabol.test/assets/Support/1/assets/Plans-Acme.pdf',
        name: 'Plans-Acme.pdf',
        size: 240000,
        fileType: 'application/pdf'
      }
    }
  ]
})

test('a message with an image and a file shows its text, the image and the file row', async () => {
  const {supportThread} = threadWithANote.viewer
  const replyWithAttachments = {...supportThread.messages[0]!, content: attachmentContent}
  await renderThreadMessagesWithNodeViews(
    threadEnvironment({
      viewer: {
        id: 'v',
        highestTier: 'starter',
        preferredName: 'Maya',
        picture: 'https://parabol.test/maya.png',
        supportThread: {...supportThread, messages: [replyWithAttachments]}
      }
    })
  )
  expect(container.textContent).toContain('Here it is')
  expect(container.querySelector('img[src$="/assets/Support/1/assets/a.avif"]')).not.toBeNull()
  expect(container.textContent).toContain('Plans-Acme.pdf')
})

test('an internal note shows its attachments too', async () => {
  const {supportThread} = threadWithANote.viewer
  const noteWithAttachments = {...supportThread.messages[1]!, content: attachmentContent}
  await renderThreadMessagesWithNodeViews(
    threadEnvironment({
      viewer: {
        id: 'v',
        highestTier: 'starter',
        preferredName: 'Maya',
        picture: 'https://parabol.test/maya.png',
        supportThread: {...supportThread, messages: [noteWithAttachments]}
      }
    })
  )
  expect(container.querySelector('img[src$="/assets/Support/1/assets/a.avif"]')).not.toBeNull()
  expect(container.textContent).toContain('Plans-Acme.pdf')
})

test('a reply’s attachments are scoped to Support and a note’s to SupportNote, both by thread', () => {
  const commentEditor = jest.mocked(useTipTapCommentEditor)
  commentEditor.mockClear()
  renderThreadMessages(threadEnvironment())
  const scopes = commentEditor.mock.calls.map(([, {attachments}]) => attachments)
  expect(scopes).toEqual([
    {assetScope: 'Support', scopeKey: 't', highestTier: 'starter', acceptsFiles: true},
    {assetScope: 'SupportNote', scopeKey: 't', highestTier: 'starter', acceptsFiles: true}
  ])
})

test('a note waiting to post shows in the staff view and never in the customer view', async () => {
  const environment = threadEnvironment()
  act(() =>
    enqueueSupportMessage({} as Atmosphere, {
      threadId: 't',
      isInternal: true,
      contentJSON: {
        type: 'doc',
        content: [
          {type: 'paragraph', content: [{type: 'text', text: 'Waiting staff note'}]},
          {type: 'imageBlock', attrs: {src: 'blob:https://parabol.test/never-uploaded'}}
        ]
      },
      localSrcs: ['blob:https://parabol.test/never-uploaded'],
      author: {name: 'Maya', picture: 'https://parabol.test/maya.png'}
    })
  )
  await act(async () => {
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <ThreadMessages viewerId='user-jo' />
      </RelayEnvironmentProvider>
    )
  })
  expect(container.textContent).not.toContain('Waiting staff note')
  await act(async () => {
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <ThreadMessages canSeeInternalNotes />
      </RelayEnvironmentProvider>
    )
  })
  expect(container.textContent).toContain('Waiting staff note')
  getPendingMessages('t').forEach(({id}) => act(() => discardPendingMessage(id)))
})

test.each([
  ['reply', 'r1', 'See the chart', 'Support'],
  ['note', 'n1', 'Chart for finance', 'SupportNote']
])(
  'editing your own %s shows its image in the edit box and keeps it on save',
  async (_kind, messageId, text, scope) => {
    const {row, editorElement, editor} = await startEditing(text, threadWithStaffImages)
    expect(isEditingIn(row)).toBe(true)
    expect(editorElement.querySelector(`img[src="${chartSrc(scope)}"]`)).not.toBeNull()
    act(() => {
      editor
        .chain()
        .setTextSelection(text.length + 1)
        .insertContent(' from March')
        .run()
    })
    pressKey(editorElement, 'Enter')
    expect(mockExecute).toHaveBeenCalledTimes(1)
    const [{variables}] = mockExecute.mock.calls[0]
    expect(variables.messageId).toBe(messageId)
    expect(JSON.parse(variables.content).content.slice(0, 2)).toEqual([
      {type: 'paragraph', content: [{type: 'text', text: `${text} from March`}]},
      expect.objectContaining({
        type: 'imageBlock',
        attrs: expect.objectContaining({src: chartSrc(scope)})
      })
    ])
  }
)

test('the edit box takes no dropped or pasted files, so Save never waits on an upload', async () => {
  const {editor} = await startEditing('See the chart', threadWithStaffImages)
  expect(editor.isEditable).toBe(true)
  expect(editor.extensionManager.extensions.map(({name}) => name)).not.toContain('fileHandler')
})
