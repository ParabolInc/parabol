import {LayoutGroup} from 'motion/react'
import DemoCarriedCard from './DemoCarriedCard'
import DemoCursor from './DemoCursor'
import DemoGroupColumn from './DemoGroupColumn'
import DemoReflectionGroup from './DemoReflectionGroup'
import DemoVoteMeta from './DemoVoteMeta'
import {type DemoRetroColumn, getDemoRetroColumnCards} from './demoRetroColumns'
import {DEMO_PEOPLE, DEMO_RETRO} from './demoSampleData'
import RetroColumnRow from './RetroColumnRow'

interface Props {
  columns: readonly DemoRetroColumn[]
  isVoting: boolean
  step: number
}

const DRAGGED_ID = 'demo-dragged-card'
const VOTES_PER_PERSON = 5
const TEAM_SIZE = 5

// Group: the cursor takes a teammate's card (0), lifts it (1), carries it over another (2) and
// drops it (3); the pair becomes a group (4) and gets its name (5). Vote: my votes land a step at
// a time while teammates vote too
const DemoRetroGroupScene = ({columns, isVoting, step}: Props) => {
  const columnCards = getDemoRetroColumnCards(columns)
  const targetColumnIdx = Math.min(1, columns.length - 1)
  const target = columnCards[targetColumnIdx]?.find(({id}) => id !== 'mine')
  const dragged = {id: 'theirs', text: DEMO_RETRO.theirs, color: columns[0]?.color ?? ''}
  const stage = isVoting ? 5 : step
  const lastCards = columnCards.at(-1) ?? []
  const voteOrder = [target?.id, target?.id, 'mine', target?.id, lastCards.at(-1)?.id]
  const myVotes = isVoting ? voteOrder.slice(0, Math.min(step, voteOrder.length)) : []
  const canAddVote = myVotes.length < VOTES_PER_PERSON
  const votesOn = (groupId: string) =>
    isVoting ? myVotes.filter((votedId) => votedId === groupId).length : undefined
  const targetGroup = (card: (typeof columnCards)[number][number]) => {
    if (stage >= 4) {
      return (
        <DemoReflectionGroup
          key={card.id}
          cards={[dragged, card]}
          title={stage >= 5 ? DEMO_RETRO.topic : null}
          voteCount={votesOn(card.id)}
          canAddVote={canAddVote}
          frontLayoutId={DRAGGED_ID}
        />
      )
    }
    return (
      <DemoReflectionGroup
        key={card.id}
        cards={[card]}
        isDropTarget={stage === 2}
        hovering={
          stage >= 2 && (
            <DemoCarriedCard
              layoutId={DRAGGED_ID}
              carrier={DEMO_PEOPLE[1]}
              text={dragged.text}
              color={dragged.color}
              position={stage === 2 ? 'top-7.5 left-5' : 'top-1.5 left-0'}
              variant={stage === 2 ? 'dragging' : 'card'}
            />
          )
        }
      />
    )
  }
  return (
    <LayoutGroup>
      <div className='flex h-full flex-col'>
        {isVoting && (
          <DemoVoteMeta
            myVotes={VOTES_PER_PERSON - myVotes.length}
            teamVotes={VOTES_PER_PERSON * TEAM_SIZE - myVotes.length - 2 * step}
          />
        )}
        <div className='min-h-0 flex-1 overflow-x-auto p-4'>
          <RetroColumnRow>
            {columns.map((column, columnIdx) => (
              <DemoGroupColumn
                key={column.id}
                color={column.color}
                question={column.question}
                canAdd={!isVoting}
              >
                {(columnCards[columnIdx] ?? []).map((card) =>
                  card.id === target?.id ? (
                    targetGroup(card)
                  ) : (
                    <DemoReflectionGroup
                      key={card.id}
                      cards={[card]}
                      voteCount={votesOn(card.id)}
                      canAddVote={canAddVote}
                    />
                  )
                )}
                {columnIdx === 0 && stage <= 1 && (
                  <DemoReflectionGroup
                    key={dragged.id}
                    cards={[dragged]}
                    frontLayoutId={DRAGGED_ID}
                    frontVariant={stage === 1 ? 'dragging' : 'card'}
                    frontAccessory={
                      <DemoCursor person={DEMO_PEOPLE[1]} className='top-3 left-28' />
                    }
                  />
                )}
              </DemoGroupColumn>
            ))}
          </RetroColumnRow>
        </div>
      </div>
    </LayoutGroup>
  )
}

export default DemoRetroGroupScene
