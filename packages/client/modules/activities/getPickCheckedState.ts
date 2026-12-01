const getPickCheckedState = (pickedCount: number, meetingCount: number) => {
  if (pickedCount === 0) return false
  return pickedCount === meetingCount ? true : 'indeterminate'
}

export default getPickCheckedState
