import {GraphQLError} from 'graphql'

const assertAccountNotRemoved = (user: {isRemoved: boolean} | null | undefined) => {
  if (!user || user.isRemoved) {
    throw new GraphQLError('This account has been removed', {extensions: {code: 'FORBIDDEN'}})
  }
}

export default assertAccountNotRemoved
