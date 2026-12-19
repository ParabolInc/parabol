interface Props {
  autoEndsAt: string | null | undefined
  endedAt: string | null | undefined
}

// sound only while claimMeetingEnd is the sole writer of endedAt, clearing autoEndsAt on every other claim
const getEndedByLabel = ({autoEndsAt, endedAt}: Props, variant: 'short' | 'full' = 'short') => {
  if (!autoEndsAt || !endedAt) return null
  if (new Date(endedAt) < new Date(autoEndsAt)) return null
  return variant === 'full' ? 'Ended by Parabol because it had gone idle' : 'Ended by Parabol'
}

export default getEndedByLabel
