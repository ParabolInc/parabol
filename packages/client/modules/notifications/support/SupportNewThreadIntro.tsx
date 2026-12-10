import accentTextLinkClassName from '../../../ui/accentTextLinkClassName'

const SupportNewThreadIntro = () => {
  const isEmailOn = !!window.__ACTION__?.SUPPORT_EMAIL_ENABLED
  return (
    <div className='flex flex-1 flex-col items-center pt-12 text-center'>
      <h3 className='m-0 font-semibold text-fg-primary text-xl leading-7'>How can we help?</h3>
      <p className='m-0 mt-1.5 max-w-110 text-fg-secondary text-sm leading-[22px]'>
        Billing, a bug, or how to run a better retro. A person on the Parabol team will answer here.
      </p>
      {isEmailOn && (
        <p className='m-0 mt-3 max-w-110 text-fg-secondary text-sm leading-[22px]'>
          Or email us at{' '}
          <a
            href={`mailto:${window.__ACTION__.SUPPORT_EMAIL_ADDRESS}`}
            className={accentTextLinkClassName}
          >
            {window.__ACTION__.SUPPORT_EMAIL_ADDRESS}
          </a>
        </p>
      )}
    </div>
  )
}

export default SupportNewThreadIntro
