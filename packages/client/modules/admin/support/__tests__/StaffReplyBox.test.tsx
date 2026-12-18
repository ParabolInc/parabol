import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
import type {Editor} from '@tiptap/core'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {commitMutation as commitMutationReal, RelayEnvironmentProvider} from 'react-relay'
import {
  Environment,
  type GraphQLResponse,
  Network,
  RecordSource,
  type RequestParameters,
  Store,
  type Variables
} from 'relay-runtime'
import type {AssetScopeEnum} from '../../../../__generated__/useUploadUserAssetMutation.graphql'
import type Atmosphere from '../../../../Atmosphere'
import uploadCommentAttachmentFiles from '../../../../tiptap/extensions/attachments/uploadCommentAttachmentFiles'
import {startUpload} from '../../../../tiptap/extensions/fileUpload/uploadRegistry'
import waitUntilInAct from '../../../../utils/__tests__/waitUntilInAct'
import addedReply from '../../../support/__tests__/addSupportMessageResponse'
import {discardPendingMessage, getPendingMessages} from '../../../support/supportSendQueue'
import StaffReplyBox from '../StaffReplyBox'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (strings: TemplateStringsArray) => {
    const [, name] = strings.join('').match(/(?:fragment|query|mutation|subscription)\s+(\w+)/)!
    return jest.requireActual(`../../../../__generated__/${name}.graphql`).default
  }
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  commitMutation: jest.fn(() => ({dispose: () => {}}))
}))
const mockEmit = jest.fn()
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: mockEmit}})
}))

const typingReply = {threadId: 't', isTyping: true, isInternal: false}
const typingNote = {threadId: 't', isTyping: true, isInternal: true}
const typingStopped = {threadId: 't', isTyping: false, isInternal: false}
const acceptTyping = async () => ({data: {setSupportTyping: {thread: {id: 't'}}}})
const neverAnswer = () => new Promise<GraphQLResponse>(() => {})
const answerSentCalls = () => act(() => new Promise<void>((resolve) => setTimeout(resolve)))
const fakeIntervalsOnly: Parameters<typeof jest.useFakeTimers>[0] = {
  doNotFake: [
    'Date',
    'setTimeout',
    'clearTimeout',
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
}

let root: Root
let container: HTMLElement

beforeEach(() => {
  mockEmit.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  getPendingMessages('t').forEach(({id}) => act(() => discardPendingMessage(id)))
  act(() => root.unmount())
  container.remove()
  jest.useRealTimers()
})

const clickButton = (label: string) => {
  const button = Array.from(container.querySelectorAll('button')).find(
    ({textContent}) => textContent === label
  )!
  act(() => button.click())
}

const renderReplyBox = (
  sendToServer: (variables: Variables) => Promise<GraphQLResponse>,
  onSent = () => {},
  sendTypingToServer: (variables: Variables) => Promise<GraphQLResponse> = acceptTyping
) => {
  const fetchFn = jest.fn((request: RequestParameters, variables: Variables) =>
    request.name === 'useSetSupportTypingMutation'
      ? sendTypingToServer(variables)
      : sendToServer(variables)
  )
  const variablesSentBy = (operationName: string) =>
    fetchFn.mock.calls
      .filter(([request]) => request.name === operationName)
      .map(([, variables]) => variables)
  const sentMessages = () => variablesSentBy('useAddSupportMessageMutation')
  const typingCalls = () => variablesSentBy('useSetSupportTypingMutation')
  const environment = new Environment({
    network: Network.create(fetchFn),
    store: new Store(new RecordSource())
  })
  act(() => {
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <TooltipProvider delayDuration={0}>
          <StaffReplyBox
            threadId='t'
            highestTier='starter'
            author={{name: 'Maya', picture: 'https://parabol.test/maya.png'}}
            onSent={onSent}
          />
        </TooltipProvider>
      </RelayEnvironmentProvider>
    )
  })
  const editorElement = container.querySelector('.ProseMirror') as HTMLElement & {editor: Editor}
  const {editor} = editorElement
  const type = (text: string) => act(() => editor.commands.insertContent(text))
  const pressEnter = () => {
    editorElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}))
  }
  return {editor, type, pressEnter, sentMessages, typingCalls}
}

