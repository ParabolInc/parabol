const VOTES_INSET = 8
const GAP = 8

// The width to keep clear for the votes on a line of text that ends textInset px from the card's edge
const getVotesRoom = (maxVotesPerGroup: number, textInset: number) => {
  // Two 24px buttons and a 32px thumb, plus 9.6px for each digit of the highest count
  const votesWidth = 80 + 9.6 * String(maxVotesPerGroup).length
  return votesWidth + VOTES_INSET + GAP - textInset
}

export default getVotesRoom
