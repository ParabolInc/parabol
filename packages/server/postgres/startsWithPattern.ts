export const startsWithPattern = (text: string) => `${text.replace(/[\\%_]/g, '\\$&')}%`
