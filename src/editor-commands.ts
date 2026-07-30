import { EditorSelection, type EditorState } from "@codemirror/state"
import { type EditorView } from "@codemirror/view"

type WrapSelectionOptions = {
  opener: string
  closer: string
}

type WrapSelectionTransactionOptions = WrapSelectionOptions & {
  state: EditorState
}

export const createWrapSelectionTransaction = ({
  state,
  opener,
  closer,
}: WrapSelectionTransactionOptions) => {
  let hasSelection = false
  const transaction = state.changeByRange((range) => {
    if (range.empty) return { range }

    hasSelection = true
    const selected = state.sliceDoc(range.from, range.to)

    return {
      changes: {
        from: range.from,
        to: range.to,
        insert: `${opener}${selected}${closer}`,
      },
      range: EditorSelection.range(
        range.from + opener.length,
        range.to + opener.length,
      ),
    }
  })

  return hasSelection ? transaction : null
}

export const wrapSelection = ({ opener, closer }: WrapSelectionOptions) =>
(
  view: EditorView,
) => {
  const transaction = createWrapSelectionTransaction({
    state: view.state,
    opener,
    closer,
  })

  if (!transaction) return false

  view.dispatch(transaction)
  return true
}
