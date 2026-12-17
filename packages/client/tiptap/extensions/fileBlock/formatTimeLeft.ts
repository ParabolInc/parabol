export const formatTimeLeft = (seconds: number) => {
  if (seconds < 10) return 'A few seconds left'
  const roundingStep = seconds < 30 ? 5 : 10
  const roundedSeconds = Math.ceil(seconds / roundingStep) * roundingStep
  if (roundedSeconds < 60) return `About ${roundedSeconds} seconds left`
  const minutes = Math.max(1, Math.round(seconds / 60))
  if (minutes === 1) return 'About 1 minute left'
  if (minutes < 60) return `About ${minutes} minutes left`
  const hours = Math.round(seconds / 3600)
  return hours === 1 ? 'About 1 hour left' : `About ${hours} hours left`
}
