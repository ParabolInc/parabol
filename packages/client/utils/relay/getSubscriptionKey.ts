import type {Variables} from 'relay-runtime'

const getSubscriptionKey = (name: string, variables: Variables | undefined) =>
  JSON.stringify({name, variables})

export default getSubscriptionKey
