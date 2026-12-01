import SupportInboxSearch from './SupportInboxSearch'

const StaffSupportHeader = () => {
  return (
    <header className='flex shrink-0 items-center gap-4 border-hairline border-b bg-surface-card px-4 py-2'>
      <h1 className='m-0 font-semibold text-fg-primary text-xl'>Support</h1>
      <div className='ml-auto w-full max-w-md'>
        <SupportInboxSearch />
      </div>
    </header>
  )
}

export default StaffSupportHeader
