import {DEMO_SUMMARY_KEYWORD, getDemoSummaryUpdates} from '../demoSummarySampleData'

describe('the standup summary demo', () => {
  it('finds its word in the first update, whatever questions the template asks', () => {
    for (let questionCount = 1; questionCount <= 6; questionCount++) {
      const [viewerUpdate] = getDemoSummaryUpdates(questionCount)
      const answers = viewerUpdate?.answers ?? []
      expect(answers.some((answer) => answer.toLowerCase().includes(DEMO_SUMMARY_KEYWORD))).toBe(
        true
      )
    }
  })
})
