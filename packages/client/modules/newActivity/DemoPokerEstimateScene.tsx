import {motion} from 'motion/react'
import {PokerCards} from '../../types/constEnums'
import DemoAvatar from './DemoAvatar'
import DemoPokerCard from './DemoPokerCard'
import {DEMO_ISSUES, DEMO_PEOPLE} from './demoSampleData'

interface Props {
  dimensionName: string
  scaleValues: readonly {label: string; color: string}[]
  step: number
}

const VOTERS = DEMO_PEOPLE.slice(1, 5)
// which of the scale's numbered cards each voter plays, and where the team lands
const VOTE_POSITIONS = [3, 3, 4, 2]
const FINAL_POSITION = 3

// Everyone votes face down, the cards flip together, and the team settles on a score
const DemoPokerEstimateScene = ({dimensionName, scaleValues, step}: Props) => {
  const numberedValues = scaleValues.filter(
    ({label}) => label !== PokerCards.QUESTION_CARD && label !== PokerCards.PASS_CARD
  )
  const valueAt = (position: number) =>
    numberedValues[Math.min(position, numberedValues.length - 1)] ?? scaleValues[0]
  const isRevealed = step >= 5
  const finalValue = valueAt(FINAL_POSITION)
  return (
    <div className='flex h-full flex-col items-center justify-between gap-4 p-6'>
      <div className='flex w-full max-w-xl flex-col gap-2 rounded-xl border border-hairline bg-surface-card p-4 shadow-sm'>
        <span className='text-fg-secondary text-xs'>Jira · PAR-412 · Issue 1 of 4</span>
        <span className='font-semibold text-lg'>{DEMO_ISSUES[0]}</span>
        <span className='w-max rounded-md bg-tomato-500/15 px-2 py-0.5 font-semibold text-tomato-700 text-xs dark:text-tomato-300'>
          {dimensionName}
        </span>
      </div>
      <div className='flex items-end gap-5'>
        {VOTERS.map((person, idx) => {
          const vote = valueAt(VOTE_POSITIONS[idx] ?? 0)
          const hasVoted = step > idx
          return (
            <div key={person.initials} className='flex flex-col items-center gap-2'>
              {hasVoted && vote ? (
                <motion.div
                  key={isRevealed ? 'face' : 'back'}
                  initial={{rotateY: 90, opacity: 0}}
                  animate={{rotateY: 0, opacity: 1}}
                  transition={{duration: 0.3}}
                >
                  <DemoPokerCard label={vote.label} color={vote.color} isFaceDown={!isRevealed} />
                </motion.div>
              ) : (
                <div className='h-20 w-14 rounded-md border border-hairline-strong border-dashed' />
              )}
              <DemoAvatar person={person} />
            </div>
          )
        })}
        {step >= 6 && finalValue && (
          <motion.div
            initial={{opacity: 0, y: 8}}
            animate={{opacity: 1, y: 0}}
            className='ml-4 flex flex-col items-center gap-2'
          >
            <DemoPokerCard label={finalValue.label} color={finalValue.color} />
            <span className='font-semibold text-xs'>Final</span>
          </motion.div>
        )}
      </div>
      <div className='flex gap-1'>
        {scaleValues.map(({label, color}) => (
          <DemoPokerCard
            key={label}
            label={label}
            color={color}
            className={
              label === valueAt(VOTE_POSITIONS[0] ?? 0)?.label && step >= 1 ? '-translate-y-3' : ''
            }
          />
        ))}
      </div>
    </div>
  )
}

export default DemoPokerEstimateScene
