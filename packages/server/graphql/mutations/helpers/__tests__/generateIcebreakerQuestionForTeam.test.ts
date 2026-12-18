import getAnsweredIcebreakerQuestions from '../../../../postgres/queries/getAnsweredIcebreakerQuestions'
import type {CheckInPhase} from '../../../../postgres/types/NewMeetingPhase'
import {toStoredIcebreakerQuestion} from '../../../../utils/icebreakerQuestion'
import type {DataLoaderWorker} from '../../../graphql'
import canAccessAI from '../canAccessAI'
import {generateIcebreakerQuestionForTeam} from '../generateIcebreakerQuestionForTeam'

const mockWriteQuestion = jest.fn()
jest.mock('../../../../utils/OpenAIServerManager', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({generateIcebreakerQuestion: mockWriteQuestion}))
}))
jest.mock('../canAccessAI', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../../../../postgres/queries/getAnsweredIcebreakerQuestions', () => ({
  __esModule: true,
  default: jest.fn()
}))

const checkInPhase = {
  id: 'phase1',
  phaseType: 'checkin',
  stages: [],
  checkInGreeting: {content: 'Hola', language: 'Spanish'},
  checkInQuestion: toStoredIcebreakerQuestion('What did you have for breakfast?')
} as unknown as CheckInPhase
const loaders: Record<string, unknown> = {
  icebreakerCards: {
    loadMany: async (ids: string[]) =>
      ids.map((id) => (id === 'p01' ? {text: 'A skipped card'} : undefined))
  },
  teams: {loadNonNull: async () => ({id: 'team1', orgId: 'org1', qualAIMeetingsCount: 0})},
  organizations: {loadNonNull: async () => ({id: 'org1', useAI: true, tier: 'team'})}
}
const dataLoader = {get: (name: string) => loaders[name]} as unknown as DataLoaderWorker
const writePicture = () =>
  generateIcebreakerQuestionForTeam('team1', checkInPhase, dataLoader, 'picture')

describe('generateIcebreakerQuestionForTeam', () => {
  const serverKey = process.env.OPEN_AI_API_KEY
  beforeEach(() => {
    process.env.OPEN_AI_API_KEY = 'test-key'
    jest.mocked(canAccessAI).mockResolvedValue(true)
    jest.mocked(getAnsweredIcebreakerQuestions).mockResolvedValue([])
    mockWriteQuestion.mockReset()
  })
  afterAll(() => {
    if (serverKey === undefined) delete process.env.OPEN_AI_API_KEY
    else process.env.OPEN_AI_API_KEY = serverKey
  })

  it('writes nothing, and raises nothing, when this server has no AI', async () => {
    delete process.env.OPEN_AI_API_KEY
    expect(await writePicture()).toBeNull()
    expect(mockWriteQuestion).not.toHaveBeenCalled()
  })

  it('writes nothing, and raises nothing, when the team may not use AI', async () => {
    jest.mocked(canAccessAI).mockResolvedValue(false)
    expect(await writePicture()).toBeNull()
    expect(mockWriteQuestion).not.toHaveBeenCalled()
  })

  it('writes nothing, and raises nothing, when AI fails', async () => {
    mockWriteQuestion.mockResolvedValue(null)
    expect(await writePicture()).toBeNull()
  })

  it('avoids previously skipped cards even if another card is no longer in the deck', async () => {
    const phase = {...checkInPhase, skippedIcebreakerCardIds: ['p01', 'removed']}
    await generateIcebreakerQuestionForTeam('team1', phase, dataLoader, 'picture')
    expect(mockWriteQuestion).toHaveBeenCalledWith(
      ['What did you have for breakfast?', 'A skipped card'],
      'picture'
    )
  })

  it('steers clear of the 40 questions the team answered most recently, after the skipped ones', async () => {
    jest.mocked(getAnsweredIcebreakerQuestions).mockResolvedValue(['Where did you grow up?'])
    const phase = {...checkInPhase, skippedIcebreakerCardIds: ['p01']}
    await generateIcebreakerQuestionForTeam('team1', phase, dataLoader, 'picture')
    expect(getAnsweredIcebreakerQuestions).toHaveBeenCalledWith('team1', 40)
    expect(mockWriteQuestion).toHaveBeenCalledWith(
      ['What did you have for breakfast?', 'A skipped card', 'Where did you grow up?'],
      'picture'
    )
  })

  it('asks for the kind of question wanted, steering clear of the one it replaces', async () => {
    mockWriteQuestion.mockResolvedValue('Show us your desk at its messiest.')
    expect(await writePicture()).toBe('Show us your desk at its messiest.')
    expect(mockWriteQuestion).toHaveBeenCalledWith(
      expect.arrayContaining(['What did you have for breakfast?']),
      'picture'
    )
  })
})
