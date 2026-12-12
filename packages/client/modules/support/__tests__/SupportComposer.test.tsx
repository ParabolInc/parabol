import '../../../tiptap/extensions/__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
import type {Editor} from '@tiptap/core'
import {closeHistory} from '@tiptap/pm/history'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {commitMutation as commitMutationReal, RelayEnvironmentProvider} from 'react-relay'
import {
  Environment,
  type FetchFunction,
  type GraphQLResponse,
  Network,
  RecordSource,
  Store
} from 'relay-runtime'
import type Atmosphere from '../../../Atmosphere'
import type {CommentAttachmentsConfig} from '../../../tiptap/extensions/attachments/getCommentAttachmentExtensions'
import uploadCommentAttachmentFiles from '../../../tiptap/extensions/attachments/uploadCommentAttachmentFiles'
import {handleServerEmbedMessage} from '../../../tiptap/extensions/fileBlock/embedManager'
import {fileUploadSettledMeta} from '../../../tiptap/extensions/fileUpload/onUploadTipTapFile'
import {getUpload, startUpload} from '../../../tiptap/extensions/fileUpload/uploadRegistry'
import SupportComposer from '../SupportComposer'
import {discardPendingMessage, getPendingMessages} from '../supportSendQueue'
import type {SupportComposerQueueOptions} from '../useSupportComposerQueue'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (strings: TemplateStringsArray) => {
    const [, name] = strings.join('').match(/(?:fragment|query|mutation|subscription)\s+(\w+)/)!
    return jest.requireActual(`../../../__generated__/${name}.graphql`).default
  }
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  commitMutation: jest.fn(() => ({dispose: () => {}}))
}))
jest.mock('../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: jest.fn()}, authObj: {sub: 'user-1'}})
}))
jest.mock('../../../hooks/useSignInAndReturn', () => ({useSignInAndReturn: () => () => {}}))
jest.mock('../../../tiptap/extensions/fileUpload/FileUploadView', () => ({
  FileUploadView: () => null
}))

const THREAD_CODE = 'abc123'
const ATTACHMENTS: CommentAttachmentsConfig = {
  assetScope: 'Support',
  scopeKey: `supportThread:${THREAD_CODE}`,
  highestTier: 'starter',
  acceptsFiles: false
}
const HOSTED_SRC = `https://parabol.test/assets/Support/${THREAD_CODE}/assets/screenshot.avif`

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
  document.body.innerHTML = ''
})

interface RenderOptions {
  attachments?: CommentAttachmentsConfig
  showImageButton?: boolean
  sendQueue?: SupportComposerQueueOptions
  onAttachmentCountChange?: (count: number) => void
  environment?: Environment
}

const makeEnvironment = (fetchFn: FetchFunction = () => ({data: {}})) =>
  new Environment({network: Network.create(fetchFn), store: new Store(new RecordSource())})

const renderComposer = ({
  attachments,
  showImageButton,
  sendQueue,
  onAttachmentCountChange,
  environment = makeEnvironment()
}: RenderOptions = {}) => {
  const onSend = jest.fn()
  act(() => {
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <TooltipProvider>
          <SupportComposer
            placeholder='Write a reply'
            isSubmitting={false}
            onSend={onSend}
            attachments={attachments}
            showImageButton={showImageButton}
            sendQueue={sendQueue}
            onAttachmentCountChange={onAttachmentCountChange}
          />
        </TooltipProvider>
      </RelayEnvironmentProvider>
    )
  })
  const editorElement = container.querySelector('.ProseMirror') as HTMLElement & {editor: Editor}
  const {editor} = editorElement
  const isMac = /Mac/.test(navigator.platform)
  const pressKey = (init: KeyboardEventInit) =>
    act(async () => {
      editorElement.dispatchEvent(new KeyboardEvent('keydown', {bubbles: true, ...init}))
    })
  return {
    editor,
    onSend,
    sendButton: () =>
      container.querySelector<HTMLButtonElement>('button[aria-label="Send comment"]')!,
    pressEnter: () => pressKey({key: 'Enter'}),
    pressModEnter: () => pressKey({key: 'Enter', metaKey: isMac, ctrlKey: !isMac}),
    sentDocs: () => onSend.mock.calls.map(([content]) => JSON.parse(content as string))
  }
}

const insert = (editor: Editor, content: object | string) =>
  act(async () => {
    editor.commands.insertContent(content)
  })

const setDoc = (editor: Editor, content: object[]) =>
  act(async () => {
    editor.commands.setContent({type: 'doc', content})
  })

const paragraph = (text: string) => ({type: 'paragraph', content: [{type: 'text', text}]})

const findImagePos = (editor: Editor) => {
  let imagePos = -1
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === 'imageBlock') imagePos = pos
  })
  return imagePos
}

test('with showImageButton, Add an image opens a picker with Upload and Embed link', async () => {
  renderComposer({attachments: ATTACHMENTS, showImageButton: true})
  const button = container.querySelector<HTMLButtonElement>('button[aria-label="Add an image"]')!
  act(() => {
    button.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, button: 0}))
    button.click()
  })
  const dialog = document.querySelector('[role="dialog"][aria-label="Add an image"]')
  expect(dialog).not.toBeNull()
  const tabs = Array.from(dialog!.querySelectorAll('[role="tab"]')).map(
    ({textContent}) => textContent
  )
  expect(tabs).toEqual(expect.arrayContaining(['Upload', 'Embed link']))
})

test('a composer given neither attachments nor showImageButton has no Add an image button', async () => {
  renderComposer()
  expect(container.querySelector('button[aria-label="Add an image"]')).toBeNull()
})

test('staff get paste and drop but no Add an image button', async () => {
  renderComposer({attachments: ATTACHMENTS})
  expect(container.querySelector('button[aria-label="Add an image"]')).toBeNull()
})

test('Send is disabled while an outside image is being copied', async () => {
  const {editor, sendButton, pressEnter, onSend} = renderComposer({attachments: ATTACHMENTS})
  await insert(editor, 'Look at this')
  expect(sendButton().disabled).toBe(false)
  await insert(editor, {type: 'imageBlock', attrs: {src: 'https://elsewhere.example/cat.png'}})
  expect(sendButton().disabled).toBe(true)
  expect(container.textContent).toContain('Copying 1 image…')
  await act(async () => {
    editor.commands.focus('end')
  })
  await pressEnter()
  expect(onSend).not.toHaveBeenCalled()
})