test('after switching to Internal note, Enter sends a note', async () => {
  const {sentMessages, type, pressEnter} = renderReplyBox(neverAnswer)
  clickButton('Internal note')
  const composerPanel = container.querySelector('[role="tabpanel"]')!
  expect(composerPanel.getAttribute('aria-label')).toBe('Internal note')
  expect(composerPanel.querySelector('.ProseMirror')).not.toBeNull()
  expect(container.querySelector('[data-placeholder]')?.getAttribute('data-placeholder')).toBe(
    'Write an internal note'
  )
  type('Psst')
  await act(async () => pressEnter())
  expect(sentMessages()[0]).toEqual({
    threadId: 't',
    content: expect.stringContaining('Psst'),
    isInternal: true
  })
})

test('screen readers name the editor Write a reply, and Write an internal note in a note', () => {
  renderReplyBox(neverAnswer)
  const editorName = () => container.querySelector('.ProseMirror')!.getAttribute('aria-label')
  expect(editorName()).toBe('Write a reply')
  clickButton('Internal note')
  expect(editorName()).toBe('Write an internal note')
})

test('a reply is not sent as a note', async () => {
  const {sentMessages, type, pressEnter} = renderReplyBox(neverAnswer)
  type('Hello')
  await act(async () => pressEnter())
  expect(sentMessages()[0]).toEqual({
    threadId: 't',
    content: expect.stringContaining('Hello'),
    isInternal: false
  })
})

test('a send the server refuses keeps the text', async () => {
  const {sentMessages, editor, type, pressEnter} = renderReplyBox(async () => {
    throw new Error('This message is too long')
  })
  type('Hello')
  await act(async () => pressEnter())
  expect(sentMessages()).toHaveLength(1)
  expect(editor.getText()).toBe('Hello')
})

test('a successful send clears the text the way the app clears a sent comment', async () => {
  const onSent = jest.fn()
  const {editor, type, pressEnter} = renderReplyBox(async () => ({data: addedReply}), onSent)
  const clearedOnSubmit = jest.fn()
  editor.on('clearOnSubmit', clearedOnSubmit)
  type('Hello')
  await act(async () => pressEnter())
  expect(editor.isEmpty).toBe(true)
  expect(clearedOnSubmit).toHaveBeenCalledTimes(1)
  expect(onSent).toHaveBeenCalledTimes(1)
})

test('text typed while a send is in flight survives the send', async () => {
  let finishSend: (response: GraphQLResponse) => void = () => {}
  const {editor, type, pressEnter} = renderReplyBox(
    () =>
      new Promise((resolve) => {
        finishSend = resolve
      })
  )
  const clearedOnSubmit = jest.fn()
  editor.on('clearOnSubmit', clearedOnSubmit)
  type('Hello')
  act(() => pressEnter())
  type(' again')
  await act(async () => finishSend({data: addedReply}))
  expect(editor.getText()).toBe('Hello again')
  expect(clearedOnSubmit).not.toHaveBeenCalled()
})

test('typing a reply tells the server once', async () => {
  const {type, typingCalls} = renderReplyBox(neverAnswer)
  type('Hel')
  await answerSentCalls()
  type('lo')
  await answerSentCalls()
  expect(typingCalls()).toEqual([typingReply])
})

test('switching to Internal note while typing moves the typing to the note', async () => {
  const {type, typingCalls} = renderReplyBox(neverAnswer)
  type('Hello')
  clickButton('Internal note')
  await answerSentCalls()
  expect(typingCalls()).toEqual([typingReply, typingNote])
})

test('sending ends the typing', async () => {
  const {type, pressEnter, typingCalls} = renderReplyBox(async () => ({data: addedReply}))
  type('Hello')
  await act(async () => pressEnter())
  await answerSentCalls()
  expect(typingCalls()).toEqual([typingReply, typingStopped])
})

