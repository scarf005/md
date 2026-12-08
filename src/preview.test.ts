// @vitest-environment jsdom

import { assertEquals } from "@std/assert"
import { test } from "vite-plus/test"
import { renderMarkdown } from "./preview.ts"

test("renderMarkdown correctly indexes all GFM checkboxes including nested ones", async () => {
  const source = `- [ ] aaa
- [ ] bbb

- [ ] ccc
  - [ ] ddd`

  const html = await renderMarkdown({ source, theme: "light" })
  const doc = new DOMParser().parseFromString(html, "text/html")
  if (!doc) throw new Error("DOMParser returned null")

  const checkboxes = Array.from(doc.querySelectorAll("input[type=checkbox]"))

  assertEquals(checkboxes.length, 4)
  assertEquals(checkboxes[0].getAttribute("data-task-index"), "0")
  assertEquals(checkboxes[1].getAttribute("data-task-index"), "1")
  assertEquals(checkboxes[2].getAttribute("data-task-index"), "2")
  assertEquals(checkboxes[3].getAttribute("data-task-index"), "3")
})
