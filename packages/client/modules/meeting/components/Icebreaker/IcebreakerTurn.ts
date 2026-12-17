export interface IcebreakerTurn {
  stageId: string
  userId: string
  preferredName: string
  picture: string
  isComplete: boolean
  hasResponse: boolean
  responseText: string | null
  spectrumPosition: number | null
  gif: IcebreakerTurnGif | null
}

export interface IcebreakerTurnGif {
  url: string
  search: string
  width: number | null
  height: number | null
}
