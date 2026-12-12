import {startsWithPattern} from './startsWithPattern'

export const containsPattern = (text: string) => `%${startsWithPattern(text)}`
