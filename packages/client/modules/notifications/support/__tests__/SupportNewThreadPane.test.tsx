import '../../../../tiptap/extensions/__tests__/installHappyDom'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import type {Editor} from '@tiptap/core'
import {act, useState} from 'react'
import {commitMutation as commitMutationReal, RelayEnvironmentProvider} from 'react-relay'
import {commitLocalUpdate, Environment, Network, RecordSource, Store} from 'relay-runtime'
import type Atmosphere from '../../../../Atmosphere'
import type {SupportStartOrg} from '../../../../hooks/useSupportStartOrgs'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import uploadCommentAttachmentFiles from '../../../../tiptap/extensions/attachments/uploadCommentAttachmentFiles'
import {getUpload, startUpload} from '../../../../tiptap/extensions/fileUpload/uploadRegistry'
import sleep from '../../../../utils/sleep'
import setUpPaneInRouter from '../../pane/__tests__/setUpPaneInRouter'
import SupportNewThreadPane from '../SupportNewThreadPane'

const mockCreateThread = {execute: jest.fn(), isSubmitting: false, isReal: false}
const mockEmit = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (strings: TemplateStringsArray) => {
    const [, name] = strings.join('').match(/(?:fragment|query|mutation|subscription)\s+(\w+)/)!
    return jest.requireActual(`../../../../__generated__/${name}.graphql`).default
  }
}))
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: mockEmit}})
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  commitMutation: jest.fn(() => ({dispose: () => {}}))
}))
jest.mock('../../../../hooks/useSignInAndReturn', () => ({useSignInAndReturn: () => () => {}}))
jest.mock('../../../../hooks/useBreakpoint', () => ({__esModule: true, default: () => true}))
jest.mock('../../../../mutations/useCreateSupportThreadMutation', () => ({
  __esModule: true,
  default: () =>
    mockCreateThread.isReal
      ? jest.requireActual('../../../../mutations/useCreateSupportThreadMutation').default()
      : [(...args: unknown[]) => mockCreateThread.execute(...args), mockCreateThread.isSubmitting]
}))

const {container, renderPaneInRouter} = setUpPaneInRouter(new Date('2026-12-09T12:00:00').getTime())

const acme: SupportStartOrg = {id: 'org-acme', name: 'Acme'}
const globex: SupportStartOrg = {id: 'org-globex', name: 'Globex'}
const createdThreadId = 'supportThread:created'

beforeEach(() => {
  mockEmit.mockClear()
  mockCreateThread.execute.mockReset()
  mockCreateThread.execute.mockImplementation(
    (_config: unknown, handlers: {onSuccess: (threadId: string) => void}) =>
      handlers.onSuccess(createdThreadId)
  )
  mockCreateThread.isSubmitting = false
  mockCreateThread.isReal = false
})

afterEach(() => {
  Reflect.deleteProperty(happyWindow, '__ACTION__')
})

let changeStartOrgs: (startOrgs: SupportStartOrg[]) => void
let leavePane: () => void
let returnToPane: () => void

const ChangingStartOrgs = ({initialStartOrgs}: {initialStartOrgs: SupportStartOrg[]}) => {
  const [startOrgs, setStartOrgs] = useState(initialStartOrgs)
  const [isShown, setIsShown] = useState(true)
  changeStartOrgs = setStartOrgs
  leavePane = () => setIsShown(false)
  returnToPane = () => setIsShown(true)
  if (!isShown) return null
  return <SupportNewThreadPane startOrgs={startOrgs} viewerId='user-1' highestTier='starter' />
}

const renderNewThreadPane = (
  startOrgs: SupportStartOrg[],
  {
    isMailOn = false,
    hasSettings = true,
    initialEntry = '/notifications?supportThread=new',
    environment = null as Environment | null
  } = {}
) => {
  if (hasSettings) {
    Object.assign(happyWindow, {
      __ACTION__: {SUPPORT_EMAIL_ENABLED: isMailOn, SUPPORT_EMAIL_ADDRESS: 'support@parabol.co'}
    })
  }
  const pane = (
    <RadixTooltip.Provider>
      <ChangingStartOrgs initialStartOrgs={startOrgs} />
    </RadixTooltip.Provider>
  )
  return renderPaneInRouter(
    environment ? (
      <RelayEnvironmentProvider environment={environment}>{pane}</RelayEnvironmentProvider>
    ) : (
      pane
    ),
    initialEntry
  )
}

