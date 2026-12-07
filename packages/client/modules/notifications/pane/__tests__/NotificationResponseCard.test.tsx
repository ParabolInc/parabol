import '../../../../tiptap/extensions/__tests__/installHappyDom'
import type {Editor} from '@tiptap/core'
import {act, createRef, type RefObject} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {TeamPromptSharedResponseCard_stage$key} from '../../../../__generated__/TeamPromptSharedResponseCard_stage.graphql'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import NotificationResponseCard from '../NotificationResponseCard'
import spyOnMinuteTicks from './spyOnMinuteTicks'

interface CardMarkerProps {
  stageRef: unknown
  prompts: unknown
  isSelected: boolean
  title?: string
  onReply: (stageId: string) => void
}

let mockCardProps: CardMarkerProps | null
let mockCardRenderCount: number
const mockNavigate = jest.fn()

jest.mock('@tanstack/react-router', () => ({
  ...jest.requireActual('@tanstack/react-router'),
  useNavigate: () => mockNavigate
}))
jest.mock('../../../../components/TeamPrompt/structured/TeamPromptSharedResponseCard', () => ({
  __esModule: true,
  default: (props: CardMarkerProps) => {
    mockCardProps = props
    mockCardRenderCount += 1
    return <article data-part='response card' />
  }
}))
jest.mock('../../../../ui/icons/Info', () => ({
  __esModule: true,
  default: () => jest.requireActual('react').createElement('svg', {'data-icon': 'Info'})
}))

const stage = {id: 'stage1'} as unknown as TeamPromptSharedResponseCard_stage$key
const prompts = [
  {id: 'prompt1', question: 'What are you working on?', groupColor: '#5CA0E5'},
  {id: 'prompt2', question: 'Anything blocking you?', groupColor: '#DE5E8F'}
]
const discussionHref = '/meet/meeting1/responses?responseId=response1'

let root: Root
let container: HTMLElement
let consoleError: jest.SpyInstance

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockCardProps = null
  mockCardRenderCount = 0
  mockNavigate.mockClear()
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  try {
    act(() => root.unmount())
    container.remove()
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

interface RenderOptions {
  cardStage?: TeamPromptSharedResponseCard_stage$key | null
  isShared?: boolean
  title?: string
  editorRef?: RefObject<Editor | null>
}

const renderCard = ({
  cardStage = stage,
  isShared = true,
  title,
  editorRef = createRef<Editor | null>()
}: RenderOptions = {}) =>
  act(() =>
    root.render(
      <NotificationResponseCard
        stage={cardStage}
        isShared={isShared}
        prompts={prompts}
        label='Response'
        title={title}
        editorRef={editorRef}
        discussionHref={discussionHref}
      />
    )
  )

const editorRefHolding = (isDestroyed: boolean) => {
  const focus = jest.fn()
  const editorRef = createRef<Editor | null>()
  editorRef.current = {isDestroyed, commands: {focus}} as unknown as Editor
  return {editorRef, focus}
}

const paneNote = () => container.querySelector('p')

test("draws the shared answers with the meeting's prompts", () => {
  renderCard({title: 'You'})
  expect(Array.from(container.querySelectorAll('section h3'), (h3) => h3.textContent)).toEqual([
    'Response'
  ])
  expect(container.querySelector('section [data-part="response card"]')).not.toBeNull()
  expect(mockCardProps!.stageRef).toBe(stage)
  expect(mockCardProps!.prompts).toBe(prompts)
  expect(mockCardProps!.isSelected).toBe(false)
  expect(mockCardProps!.title).toBe('You')
  expect(paneNote()).toBeNull()
})

test.each([
  {testName: 'the answer was un-shared', cardStage: stage, isShared: false},
  {testName: "the author has no stage in the meeting's phases", cardStage: null, isShared: false},
  {testName: 'there is no stage even when marked shared', cardStage: null, isShared: true}
])('says the answer is no longer shared, with no card ($testName)', ({cardStage, isShared}) => {
  renderCard({cardStage, isShared})
  expect(mockCardProps).toBeNull()
  expect(container.querySelector('section')).toBeNull()
  const note = paneNote()!
  expect(note.textContent).toBe('This answer is no longer shared')
  expect(note.querySelector('svg')!.getAttribute('data-icon')).toBe('Info')
  expect(note.className.split(' ')).toContain('mt-6')
})

test('Reply focuses the reply box at its end', () => {
  const {editorRef, focus} = editorRefHolding(false)
  renderCard({editorRef})
  act(() => mockCardProps!.onReply('stage1'))
  expect(focus).toHaveBeenCalledTimes(1)
  expect(focus).toHaveBeenCalledWith('end')
  expect(mockNavigate).not.toHaveBeenCalled()
})

test("Reply opens the response in the meeting when there's no reply box", () => {
  renderCard()
  act(() => mockCardProps!.onReply('stage1'))
  expect(mockNavigate).toHaveBeenCalledTimes(1)
  expect(mockNavigate).toHaveBeenCalledWith({href: discussionHref})
})

test("Reply opens the response in the meeting when the reply box's editor is gone", () => {
  const {editorRef, focus} = editorRefHolding(true)
  renderCard({editorRef})
  act(() => mockCardProps!.onReply('stage1'))
  expect(focus).not.toHaveBeenCalled()
  expect(mockNavigate).toHaveBeenCalledWith({href: discussionHref})
})

test("ticks the answers' times every minute", () => {
  const minuteTickSpy = spyOnMinuteTicks()
  try {
    renderCard()
    expect(minuteTickSpy.minuteTicks()).toHaveLength(1)
    expect(mockCardRenderCount).toBe(1)
    act(() => minuteTickSpy.runMinuteTicks())
    expect(mockCardRenderCount).toBe(2)
  } finally {
    minuteTickSpy.mockRestore()
  }
})
