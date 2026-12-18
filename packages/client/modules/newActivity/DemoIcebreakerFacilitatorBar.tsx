import {cn} from '../../ui/cn'
import {Create, Refresh, VisibilityOff} from '../../ui/icons'
import getIcebreakerSwapKinds from '../meeting/components/Icebreaker/getIcebreakerSwapKinds'
import {ICEBREAKER_CARD_KINDS} from '../meeting/components/Icebreaker/icebreakerCardKinds'

const TOOL_CLASS =
  'flex h-7 w-8 items-center justify-center rounded-md border border-white/30 text-white'

interface Props {
  canEdit: boolean
}

const DemoIcebreakerFacilitatorBar = ({canEdit}: Props) => (
  <div className='-mx-5 -mt-5 mb-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-t-[7px] bg-grape-800 px-3 py-2 text-white dark:bg-grape-950'>
    <span className='flex items-center gap-1.5 font-semibold text-fuscia-100 text-xs'>
      <VisibilityOff className='text-base' />
      Only you
    </span>
    <div className='flex gap-1'>
      {getIcebreakerSwapKinds().map((kind) => {
        const {label, Icon} = ICEBREAKER_CARD_KINDS[kind]
        return (
          <span
            key={kind}
            className={cn(
              'flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 font-semibold text-xs',
              kind === 'question'
                ? 'border-white bg-white text-slate-800'
                : 'border-white/30 text-white'
            )}
          >
            <Icon className='text-sm' />
            {label}
          </span>
        )
      })}
    </div>
    <div className='ml-auto flex gap-1'>
      <span className={cn(TOOL_CLASS, !canEdit && 'opacity-50')}>
        <Create className='text-base' />
      </span>
      <span className={TOOL_CLASS}>
        <Refresh className='text-base' />
      </span>
    </div>
  </div>
)

export default DemoIcebreakerFacilitatorBar