test('Enter still sends while an image is uploading, and the hint says so', async () => {
  const {editor, sendButton, pressEnter, sentDocs} = renderComposer({attachments: ATTACHMENTS})
  await setDoc(editor, [
    {type: 'imageBlock', attrs: {src: 'blob:https://parabol.test/upload-1'}},
    {type: 'paragraph', content: [{type: 'text', text: 'Here it is'}]}
  ])
  expect(container.textContent).toContain('Uploading 1 image · You can send now')
  expect(sendButton().disabled).toBe(false)
  await act(async () => {
    editor.commands.focus('end')
  })
  await pressEnter()
  expect(sentDocs()).toHaveLength(1)
})

test('a sent message never holds an empty upload card', async () => {
  const {editor, sendButton, sentDocs} = renderComposer({attachments: ATTACHMENTS})
  await setDoc(editor, [
    {type: 'paragraph', content: [{type: 'text', text: 'Before'}]},
    {type: 'fileUpload', attrs: {targetType: 'image'}},
    {type: 'paragraph', content: [{type: 'text', text: 'After'}]}
  ])
  expect(JSON.stringify(editor.getJSON())).toContain('fileUpload')
  await act(async () => sendButton().click())
  const [sentDoc] = sentDocs()
  expect(JSON.stringify(sentDoc)).not.toContain('fileUpload')
  expect(JSON.stringify(sentDoc)).toContain('Before')
})

test('with an image selected, Enter adds a line below it instead of sending', async () => {
  const {editor, pressEnter, onSend} = renderComposer({attachments: ATTACHMENTS})
  await setDoc(editor, [{type: 'imageBlock', attrs: {src: HOSTED_SRC}}, paragraph('Below')])
  await act(async () => {
    editor.commands.setNodeSelection(findImagePos(editor))
  })
  await pressEnter()
  expect(onSend).not.toHaveBeenCalled()
  const {doc, selection} = editor.state
  expect(doc.childCount).toBe(3)
  expect(doc.child(0).type.name).toBe('imageBlock')
  expect(doc.child(1).textContent).toBe('')
  expect(selection.$from.parent).toBe(doc.child(1))
  expect(doc.child(2).textContent).toBe('Below')
})

test('with the last image selected, Enter moves to the empty line already below it', async () => {
  const {editor, pressEnter, onSend} = renderComposer({attachments: ATTACHMENTS})
  await setDoc(editor, [{type: 'imageBlock', attrs: {src: HOSTED_SRC}}])
  const childCount = editor.state.doc.childCount
  await act(async () => {
    editor.commands.setNodeSelection(findImagePos(editor))
  })
  await pressEnter()
  expect(onSend).not.toHaveBeenCalled()
  const {doc, selection} = editor.state
  expect(doc.childCount).toBe(childCount)
  expect(selection.empty).toBe(true)
  expect(selection.$from.parent).toBe(doc.child(1))
})

test('Cmd/Ctrl+Enter sends, even with an image selected', async () => {
  const {editor, pressModEnter, sentDocs} = renderComposer({attachments: ATTACHMENTS})
  await setDoc(editor, [{type: 'imageBlock', attrs: {src: HOSTED_SRC}}])
  await act(async () => {
    editor.commands.setNodeSelection(findImagePos(editor))
  })
  await pressModEnter()
  expect(sentDocs()).toEqual([
    {type: 'doc', content: expect.arrayContaining([expect.objectContaining({type: 'imageBlock'})])}
  ])
})

test('removing an image from the box forgets its upload, whether it is uploading or done', async () => {
  const commitMutation = jest.mocked(commitMutationReal)
  const {editor} = renderComposer({attachments: ATTACHMENTS})
  const atmosphere = {} as Atmosphere
  const file = new File(['png'], 'shot.png', {type: 'image/png'})
  const upload = {file, targetType: 'image' as const, assetScope: 'Support' as const}
  const uploadingSrc = 'blob:https://parabol.test/still-uploading'
  const doneSrc = 'blob:https://parabol.test/done'
  startUpload(atmosphere, {...upload, localSrc: uploadingSrc, scopeKey: ATTACHMENTS.scopeKey})
  startUpload(atmosphere, {...upload, localSrc: doneSrc, scopeKey: ATTACHMENTS.scopeKey})
  const [, doneConfig] = commitMutation.mock.calls.at(-1)!
  await act(async () => {
    doneConfig.onCompleted?.({uploadUserAsset: {url: HOSTED_SRC}} as never, null)
  })
  expect(getUpload(doneSrc)?.status).toBe('done')
  await setDoc(editor, [
    {type: 'imageBlock', attrs: {src: uploadingSrc}},
    {type: 'imageBlock', attrs: {src: HOSTED_SRC}},
    paragraph('Two screenshots')
  ])
  await setDoc(editor, [paragraph('Two screenshots')])
  expect(getUpload(uploadingSrc)).toBeUndefined()
  expect(getUpload(doneSrc)).toBeUndefined()
})

test('a new upload scope applies to the same editor, and the draft stays', async () => {
  const {editor} = renderComposer({attachments: ATTACHMENTS})
  await insert(editor, 'Card expired')
  renderComposer({attachments: {...ATTACHMENTS, assetScope: 'SupportNote'}})
  const editorAfter = (container.querySelector('.ProseMirror') as HTMLElement & {editor: Editor})
    .editor
  expect(editorAfter).toBe(editor)
  expect(editor.getText()).toBe('Card expired')
  expect(editor.storage.fileUpload.assetScope).toBe('SupportNote')
})

test('the box reports how many attachments it holds', async () => {
  const onAttachmentCountChange = jest.fn()
  const {editor} = renderComposer({attachments: ATTACHMENTS, onAttachmentCountChange})
  await setDoc(editor, [{type: 'imageBlock', attrs: {src: HOSTED_SRC}}, paragraph('See above')])
  expect(onAttachmentCountChange).toHaveBeenLastCalledWith(1)
  await setDoc(editor, [paragraph('See above')])
  expect(onAttachmentCountChange).toHaveBeenLastCalledWith(0)
})

const insertImagesWithoutUploading = (editor: Editor) => {
  editor.storage.fileUpload.onUpload = async (file, uploadEditor, _targetType, pos) => {
    uploadEditor.commands.setImageBlock({src: `blob:https://parabol.test/${file.name}`, pos})
  }
}

