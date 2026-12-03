import type {ModelId} from '../../../embedder/ai_models/modelIdDefinitions'

// Harrier is the only model, so a test of a second model, such as one filling, lists this one
export const STAND_IN_MODEL_ID = 'Parabol/stand-in-embeddings' as string as ModelId

export const mockModelIdDefinitionsWithStandIn = () => {
  const actual = jest.requireActual<
    typeof import('../../../embedder/ai_models/modelIdDefinitions')
  >('../../../embedder/ai_models/modelIdDefinitions')
  const harrier = actual.modelIdDefinitions['Parabol/harrier-oss-v1-270m-ONNX-INT8']
  return {
    ...actual,
    modelIdDefinitions: {
      ...actual.modelIdDefinitions,
      [STAND_IN_MODEL_ID]: {...harrier, tableSuffix: 'standIn', relatedDiscussionPrompt: null}
    }
  }
}
