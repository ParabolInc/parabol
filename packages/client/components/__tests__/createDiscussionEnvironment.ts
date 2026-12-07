import type {RecordMap} from 'relay-runtime/store/RelayStoreTypes'
import createHandAnsweredEnvironment from '../../mutations/__tests__/createHandAnsweredEnvironment'

const createDiscussionEnvironment = (records: RecordMap, isLinkedFromViewer: boolean) =>
  createHandAnsweredEnvironment({
    'client:root': {__id: 'client:root', __typename: '__Root', viewer: {__ref: 'user1'}},
    user1: {
      __id: 'user1',
      __typename: 'User',
      id: 'user1',
      ...(isLinkedFromViewer ? {'discussion(id:"disc1")': {__ref: 'disc1'}} : {})
    },
    ...records
  }).environment

export default createDiscussionEnvironment
