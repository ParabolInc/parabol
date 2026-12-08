import {
  type DocumentNode,
  type FieldNode,
  GraphQLIncludeDirective,
  GraphQLSkipDirective,
  getDirectiveValues,
  type InlineFragmentNode,
  print,
  visit
} from 'graphql'

const isSkipped = (node: FieldNode | InlineFragmentNode, variables: Record<string, unknown>) =>
  getDirectiveValues(GraphQLSkipDirective, node, variables)?.if === true ||
  getDirectiveValues(GraphQLIncludeDirective, node, variables)?.if === false

/** The operation without the selections @skip/@include leave out for these variables, so the API cost charged is only for what the call fetches */
const withoutSkippedSelections = (document: DocumentNode, variables: Record<string, unknown>) => {
  const fetchedDocument = visit(document, {
    Field: (node) => (isSkipped(node, variables) ? null : undefined),
    InlineFragment: (node) => (isSkipped(node, variables) ? null : undefined)
  })
  const usedVariableNames = new Set<string>()
  visit(fetchedDocument, {
    VariableDefinition: () => false,
    Variable: (node) => {
      usedVariableNames.add(node.name.value)
    }
  })
  return print(
    visit(fetchedDocument, {
      VariableDefinition: (node) =>
        usedVariableNames.has(node.variable.name.value) ? undefined : null
    })
  )
}

export default withoutSkippedSelections
