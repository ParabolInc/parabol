interface SupportLastMessage {
  plaintextContent: string
  author?: {userId?: string | null; name: string; isStaff: boolean} | null
}

const getSupportLastMessageLine = (
  lastMessage: SupportLastMessage | null | undefined,
  viewerId: string | null
) => {
  if (!lastMessage?.plaintextContent) return null
  const {plaintextContent, author} = lastMessage
  if (!author || author.isStaff) return plaintextContent
  const authorLabel = viewerId && author.userId === viewerId ? 'You' : author.name
  return `${authorLabel}: ${plaintextContent}`
}

export default getSupportLastMessageLine
