const getMarkAllReadBefore = (newestLoadedCreatedAt: string | null, now: Date) =>
  newestLoadedCreatedAt
    ? new Date(Date.parse(newestLoadedCreatedAt) + 1).toISOString()
    : now.toISOString()

export default getMarkAllReadBefore
