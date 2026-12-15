import {SwapHoriz} from '../../../../ui/icons'

const IcebreakerRestartNotice = ({facilitatorName}: {facilitatorName: string}) => (
  <p className='-mt-3 m-0 flex w-full items-center gap-2 rounded-md border border-callout-info-edge bg-callout-info-fill px-3 py-2 text-fg-primary text-sm'>
    <SwapHoriz className='shrink-0 text-callout-info-icon text-lg' />
    {`${facilitatorName} changed the question for everyone, so the answers so far were cleared.`}
  </p>
)

export default IcebreakerRestartNotice
