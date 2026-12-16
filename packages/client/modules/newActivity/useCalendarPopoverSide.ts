import useBreakpoint from '../../hooks/useBreakpoint'

// from 768px a 320px popover fits on one side or the other of anything in the grid
const useCalendarPopoverSide = () => (useBreakpoint(768) ? 'right' : 'bottom')

export default useCalendarPopoverSide