const heading = () => container.querySelector('h2')!
const orgPicker = () => container.querySelector<HTMLButtonElement>('button[role="combobox"]')
const mailLink = () => container.querySelector<HTMLAnchorElement>('a[href^="mailto:"]')
const editorElement = () =>
  container.querySelector('.ProseMirror') as HTMLElement & {editor: Editor}
const typeAndSend = async (text: string) => {
  const element = editorElement()
  act(() => element.editor.commands.insertContent(text))
  await act(async () => {
    element.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}))
    await sleep(10)
  })
}
const pickOrg = async (orgName: string) => {
  await act(async () => {
    orgPicker()!.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}))
    await sleep(10)
  })
  const option = Array.from(document.body.querySelectorAll('[role="option"]')).find(
    ({textContent}) => textContent === orgName
  )!
  await act(async () => {
    option.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}))
    await sleep(10)
  })
}

test('reads New conversation, Parabol Support usually replies in under 24 hours, How can we help? and the intro sentence ending here.', async () => {
  await renderNewThreadPane([acme])
  expect(heading().textContent).toBe('New conversation')
  expect(heading().nextElementSibling!.textContent).toBe(
    'Parabol Support usually replies in under 24 hours'
  )
  expect(container.textContent).toContain('How can we help?')
  expect(container.textContent).toContain(
    'Billing, a bug, or how to run a better retro. A person on the Parabol team will answer here.'
  )
  expect(container.textContent).not.toContain('by email if you have left')
})

test('the header carries no status and no button', async () => {
  await renderNewThreadPane([acme])
  const header = container.querySelector('header')!
  expect(header.querySelector('button')).toBeNull()
  expect(header.textContent).not.toContain('Open')
  expect(header.textContent).not.toContain('Mark resolved')
})

test('tells the customer what Parabol Support can see about the organization that will be asked', async () => {
  await renderNewThreadPane([acme, globex])
  const seeLine = () => container.querySelector('[role="note"]')!.textContent
  expect(seeLine()).toBe(
    "Parabol Support can see your name and email, and Acme's name, plan and the people in this thread."
  )
  await pickOrg('Globex')
  expect(seeLine()).toContain("Globex's name, plan")
})

test('Or email us at support@parabol.co links to mailto when mail is on', async () => {
  await renderNewThreadPane([acme], {isMailOn: true})
  expect(container.textContent).toContain('Or email us at support@parabol.co')
  expect(mailLink()!.getAttribute('href')).toBe('mailto:support@parabol.co')
  expect(mailLink()!.textContent).toBe('support@parabol.co')
})

test('Or email us at is hidden when mail is off', async () => {
  await renderNewThreadPane([acme], {isMailOn: false})
  expect(container.textContent).not.toContain('Or email us')
  expect(mailLink()).toBeNull()
})

test('reads, with no email line, before the deployment’s settings are on the page', async () => {
  await renderNewThreadPane([acme], {hasSettings: false})
  expect(container.textContent).toContain('How can we help?')
  expect(mailLink()).toBeNull()
})

test('one start org: no picker', async () => {
  await renderNewThreadPane([acme])
  expect(orgPicker()).toBeNull()
  expect(container.querySelector('label')).toBeNull()
})

test('two start orgs: an Organization select defaulting to the first by name', async () => {
  await renderNewThreadPane([acme, globex])
  const label = container.querySelector('label')!
  expect(label.textContent).toBe('Organization')
  expect(orgPicker()!.id).toBe(label.htmlFor)
  expect(orgPicker()!.textContent).toBe('Acme')
})

test('the composer is named and prompted What can we help with?', async () => {
  await renderNewThreadPane([acme])
  expect(editorElement().getAttribute('aria-label')).toBe('What can we help with?')
  expect(container.querySelector('[data-placeholder]')!.getAttribute('data-placeholder')).toBe(
    'What can we help with?'
  )
})