const getImageSrcs = (editor: Editor) => {
  const srcs: string[] = []
  editor.state.doc.descendants((node) => {
    if (node.type.name === 'imageBlock') srcs.push(node.attrs.src)
  })
  return srcs
}

test('images pasted or dropped one after another all stay, in order', async () => {
  const {editor} = renderComposer({attachments: ATTACHMENTS})
  insertImagesWithoutUploading(editor)
  const makeImage = (name: string) => new File(['png'], name, {type: 'image/png'})
  await act(async () => {
    await uploadCommentAttachmentFiles(editor, [makeImage('first.png')], false)
    await uploadCommentAttachmentFiles(editor, [makeImage('second.png')], false)
    await uploadCommentAttachmentFiles(
      editor,
      [makeImage('third.png'), makeImage('fourth.png')],
      false,
      editor.state.doc.content.size - 1
    )
  })
  expect(getImageSrcs(editor)).toEqual(
    ['first.png', 'second.png', 'third.png', 'fourth.png'].map(
      (name) => `blob:https://parabol.test/${name}`
    )
  )
})

test('opening Add an image with an image selected adds the next one after it, not over it', async () => {
  const {editor} = renderComposer({attachments: ATTACHMENTS, showImageButton: true})
  await setDoc(editor, [{type: 'imageBlock', attrs: {src: HOSTED_SRC}}])
  await act(async () => {
    editor.commands.setNodeSelection(findImagePos(editor))
  })
  const button = container.querySelector<HTMLButtonElement>('button[aria-label="Add an image"]')!
  await act(async () => {
    button.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, button: 0}))
    button.click()
  })
  const {selection, doc} = editor.state
  expect(selection.empty).toBe(true)
  expect(selection.from).toBeGreaterThan(doc.child(0).nodeSize - 1)
})

test('after an image is added the caret sits below it, so typing never replaces it', async () => {
  const {editor} = renderComposer({attachments: ATTACHMENTS})
  await insert(editor, 'Look')
  await insert(editor, {type: 'imageBlock', attrs: {src: HOSTED_SRC}})
  const {selection, doc} = editor.state
  expect(selection.empty).toBe(true)
  expect(selection.$from.parent.type.name).toBe('paragraph')
  expect(selection.from).toBeGreaterThan(findImagePos(editor))
  await insert(editor, 'typed after')
  expect(getImageSrcs(editor)).toEqual([HOSTED_SRC])
  expect(doc.textContent).toContain('Look')
})

const openImagePicker = async () => {
  const button = container.querySelector<HTMLButtonElement>('button[aria-label="Add an image"]')!
  await act(async () => {
    button.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, button: 0}))
    button.click()
  })
  return () => document.querySelector('[role="dialog"][aria-label="Add an image"]')
}

const pressKeyOn = (target: Element, init: KeyboardEventInit) =>
  act(async () => {
    target.dispatchEvent(new KeyboardEvent('keydown', {bubbles: true, cancelable: true, ...init}))
  })

test('the picker stays open while an earlier upload finishes, and closes once it adds an image', async () => {
  const {editor} = renderComposer({attachments: ATTACHMENTS, showImageButton: true})
  const uploadingSrc = 'blob:https://parabol.test/earlier'
  await setDoc(editor, [{type: 'imageBlock', attrs: {src: uploadingSrc}}, {type: 'paragraph'}])
  const getPicker = await openImagePicker()
  expect(getPicker()).not.toBeNull()
  await act(async () => {
    const tr = editor.state.tr
      .setNodeAttribute(findImagePos(editor), 'src', HOSTED_SRC)
      .setMeta(fileUploadSettledMeta, true)
    editor.view.dispatch(tr)
  })
  expect(getPicker()).not.toBeNull()
  await act(async () => {
    editor.commands.setImageBlock({src: `${HOSTED_SRC}?picked`})
  })
  expect(getPicker()).toBeNull()
})

test('a failed copy says so, keeps Send off until the image is removed', async () => {
  const {editor, sendButton} = renderComposer({attachments: ATTACHMENTS})
  const outsideSrc = 'https://elsewhere.example/failed.png'
  await insert(editor, 'See this')
  await insert(editor, {type: 'imageBlock', attrs: {src: outsideSrc}})
  expect(container.textContent).toContain('Copying 1 image…')
  await act(async () => {
    handleServerEmbedMessage({payload: JSON.stringify({type: 'assetNotHosted', src: outsideSrc})})
  })
  expect(container.textContent).toContain("Couldn't copy 1 image. Remove it to send.")
  expect(container.textContent).not.toContain('Copying')
  expect(container.textContent).toContain("Image couldn't be embedded")
  expect(sendButton().disabled).toBe(true)
  await act(async () => {
    editor.commands.setNodeSelection(findImagePos(editor))
    editor.commands.deleteSelection()
  })
  expect(container.textContent).not.toContain("Couldn't copy")
  expect(sendButton().disabled).toBe(false)
})

const embedCommits = () =>
  jest
    .mocked(commitMutationReal)
    .mock.calls.map(
      ([, config]) =>
        config as unknown as {
          mutation: {params: {name: string}}
          variables: {url: string; scope: string; scopeKey: string}
          onCompleted: (response: unknown, errors: unknown) => void
        }
    )
    .filter(({mutation}) => mutation.params.name === 'useEmbedUserAssetMutation')

