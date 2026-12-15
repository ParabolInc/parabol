import {cn} from '../../../../ui/cn'
import type {SpectrumEnds} from './SpectrumEndWords'

interface Props {
  ends: SpectrumEnds
}

// the picture sits on a light card in either theme, so its words keep dark ink too
const SpectrumWords = ({ends}: Props) => (
  <div className='grid grid-cols-2 gap-4 @lg:px-4 px-3 pt-1 pb-3'>
    {ends.map(({label, description}, idx) => (
      <div key={label} className={cn('flex flex-col gap-0.5', idx === 1 && 'items-end text-right')}>
        <span className='font-semibold @lg:text-base text-slate-800 text-sm leading-5'>
          {label}
        </span>
        <span className='@lg:text-sm text-slate-600 text-xs @lg:leading-5 leading-4'>
          {description}
        </span>
      </div>
    ))}
  </div>
)

export default SpectrumWords
