interface Props {
  hint: string | null
}

const SupportComposerHint = ({hint}: Props) => (
  <p aria-live='polite' className='m-0 text-fg-muted text-xs'>
    {hint && <span className='mt-1.5 block'>{hint}</span>}
  </p>
)

export default SupportComposerHint