test('the composer foot cancels the detail column’s bottom padding at every width', async () => {
  await renderNewThreadPane([acme])
  const foot = editorElement().closest('.sticky')!
  expect(foot.classList).toContain('-mb-12')
  expect(foot.classList).toContain('sidebar-left:-mb-16')
})

test('sending creates the thread for the first org and opens it, replacing the new-conversation entry', async () => {
  const router = await renderNewThreadPane([acme, globex])
  await typeAndSend('Could we get 2 more weeks?')
  expect(mockCreateThread.execute).toHaveBeenCalledTimes(1)
  expect(mockCreateThread.execute.mock.calls[0]![0]).toEqual({
    variables: {orgId: 'org-acme', content: expect.stringContaining('Could we get 2 more weeks?')}
  })
  expect(router.state.location.search).toEqual({supportThread: createdThreadId})
  expect(router.history.length).toBe(1)
})

test('sending creates the thread for the picked org', async () => {
  await renderNewThreadPane([acme, globex])
  await pickOrg('Globex')
  expect(orgPicker()!.textContent).toBe('Globex')
  await typeAndSend('Which plan are we on?')
  expect(mockCreateThread.execute.mock.calls[0]![0].variables.orgId).toBe('org-globex')
})

test('sending clears the other selections from the URL', async () => {
  const router = await renderNewThreadPane([acme], {
    initialEntry: '/notifications?supportThread=new&notification=n1'
  })
  await typeAndSend('Hello')
  expect(router.state.location.search).toEqual({supportThread: createdThreadId})
})

test('a failed create keeps the draft and stays on the new conversation', async () => {
  mockCreateThread.execute.mockImplementation(
    (_config: unknown, handlers: {onFailure: () => void}) => handlers.onFailure()
  )
  const router = await renderNewThreadPane([acme])
  await typeAndSend('Hello')
  expect(editorElement().editor.isEmpty).toBe(false)
  expect(router.state.location.search).toEqual({supportThread: 'new'})
})

test('sending clears the composer', async () => {
  await renderNewThreadPane([acme])
  await typeAndSend('Hello')
  expect(editorElement().editor.isEmpty).toBe(true)
})

test('an org picked and then taken off the list falls back to the first start org', async () => {
  await renderNewThreadPane([acme, globex])
  await pickOrg('Globex')
  act(() => changeStartOrgs([acme]))
  expect(orgPicker()).toBeNull()
  await typeAndSend('Hello')
  expect(mockCreateThread.execute.mock.calls[0]![0].variables.orgId).toBe('org-acme')
})

test('a create that finishes after the person moved on leaves them where they are', async () => {
  let finishCreate: (threadId: string) => void = () => {}
  mockCreateThread.execute.mockImplementation(
    (_config: unknown, handlers: {onSuccess: (threadId: string) => void}) => {
      finishCreate = handlers.onSuccess
    }
  )
  const router = await renderNewThreadPane([acme])
  await typeAndSend('Hello')
  await act(async () => {
    await router.navigate({to: '/notifications', search: {notification: 'n1'}})
    await sleep(10)
  })
  await act(async () => finishCreate(createdThreadId))
  expect(router.state.location.search).toEqual({notification: 'n1'})
  expect(router.history.length).toBe(2)
})

