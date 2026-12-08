import { effect, signal } from "@preact/signals"
import "./app.css"
import { MarkdownEditor } from "./editor.tsx"
import { Icon } from "./icons.tsx"
import { buildSearch, ensureDocumentInUrl, readUrlState, type ThemeMode } from "./url-state.ts"

const redirectedSearch = ensureDocumentInUrl(globalThis.location.search)

if (redirectedSearch) {
  const nextUrl = `${globalThis.location.pathname}${redirectedSearch}${globalThis.location.hash}`
  globalThis.history.replaceState(globalThis.history.state, "", nextUrl)
}

const initialState = readUrlState(globalThis.location.search)
const previewOpen = signal(initialState.preview)
const theme = signal<ThemeMode>(initialState.theme)
export const previewText = signal(initialState.doc)
const editorExternalValue = signal(initialState.doc)
const previewHtml = signal("")
const previewRenderer = signal<
  ((options: { source: string; theme: ThemeMode }) => Promise<string>) | null
>(null)
let previewImportPromise: Promise<void> | null = null
let previewRenderToken = 0

let currentDocument = initialState.doc
let writeTimer: ReturnType<typeof setTimeout> | undefined

const syncUrl = () => {
  const search = buildSearch({
    doc: currentDocument,
    preview: previewOpen.value,
    theme: theme.value,
  })

  const nextUrl = `${globalThis.location.pathname}${search}${globalThis.location.hash}`

  globalThis.history.replaceState(globalThis.history.state, "", nextUrl)
}

const scheduleUrlSync = () => {
  globalThis.clearTimeout(writeTimer)
  writeTimer = globalThis.setTimeout(syncUrl, 300)
}

const loadPreviewRenderer = () => {
  if (previewRenderer.value) return Promise.resolve()
  if (previewImportPromise) return previewImportPromise

  previewImportPromise = import("./preview.ts").then(({ renderMarkdown }) => {
    previewRenderer.value = renderMarkdown
  })

  return previewImportPromise
}

const setPreview = (nextPreview: boolean) => {
  previewOpen.value = nextPreview

  if (nextPreview) {
    previewText.value = currentDocument
    void loadPreviewRenderer()
  }
}

const applyDocumentChange = ({
  nextDocument,
  syncEditor = false,
}: {
  nextDocument: string
  syncEditor?: boolean
}) => {
  if (nextDocument === currentDocument) return

  currentDocument = nextDocument
  previewText.value = nextDocument

  if (syncEditor) {
    editorExternalValue.value = nextDocument
  }

  scheduleUrlSync()
}

const onDocumentChange = (nextDocument: string) => {
  applyDocumentChange({ nextDocument })
}

const setTheme = (nextTheme: ThemeMode) => {
  theme.value = nextTheme
}

const onPreviewInput = async (event: Event) => {
  const target = event.target

  if (!(target instanceof HTMLInputElement)) return
  if (target.type !== "checkbox") return

  const taskIndex = Number(target.dataset.taskIndex)

  if (Number.isNaN(taskIndex)) return

  const source = currentDocument
  const { toggleTaskAtIndex } = await import("./task-list.ts")

  if (source !== currentDocument) return

  applyDocumentChange({
    nextDocument: toggleTaskAtIndex({
      source,
      index: taskIndex,
    }),
    syncEditor: true,
  })
}

const copyShareUrl = async () => {
  const search = buildSearch({
    doc: currentDocument,
    preview: previewOpen.value,
    theme: theme.value,
  })
  const nextUrl = `${globalThis.location.origin}${globalThis.location.pathname}${search}${globalThis.location.hash}`

  await globalThis.navigator.clipboard.writeText(nextUrl)
}

effect(() => {
  document.documentElement.dataset.theme = theme.value
  document.documentElement.style.colorScheme = theme.value
})

effect(() => {
  // Reading the values subscribes this effect to both signals.
  // oxlint-disable-next-line no-unused-expressions
  previewOpen.value
  // oxlint-disable-next-line no-unused-expressions
  theme.value

  scheduleUrlSync()
})

effect(() => {
  if (!previewOpen.value) return

  void loadPreviewRenderer()
})

effect(() => {
  if (!previewOpen.value) {
    previewRenderToken += 1
    previewHtml.value = ""
    return
  }

  const renderer = previewRenderer.value
  const source = previewText.value
  const activeTheme = theme.value

  if (!renderer) return

  const token = ++previewRenderToken

  void renderer({ source, theme: activeTheme })
    .then((nextHtml) => {
      if (token !== previewRenderToken) return

      previewHtml.value = nextHtml
    })
    .catch(() => {
      if (token !== previewRenderToken) return

      previewHtml.value = ""
    })
})

export const PreviewPane = () => {
  return (
    <div
      class="preview-pane__body"
      onInput={onPreviewInput}
      dangerouslySetInnerHTML={{ __html: previewHtml.value }}
    />
  )
}

export const App = () => {
  return (
    <main class="app-shell">
      <section class="workspace" data-preview={String(previewOpen.value)}>
        <section class="pane editor-pane">
          <MarkdownEditor
            initialValue={initialState.doc}
            externalValue={editorExternalValue.value}
            onDocumentChange={onDocumentChange}
            theme={theme.value}
          />
        </section>
        {previewOpen.value && (
          <aside class="pane preview-pane">
            <PreviewPane />
          </aside>
        )}
      </section>

      <nav class="toolbar" aria-label="Editor controls">
        <div class="toolbar__group">
          <button
            type="button"
            class="toolbar__button"
            aria-pressed={previewOpen.value}
            onClick={() => setPreview(!previewOpen.value)}
            aria-label="Preview"
            title="Preview"
          >
            <Icon name="file-magnifying-glass" />
          </button>
          <button
            type="button"
            class="toolbar__button"
            onClick={copyShareUrl}
            aria-label="Export"
            title="Export"
          >
            <Icon name="export" />
          </button>
        </div>
        <div class="toolbar__group">
          <button
            type="button"
            class="toolbar__button"
            aria-pressed={theme.value === "dark"}
            onClick={() => setTheme("dark")}
            aria-label="Dark theme"
            title="Dark theme"
          >
            <Icon name="moon" />
          </button>
          <button
            type="button"
            class="toolbar__button"
            aria-pressed={theme.value === "light"}
            onClick={() => setTheme("light")}
            aria-label="Light theme"
            title="Light theme"
          >
            <Icon name="sun" />
          </button>
        </div>
      </nav>
    </main>
  )
}
