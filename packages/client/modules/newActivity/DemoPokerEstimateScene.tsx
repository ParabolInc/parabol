import {PokerCards} from '../../types/constEnums'
import DemoPokerDeck from './DemoPokerDeck'
import DemoPokerResults from './DemoPokerResults'
import DemoPokerStoryCard from './DemoPokerStoryCard'
import DemoPokerVoting from './DemoPokerVoting'
import {DEMO_POKER_VOTES} from './demoPokerSampleData'

interface Props {
  dimensionName: string
  scaleValues: readonly {label: string; color: string}[]
  step: number
}

const POINTER_STEP = 5
const PRESS_STEP = 6
const REVEAL_STEP = 7
const FINAL_SCORE_STEP = 8

const DemoPokerEstimateScene = ({dimensionName, scaleValues, step}: Props) => {
  const numberedValues = scaleValues.filter(
    ({label}) => label !== PokerCards.QUESTION_CARD && label !== PokerCards.PASS_CARD
  )
  const votes = numberedValues.length
    ? DEMO_POKER_VOTES.map(({person, numberedValueIdx}) => ({
        person,
        value: numberedValues[Math.min(numberedValueIdx, numberedValues.length - 1)]!
      }))
    : []
  const castVotes = votes.slice(0, step)
  const viewerVote = castVotes[0]
  const topValue = votes[0]?.value
  const isRevealed = step >= REVEAL_STEP
  const revealInteraction =
    step >= PRESS_STEP ? 'pressed' : step >= POINTER_STEP ? 'hovered' : 'idle'
  return (
    <div className='@container relative flex h-full flex-col'>
      <DemoPokerStoryCard />
      <div className='flex min-h-0 flex-1 flex-col px-3 pt-3'>
        <div className='flex h-full flex-col rounded-t-lg bg-surface-well px-2'>
          <div className='flex items-center px-4 py-2'>
            <span className='mr-auto font-semibold text-base leading-6'>{dimensionName}</span>
            <span
              key={isRevealed ? 'revote' : 'spectate'}
              className='font-semibold text-sky-500 text-xs leading-5'
            >
              {isRevealed ? 'Team Revote' : 'I don’t vote'}
            </span>
          </div>
          {isRevealed && topValue ? (
            <DemoPokerResults
              scaleValues={scaleValues}
              votes={votes}
              topValue={topValue}
              isFinalSet={step >= FINAL_SCORE_STEP}
            />
          ) : (
            <DemoPokerVoting
              voters={castVotes.map(({person}) => person)}
              memberCount={votes.length}
              revealInteraction={revealInteraction}
            />
          )}
        </div>
      </div>
      <DemoPokerDeck
        scaleValues={scaleValues}
        selectedLabel={viewerVote?.value.label}
        isCollapsed={isRevealed}
      />
    </div>
  )
}

export default DemoPokerEstimateScene
