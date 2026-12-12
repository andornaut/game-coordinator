# Single-app setup

Run these commands from the app's primary Git checkout. Use the verified
release archives for the kits the app uses. Set `CK` and `DK` to the
installed CLI file paths.

Choose Coordination Kit for work and agent collaboration, Delivery Kit for
delivery lanes, or both to share delivery ownership, events and reviews.
These setups work in a single Git checkout. App Coordinator adds oversight
when apps share owners or policies.

## Install the tools

Use Node 24.21.0 or newer to run the CLIs. The app keeps its own language and
build tools. Use the offline tool installer for Coordination Kit alone or
for both kits. Its manifest requires a Coordination Kit pin. For Delivery
Kit alone, use direct extraction below or the app's package manager.
Commit `tool-pins.json` with each package's exact release version, archive
filename, SHA-256 and source commit. Add `/node_modules/` to the app's
ignore rules. Extract the verified installer archive to a temporary location
and set `ck_bootstrap` to its `dist/cli.js`. Put the verified pinned archives
in `archive_dir`.

```sh
node "${ck_bootstrap:?}" --root "$PWD" tools install --archives "${archive_dir:?}"
CK="$PWD/node_modules/@andornaut/coordination-kit/dist/cli.js"
DK="$PWD/node_modules/@andornaut/delivery-kit/dist/cli.js"
```

This works from a checkout without `package.json` or npm. Rerun the same
command to check or refresh installed tools. For existing npm-managed
packages, use the existing package manager. See the
[pin schema and upgrade rules](https://github.com/andornaut/coordination-kit/blob/v13.1.0/docs/guides/getting-started.md#install-pinned-archives-in-a-checkout).
Install finishes before app setup. To add delivery to an existing standalone
task store, keep its task records at their current root and create a
coordinated workspace beside it. Register the delivery operator using the
[companion workspace procedure](https://github.com/andornaut/coordination-kit/blob/d250454/docs/guides/getting-started.md#add-delivery-kit-to-an-existing-standalone-project).

### Direct extraction

Verify the archive and source commit against the release's checksum and source
files before extracting them. Add `/node_modules/` to the checkout's ignore
rules. Set each archive variable to the absolute path of the verified file.
Extract only the kits that this checkout uses.

```sh
mkdir -p node_modules/@andornaut/coordination-kit
tar -xzf "${ck_archive:?}" --strip-components=1 -C node_modules/@andornaut/coordination-kit
CK="$PWD/node_modules/@andornaut/coordination-kit/dist/cli.js"
node "$CK" --version

mkdir -p node_modules/@andornaut/delivery-kit
tar -xzf "${dk_archive:?}" --strip-components=1 -C node_modules/@andornaut/delivery-kit
DK="$PWD/node_modules/@andornaut/delivery-kit/dist/cli.js"
node "$DK" --version
```

The module directory lets the packaged adapter find both tools in the same
checkout. For an existing workspace, follow its installed package manager and
the [kit upgrade procedure](https://github.com/andornaut/coordination-kit/blob/v12.4.0/docs/guides/upgrading.md).

### Refresh managed skills after an upgrade

The offline installer refreshes only harnesses with an existing managed
skill manifest. For direct extraction or a package manager upgrade, run the
new pinned CLI from the primary checkout after verifying the install. Use
the harness the app's agents actually run.

```sh
node "$CK" --root "$PWD" skills sync --harness codex
```

Use `--harness claude` for Claude. The sync manifest tracks installed digests.
Review any reported conflicts before adopting local edits. Standalone
registration installs the skills for the selected harness on first setup.
Delivery Kit has no agent skills to refresh.

## Coordination Kit alone

Coordination Kit infers the project ID from the checkout and creates one
maintainer role.
Use the native ID of the existing conversation that owns the work. Use
`--harness claude` for a Claude conversation.

```sh
node "$CK" --root "$PWD" init --preview
node "$CK" --root "$PWD" init
node "$CK" --root "$PWD" project register --harness codex --native-id "${maintainer_thread:?}"
```

Use the project's own build, checks and CI. For approval and work commands, see
the [standalone walkthrough](https://github.com/andornaut/coordination-kit/blob/v12.7.0/docs/guides/standalone.md).

## Delivery Kit alone

Delivery Kit 11 reads its own workspace config. Commit
`delivery-workspace.json` in the checkout with the app at `.`. This mode
requires a root without `coordination-kit.json` or the legacy `config.json`.
Use the integrated setup below when the same checkout uses both kits.
Each additional app can declare its own path in the workspace and its own
`delivery-kit.json`. The same runner commands select each lane independently.

```json
{
  "schema": 1,
  "timezone": "America/Toronto",
  "apps": {
    "sample": { "name": "Sample", "path": "." }
  }
}
```

Add `delivery-kit.json` with the app's actual gate commands, branch, remote,
required CI checks and deployment mode. Choose a gate image with the app's
toolchain and set `deploy.mode` to `none` when the app uses an independent
release or rollout workflow. Set `reports.scheduledTicks` to
`false`, `reports.recipient` to a configured label such as `maintainer` and
`reports.workerParents` to `[]`. Use the
[Delivery Kit configuration reference](https://github.com/andornaut/delivery-kit/blob/v11.3.0/docs/reference/configuration.md).
Keep generated `.delivery-kit/` state out of Git. The local operator controls
delivery and the app's existing CI handles its build and deployment.

```sh
node "$DK" --root "$PWD" check-config --app sample
```

Configuration validation is separate from delivery. Review the normal
[runner commands](https://github.com/andornaut/delivery-kit/blob/v11.3.0/docs/reference/commands.md)
before enabling a departure schedule.

## Coordination Kit and Delivery Kit in one checkout

For a new integrated root, use Coordination Kit's app workspace. Commit
`coordination-kit.json` with one app and the role that operates it.

```json
{
  "schema": 1,
  "timezone": "America/Toronto",
  "wakeMinutes": [],
  "apps": {
    "sample": { "name": "Sample", "path": ".", "roles": ["maintainer"] }
  },
  "kits": {},
  "sharedRoles": []
}
```

Use the [registry setup](https://github.com/andornaut/coordination-kit/blob/v12.7.0/docs/reference/configuration.md#registry-seed-example)
to bind the real operator to `maintainer`, set its worktree to `.` and set
`operations.sample.busOwner` to `maintainer`. Use the same app-level
`delivery-kit.json` as above. Keep local registry and runtime state out of Git.

The setup below was verified with Delivery Kit 11.5.0 and Coordination Kit
13.1.0 in a checkout with one custom role and no `package.json`.
Use Delivery Kit's packaged [single-app adapter](https://github.com/andornaut/delivery-kit/blob/v11.5.0/docs/guides/single-app.md#one-app-with-coordination-kit).
Commit the selector as `delivery-adapter.json`.

```json
{
  "schema": 1,
  "path": "node_modules/@andornaut/delivery-kit/adapters/coordination-kit.mjs"
}
```

Set the report recipient to the bound role and leave `workerParents` empty for
a solo operator. Keep `wakeMinutes` empty to run reviews directly through
Coordination Kit. To schedule reviews through the runner, configure a
[direct route](https://github.com/andornaut/coordination-kit/blob/v12.4.0/docs/reference/review.md#review-route)
and the desired review minute. Run the same `check-config` command before starting
a runner. Existing projects need a planned change of delivery authority before
replacing their active configuration.
