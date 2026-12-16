import type {ReactNode} from 'react'

interface Props {
  children: ReactNode
  shareButton: ReactNode
}

// The meeting's composer (TeamPromptComposer) without its header row, for the demo and the editor.
// It starts at the left, so it stays put when editing hides the template column and widens the board.
// Its note sits by the button rather than under the demo's player in the corner
const StandupComposer = ({children, shareButton}: Props) => (
  <div className='px-8 pt-6 pb-2'>
    <div className='w-full max-w-[640px]'>
      <div className='flex flex-col gap-4 rounded-card bg-surface-card p-4 shadow-[var(--shadow-card)]'>
        {children}
      </div>
      <div className='flex items-center gap-3 px-1 pt-2'>
        <div className='flex-1 text-right text-fg-muted text-xs'>
          Auto-saved · only you can see it
        </div>
        {shareButton}
      </div>
    </div>
  </div>
)

export default StandupComposer
