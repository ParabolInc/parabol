import MiniPokerCard from '../../components/MiniPokerCard'
import {Providers} from '../../types/constEnums'
import {ExpandMore} from '../../ui/icons'
import {DEMO_ESTIMATE_FIELD} from './demoPokerSampleData'

interface Props {
  topValue: {label: string; color: string}
  isSet: boolean
}

const DemoPokerFinalScore = ({topValue, isSet}: Props) => (
  <div className='px-2'>
    <div className='flex items-center rounded bg-surface-card p-2'>
      <MiniPokerCard color={isSet ? topValue.color : undefined} isFinal={isSet}>
        <span className={isSet ? 'text-white' : 'text-fg-muted'}>{topValue.label}</span>
      </MiniPokerCard>
      <div className='flex w-full select-none flex-wrap items-center'>
        <span className='ml-2 font-semibold text-sky-500 text-xs leading-5'>Edit Score</span>
        <span className='flex flex-1 items-center justify-end'>
          <span className='flex px-2 font-semibold text-sm'>{`${Providers.JIRA_CLOUD_NAME} Label: `}</span>
          <span className='text-sm'>{DEMO_ESTIMATE_FIELD}</span>
          <ExpandMore className='size-[18px]' />
        </span>
      </div>
    </div>
  </div>
)

export default DemoPokerFinalScore
