/// <reference lib="deno.ns" />

import { assert, assertEquals } from "jsr:@std/assert@1"
import axe from "axe-core"
import { firefox } from "playwright"

const host = "127.0.0.1"
const screenshotDirectory = "test-results"
const browserPath = Deno.env.get("PLAYWRIGHT_FIREFOX_PATH")

type AxeResults = {
  violations: Array<{
    id: string
    nodes: Array<{ html: string }>
  }>
}

type Color = [number, number, number]

type IconContrast = {
  backgroundColor: string
  fill: string
}

const waitForServer = async (url: string) => {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch {
      // The Vite server is still starting.
    }

    await new Promise((resolve) => setTimeout(resolve, 100))
  }

  throw new Error(`Vite server did not start at ${url}`)
}

const parseRgb = (value: string): Color => {
  const match = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(value)

  if (!match) throw new Error(`Unsupported color value: ${value}`)

  return [Number(match[1]), Number(match[2]), Number(match[3])]
}

const getLuminance = ([red, green, blue]: Color) => {
  const channels = [red, green, blue].map((channel) => channel / 255).map(
    (channel) =>
      channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  )

  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

const getContrastRatio = (foreground: string, background: string) => {
  const foregroundLuminance = getLuminance(parseRgb(foreground))
  const backgroundLuminance = getLuminance(parseRgb(background))
  const lighter = Math.max(foregroundLuminance, backgroundLuminance)
  const darker = Math.min(foregroundLuminance, backgroundLuminance)

  return (lighter + 0.05) / (darker + 0.05)
}

const runAxe = async (page: import("playwright").Page) => {
  await page.addScriptTag({ content: axe.source })

  return await page.evaluate(async () => {
    const axe = (globalThis as typeof globalThis & {
      axe: { run: (target: unknown, options: unknown) => Promise<AxeResults> }
    }).axe

    return await axe.run(
      { include: [["body"]], exclude: [[".editor-host"]] },
      { runOnly: ["color-contrast"] },
    )
  })
}

const assertNoContrastViolations = (results: AxeResults) => {
  assertEquals(
    results.violations,
    [],
    results.violations.map((violation) =>
      `${violation.id}: ${violation.nodes.map((node) => node.html).join(", ")}`
    ).join("\n"),
  )
}

Deno.test("main default page has accessible contrast and a full-page screenshot", async () => {
  await Deno.mkdir(screenshotDirectory, { recursive: true })

  const listener = Deno.listen({ hostname: host, port: 0 })
  const port = (listener.addr as Deno.NetAddr).port
  listener.close()

  const server = new Deno.Command("deno", {
    args: ["task", "dev", "--host", host, "--port", String(port)],
    stdout: "null",
    stderr: "null",
  }).spawn()

  const baseUrl = `http://${host}:${port}`
  const browser = await (async () => {
    try {
      await waitForServer(baseUrl)
      return await firefox.launch({
        executablePath: browserPath,
        headless: true,
      })
    } catch (error) {
      server.kill("SIGTERM")
      await server.status
      throw error
    }
  })()

  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 900 },
    })
    await page.goto(baseUrl, { waitUntil: "networkidle" })
    await page.locator(".preview-pane__body").waitFor()

    const lightLinkColors = await page.locator(".cm-md-list").evaluateAll(
      (elements) =>
        elements.map((element) => {
          const highlightedText = element.querySelector("span") ?? element
          return getComputedStyle(highlightedText).color
        }),
    )

    assert(lightLinkColors.length > 0)
    assert(lightLinkColors.every((color) => color === "rgb(86, 182, 194)"))
    assertEquals(
      await page.locator(".preview-pane a").first().evaluate(
        (link) => getComputedStyle(link).color,
      ),
      "rgb(0, 0, 0)",
    )

    await page.screenshot({
      path: `${screenshotDirectory}/main-default.png`,
      fullPage: true,
    })

    assertNoContrastViolations(await runAxe(page))

    await page.goto(`${baseUrl}/?p=1&t=d`, { waitUntil: "networkidle" })
    await page.locator(".preview-pane__body").waitFor()

    const darkLinkColors = await page.locator(".cm-md-list").evaluateAll(
      (elements) =>
        elements.map((element) => {
          const highlightedText = element.querySelector("span") ?? element
          return getComputedStyle(highlightedText).color
        }),
    )

    assert(darkLinkColors.length > 0)
    assert(darkLinkColors.every((color) => color === "rgb(229, 166, 66)"))
    assertEquals(
      await page.locator(".preview-pane a").first().evaluate(
        (link) => getComputedStyle(link).color,
      ),
      "rgb(229, 166, 66)",
    )
    assertNoContrastViolations(await runAxe(page))

    const icons = await page.locator(".toolbar__icon").evaluateAll((elements) =>
      elements.map((element) => ({
        backgroundColor:
          getComputedStyle(element.parentElement!).backgroundColor,
        fill: getComputedStyle(element).fill,
      }))
    ) as IconContrast[]

    assertEquals(icons.length, 4)
    for (const icon of icons) {
      assert(icon.fill !== "rgb(0, 0, 0)")
      assert(getContrastRatio(icon.fill, icon.backgroundColor) >= 3)
    }
  } finally {
    await browser.close()
    server.kill("SIGTERM")
    await server.status
  }
})
