# md

md is a minimalistic markdown editor.

## Run

Node.js and pnpm required.

Install dependencies and start a dev server:

```sh
$ pnpm install
$ pnpm dev
```

## Deploy

Build production assets:

```sh
$ pnpm build
```

## Checks

install the prek hook and Firefox once:

```sh
$ pnpm a11y:install
$ prek install
```

run all checks manually:

```sh
$ prek run --all-files
```