test('the same outside image pasted again, in another thread or as a note, is copied each time', async () => {
  const outsideSrc = 'https://elsewhere.example/help-center.png'
  const pasteAndCopy = async (editor: Editor, hostedUrl: string) => {
    const embedCountBefore = embedCommits().length
    await setDoc(editor, [paragraph('From the help center')])
    await insert(editor, {type: 'imageBlock', attrs: {src: outsideSrc}})
    const newEmbeds = embedCommits().slice(embedCountBefore)
    expect(newEmbeds).toHaveLength(1)
    await act(async () => newEmbeds[0]!.onCompleted({embedUserAsset: {url: hostedUrl}}, null))
    expect(getImageSrcs(editor)).toEqual([hostedUrl])
    expect(container.textContent).not.toContain('Copying')
    return newEmbeds[0]!.variables
  }
  const replyBox = renderComposer({attachments: ATTACHMENTS})
  await pasteAndCopy(replyBox.editor, HOSTED_SRC)
  expect(await pasteAndCopy(replyBox.editor, HOSTED_SRC)).toMatchObject({scope: 'Support'})
  expect(replyBox.sendButton().disabled).toBe(false)

  act(() => root.unmount())
  root = createRoot(container)
  const otherThread = {...ATTACHMENTS, scopeKey: 'supportThread:other456'}
  const otherBox = renderComposer({attachments: otherThread})
  expect(
    await pasteAndCopy(
      otherBox.editor,
      'https://parabol.test/assets/Support/other456/assets/h.avif'
    )
  ).toMatchObject({scope: 'Support', scopeKey: 'supportThread:other456'})
  expect(otherBox.sendButton().disabled).toBe(false)

  await setDoc(otherBox.editor, [])
  renderComposer({attachments: {...otherThread, assetScope: 'SupportNote'}})
  expect(
    await pasteAndCopy(
      otherBox.editor,
      'https://parabol.test/assets/SupportNote/other456/assets/h.avif'
    )
  ).toMatchObject({scope: 'SupportNote'})
  expect(otherBox.sendButton().disabled).toBe(false)
})

test('an outside image pasted into two boxes while the first copy runs is copied into each box', async () => {
  const outsideSrc = 'https://elsewhere.example/shared-while-copying.png'
  const noteHostedSrc = 'https://parabol.test/assets/SupportNote/other456/assets/s.avif'
  const replyBox = renderComposer({attachments: ATTACHMENTS})
  const noteContainer = document.createElement('div')
  document.body.appendChild(noteContainer)
  const noteRoot = createRoot(noteContainer)
  act(() => {
    noteRoot.render(
      <RelayEnvironmentProvider environment={makeEnvironment()}>
        <TooltipProvider>
          <SupportComposer
            placeholder='Write a note'
            isSubmitting={false}
            onSend={jest.fn()}
            attachments={{
              ...ATTACHMENTS,
              assetScope: 'SupportNote',
              scopeKey: 'supportThread:other456'
            }}
          />
        </TooltipProvider>
      </RelayEnvironmentProvider>
    )
  })
  const noteEditor = (noteContainer.querySelector('.ProseMirror') as HTMLElement & {editor: Editor})
    .editor
  const noteSendButton = () =>
    noteContainer.querySelector<HTMLButtonElement>('button[aria-label="Send comment"]')!
  const embedCountBefore = embedCommits().length
  await insert(replyBox.editor, 'Reply')
  await insert(replyBox.editor, {type: 'imageBlock', attrs: {src: outsideSrc}})
  await insert(noteEditor, 'Note')
  await insert(noteEditor, {type: 'imageBlock', attrs: {src: outsideSrc}})
  const [replyEmbed] = embedCommits().slice(embedCountBefore)
  await act(async () => replyEmbed!.onCompleted({embedUserAsset: {url: HOSTED_SRC}}, null))
  const [, noteEmbed] = embedCommits().slice(embedCountBefore)
  expect(noteEmbed).toBeDefined()
  await act(async () => noteEmbed!.onCompleted({embedUserAsset: {url: noteHostedSrc}}, null))
  expect(
    embedCommits()
      .slice(embedCountBefore)
      .map(({variables}) => [variables.scope, variables.scopeKey])
  ).toEqual([
    ['Support', ATTACHMENTS.scopeKey],
    ['SupportNote', 'supportThread:other456']
  ])
  expect(getImageSrcs(replyBox.editor)).toEqual([HOSTED_SRC])
  expect(getImageSrcs(noteEditor)).toEqual([noteHostedSrc])
  expect(container.textContent).not.toContain('Copying')
  expect(noteContainer.textContent).not.toContain('Copying')
  expect(replyBox.sendButton().disabled).toBe(false)
  expect(noteSendButton().disabled).toBe(false)
  act(() => noteRoot.unmount())
  noteContainer.remove()
})

test('a copy whose hosted link the box does not recognise is not requested over and over', async () => {
  const outsideSrc = 'https://elsewhere.example/cdn-hosted.png'
  const unrecognisedSrc = 'https://cdn.example/assets/Support/abc123/assets/c.avif'
  const {editor} = renderComposer({attachments: ATTACHMENTS})
  const embedCountBefore = embedCommits().length
  await insert(editor, {type: 'imageBlock', attrs: {src: outsideSrc}})
  for (let round = 0; round < 6; round++) {
    const nextEmbed = embedCommits().slice(embedCountBefore)[round]
    if (!nextEmbed) break
    await act(async () => nextEmbed.onCompleted({embedUserAsset: {url: unrecognisedSrc}}, null))
  }
  expect(
    embedCommits()
      .slice(embedCountBefore)
      .map(({variables}) => variables.url)
  ).toEqual([outsideSrc, unrecognisedSrc])
})

test('Alt+F10 moves into the selected image menu, arrows move along it, Escape goes back', async () => {
  const {editor} = renderComposer({attachments: ATTACHMENTS})
  await setDoc(editor, [{type: 'imageBlock', attrs: {src: HOSTED_SRC}}, {type: 'paragraph'}])
  await act(async () => {
    editor.commands.focus()
    editor.commands.setNodeSelection(findImagePos(editor))
  })
  await pressKeyOn(editor.view.dom, {key: 'F10', altKey: true})
  const toolbar = document.querySelector('[role="toolbar"][aria-label="Image"]')!
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Replace image')
  await pressKeyOn(document.activeElement!, {key: 'ArrowRight'})
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Download')
  await pressKeyOn(document.activeElement!, {key: 'ArrowLeft'})
  await pressKeyOn(document.activeElement!, {key: 'ArrowLeft'})
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Delete image')
  expect(toolbar.contains(document.activeElement)).toBe(true)
  await pressKeyOn(document.activeElement!, {key: 'Escape'})
  expect(document.activeElement).toBe(editor.view.dom)
  expect(editor.state.selection.from).toBe(findImagePos(editor))
})

const NOTE_ATTACHMENTS: CommentAttachmentsConfig = {...ATTACHMENTS, assetScope: 'SupportNote'}
const NOTE_EMBED_SRC = `https://parabol.test/assets/SupportNote/${THREAD_CODE}/assets/linked.avif`

