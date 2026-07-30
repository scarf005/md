import {
  HighlightStyle,
  LanguageDescription,
  syntaxHighlighting,
} from "@codemirror/language"
import { languages } from "@codemirror/language-data"
import type { Extension } from "@codemirror/state"
import { oneDarkHighlightStyle, oneDarkTheme } from "@codemirror/theme-one-dark"
import { highlightTree, tags } from "@lezer/highlight"
import type { ThemeMode } from "./url-state.ts"

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")

const lightHighlightStyle = HighlightStyle.define([
  { tag: tags.keyword, color: "#8c2f8c" },
  {
    tag: [
      tags.name,
      tags.deleted,
      tags.character,
      tags.propertyName,
      tags.macroName,
    ],
    color: "#a1262f",
  },
  {
    tag: [tags.function(tags.variableName), tags.labelName],
    color: "#005cc5",
  },
  {
    tag: [
      tags.color,
      tags.constant(tags.name),
      tags.standard(tags.name),
    ],
    color: "#8a4b00",
  },
  {
    tag: [tags.definition(tags.name), tags.separator],
    color: "#24292f",
  },
  {
    tag: [
      tags.typeName,
      tags.className,
      tags.number,
      tags.changed,
      tags.annotation,
      tags.modifier,
      tags.self,
      tags.namespace,
    ],
    color: "#8250df",
  },
  {
    tag: [
      tags.operator,
      tags.operatorKeyword,
      tags.url,
      tags.escape,
      tags.regexp,
      tags.link,
      tags.special(tags.string),
    ],
    color: "#005a65",
  },
  { tag: [tags.meta, tags.comment], color: "#5a6470" },
  { tag: tags.strong, fontWeight: "bold" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.strikethrough, textDecoration: "line-through" },
  { tag: tags.link, color: "#005a65", textDecoration: "underline" },
  { tag: tags.heading, fontWeight: "bold", color: "#a1262f" },
  {
    tag: [tags.atom, tags.bool, tags.special(tags.variableName)],
    color: "#8a4b00",
  },
  {
    tag: [tags.processingInstruction, tags.string, tags.inserted],
    color: "#116329",
  },
  { tag: tags.invalid, color: "#a1262f" },
])

const getHighlightStyle = ({ theme }: { theme: ThemeMode }): HighlightStyle =>
  theme === "dark" ? oneDarkHighlightStyle : lightHighlightStyle

export const getEditorHighlightExtensions = (
  { theme }: { theme: ThemeMode },
): Extension =>
  theme === "dark"
    ? [oneDarkTheme, syntaxHighlighting(oneDarkHighlightStyle)]
    : syntaxHighlighting(lightHighlightStyle, { fallback: true })

export const highlightCode = async (
  {
    source,
    languageName,
    theme,
  }: { source: string; languageName: string; theme: ThemeMode },
) => {
  const language = LanguageDescription.matchLanguageName(
    languages,
    languageName,
  )

  if (!language) return null

  const support = await language.load()
  const tree = support.language.parser.parse(source)
  const style = getHighlightStyle({ theme })
  let html = ""
  let offset = 0

  highlightTree(tree, style, (from: number, to: number, classes: string) => {
    if (from > offset) {
      html += escapeHtml(source.slice(offset, from))
    }

    html += `<span class="${classes}">${
      escapeHtml(source.slice(from, to))
    }</span>`
    offset = to
  })

  if (offset < source.length) {
    html += escapeHtml(source.slice(offset))
  }

  return html
}
