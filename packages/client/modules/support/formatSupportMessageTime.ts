const formatSupportMessageTime = (createdAt: string) =>
  new Date(createdAt).toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'})

export default formatSupportMessageTime