describe('attachments in a new conversation', () => {
  const commitMutation = jest.mocked(commitMutationReal)
  const atmosphere = {} as Atmosphere
  const draftFolder = 'https://parabol.test/assets/User/user-1/assets'
  const uploadCommits = () =>
    commitMutation.mock.calls
      .map(([, config]) => config as unknown as {mutation: {params: {name: string}}})
      .filter(({mutation}) => mutation.params.name === 'useUploadUserAssetMutation') as unknown as {
      variables: {scope: string; scopeKey: string}
      onCompleted: (response: unknown, errors: unknown) => void
    }[]
  let uploadCount = 0
  const beginUpload = (name = 'screenshot.png') => {
    const localSrc = `blob:https://parabol.test/new-thread-${++uploadCount}`
    const file = new File(['png'], name, {type: 'image/png'})
    startUpload(atmosphere, {
      localSrc,
      file,
      targetType: 'image',
      assetScope: 'User',
      scopeKey: 'user-1'
    })
    const uploadCommit = uploadCommits().at(-1)!
    return {
      localSrc,
      hostedSrc: `${draftFolder}/${name}.avif`,
      finish: () =>
        act(async () =>
          uploadCommits()
            .at(-1)!
            .onCompleted({uploadUserAsset: {url: `${draftFolder}/${name}.avif`}}, null)
        ),
      refuse: () => act(async () => uploadCommit.onCompleted(null, [{message: 'Upload failed'}]))
    }
  }
  const paragraph = (text: string) => ({type: 'paragraph', content: [{type: 'text', text}]})
  const image = (src: string) => ({type: 'imageBlock', attrs: {src}})
  const setDraft = (content: object[]) =>
    act(async () => {
      editorElement().editor.commands.setContent({type: 'doc', content})
    })
  const pressEnter = () =>
    act(async () => {
      editorElement().editor.commands.focus('end')
      editorElement().dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}))
      await sleep(10)
    })
  const sendButton = () =>
    container.querySelector<HTMLButtonElement>('button[aria-label="Send comment"]')!
  const findButton = (label: string) =>
    Array.from(container.querySelectorAll('button')).find(({textContent}) => textContent === label)
  const clickButton = (label: string) =>
    act(async () => {
      findButton(label)!.click()
      await sleep(10)
    })
  const sentContent = (callIndex = 0) =>
    JSON.parse(mockCreateThread.execute.mock.calls[callIndex]![0].variables.content)
  const imageSrcs = () => {
    const srcs: string[] = []
    editorElement().editor.state.doc.descendants((node) => {
      if (node.type.name === 'imageBlock') srcs.push(node.attrs.src)
    })
    return srcs
  }
  const failedLine = () => container.querySelector('[role="alert"]')

  beforeEach(() => {
    commitMutation.mockClear()
  })

  test('the box offers Add an image, then Attach a file, then Send, and uploads to the sender’s own folder', async () => {
    await renderNewThreadPane([acme])
    const labels = Array.from(
      editorElement().parentElement!.parentElement!.querySelectorAll('button'),
      (button) => button.getAttribute('aria-label')
    )
    expect(labels).toEqual(['Add an image', 'Attach a file', 'Send comment'])
    const {assetScope, scopeKey} = editorElement().editor.storage.fileUpload
    expect({assetScope, scopeKey}).toEqual({assetScope: 'User', scopeKey: 'user-1'})
  })

  test('Send while an image uploads waits in place, then starts the conversation with the hosted image', async () => {
    const router = await renderNewThreadPane([acme])
    const screenshot = beginUpload()
    await setDraft([paragraph('The export button is grey'), image(screenshot.localSrc)])
    expect(container.textContent).toContain('Uploading 1 image · You can send now')
    await pressEnter()
    await pressEnter()
    await act(async () => sendButton().click())
    expect(mockCreateThread.execute).not.toHaveBeenCalled()
    expect(editorElement().editor.isEditable).toBe(false)
    expect(editorElement().editor.getText()).toContain('The export button is grey')
    expect(sendButton().disabled).toBe(true)
    expect(container.textContent).toContain('Starts when the image finishes uploading')
    expect(container.textContent).not.toContain('You can send now')
    await screenshot.finish()
    expect(mockCreateThread.execute).toHaveBeenCalledTimes(1)
    const content = sentContent()
    expect(JSON.stringify(content)).not.toContain('blob:')
    expect(content.content).toContainEqual(
      expect.objectContaining({
        type: 'imageBlock',
        attrs: expect.objectContaining({src: screenshot.hostedSrc})
      })
    )
    expect(router.state.location.search).toEqual({supportThread: createdThreadId})
    expect(editorElement().editor.isEmpty).toBe(true)
    expect(editorElement().editor.isEditable).toBe(true)
    expect(getUpload(screenshot.localSrc)).toBeUndefined()
  })

  test('a file still uploading at Send is waited for too', async () => {
    await renderNewThreadPane([acme])
    const logs = beginUpload('logs.png')
    await setDraft([
      paragraph('Logs attached'),
      {
        type: 'fileBlock',
        attrs: {src: logs.localSrc, name: 'logs.zip', size: 3, fileType: 'application/zip'}
      }
    ])
    await pressEnter()
    expect(container.textContent).toContain('Starts when the file finishes uploading')
    expect(mockCreateThread.execute).not.toHaveBeenCalled()
    await logs.finish()
    expect(mockCreateThread.execute).toHaveBeenCalledTimes(1)
  })

  test('a .har the browser calls generic binary is attached, uploaded to the sender’s folder and starts the conversation', async () => {
    await renderNewThreadPane([acme])
    const {editor} = editorElement()
    act(() => editor.commands.insertContent('My session'))
    const har = new File(['{"log":{}}'], 'session.har', {type: 'application/octet-stream'})
    await act(async () => {
      uploadCommentAttachmentFiles(editor, [har], true)
      await sleep(10)
    })
    expect(mockEmit).not.toHaveBeenCalled()
    const [harUpload] = uploadCommits()
    expect(harUpload!.variables).toMatchObject({scope: 'User', scopeKey: 'user-1'})
    await pressEnter()
    expect(mockCreateThread.execute).not.toHaveBeenCalled()
    const hostedHarSrc = `${draftFolder}/session.bin`
    await act(async () => harUpload!.onCompleted({uploadUserAsset: {url: hostedHarSrc}}, null))
    expect(mockCreateThread.execute).toHaveBeenCalledTimes(1)
    expect(sentContent().content).toContainEqual({
      type: 'fileBlock',
      attrs: expect.objectContaining({src: hostedHarSrc, name: 'session.har'})
    })
  })

  test('a failed upload after Send says so with Try again and Post without it, and nothing starts until one is chosen', async () => {
    await renderNewThreadPane([acme])
    const screenshot = beginUpload()
    await setDraft([paragraph('The export button is grey'), image(screenshot.localSrc)])
    await pressEnter()
    await screenshot.refuse()
    expect(failedLine()!.textContent).toContain("Not posted: the image didn't upload")
    expect(findButton('Try again')).toBeDefined()
    expect(findButton('Post without it')).toBeDefined()
    expect(findButton('Discard')).toBeUndefined()
    expect(imageSrcs()).toEqual([screenshot.localSrc])
    expect(mockCreateThread.execute).not.toHaveBeenCalled()
    await clickButton('Post without it')
    expect(mockCreateThread.execute).toHaveBeenCalledTimes(1)
    const content = JSON.stringify(sentContent())
    expect(content).toContain('The export button is grey')
    expect(content).not.toContain('imageBlock')
    expect(getUpload(screenshot.localSrc)).toBeUndefined()
  })

  test('Try again uploads the image again, then starts the conversation once', async () => {
    await renderNewThreadPane([acme])
    const screenshot = beginUpload()
    await setDraft([paragraph('The export button is grey'), image(screenshot.localSrc)])
    await pressEnter()
    await screenshot.refuse()
    await clickButton('Try again')
    expect(uploadCommits()).toHaveLength(2)
    expect(failedLine()).toBeNull()
    expect(container.textContent).toContain('Starts when the image finishes uploading')
    expect(mockCreateThread.execute).not.toHaveBeenCalled()
    await screenshot.finish()
    expect(mockCreateThread.execute).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(sentContent())).toContain(screenshot.hostedSrc)
  })

  test('when the image was the whole draft, Discard replaces Post without it and empties the box', async () => {
    await renderNewThreadPane([acme])
    const screenshot = beginUpload()
    await setDraft([image(screenshot.localSrc)])
    await pressEnter()
    await screenshot.refuse()
    expect(findButton('Discard')).toBeDefined()
    expect(findButton('Post without it')).toBeUndefined()
    await clickButton('Discard')
    expect(editorElement().editor.isEmpty).toBe(true)
    expect(editorElement().editor.isEditable).toBe(true)
    expect(failedLine()).toBeNull()
    expect(getUpload(screenshot.localSrc)).toBeUndefined()
    expect(mockCreateThread.execute).not.toHaveBeenCalled()
  })

  test('a refused start gives the draft back, editable, with the hosted image', async () => {
    mockCreateThread.execute.mockImplementation(
      (_config: unknown, handlers: {onFailure: () => void}) => handlers.onFailure()
    )
    const router = await renderNewThreadPane([acme])
    const screenshot = beginUpload()
    await setDraft([paragraph('The export button is grey'), image(screenshot.localSrc)])
    await pressEnter()
    await screenshot.finish()
    expect(mockCreateThread.execute).toHaveBeenCalledTimes(1)
    expect(editorElement().editor.isEditable).toBe(true)
    expect(editorElement().editor.getText()).toContain('The export button is grey')
    expect(imageSrcs()).toEqual([screenshot.hostedSrc])
    expect(getUpload(screenshot.localSrc)).toBeUndefined()
    expect(router.state.location.search).toEqual({supportThread: 'new'})
  })

  test('the browser asks before leaving while the conversation waits to start, and not after', async () => {
    await renderNewThreadPane([acme])
    const screenshot = beginUpload()
    await setDraft([paragraph('Hello'), image(screenshot.localSrc)])
    await pressEnter()
    const whileWaiting = new Event('beforeunload', {cancelable: true})
    window.dispatchEvent(whileWaiting)
    expect(whileWaiting.defaultPrevented).toBe(true)
    await screenshot.finish()
    const afterStart = new Event('beforeunload', {cancelable: true})
    window.dispatchEvent(afterStart)
    expect(afterStart.defaultPrevented).toBe(false)
  })

  test('the organization shown at Send is the one asked, and its picker is off while the box waits', async () => {
    await renderNewThreadPane([acme, globex])
    await pickOrg('Globex')
    const screenshot = beginUpload()
    await setDraft([paragraph('Which plan?'), image(screenshot.localSrc)])
    await pressEnter()
    expect(orgPicker()!.disabled).toBe(true)
    await screenshot.finish()
    expect(mockCreateThread.execute.mock.calls[0]![0].variables.orgId).toBe('org-globex')
  })

  const isLeaveSitePromptOn = () => {
    const leaving = new Event('beforeunload', {cancelable: true})
    window.dispatchEvent(leaving)
    return leaving.defaultPrevented
  }
  const notStartedSnack = {
    key: 'supportNewThreadNotStarted',
    message: "Your support conversation wasn't started: an attachment didn't upload",
    autoDismiss: 5
  }

  test('leaving the new conversation while it waits still starts it once, with the hosted image, when the upload finishes, without opening it', async () => {
    const router = await renderNewThreadPane([acme])
    const screenshot = beginUpload()
    await setDraft([paragraph('Hello'), image(screenshot.localSrc)])
    await pressEnter()
    await act(async () => leavePane())
    expect(editorElement()).toBeNull()
    expect(getUpload(screenshot.localSrc)).toBeDefined()
    expect(isLeaveSitePromptOn()).toBe(true)
    expect(mockCreateThread.execute).not.toHaveBeenCalled()
    await screenshot.finish()
    expect(mockCreateThread.execute).toHaveBeenCalledTimes(1)
    const content = JSON.stringify(sentContent())
    expect(content).toContain('Hello')
    expect(content).toContain(screenshot.hostedSrc)
    expect(content).not.toContain('blob:')
    expect(getUpload(screenshot.localSrc)).toBeUndefined()
    expect(isLeaveSitePromptOn()).toBe(false)
    expect(router.state.location.search).toEqual({supportThread: 'new'})
    expect(mockEmit).not.toHaveBeenCalled()
  })

  test('an upload that fails after the person left starts nothing and says the conversation wasn’t started', async () => {
    await renderNewThreadPane([acme])
    const screenshot = beginUpload()
    await setDraft([paragraph('Hello'), image(screenshot.localSrc)])
    await pressEnter()
    await act(async () => leavePane())
    expect(mockEmit).not.toHaveBeenCalled()
    await screenshot.refuse()
    expect(mockEmit).toHaveBeenCalledTimes(1)
    expect(mockEmit).toHaveBeenCalledWith('addSnackbar', notStartedSnack)
    expect(mockCreateThread.execute).not.toHaveBeenCalled()
    expect(getUpload(screenshot.localSrc)).toBeUndefined()
    expect(isLeaveSitePromptOn()).toBe(false)
  })

  test('leaving while the failed line shows starts nothing and says the conversation wasn’t started', async () => {
    await renderNewThreadPane([acme])
    const screenshot = beginUpload()
    await setDraft([paragraph('Hello'), image(screenshot.localSrc)])
    await pressEnter()
    await screenshot.refuse()
    expect(mockEmit).not.toHaveBeenCalled()
    await act(async () => leavePane())
    expect(mockEmit).toHaveBeenCalledWith('addSnackbar', notStartedSnack)
    expect(mockCreateThread.execute).not.toHaveBeenCalled()
    expect(getUpload(screenshot.localSrc)).toBeUndefined()
    expect(isLeaveSitePromptOn()).toBe(false)
  })

  test('a conversation that starts after the person came back to a fresh New conversation shows up in the inbox and leaves the new draft alone', async () => {
    mockCreateThread.isReal = true
    const createdThread = {
      __typename: 'SupportThread',
      id: createdThreadId,
      subject: 'Hello',
      status: 'open',
      threadStatus: 'open',
      isStaffStarted: false,
      lastMessageAt: '2026-12-09T12:00:00.000Z',
      resolvedAt: null,
      resolvedBy: null,
      unreadCount: 0,
      isStaffOnline: false,
      organization: {id: 'org-acme', name: 'Acme', picture: null, tier: 'starter'},
      startedBy: {name: 'You'},
      lastMessage: {
        id: `${createdThreadId}:message`,
        author: {userId: 'user-1', name: 'You', isStaff: false},
        plaintextContent: 'Hello'
      },
      members: [],
      typingAuthors: [],
      messages: []
    }
    const fetchCreate = jest.fn(async () => ({
      data: {
        createSupportThread: {
          thread: createdThread,
          user: {id: 'user-1', unreadNotificationCount: 0, supportInbox: null}
        }
      }
    }))
    const environment = new Environment({
      network: Network.create(fetchCreate),
      store: new Store(new RecordSource())
    })
    commitLocalUpdate(environment, (store) => {
      const viewer = store.create('user-1', 'User')
      viewer.setValue('user-1', 'id')
      viewer.setLinkedRecords([], 'supportThreads')
      store.getRoot().setLinkedRecord(viewer, 'viewer')
    })
    const viewerThreadIds = () => {
      const threadIds: string[] = []
      commitLocalUpdate(environment, (store) => {
        store
          .getRoot()
          .getLinkedRecord('viewer')
          ?.getLinkedRecords('supportThreads')
          ?.forEach((thread) => {
            if (thread) threadIds.push(thread.getDataID())
          })
      })
      return threadIds
    }
    const router = await renderNewThreadPane([acme], {environment})
    const screenshot = beginUpload()
    await setDraft([paragraph('Hello'), image(screenshot.localSrc)])
    await pressEnter()
    await act(async () => leavePane())
    await act(async () => {
      returnToPane()
      await sleep(10)
    })
    act(() => editorElement().editor.commands.insertContent('A second question'))
    await screenshot.finish()
    await act(async () => {
      await sleep(10)
    })
    expect(fetchCreate).toHaveBeenCalledTimes(1)
    expect(viewerThreadIds()).toEqual([createdThreadId])
    expect(router.state.location.search).toEqual({supportThread: 'new'})
    expect(editorElement().editor.getText()).toContain('A second question')
    expect(editorElement().editor.isEditable).toBe(true)
    expect(getUpload(screenshot.localSrc)).toBeUndefined()
  })
})