test('leaving the thread while typing ends the typing, even before the start is answered', async () => {
  const {type, typingCalls} = renderReplyBox(neverAnswer)
  type('Hello')
  act(() => root.unmount())
  await answerSentCalls()
  expect(typingCalls()).toEqual([typingReply, typingStopped])
})

test('a refused typing call shows nothing', async () => {
  const {type, typingCalls} = renderReplyBox(neverAnswer, undefined, async () => {
    throw new Error('Too many requests')
  })
  type('Hello')
  await answerSentCalls()
  expect(typingCalls()).toEqual([typingReply])
  expect(mockEmit).not.toHaveBeenCalledWith('addSnackbar', expect.anything())
})

test('a typing change made while the last one is on its way waits, then sends only the latest', async () => {
  let answerTyping = () => {}
  const {type, typingCalls} = renderReplyBox(
    neverAnswer,
    undefined,
    () =>
      new Promise((resolve) => {
        answerTyping = () => resolve({data: {setSupportTyping: {thread: {id: 't'}}}})
      })
  )
  type('Hello')
  clickButton('Internal note')
  clickButton('Reply')
  clickButton('Internal note')
  expect(typingCalls()).toEqual([typingReply])
  await act(async () => answerTyping())
  expect(typingCalls()).toEqual([typingReply, typingNote])
})

test('typing for minutes on end renews the typing before the server lets it lapse', async () => {
  jest.useFakeTimers(fakeIntervalsOnly)
  const {type, pressEnter, typingCalls} = renderReplyBox(async () => ({data: addedReply}))
  type('Hello')
  await act(async () => jest.advanceTimersByTime(4 * 60_000))
  expect(typingCalls()).toEqual([typingReply, typingReply])
  await act(async () => pressEnter())
  await act(async () => jest.advanceTimersByTime(10 * 60_000))
  expect(typingCalls()).toEqual([typingReply, typingReply, typingStopped])
})

