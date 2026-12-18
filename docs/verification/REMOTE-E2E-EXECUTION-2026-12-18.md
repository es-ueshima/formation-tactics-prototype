# Remote Chromium E2E execution route (2026-12-18)

## Status

- Root cause identified.
- A non-GitHub-Actions cloud execution route has been prepared.
- The route has **not yet been executed**; Deepnote connection/authorization is still required before a cloud workspace can be created and run.

## What is actually failing

This is not a Chromium or Playwright launch failure.

Observed in the ChatGPT execution environment:
- Node.js 22.16.0 is present.
- Python Playwright is installed.
- System Chromium is present at `/usr/bin/chromium`.
- DNS lookup fails for `github.com`, `api.github.com`, `raw.githubusercontent.com`, `codeload.github.com`, and unrelated public hosts.
- The GitHub connector can read/write repository content through its own service, but its exposed API is not a shell/checkout runtime and does not expose a file-transfer bridge into the local Python/Node container.
- The repository's existing E2E runner requires a complete local checkout because it starts a localhost server and loads the production HTML and same-origin Workers. A list of file contents from the GitHub connector is not a checkout and is not sufficient to run the suite.
- The GitHub connector exposes repository operations and GET access, but no Codespaces create/exec action. GitHub Codespaces REST creation requires Codespaces write permission; that action is not available in the connected GitHub tool surface.
- GitHub Actions remain intentionally unused, per project direction.

Therefore, retrying Chromium, changing selectors, or adding more static tests cannot resolve the blocker. The missing capability is a compute environment that can both obtain the repository and execute its browser suite.

## Selected solution: Deepnote cloud compute, no GitHub Actions

Deepnote provides:
- Cloud project machines and custom Docker environments.
- Integrated terminal and package installation.
- GitHub repository access; the repository is public, so the notebook can clone it over HTTPS without a personal access token.
- A connector that can be connected to ChatGPT, allowing subsequent work through the app rather than requiring the user to run local commands.

The prepared notebook is `tools/deepnote-e2e.ipynb`.

It:
1. Clones the public repository or fast-forwards an existing checkout to `origin/main`.
2. Records the exact tested commit SHA.
3. Requires Node.js 22+.
4. Installs the pinned `playwright@1.66.0`.
5. Uses the matching official Playwright Docker browser image's Chromium binaries.
6. Runs the existing `scripts/run-phase1-e2e.mjs`, which executes the Node-only regressions, No.355 browser workflow, and integrated Chromium E2E independently.
7. Prints the phase summary and integrated JSON report, and packages logs, screenshots, traces, and reports into a ZIP.

### Required Deepnote project image

Set the project environment's custom Docker image to:

```
mcr.microsoft.com/playwright:v1.66.0-noble
```

This is version-pinned to the repository's Playwright 1.66.0 runner. The official image includes Chromium and its OS dependencies; the Playwright npm package itself is installed by the notebook. The runner starts its own localhost HTTP server, so no inbound public port is needed.

### First-time authorization step

The user must connect Deepnote in ChatGPT once. This is an explicit account authorization boundary; the assistant cannot approve a third-party app connection on the user's behalf. After connection, use Deepnote's project/notebook execution actions to open/run the prepared notebook. No local PowerShell command and no GitHub Actions workflow are required.

## Official documentation

- Deepnote custom environments / Docker images: https://deepnote.com/docs/projects
- Deepnote integrated terminal: https://deepnote.com/docs/terminal
- Deepnote installing packages: https://deepnote.com/docs/installing-dependencies
- Deepnote GitHub repository connection: https://deepnote.com/docs/github
- Deepnote notebook execution: https://deepnote.com/docs/notebooks
- Playwright 1.66.0 Docker image and browser dependencies: https://playwright.dev/docs/docker
- Playwright browser/version matching: https://playwright.dev/docs/browsers
- GitHub Codespaces create API and required Codespaces write permission: https://docs.github.com/en/rest/codespaces/codespaces

## Completion criteria after Deepnote is connected

Do not mark this task complete until:
- The notebook executes against the latest `origin/main` SHA.
- No355 and integrated browser suite results are read from the actual run artifacts.
- Every failure is traced to a concrete cause and fixed in the repository.
- The same browser suite is rerun against the fix commit.
- The final report records exact commit SHA, browser version, PASS/FAIL counts, errors, and remaining limitations.

A successful notebook setup or package installation alone is not E2E completion.
