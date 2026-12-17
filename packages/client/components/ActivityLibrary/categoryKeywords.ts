import type {CategoryID} from './Categories'

// words people search with that a category's name doesn't contain
const CATEGORY_KEYWORDS: Partial<Record<CategoryID, string[]>> = {
  strategy: ['okrs', 'goalsetting', 'goal-setting', 'planning'],
  estimation: ['sprint'],
  premortem: ['kickoff']
}

export default CATEGORY_KEYWORDS
