import MiniPokerCard from '../../components/MiniPokerCard'
import PokerVotingRowBase from '../../components/PokerVotingRowBase'
import DemoPokerAvatarRow from './DemoPokerAvatarRow'
import DemoPokerFinalScore from './DemoPokerFinalScore'
import type {DemoPerson} from './demoSampleData'

interface ScaleValue {
  label: string
  color: string
}

interface Props {
  scaleValues: readonly ScaleValue[]
  votes: readonly {person: DemoPerson; value: ScaleValue}[]
  topValue: ScaleValue
  isFinalSet: boolean
}

const DemoPokerResults = ({scaleValues, votes, topValue, isFinalSet}: Props) => {
  const votedValues = scaleValues.filter(({label}) =>
    votes.some(({value}) => value.label === label)
  )
  return (
    <>
      <DemoPokerFinalScore topValue={topValue} isSet={isFinalSet} />
      {votedValues.map((scaleValue) => (
        <PokerVotingRowBase key={scaleValue.label}>
          <div className='mr-4'>
            <MiniPokerCard color={scaleValue.color}>{scaleValue.label}</MiniPokerCard>
          </div>
          <DemoPokerAvatarRow
            people={votes
              .filter(({value}) => value.label === scaleValue.label)
              .map(({person}) => person)}
          />
        </PokerVotingRowBase>
      ))}
    </>
  )
}

export default DemoPokerResults
