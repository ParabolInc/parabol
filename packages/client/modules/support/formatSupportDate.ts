const formatSupportDate = (sentAt: Date, now: Date) =>
  sentAt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sentAt.getFullYear() === now.getFullYear() ? {} : {year: 'numeric'})
  })

export default formatSupportDate
