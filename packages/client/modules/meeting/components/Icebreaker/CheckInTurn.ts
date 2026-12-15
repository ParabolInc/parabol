export interface CheckInTurn {
  stageId: string
  userId: string
  preferredName: string
  picture: string
  isComplete: boolean
  hasResponse: boolean
  responseText: string | null
  spectrumPosition: number | null
  spectrumStartLabel: string | null
  spectrumEndLabel: string | null
  gif: CheckInTurnGif | null
}

export interface CheckInTurnGif {
  url: string
  search: string
  width: number | null
  height: number | null
}
