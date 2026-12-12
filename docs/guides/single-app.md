# Single-app setup

Run these commands from the app's primary Git checkout. Use the verified
release archives for Coordination Kit and Delivery Kit and set `CK` and `DK`
to the corresponding CLI file paths. Only install the kits the app uses.

## Coordination Kit alone

With Coordination Kit 11.2.1, choose a project ID and initialize the checkout.
Use the native ID of the existing conversation that owns the work. Use
`--harness claude` for a Claude conversation.

```sh
node "$CK" --root "$PWD" init --project sample --preview
node "$CK" --root "$PWD" init --project sample
node "$CK" --root "$PWD" project register --role maintainer --harness codex --native-id "${maintainer_thread:?}"
```

Use the project's own build, checks and CI. For approval and work commands, see
the [standalone walkthrough](https://github.com/andornaut/coordination-kit/blob/v11.2.1/docs/guides/standalone.md).

## Delivery Kit alone

Delivery Kit 11 reads its own workspace config. Commit
`delivery-workspace.json` in the checkout with the app at `.`. This mode
requires a root without `coordination-kit.json` or the legacy `config.json`.
Use the integrated setup below when the same checkout uses both kits.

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
required CI checks and deployment mode. Set `reports.scheduledTicks` to
`false`, `reports.recipient` to a configured label such as `maintainer` and
`reports.workerParents` to `[]`. Use the
[Delivery Kit configuration reference](https://github.com/andornaut/delivery-kit/blob/v11.0.0/docs/reference/configuration.md).
Keep generated `.delivery-kit/` state out of Git. The local operator controls
delivery and the app's existing CI handles its build and deployment.

```sh
node "$DK" --root "$PWD" check-config --app sample
```

Configuration validation is separate from delivery. Review the normal
[runner commands](https://github.com/andornaut/delivery-kit/blob/v11.0.0/docs/reference/commands.md)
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
  "sharedRoles": [],
  "permissions": {
    "maintainer": {
      "workspace": [],
      "apps": {
        "sample": ["delivery:operate", "review:deliver", "events:ingest"]
      }
    }
  }
}
```

Use the [registry setup](https://github.com/andornaut/coordination-kit/blob/v11.2.1/docs/reference/configuration.md#registry-seed-example)
to bind the real operator to `maintainer`, set its worktree to `.` and set
`operations.sample.busOwner` to `maintainer`. Use the same app-level
`delivery-kit.json` as above. Keep local registry and runtime state out of Git.

In that root, use a [Delivery Kit adapter](https://github.com/andornaut/delivery-kit/blob/v11.0.0/docs/reference/configuration.md#optional-coordinated-adapter).
Delivery Kit owns the single-app integration. With 11.0.0, copy App
Coordinator's tested [reference adapter](../../scripts/delivery-adapter.mjs)
into the app checkout as `delivery-adapter.mjs` and install the pinned
Coordination Kit package there. Commit the selector as `delivery-adapter.json`.

```json
{
  "schema": 1,
  "path": "delivery-adapter.mjs"
}
```

Set the report recipient to the bound role and leave `workerParents` empty for
a solo operator. Keep `wakeMinutes` empty to run reviews directly through
Coordination Kit. To schedule reviews through the runner, configure a
[direct route](https://github.com/andornaut/coordination-kit/blob/v11.2.1/docs/reference/review.md#review-route)
and the desired review minute. Run the same `check-config` command before starting
a runner. Existing projects need a planned change of delivery authority before
replacing their active configuration.
