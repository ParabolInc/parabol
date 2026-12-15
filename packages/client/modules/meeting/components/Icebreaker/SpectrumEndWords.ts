export interface SpectrumEndWords {
  label: string
  description: string
}

export type SpectrumEnds = readonly [SpectrumEndWords, SpectrumEndWords]

export const toSpectrumEnds = (ends: readonly SpectrumEndWords[] | null): SpectrumEnds | null => {
  const [start, end] = ends ?? []
  return start && end ? [start, end] : null
}
