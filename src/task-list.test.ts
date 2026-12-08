import { assertEquals } from "@std/assert"
import { test } from "vite-plus/test"
import { toggleTaskAtIndex } from "./task-list.ts"

test("toggleTaskAtIndex checks an unchecked task", () => {
  assertEquals(
    toggleTaskAtIndex({
      source: "- [ ] first\n- [x] second\n",
      index: 0,
    }),
    "- [x] first\n- [x] second\n",
  )
})

test("toggleTaskAtIndex unchecks a checked task", () => {
  assertEquals(
    toggleTaskAtIndex({
      source: "- [ ] first\n- [x] second\n",
      index: 1,
    }),
    "- [ ] first\n- [ ] second\n",
  )
})

test("toggleTaskAtIndex supports ordered task lists", () => {
  assertEquals(
    toggleTaskAtIndex({
      source: "1. [ ] first\n2. [ ] second\n",
      index: 1,
    }),
    "1. [ ] first\n2. [x] second\n",
  )
})

test("toggleTaskAtIndex ignores fenced code task markers", () => {
  assertEquals(
    toggleTaskAtIndex({
      source: "```\n- [ ] code\n```\n\n- [ ] real\n",
      index: 0,
    }),
    "```\n- [ ] code\n```\n\n- [x] real\n",
  )
})

test("toggleTaskAtIndex leaves unknown indexes unchanged", () => {
  const source = "- [ ] first\n"

  assertEquals(toggleTaskAtIndex({ source, index: 9 }), source)
})
