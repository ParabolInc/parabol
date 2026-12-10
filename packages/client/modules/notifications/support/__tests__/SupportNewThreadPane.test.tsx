import '../../../../tiptap/extensions/__tests__/installHappyDom'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import type {Editor} from '@tiptap/core'
import {act, useState} from 'react'
import type {SupportStartOrg} from '../../../../hooks/useSupportStartOrgs'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import setUpPaneInRouter from '../../pane/__tests__/setUpPaneInRouter'
import SupportNewThreadPane from '../SupportNewThreadPane'

const mockCreateThread = {execute: jest.fn(), isSubmitting: false}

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
jest.mock('../../../../hooks/useBreakpoint', () => ({__esModule: true, default: () => true}))
jest.mock('../../../../mutations/useCreateSupportThreadMutation', () => ({
  __esModule: true,
  default: () => [
    (...args: unknown[]) => mockCreateThread.execute(...args),
    mockCreateThread.isSubmitting
  ]
}))

const {container, renderPaneInRouter} = setUpPaneInRouter(new Date('2026-12-09T12:00:00').getTime())

const acme: SupportStartOrg = {id: 'org-acme', name: 'Acme'}
const globex: SupportStartOrg = {id: 'org-globex', name: 'Globex'}
const createdThreadId = 'supportThread:created'

beforeEach(() => {
  mockCreateThread.execute.mockReset()
  mockCreateThread.execute.mockImplementation(
    (_config: unknown, handlers: {onSuccess: (threadId: string) => void}) =>
      handlers.onSuccess(createdThreadId)
  )
  mockCreateThread.isSubmitting = false
})

afterEach(() => {
  Reflect.deleteProperty(happyWindow, '__ACTION__')
})

let changeStartOrgs: (startOrgs: SupportStartOrg[]) => void

const ChangingStartOrgs = ({initialStartOrgs}: {initialStartOrgs: SupportStartOrg[]}) => {
  const [startOrgs, setStartOrgs] = useState(initialStartOrgs)
  changeStartOrgs = setStartOrgs
  return <SupportNewThreadPane startOrgs={startOrgs} />
}

const renderNewThreadPane = (
  startOrgs: SupportStartOrg[],
  {isMailOn = false, hasSettings = true, initialEntry = '/notifications?supportThread=new'} = {}
) => {
  if (hasSettings) {
    Object.assign(happyWindow, {
      __ACTION__: {SUPPORT_EMAIL_ENABLED: isMailOn, SUPPORT_EMAIL_ADDRESS: 'support@parabol.co'}
    })
  }
  return renderPaneInRouter(
    <RadixTooltip.Provider>
      <ChangingStartOrgs initialStartOrgs={startOrgs} />
    </RadixTooltip.Provider>,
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
  mockCreateThread.execute.mockImplementation(() => undefined)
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
