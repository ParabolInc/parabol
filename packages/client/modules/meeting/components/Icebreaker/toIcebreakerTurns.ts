import type {IcebreakerTurn} from './IcebreakerTurn'

// the fields both the stage and the answer drawer read, so either fragment's stages become turns
interface CheckInStageWithAnswer {
  readonly id: string
  readonly isComplete: boolean
  readonly hasResponse?: boolean | null
  readonly response?: {
    readonly text?: string | null
    readonly spectrumPosition?: number | null
    readonly gif?: {
      readonly url: string
      readonly search: string
      readonly width?: number | null
      readonly height?: number | null
    } | null
  } | null
  readonly teamMember: {
    readonly user: {readonly id: string; readonly preferredName: string; readonly picture: string}
  }
}

const toIcebreakerTurns = (stages: readonly CheckInStageWithAnswer[]): IcebreakerTurn[] =>
  stages.map(({id, isComplete, hasResponse, response, teamMember: {user}}) => ({
    stageId: id,
    userId: user.id,
    preferredName: user.preferredName,
    picture: user.picture,
    isComplete,
    hasResponse: hasResponse ?? false,
    responseText: response?.text ?? null,
    spectrumPosition: response?.spectrumPosition ?? null,
    gif: response?.gif
      ? {
          url: response.gif.url,
          search: response.gif.search,
          width: response.gif.width ?? null,
          height: response.gif.height ?? null
        }
      : null
  }))

export default toIcebreakerTurns