const submitEmbedLink = async (getPicker: () => Element | null, url: string) => {
  const embedTab = Array.from(getPicker()!.querySelectorAll<HTMLElement>('[role="tab"]')).find(
    ({textContent}) => textContent === 'Embed link'
  )!
  await act(async () => embedTab.click())
  const input = getPicker()!.querySelector<HTMLInputElement>('input[type="url"]')!
  input.value = url
  await act(async () => {
    input.form!.dispatchEvent(new Event('submit', {bubbles: true, cancelable: true}))
  })
}

const holdEmbeds = () => {
  const embedRequests: {variables: Record<string, unknown>; answer: () => void}[] = []
  const environment = makeEnvironment(
    (request, variables) =>
      new Promise<GraphQLResponse>((resolve) => {
        if (request.name !== 'useEmbedUserAssetMutation') return
        embedRequests.push({
          variables,
          answer: () =>
            resolve({
              data: {
                embedUserAsset: {
                  url: NOTE_EMBED_SRC,
                  name: 'linked.avif',
                  type: 'image/avif',
                  size: 1
                }
              }
            })
        })
      })
  )
  return {environment, embedRequests}
}

const embedCopiesInto = (scope: string) =>
  jest
    .mocked(commitMutationReal)
    .mock.calls.map(([, config]) => config as unknown as {variables: {scope?: string}})
    .filter(({variables}) => variables?.scope === scope)

test('a linked image finishing after the box changes scope is dropped, never copied into the new scope', async () => {
  jest.mocked(commitMutationReal).mockClear()
  const {environment, embedRequests} = holdEmbeds()
  const {editor} = renderComposer({
    attachments: NOTE_ATTACHMENTS,
    showImageButton: true,
    environment
  })
  const getPicker = await openImagePicker()
  await submitEmbedLink(getPicker, 'https://elsewhere.example/diagram.png')
  expect(embedRequests.map(({variables}) => variables.scope)).toEqual(['SupportNote'])
  renderComposer({attachments: ATTACHMENTS, showImageButton: true, environment})
  expect(editor.storage.fileUpload.assetScope).toBe('Support')
  await act(async () => embedRequests[0]!.answer())
  expect(getImageSrcs(editor)).toEqual([])
  expect(embedCopiesInto('Support')).toEqual([])
})

test('a linked image finishing in the same scope is added to the box', async () => {
  const {environment, embedRequests} = holdEmbeds()
  const {editor} = renderComposer({
    attachments: NOTE_ATTACHMENTS,
    showImageButton: true,
    environment
  })
  const getPicker = await openImagePicker()
  await submitEmbedLink(getPicker, 'https://elsewhere.example/diagram.png')
  await act(async () => embedRequests[0]!.answer())
  expect(getImageSrcs(editor)).toEqual([NOTE_EMBED_SRC])
})

