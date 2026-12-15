import DemoAvatar from './DemoAvatar'
import type {DemoPerson} from './demoSampleData'

interface Props {
  person: DemoPerson
}

const DemoStandupWaiting = ({person}: Props) => (
  <div className='mx-auto flex w-full max-w-[640px] flex-col'>
    <div className='mb-3 flex items-center gap-2 px-2'>
      <DemoAvatar person={person} className='size-12 text-lg opacity-55' />
      <h3 className='m-0 min-w-0 truncate font-semibold text-base'>{person.name}</h3>
    </div>
    <div className='flex min-h-[92px] flex-col justify-center gap-1 rounded-card bg-surface-well p-4'>
      <div className='font-semibold text-sm'>Hasn’t shared yet</div>
      <div className='text-fg-primary text-xs'>
        You’ll see {person.name}’s update when they share it
      </div>
    </div>
  </div>
)

export default DemoStandupWaiting
