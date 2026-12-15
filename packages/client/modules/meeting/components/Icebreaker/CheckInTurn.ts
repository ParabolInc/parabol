export interface CheckInTurn {
  stageId: string
  userId: string
  preferredName: string
  picture: string
  isComplete: boolean
  hasResponse: boolean
  responseText: string | null
}
