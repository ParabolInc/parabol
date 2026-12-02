const escapeLikePattern = (text: string) => text.replace(/[\\%_]/g, '\\$&')
export const containsPattern = (text: string) => `%${escapeLikePattern(text)}%`
export const startsWithPattern = (text: string) => `${escapeLikePattern(text)}%`
