/// <reference lib="deno.ns" />

import { assertEquals } from "jsr:@std/assert@1/equals"
import { EditorSelection, EditorState } from "@codemirror/state"
import { createWrapSelectionTransaction } from "./editor-commands.ts"

for (
  const { opener, closer } of [
    { opener: "`", closer: "`" },
    { opener: "[", closer: "]" },
    { opener: "(", closer: ")" },
  ]
) {
  Deno.test(`wraps selected text with ${opener}${closer}`, () => {
    const state = EditorState.create({
      doc: "hello",
      selection: EditorSelection.range(0, 5),
    })
    const transaction = createWrapSelectionTransaction({
      state,
      opener,
      closer,
    })

    if (!transaction) throw new Error("Expected a wrapping transaction")

    const nextState = state.update(transaction).state

    assertEquals(nextState.doc.toString(), `${opener}hello${closer}`)
    assertEquals(nextState.selection.main.from, opener.length)
    assertEquals(nextState.selection.main.to, opener.length + 5)
  })
}

Deno.test("does not wrap an empty selection", () => {
  const state = EditorState.create({
    doc: "hello",
    selection: EditorSelection.cursor(2),
  })

  assertEquals(
    createWrapSelectionTransaction({
      state,
      opener: "(",
      closer: ")",
    }),
    null,
  )
})
