import graphql from 'babel-plugin-relay/macro'

// what the Icebreaker's views read from its phase, spread by the views and by every payload that changes its round
graphql`
  fragment IcebreakerPhaseFrag on CheckInPhase {
    checkInQuestion
    clearedTurnCount
    icebreakerKind
    icebreakerRoundId
    icebreakerCard {
      id
      spectrumPicture
      spectrumEnds {
        label
        description
      }
    }
    stages {
      id
      isComplete
      hasResponse
      response {
        ...useUpdateIcebreakerResponseMutation_response @relay(mask: false)
      }
      teamMember {
        user {
          id
          preferredName
          picture
        }
      }
    }
  }
`
