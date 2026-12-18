export interface IcebreakerTurn {
  stageId: string
  userId: string
  preferredName: string
  picture: string
  isComplete: boolean
  hasResponse: boolean
  responseText: string | null
  spectrumPosition: number | null
  gifUrl: string | null
}
