# md

md is a minimalistic markdown editor.

## Run

[Deno v2.0.0 or later required.](https://docs.deno.com/runtime/getting_started/installation/).

Start a dev server:

```sh
$ deno task dev
```

## Deploy

Build production assets:

```sh
$ deno task build
```

## Checks

install the prek hook and Firefox once:

```sh
$ deno task a11y:install
$ prek install
```

run all checks manually:

```sh
$ prek run --all-files
```
