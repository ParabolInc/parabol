import {MIN_RESPONDENTS_FOR_DETAILS} from '../../shared/utils/teamHealthAnonymity'
import plural from '../../utils/plural'
import DemoHealthSpreadChart from './DemoHealthSpreadChart'
import DemoHealthTrendChart from './DemoHealthTrendChart'
import {DEMO_HEALTH_SCORE_HISTORY} from './demoHealthSampleData'

interface Props {
  answers: readonly number[]
}

const chartLabelClassName = 'font-semibold text-fg-muted text-xs uppercase tracking-wide'
const LIKERT_SCORES = [1, 2, 3, 4, 5]

const DemoHealthResultCharts = ({answers}: Props) => {
  const firstCycle = DEMO_HEALTH_SCORE_HISTORY[0]
  const previousCycle = DEMO_HEALTH_SCORE_HISTORY.at(-1)
  const answerCount = answers.length
  return (
    <div className='mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2'>
      <div>
        <div className={chartLabelClassName}>
          Trend · last {DEMO_HEALTH_SCORE_HISTORY.length} checks
        </div>
        <DemoHealthTrendChart scores={DEMO_HEALTH_SCORE_HISTORY.map(({score}) => score)} />
        {firstCycle && previousCycle && (
          <div className='mt-1 text-fg-muted text-sm'>
            {`${firstCycle.month} – ${previousCycle.month} · was ${previousCycle.score.toFixed(1)} on ${previousCycle.month} ${previousCycle.day}`}
          </div>
        )}
      </div>
      <div>
        <div className={chartLabelClassName}>This check · 1–5 spread</div>
        <DemoHealthSpreadChart
          distribution={LIKERT_SCORES.map(
            (likertScore) => answers.filter((answer) => answer === likertScore).length
          )}
          isHidden={answerCount < MIN_RESPONDENTS_FOR_DETAILS}
        />
        <div className='mt-1 text-fg-muted text-sm'>
          {answerCount} {plural(answerCount, 'answer')}
        </div>
      </div>
    </div>
  )
}

export default DemoHealthResultCharts
