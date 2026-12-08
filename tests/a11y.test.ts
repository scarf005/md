import { spawn } from "node:child_process"
import { mkdir } from "node:fs/promises"
import { createServer } from "node:net"
import { assert, assertEquals } from "@std/assert"
import axe from "axe-core"
import { firefox } from "playwright"
import { test } from "vite-plus/test"

const host = "127.0.0.1"
const screenshotDirectory = "test-results"
const browserPath = process.env.PLAYWRIGHT_FIREFOX_PATH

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

const getFreePort = () =>
  new Promise<number>((resolve, reject) => {
    const listener = createServer()
    listener.once("error", reject)
    listener.listen(0, host, () => {
      const { port } = listener.address() as { port: number }
      listener.close(() => resolve(port))
    })
  })

const waitForServer = async (url: string) => {
  for (let attempt = 0; attempt < 300; attempt += 1) {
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
  const channels = [red, green, blue]
    .map((channel) => channel / 255)
    .map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4))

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
    const axe = (
      globalThis as typeof globalThis & {
        axe: { run: (target: unknown, options: unknown) => Promise<AxeResults> }
      }
    ).axe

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
    results.violations
      .map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.html).join(", ")}`)
      .join("\n"),
  )
}

test("main default page has accessible contrast and a full-page screenshot", async () => {
  await mkdir(screenshotDirectory, { recursive: true })

  const port = await getFreePort()

  const server = spawn("pnpm", ["exec", "vp", "dev", "--host", host, "--port", String(port)], {
    stdio: "ignore",
    detached: true,
  })
  const stopServer = () => process.kill(-server.pid!, "SIGTERM")

  const baseUrl = `http://${host}:${port}`
  const browser = await (async () => {
    try {
      await waitForServer(baseUrl)
      return await firefox.launch({
        executablePath: browserPath,
        headless: true,
      })
    } catch (error) {
      stopServer()
      throw error
    }
  })()

  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 900 },
    })
    await page.goto(baseUrl, { waitUntil: "networkidle" })
    await page.locator(".preview-pane__body").waitFor()

    const lightLinkColors = await page.locator(".cm-md-list").evaluateAll((elements) =>
      elements.map((element) => {
        const highlightedText = element.querySelector("span") ?? element
        return getComputedStyle(highlightedText).color
      }),
    )

    assert(lightLinkColors.length > 0)
    assert(lightLinkColors.every((color) => color === "rgb(86, 182, 194)"))
    assertEquals(
      await page
        .locator(".preview-pane a")
        .first()
        .evaluate((link) => getComputedStyle(link).color),
      "rgb(0, 0, 0)",
    )

    await page.screenshot({
      path: `${screenshotDirectory}/main-default.png`,
      fullPage: true,
    })

    assertNoContrastViolations(await runAxe(page))

    await page.goto(`${baseUrl}/?p=1&t=d`, { waitUntil: "networkidle" })
    await page.locator(".preview-pane__body").waitFor()

    const darkLinkColors = await page.locator(".cm-md-list").evaluateAll((elements) =>
      elements.map((element) => {
        const highlightedText = element.querySelector("span") ?? element
        return getComputedStyle(highlightedText).color
      }),
    )

    assert(darkLinkColors.length > 0)
    assert(darkLinkColors.every((color) => color === "rgb(229, 166, 66)"))
    assertEquals(
      await page
        .locator(".preview-pane a")
        .first()
        .evaluate((link) => getComputedStyle(link).color),
      "rgb(229, 166, 66)",
    )
    assertNoContrastViolations(await runAxe(page))

    const icons = (await page.locator(".toolbar__icon").evaluateAll((elements) =>
      elements.map((element) => ({
        backgroundColor: getComputedStyle(element.parentElement!).backgroundColor,
        fill: getComputedStyle(element).fill,
      })),
    )) as IconContrast[]

    assertEquals(icons.length, 4)
    for (const icon of icons) {
      assert(icon.fill !== "rgb(0, 0, 0)")
      assert(getContrastRatio(icon.fill, icon.backgroundColor) >= 3)
    }
  } finally {
    await browser.close()
    stopServer()
  }
})
