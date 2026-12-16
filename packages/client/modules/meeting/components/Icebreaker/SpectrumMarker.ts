export interface SpectrumMarker {
  userId: string
  preferredName: string
  picture: string
  position: number
  isFaint: boolean
  /** the person's own words, which float above their pin */
  words?: string | null
}