test('in the picker, Left and Right move between its tabs', async () => {
  renderComposer({attachments: ATTACHMENTS, showImageButton: true})
  const getPicker = await openImagePicker()
  const getTab = (name: string) =>
    Array.from(getPicker()!.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find(
      ({textContent}) => textContent === name
    )!
  expect(getTab('Upload').getAttribute('aria-selected')).toBe('true')
  expect(getTab('Embed link').tabIndex).toBe(-1)
  await pressKeyOn(getTab('Upload'), {key: 'ArrowRight'})
  expect(getTab('Embed link').getAttribute('aria-selected')).toBe('true')
  expect(document.activeElement).toBe(getTab('Embed link'))
  await pressKeyOn(getTab('Embed link'), {key: 'ArrowLeft'})
  expect(document.activeElement).toBe(getTab('Upload'))
})

const FILE_ATTACHMENTS: CommentAttachmentsConfig = {...ATTACHMENTS, acceptsFiles: true}
const HOSTED_FILE_SRC = `https://parabol.test/assets/Support/${THREAD_CODE}/assets/plans.pdf`

const attachFileButton = () =>
  container.querySelector<HTMLButtonElement>('button[aria-label="Attach a file"]')

const pickFiles = async (files: File[], target: ParentNode = container) => {
  const input = target.querySelector<HTMLInputElement>('input[type="file"]')!
  Object.defineProperty(input, 'files', {value: files, configurable: true})
  await act(async () => {
    input.dispatchEvent(new Event('change', {bubbles: true}))
    await new Promise((resolve) => setTimeout(resolve, 10))
  })
}

const getAttachmentList = (editor: Editor) => {
  const attachmentList: string[] = []
  editor.state.doc.descendants((node) => {
    if (node.type.name === 'imageBlock') attachmentList.push(`image ${node.attrs.src}`)
    if (node.type.name === 'fileBlock') attachmentList.push(`file ${node.attrs.name}`)
  })
  return attachmentList
}

const insertAttachmentsWithoutUploading = (editor: Editor) => {
  editor.storage.fileUpload.onUpload = async (file, uploadEditor, targetType, pos) => {
    const src = `blob:https://parabol.test/${file.name}`
    if (targetType === 'image') uploadEditor.commands.setImageBlock({src, pos})
    else {
      uploadEditor.commands.setFileBlock({
        src,
        name: file.name,
        size: file.size,
        fileType: file.type,
        pos
      })
    }
  }
}

const uploadCommits = () =>
  jest
    .mocked(commitMutationReal)
    .mock.calls.map(
      ([, config]) =>
        config as unknown as {
          mutation: {params: {name: string}}
          variables: {scope: string; scopeKey: string}
          uploadables: {file: File}
        }
    )
    .filter(({mutation}) => mutation.params.name === 'useUploadUserAssetMutation')

const dragOver = async (field: Element, itemTypes: string[]) => {
  const dragEvent = new Event('dragenter', {bubbles: true, cancelable: true})
  Object.defineProperty(dragEvent, 'dataTransfer', {
    value: {
      types: ['Files'],
      items: itemTypes.map((type) => ({kind: 'file', type})),
      files: [],
      dropEffect: 'copy'
    }
  })
  await act(async () => {
    field.dispatchEvent(dragEvent)
  })
}

test('the customer box offers Add an image, then Attach a file, then Send', () => {
  renderComposer({attachments: FILE_ATTACHMENTS, showImageButton: true})
  const buttonLabels = Array.from(container.querySelectorAll('button')).map((button) =>
    button.getAttribute('aria-label')
  )
  expect(buttonLabels).toEqual(['Add an image', 'Attach a file', 'Send comment'])
})

test('the staff box offers Attach a file and no Add an image', () => {
  renderComposer({attachments: FILE_ATTACHMENTS})
  expect(attachFileButton()).not.toBeNull()
  expect(container.querySelector('button[aria-label="Add an image"]')).toBeNull()
})

test('a box that takes only images has no Attach a file', () => {
  renderComposer({attachments: ATTACHMENTS, showImageButton: true})
  expect(attachFileButton()).toBeNull()
  expect(container.querySelector('input[type="file"]')).toBeNull()
})

test('Attach a file adds a picked PDF as a file row with its name and uploads it to the thread', async () => {
  jest.mocked(commitMutationReal).mockClear()
  const {editor} = renderComposer({attachments: FILE_ATTACHMENTS})
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
  expect(input.multiple).toBe(true)
  expect(input.accept).toBe('')
  await pickFiles([new File(['%PDF-1.4'], 'Plans-Acme.pdf', {type: 'application/pdf'})])
  expect(getAttachmentList(editor)).toEqual(['file Plans-Acme.pdf'])
  expect(container.textContent).toContain('Uploading 1 file · You can send now')
  expect(uploadCommits().map(({variables}) => variables)).toEqual([
    expect.objectContaining({scope: 'Support', scopeKey: ATTACHMENTS.scopeKey})
  ])
})

test('a PNG picked through Attach a file is added as an image', async () => {
  const {editor} = renderComposer({attachments: FILE_ATTACHMENTS})
  await pickFiles([new File(['png'], 'shot.png', {type: 'image/png'})])
  const [attachment] = getAttachmentList(editor)
  expect(attachment).toMatch(/^image blob:/)
})

test('a file the browser gives no type is added as a file row and still uploads to the thread', async () => {
  jest.mocked(commitMutationReal).mockClear()
  const {editor} = renderComposer({attachments: FILE_ATTACHMENTS})
  const harFile = new File(['{}'], 'session.har', {type: ''})
  await pickFiles([harFile])
  expect(getAttachmentList(editor)).toEqual(['file session.har'])
  const [upload] = uploadCommits()
  expect(upload!.variables).toMatchObject({scope: 'Support', scopeKey: ATTACHMENTS.scopeKey})
  expect(upload!.uploadables.file.name).toBe('session.har')
})

test('a PNG and a ZIP dropped together are both added, in drop order', async () => {
  const {editor} = renderComposer({attachments: FILE_ATTACHMENTS})
  insertAttachmentsWithoutUploading(editor)
  const dropEvent = new Event('drop', {bubbles: true, cancelable: true})
  Object.defineProperty(dropEvent, 'dataTransfer', {
    value: {
      files: [
        new File(['png'], 'shot.png', {type: 'image/png'}),
        new File(['zip'], 'logs.zip', {type: 'application/zip'})
      ],
      types: ['Files'],
      items: []
    }
  })
  await act(async () => {
    container.querySelector('.ProseMirror')!.parentElement!.dispatchEvent(dropEvent)
    await new Promise((resolve) => setTimeout(resolve, 10))
  })
  expect(getAttachmentList(editor)).toEqual([
    'image blob:https://parabol.test/shot.png',
    'file logs.zip'
  ])
})

test('dragging files over the box offers to attach them, with the limit for the plan', async () => {
  renderComposer({attachments: FILE_ATTACHMENTS})
  const field = container.querySelector('.ProseMirror')!.parentElement!
  await dragOver(field, ['image/png', 'application/zip'])
  expect(container.textContent).toContain('Drop to attach')
  expect(container.textContent).toContain('Images up to 8 MB, other files up to 8 MB')
  act(() => root.unmount())
  root = createRoot(container)
  renderComposer({attachments: {...FILE_ATTACHMENTS, highestTier: 'team'}})
  await dragOver(container.querySelector('.ProseMirror')!.parentElement!, [''])
  expect(container.textContent).toContain('Drop to attach')
  expect(container.textContent).toContain('Images up to 8 MB, other files up to 64 MB')
})

test('dragging only images over a box that takes files still offers to add the image', async () => {
  renderComposer({attachments: FILE_ATTACHMENTS})
  await dragOver(container.querySelector('.ProseMirror')!.parentElement!, ['image/png'])
  expect(container.textContent).toContain('Drop to add the image')
  expect(container.textContent).not.toContain('other files')
})

test('a box that takes only images offers nothing for a dragged ZIP', async () => {
  renderComposer({attachments: ATTACHMENTS})
  await dragOver(container.querySelector('.ProseMirror')!.parentElement!, ['application/zip'])
  expect(container.textContent).not.toContain('Drop to')
})

test('the box counts a file row as an attachment', async () => {
  const onAttachmentCountChange = jest.fn()
  const {editor} = renderComposer({attachments: FILE_ATTACHMENTS, onAttachmentCountChange})
  const fileRow = {
    type: 'fileBlock',
    attrs: {src: HOSTED_FILE_SRC, name: 'plans.pdf', size: 10, fileType: 'application/pdf'}
  }
  await setDoc(editor, [fileRow, paragraph('See above')])
  expect(onAttachmentCountChange).toHaveBeenLastCalledWith(1)
  await setDoc(editor, [paragraph('See above')])
  expect(onAttachmentCountChange).toHaveBeenLastCalledWith(0)
})

test('removing a file row from the box forgets its upload', async () => {
  const {editor} = renderComposer({attachments: FILE_ATTACHMENTS})
  const localSrc = 'blob:https://parabol.test/file-still-uploading'
  startUpload({} as Atmosphere, {
    localSrc,
    file: new File(['zip'], 'logs.zip', {type: 'application/zip'}),
    targetType: 'file',
    assetScope: 'Support',
    scopeKey: ATTACHMENTS.scopeKey
  })
  await setDoc(editor, [
    {type: 'fileBlock', attrs: {src: localSrc, name: 'logs.zip', size: 3, fileType: ''}},
    paragraph('Logs')
  ])
  expect(getUpload(localSrc)?.status).toBe('uploading')
  await setDoc(editor, [paragraph('Logs')])
  expect(getUpload(localSrc)).toBeUndefined()
})

describe('sending through the queue', () => {
  const commitMutation = jest.mocked(commitMutationReal)
  const atmosphere = {} as Atmosphere
  const commitsOf = (operationName: string) =>
    commitMutation.mock.calls
      .map(([, config]) => config as unknown as {mutation: {params: {name: string}}})
      .filter(({mutation}) => mutation.params.name === operationName) as unknown as {
      variables: {content: string}
      onCompleted: (response: unknown, errors: unknown) => void
    }[]
  let threadCount = 0
  const makeSendQueue = () => ({
    threadId: `supportThread:queued${++threadCount}`,
    isInternal: false,
    author: {name: 'You', picture: 'https://parabol.test/avatar.png'},
    onQueued: jest.fn()
  })
  let uploadCount = 0
  const beginUpload = (
    file = new File(['png'], 'shot.png', {type: 'image/png'}),
    hostedUrl = HOSTED_SRC
  ) => {
    const localSrc = `blob:https://parabol.test/queued-${++uploadCount}`
    startUpload(atmosphere, {
      localSrc,
      file,
      targetType: file.type.startsWith('image/') ? 'image' : 'file',
      assetScope: 'Support',
      scopeKey: ATTACHMENTS.scopeKey
    })
    const uploadCommit = commitsOf('useUploadUserAssetMutation').at(-1)!
    return {
      localSrc,
      finish: () =>
        act(async () => uploadCommit.onCompleted({uploadUserAsset: {url: hostedUrl}}, null))
    }
  }
  let sendQueue = makeSendQueue()

  beforeEach(() => {
    commitMutation.mockClear()
    sendQueue = makeSendQueue()
  })

  afterEach(() => {
    getPendingMessages(sendQueue.threadId).forEach(({id}) => act(() => discardPendingMessage(id)))
  })

  test('two Enters while an image uploads queue one message and empty the box', async () => {
    const {editor, pressEnter, onSend} = renderComposer({attachments: ATTACHMENTS, sendQueue})
    const screenshot = beginUpload()
    await setDoc(editor, [
      paragraph('Look'),
      {type: 'imageBlock', attrs: {src: screenshot.localSrc}}
    ])
    await pressEnter()
    await pressEnter()
    expect(onSend).not.toHaveBeenCalled()
    expect(sendQueue.onQueued).toHaveBeenCalledTimes(1)
    expect(editor.isEmpty).toBe(true)
    const queuedMessages = getPendingMessages(sendQueue.threadId)
    expect(queuedMessages).toHaveLength(1)
    expect(queuedMessages[0]!.localSrcs).toEqual([screenshot.localSrc])
    expect(getUpload(screenshot.localSrc)?.status).toBe('uploading')
  })

  test('leaving the thread after sending still posts the message', async () => {
    const {editor, pressEnter} = renderComposer({attachments: ATTACHMENTS, sendQueue})
    const screenshot = beginUpload()
    await setDoc(editor, [{type: 'imageBlock', attrs: {src: screenshot.localSrc}}])
    await pressEnter()
    act(() => root.unmount())
    await screenshot.finish()
    const [sentMessage] = commitsOf('useAddSupportMessageMutation')
    expect(JSON.parse(sentMessage!.variables.content).content).toContainEqual({
      type: 'imageBlock',
      attrs: expect.objectContaining({src: HOSTED_SRC})
    })
    root = createRoot(container)
  })

  test('leaving the thread with an unsent image forgets its upload', async () => {
    const {editor} = renderComposer({attachments: ATTACHMENTS, sendQueue})
    const screenshot = beginUpload()
    await setDoc(editor, [{type: 'imageBlock', attrs: {src: screenshot.localSrc}}])
    act(() => root.unmount())
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)))
    expect(getUpload(screenshot.localSrc)).toBeUndefined()
    root = createRoot(container)
  })

  test('text with no uploads and nothing queued is sent the usual way', async () => {
    const {editor, pressEnter, sentDocs} = renderComposer({attachments: ATTACHMENTS, sendQueue})
    await insert(editor, 'Hello')
    await pressEnter()
    expect(sentDocs()).toHaveLength(1)
    expect(getPendingMessages(sendQueue.threadId)).toEqual([])
  })

  test('Enter right after a drop of several images sends every one of them', async () => {
    const {editor, pressEnter} = renderComposer({attachments: ATTACHMENTS, sendQueue})
    editor.storage.fileUpload.onUpload = async (file, uploadEditor, _targetType, pos) => {
      await Promise.resolve()
      uploadEditor.commands.setImageBlock({src: `blob:https://parabol.test/${file.name}`, pos})
      await new Promise(() => {})
    }
    await insert(editor, 'Three shots')
    const makeImage = (name: string) => new File(['png'], name, {type: 'image/png'})
    uploadCommentAttachmentFiles(
      editor,
      [makeImage('one.png'), makeImage('two.png'), makeImage('three.png')],
      false
    )
    await pressEnter()
    expect(editor.isEmpty).toBe(true)
    const [queuedMessage] = getPendingMessages(sendQueue.threadId)
    expect(queuedMessage!.localSrcs).toEqual(
      ['one.png', 'two.png', 'three.png'].map((name) => `blob:https://parabol.test/${name}`)
    )
  })

  test('undo after a queued send leaves the box empty, and the message still posts', async () => {
    const {editor, pressEnter} = renderComposer({attachments: ATTACHMENTS, sendQueue})
    const screenshot = beginUpload()
    await insert(editor, 'Look')
    await insert(editor, {type: 'imageBlock', attrs: {src: screenshot.localSrc}})
    await act(async () => {
      editor.view.dispatch(closeHistory(editor.state.tr))
    })
    await pressEnter()
    await act(async () => {
      editor.commands.undo()
    })
    expect(findImagePos(editor)).toBe(-1)
    await screenshot.finish()
    const [sentMessage] = commitsOf('useAddSupportMessageMutation')
    expect(JSON.parse(sentMessage!.variables.content).content).toContainEqual({
      type: 'imageBlock',
      attrs: expect.objectContaining({src: HOSTED_SRC})
    })
  })

  test('while a send waits for an image to land, a drop and the image button do nothing', async () => {
    const {editor, pressEnter} = renderComposer({
      attachments: ATTACHMENTS,
      showImageButton: true,
      sendQueue
    })
    const onUpload = jest.fn(async () => {
      await new Promise(() => {})
    })
    editor.storage.fileUpload.onUpload = onUpload
    const imageButton = () =>
      container.querySelector<HTMLButtonElement>('button[aria-label="Add an image"]')!
    expect(imageButton().disabled).toBe(false)
    uploadCommentAttachmentFiles(editor, [new File(['png'], 'one.png', {type: 'image/png'})], false)
    await pressEnter()
    expect(imageButton().disabled).toBe(true)
    const dropEvent = new Event('drop', {bubbles: true, cancelable: true})
    Object.defineProperty(dropEvent, 'dataTransfer', {
      value: {
        files: [new File(['png'], 'two.png', {type: 'image/png'})],
        types: ['Files'],
        items: []
      }
    })
    await act(async () => {
      container.querySelector('.ProseMirror')!.parentElement!.dispatchEvent(dropEvent)
    })
    expect(onUpload).toHaveBeenCalledTimes(1)
  })

  test('while a send waits for an image to land, a dragged file is refused, not opened by the browser', async () => {
    const {editor, pressEnter} = renderComposer({attachments: ATTACHMENTS, sendQueue})
    editor.storage.fileUpload.onUpload = async () => {
      await new Promise(() => {})
    }
    const field = container.querySelector('.ProseMirror')!.parentElement!
    const dragFile = async (type: 'dragenter' | 'dragover' | 'drop') => {
      const dragEvent = new Event(type, {bubbles: true, cancelable: true})
      const dataTransfer = {
        types: ['Files'],
        items: [{kind: 'file', type: 'image/png'}],
        files: [],
        dropEffect: 'copy'
      }
      Object.defineProperty(dragEvent, 'dataTransfer', {value: dataTransfer})
      await act(async () => {
        field.dispatchEvent(dragEvent)
      })
      return {isPrevented: dragEvent.defaultPrevented, dropEffect: dataTransfer.dropEffect}
    }
    await dragFile('dragenter')
    expect(await dragFile('dragover')).toEqual({isPrevented: true, dropEffect: 'copy'})
    expect(container.textContent).toContain('Drop to add the image')
    await dragFile('drop')
    expect(container.textContent).not.toContain('Drop to add')

    uploadCommentAttachmentFiles(editor, [new File(['png'], 'one.png', {type: 'image/png'})], false)
    await pressEnter()
    await dragFile('dragenter')
    expect(await dragFile('dragover')).toEqual({isPrevented: true, dropEffect: 'none'})
    expect(container.textContent).not.toContain('Drop to add')
  })

  test('a reply sent while its file uploads waits, then posts the file row with its hosted link', async () => {
    const {editor, pressEnter, onSend} = renderComposer({
      attachments: FILE_ATTACHMENTS,
      sendQueue
    })
    const plans = beginUpload(
      new File(['%PDF-1.4'], 'plans.pdf', {type: 'application/pdf'}),
      HOSTED_FILE_SRC
    )
    await setDoc(editor, [
      paragraph('The plans'),
      {
        type: 'fileBlock',
        attrs: {src: plans.localSrc, name: 'plans.pdf', size: 8, fileType: 'application/pdf'}
      }
    ])
    await pressEnter()
    expect(onSend).not.toHaveBeenCalled()
    expect(editor.isEmpty).toBe(true)
    expect(getPendingMessages(sendQueue.threadId)[0]!.localSrcs).toEqual([plans.localSrc])
    await plans.finish()
    const [sentMessage] = commitsOf('useAddSupportMessageMutation')
    expect(JSON.parse(sentMessage!.variables.content).content).toContainEqual({
      type: 'fileBlock',
      attrs: expect.objectContaining({src: HOSTED_FILE_SRC, name: 'plans.pdf'})
    })
  })

  test('while a send waits for a file to land, Attach a file is off', async () => {
    const {editor, pressEnter} = renderComposer({attachments: FILE_ATTACHMENTS, sendQueue})
    editor.storage.fileUpload.onUpload = async () => {
      await new Promise(() => {})
    }
    expect(attachFileButton()!.disabled).toBe(false)
    uploadCommentAttachmentFiles(
      editor,
      [new File(['zip'], 'logs.zip', {type: 'application/zip'})],
      true
    )
    await pressEnter()
    expect(attachFileButton()!.disabled).toBe(true)
  })

  test('an image whose upload fails while Send waits for the next one to land stays in the message, which shows as not posted', async () => {
    const {editor, pressEnter} = renderComposer({attachments: ATTACHMENTS, sendQueue})
    const uploadFile = editor.storage.fileUpload.onUpload
    let landSecondImage = () => {}
    editor.storage.fileUpload.onUpload = async (file, uploadEditor, targetType, pos) => {
      if (file.name === 'two.png') {
        await new Promise<void>((resolve) => {
          landSecondImage = resolve
        })
      }
      return uploadFile(file, uploadEditor, targetType, pos)
    }
    await insert(editor, 'Two shots')
    const makeImage = (name: string) => new File(['png'], name, {type: 'image/png'})
    await act(async () => {
      uploadCommentAttachmentFiles(editor, [makeImage('one.png'), makeImage('two.png')], false)
      await new Promise((resolve) => setTimeout(resolve))
    })
    const [firstUpload] = commitsOf('useUploadUserAssetMutation')
    await pressEnter()
    expect(editor.isEditable).toBe(false)
    await act(async () => firstUpload!.onCompleted(null, [{message: 'Upload failed'}]))
    expect(findImagePos(editor)).toBeGreaterThan(-1)
    await act(async () => {
      landSecondImage()
      await new Promise((resolve) => setTimeout(resolve))
    })
    expect(editor.isEmpty).toBe(true)
    const [queuedMessage] = getPendingMessages(sendQueue.threadId)
    expect(queuedMessage!.localSrcs).toHaveLength(2)
    expect(queuedMessage!.status).toBe('failed')
    expect(commitsOf('useAddSupportMessageMutation')).toEqual([])
  })

  test('a refused send puts the draft back in the empty box', async () => {
    const {editor, pressEnter} = renderComposer({attachments: ATTACHMENTS, sendQueue})
    const screenshot = beginUpload()
    await setDoc(editor, [
      paragraph('Look'),
      {type: 'imageBlock', attrs: {src: screenshot.localSrc}}
    ])
    await pressEnter()
    await screenshot.finish()
    const [sentMessage] = commitsOf('useAddSupportMessageMutation')
    await act(async () => sentMessage!.onCompleted(null, [{message: 'This message is too long'}]))
    expect(getPendingMessages(sendQueue.threadId)).toEqual([])
    expect(editor.getText()).toContain('Look')
    expect(findImagePos(editor)).toBeGreaterThan(-1)
    expect(editor.state.doc.nodeAt(findImagePos(editor))!.attrs.src).toBe(HOSTED_SRC)
  })
})
