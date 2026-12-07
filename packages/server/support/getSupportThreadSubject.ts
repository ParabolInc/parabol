export const SUPPORT_THREAD_SUBJECT_LIMIT = 80

export default function getSupportThreadSubject(plaintextContent: string): string {
  const lines = plaintextContent.split('\n').map((line) => line.replace(/\s+/g, ' ').trim())
  const firstLine = lines.find((line) => line) ?? ''
  const characters = Array.from(firstLine)
  if (characters.length <= SUPPORT_THREAD_SUBJECT_LIMIT) return firstLine
  const withinLimit = characters.slice(0, SUPPORT_THREAD_SUBJECT_LIMIT)
  const lastSpace = withinLimit.lastIndexOf(' ')
  const cutAt = lastSpace === -1 ? SUPPORT_THREAD_SUBJECT_LIMIT - 1 : lastSpace
  return `${withinLimit.slice(0, cutAt).join('')}…`
}
