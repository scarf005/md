/// <reference lib="deno.ns" />

import { assertEquals } from "jsr:@std/assert@1/equals"
import { DOMParser as DenoDOMParser } from "https://deno.land/x/deno_dom@v0.1.45/deno-dom-wasm.ts"

globalThis.DOMParser = DenoDOMParser as unknown as typeof globalThis.DOMParser

import { renderMarkdown } from "./preview.ts"

Deno.test("renderMarkdown correctly indexes all GFM checkboxes including nested ones", async () => {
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
