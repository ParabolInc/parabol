import {shortMonths} from '../makeDateString'

const formatMonthDay = (date: string | Date) => {
  const parsedDate = new Date(date)
  return `${shortMonths[parsedDate.getMonth()]} ${parsedDate.getDate()}`
}

export default formatMonthDay