describe('a message that waits for its image', () => {
  const commitMutation = jest.mocked(commitMutationReal)
  const queuedCommits = (operationName: string) =>
    commitMutation.mock.calls
      .map(([, config]) => config as unknown as {mutation: {params: {name: string}}})
      .filter(({mutation}) => mutation.params.name === operationName) as unknown as {
      variables: {content: string; isInternal: boolean}
      onCompleted: (response: unknown, errors: unknown) => void
    }[]
  const hostedSrc = 'https://parabol.test/assets/Support/t/assets/shot.avif'
  const hostedNoteSrc = 'https://parabol.test/assets/SupportNote/t/assets/shot.avif'
  let uploadCount = 0
  const beginUpload = (assetScope: AssetScopeEnum = 'Support', hostedUrl = hostedSrc) => {
    const localSrc = `blob:https://parabol.test/staff-${++uploadCount}`
    const file = new File(['png'], 'shot.png', {type: 'image/png'})
    startUpload({} as Atmosphere, {
      localSrc,
      file,
      targetType: 'image',
      assetScope,
      scopeKey: 't'
    })
    const uploadCommit = queuedCommits('useUploadUserAssetMutation').at(-1)!
    return {
      localSrc,
      finish: () =>
        act(async () => uploadCommit.onCompleted({uploadUserAsset: {url: hostedUrl}}, null))
    }
  }
  const commitVariables = (operationName: string) =>
    commitMutation.mock.calls
      .map(([, config]) => config as unknown as {mutation: {params: {name: string}}})
      .filter(({mutation}) => mutation.params.name === operationName)
      .map((config) => (config as unknown as {variables: Record<string, unknown>}).variables)
  const tabs = () =>
    Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]')).map(
      ({textContent, disabled}) => ({label: textContent, disabled})
    )
  const lockedTabs = [
    {label: 'Reply', disabled: true},
    {label: 'Internal note', disabled: true}
  ]
  const unlockedTabs = [
    {label: 'Reply', disabled: false},
    {label: 'Internal note', disabled: false}
  ]
  const deleteImages = (editor: Editor) =>
    act(async () => {
      const imageRanges: {from: number; to: number}[] = []
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === 'imageBlock') imageRanges.push({from: pos, to: pos + node.nodeSize})
      })
      imageRanges.reverse().forEach((range) => editor.commands.deleteRange(range))
    })
  const pasteImage = (editor: Editor) =>
    act(async () => {
      await uploadCommentAttachmentFiles(
        editor,
        [new File(['png'], 'shot.png', {type: 'image/png'})],
        false
      )
    })
  const lockedCopy = 'Remove the attachments to switch. Notes and replies keep their files apart.'
  const panelLabel = () => container.querySelector('[role="tabpanel"]')!.getAttribute('aria-label')

  beforeEach(() => commitMutation.mockClear())

  test('a note sent while its image lands still posts as a note after switching to Reply', async () => {
    const {editor, type, pressEnter} = renderReplyBox(neverAnswer)
    clickButton('Internal note')
    const screenshot = beginUpload()
    let landImage = () => {}
    editor.storage.fileUpload.onUpload = async (_file, uploadEditor, _targetType, pos) => {
      await new Promise<void>((resolve) => {
        landImage = resolve
      })
      uploadEditor.commands.setImageBlock({src: screenshot.localSrc, pos})
      await new Promise(() => {})
    }
    type('Card expired, do not refund')
    uploadCommentAttachmentFiles(
      editor,
      [new File(['png'], 'shot.png', {type: 'image/png'})],
      false
    )
    await act(async () => pressEnter())
    clickButton('Reply')
    await act(async () => landImage())
    await screenshot.finish()
    const [sentMessage] = queuedCommits('useAddSupportMessageMutation')
    expect(sentMessage!.variables.isInternal).toBe(true)
  })

  test('a note the server refuses goes back in the box as a note', async () => {
    const {editor, type, pressEnter} = renderReplyBox(neverAnswer)
    clickButton('Internal note')
    const screenshot = beginUpload()
    type('Card expired')
    await act(async () => {
      editor.commands.insertContent({type: 'imageBlock', attrs: {src: screenshot.localSrc}})
    })
    await act(async () => pressEnter())
    clickButton('Reply')
    expect(panelLabel()).toBe('Reply')
    await screenshot.finish()
    const [sentMessage] = queuedCommits('useAddSupportMessageMutation')
    await act(async () => sentMessage!.onCompleted(null, [{message: 'This message is too long'}]))
    expect(panelLabel()).toBe('Internal note')
    expect(editor.getText()).toContain('Card expired')
  })

  test('a reply waiting for its image locks the box and the switch until it is sent', async () => {
    const {editor, type, pressEnter} = renderReplyBox(neverAnswer)
    const screenshot = beginUpload()
    let landImage = () => {}
    editor.storage.fileUpload.onUpload = async (_file, uploadEditor, _targetType, pos) => {
      await new Promise<void>((resolve) => {
        landImage = resolve
      })
      uploadEditor.commands.setImageBlock({src: screenshot.localSrc, pos})
      await new Promise(() => {})
    }
    type('Here is the fix for you')
    uploadCommentAttachmentFiles(
      editor,
      [new File(['png'], 'shot.png', {type: 'image/png'})],
      false
    )
    await act(async () => pressEnter())
    const noteTab = Array.from(container.querySelectorAll('button')).find(
      ({textContent}) => textContent === 'Internal note'
    )!
    expect(noteTab.disabled).toBe(true)
    clickButton('Internal note')
    expect(panelLabel()).toBe('Reply')
    expect(container.querySelector('.ProseMirror')!.getAttribute('contenteditable')).toBe('false')
    await act(async () => landImage())
    await screenshot.finish()
    const [sentMessage] = queuedCommits('useAddSupportMessageMutation')
    expect(sentMessage!.variables.isInternal).toBe(false)
    const sentContent = JSON.parse(sentMessage!.variables.content)
    expect(sentContent.content[0]).toEqual({
      type: 'paragraph',
      content: [{type: 'text', text: 'Here is the fix for you'}]
    })
    expect(noteTab.disabled).toBe(false)
    expect(editor.isEditable).toBe(true)
  })

  test('a note refused while a reply waits for its image stays Not posted, and the reply posts as sent', async () => {
    const {editor, type, pressEnter} = renderReplyBox(neverAnswer)
    clickButton('Internal note')
    const noteImage = beginUpload()
    type('Card expired, do not refund')
    await act(async () => {
      editor.commands.insertContent({type: 'imageBlock', attrs: {src: noteImage.localSrc}})
    })
    await act(async () => pressEnter())
    clickButton('Reply')
    const replyImage = beginUpload()
    let landImage = () => {}
    editor.storage.fileUpload.onUpload = async (_file, uploadEditor, _targetType, pos) => {
      await new Promise<void>((resolve) => {
        landImage = resolve
      })
      uploadEditor.commands.setImageBlock({src: replyImage.localSrc, pos})
      await new Promise(() => {})
    }
    uploadCommentAttachmentFiles(
      editor,
      [new File(['png'], 'shot.png', {type: 'image/png'})],
      false
    )
    await act(async () => pressEnter())
    await noteImage.finish()
    const [sentNote] = queuedCommits('useAddSupportMessageMutation')
    expect(sentNote!.variables.isInternal).toBe(true)
    await act(async () => sentNote!.onCompleted(null, [{message: 'This message is too long'}]))
    const [refusedNote] = getPendingMessages('t')
    expect(refusedNote!.status).toBe('sendFailed')
    expect(editor.getText()).not.toContain('Card expired')
    expect(panelLabel()).toBe('Reply')
    await act(async () => landImage())
    act(() => discardPendingMessage(refusedNote!.id))
    await replyImage.finish()
    const sentReply = queuedCommits('useAddSupportMessageMutation')[1]!
    expect(sentReply.variables.isInternal).toBe(false)
    const replyContent = JSON.parse(sentReply.variables.content)
    expect(JSON.stringify(replyContent)).not.toContain('Card expired')
    expect(replyContent.content).toContainEqual({
      type: 'imageBlock',
      attrs: expect.objectContaining({src: hostedSrc})
    })
  })

  test('an image added in a note uploads where only staff can read it, one in a reply where the customer can', async () => {
    const {editor, type} = renderReplyBox(neverAnswer)
    clickButton('Internal note')
    type('Card expired')
    await pasteImage(editor)
    expect(commitVariables('useUploadUserAssetMutation').at(-1)).toMatchObject({
      scope: 'SupportNote',
      scopeKey: 't'
    })
    await deleteImages(editor)
    clickButton('Reply')
    await pasteImage(editor)
    expect(commitVariables('useUploadUserAssetMutation').at(-1)).toMatchObject({
      scope: 'Support',
      scopeKey: 't'
    })
  })

  test('a file attached in a note uploads where only staff can read it, and locks the switch', async () => {
    renderReplyBox(neverAnswer)
    clickButton('Internal note')
    expect(container.querySelector('button[aria-label="Add an image"]')).toBeNull()
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
    Object.defineProperty(input, 'files', {
      value: [new File(['zip'], 'logs.zip', {type: 'application/zip'})]
    })
    await act(async () => {
      input.dispatchEvent(new Event('change', {bubbles: true}))
    })
    await waitUntilInAct(() => commitVariables('useUploadUserAssetMutation').length > 0)
    expect(commitVariables('useUploadUserAssetMutation')).toEqual([
      expect.objectContaining({scope: 'SupportNote', scopeKey: 't'})
    ])
    expect(container.querySelector('.ProseMirror')!.textContent).toContain('logs.zip')
    expect(tabs()).toEqual(lockedTabs)
  })

  test('switching to Internal note keeps the draft and moves its uploads to the staff-only folder', () => {
    const {editor, type} = renderReplyBox(neverAnswer)
    type('Hello')
    expect(editor.storage.fileUpload.assetScope).toBe('Support')
    clickButton('Internal note')
    const editorAfter = (container.querySelector('.ProseMirror') as HTMLElement & {editor: Editor})
      .editor
    expect(editorAfter).toBe(editor)
    expect(editor.getText()).toBe('Hello')
    expect(editor.storage.fileUpload.assetScope).toBe('SupportNote')
  })

  test('with an image in the box the switch is locked and says why, and removing it unlocks it', async () => {
    const {editor} = renderReplyBox(neverAnswer)
    clickButton('Internal note')
    await act(async () => {
      editor.commands.insertContent({type: 'imageBlock', attrs: {src: hostedNoteSrc}})
    })
    expect(tabs()).toEqual(lockedTabs)
    clickButton('Reply')
    expect(panelLabel()).toBe('Internal note')
    act(() => {
      const tablist = container.querySelector('[role="tablist"]')!
      tablist.dispatchEvent(new PointerEvent('pointermove', {bubbles: true, pointerType: 'mouse'}))
    })
    await waitUntilInAct(() => !!document.querySelector('[role="tooltip"]'))
    expect(document.querySelector('[role="tooltip"]')?.textContent).toBe(lockedCopy)
    await deleteImages(editor)
    expect(tabs()).toEqual(unlockedTabs)
    clickButton('Reply')
    expect(panelLabel()).toBe('Reply')
    expect(editor.storage.fileUpload.assetScope).toBe('Support')
  })

  test('a send that stops waiting leaves the switch locked while the box still holds images', async () => {
    const {editor, type, pressEnter} = renderReplyBox(neverAnswer)
    await act(async () => {
      editor.commands.insertContent({type: 'imageBlock', attrs: {src: hostedSrc}})
    })
    type('Two screenshots')
    let landImage = () => {}
    editor.storage.fileUpload.onUpload = async (_file, uploadEditor, _targetType, pos) => {
      await new Promise<void>((resolve) => {
        landImage = resolve
      })
      uploadEditor.commands.setImageBlock({src: hostedSrc.replace('shot', 'second'), pos})
    }
    uploadCommentAttachmentFiles(
      editor,
      [new File(['png'], 'second.png', {type: 'image/png'})],
      false
    )
    await act(async () => pressEnter())
    expect(tabs()).toEqual(lockedTabs)
    await act(async () => landImage())
    expect(editor.isEditable).toBe(true)
    expect(tabs()).toEqual(lockedTabs)
  })

  test('a refused note put back in a Reply box returns as a note, staff-only and locked', async () => {
    const {editor, type, pressEnter} = renderReplyBox(neverAnswer)
    clickButton('Internal note')
    const screenshot = beginUpload('SupportNote', hostedNoteSrc)
    type('Card expired')
    await act(async () => {
      editor.commands.insertContent({type: 'imageBlock', attrs: {src: screenshot.localSrc}})
    })
    await act(async () => pressEnter())
    clickButton('Reply')
    expect(panelLabel()).toBe('Reply')
    await screenshot.finish()
    const [sentNote] = queuedCommits('useAddSupportMessageMutation')
    const scopesWhenRestored: string[] = []
    editor.on('transaction', ({transaction}) => {
      if (JSON.stringify(transaction.doc.toJSON()).includes(hostedNoteSrc)) {
        scopesWhenRestored.push(editor.storage.fileUpload.assetScope)
      }
    })
    await act(async () => sentNote!.onCompleted(null, [{message: 'This message is too long'}]))
    expect(scopesWhenRestored[0]).toBe('SupportNote')
    expect(panelLabel()).toBe('Internal note')
    expect(editor.storage.fileUpload.assetScope).toBe('SupportNote')
    expect(JSON.stringify(editor.getJSON())).toContain(hostedNoteSrc)
    expect(tabs()).toEqual(lockedTabs)
    expect(commitVariables('useEmbedUserAssetMutation')).toEqual([])
  })
})
