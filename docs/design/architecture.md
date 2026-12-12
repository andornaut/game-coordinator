# Architecture

How the games, shared kits and agent sessions fit together. For checkout and registration steps, see [Workspace setup](../guides/setup.md).

## Choose a setup

| Setup                                              | Use it when                                                     | What it adds                                                                                                           |
| -------------------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Coordination Kit                                   | A repository needs durable work, decisions or agent handoffs.   | Task tracking, optional role bindings and messaging. The app keeps its existing build and release workflow.            |
| Delivery Kit                                       | One or more apps need delivery lanes without an agent registry. | One lane per configured app. Each lane has its own schedule, gate commands, required CI and deployment policy.         |
| Coordination Kit and Delivery Kit                  | An app needs collaboration and repeatable delivery.             | The delivery adapter uses registered operators and can send delivery events and scheduled reviews to Coordination Kit. |
| Coordination Kit, Delivery Kit and App Coordinator | Several apps share roles, kits, policies or release oversight.  | A shared operator view for routing cross-app work, reconciling handoffs, applying policy and tracking delivery.        |

The [single-app guide](../guides/single-app.md) covers either kit alone and both
kits together. A solo maintainer can use the full single-app setup.
Apps with separate owners and policies can keep separate roots even when developed concurrently.
Game Kit and Art Kit are optional libraries for the app itself and can be used with any setup.

## Responsibility boundaries

| Component        | Owns                                                                                                                      | Integration contract                                                                                                                                                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Coordination Kit | Work, messages, decisions, holds, sessions and handoffs. Review routing, briefs, guarded notifications and slot receipts. | An operator or scheduler can call `review deliver` directly. Delivery Kit can call the same command when configured.                                                                                           |
| Delivery Kit     | Departure schedule and requests, isolated local gates, exact-commit pushes and CI/deploy observation.                     | The app supplies gate commands and CI configuration. In this workspace GitHub Actions builds and deploys to Cloudflare. A configured runner can invoke Coordination Kit for reviews and delivery event ingest. |
| App Coordinator  | Shared workspace policy, cross-app routing and handoff review, registry administration, and delivery oversight.           | Uses Coordination Kit for records and role operations and Delivery Kit for runner control and delivery evidence. App owners implement, verify and integrate changes.                                           |
| Game Kit         | Shared game runtime, input, layout, Phaser adapters and build integrations.                                               | Games import the pieces they need. Their owners keep product design, content and configuration in the app repository.                                                                                          |

Give each review route one caller. This workspace already uses a Delivery Kit runner to
trigger the hourly review. A standalone Coordination Kit installation can use an operator
invocation or an existing scheduler. The optional delivery adapter is the seam for
integrated operation. A workspace root selects either standalone delivery or an adapter.
Delivery Kit owns the packaged workspace adapter. Coordination Kit owns the
public registry and review contracts the adapter uses. App Coordinator selects the
adapter and supplies the shared app configuration and operator grants.
The App Coordinator checkout pins Delivery Kit 11.2.0 and uses a stable adapter
path so each game runner can adopt the release at its own checked cutover.

### Interface rules

- Coordination Kit works without a delivery runner. The workspace config and
  registry specify its roles. A review route can use an operator invocation or a
  configured caller.
- Delivery Kit's `delivery-workspace.json` supplies standalone lanes and each
  repo's `delivery-kit.json` configures its checks and delivery. The operator
  account runs the lanes. The app's implementation language is independent of
  the tool runtime.
- To compose the kits, select Delivery Kit's packaged adapter with
  `delivery-adapter.json`. It reads the Coordination Kit workspace, validates
  the selected operator's app grants and calls the public review and event
  commands. A one-app workspace can use this interface without defining any
  shared coordinator role.
- Put shared policies and cross-app orchestration in App Coordinator. Keep
  reusable single-app session, status, handoff and delivery commands in the
  kits that own them.

## Coordinator naming and migration

**App Coordinator** is the product name. Its scope is a shared portfolio
of apps. Coordination Kit already handles coordination among agents, including inside a
single app. The checkout and operational role key still use `game-coordinator`.

1. Keep game-specific roles, policy and schedules in this workspace's configuration and policy docs.
2. Before a live rename, inventory repository and package names, checkout paths, configuration and launchers, the registry and role catalog, grants, routes, runner pins, and old role references in handoffs, work and messages. Qualify a migration that preserves existing references, state and authority.
3. Move live identities at an operator-reviewed boundary. Verify session binding, message handling, a genuine scheduled review and exact delivery before retiring compatibility paths.

## Current game workspace

```text
                           App Coordinator
          routing, scheduled reviews, shared policy, status audit
                                    |
         +----------------- coordination-kit -----------------+
         | role registry, coordination store, work records,   |
         | sessions, handoffs, wake adapters, channels        |
         +--+---------------+---------------+---------------+-+
            |               |               |               |
       Ada roles      Archie roles     Chibi roles      kit roles
     Art, Gameplay,  Art, Gameplay,  Art, Gameplay,   art-kit, game-kit,
         Tech            Tech            Tech         delivery-kit,
            |               |               |         coordination-kit
            |   Tech integrates approved work into local main
            |               |               |
         +--+---------------+---------------+--+
         | delivery-kit: one runner per game   |
         | gate, push, CI watch, deploy        |
         +-------------------------------------+
```

## Projects

| Project           | Repository                                                          | Purpose                                                        |
| ----------------- | ------------------------------------------------------------------- | -------------------------------------------------------------- |
| Archie            | [archies-dog-walks](https://github.com/andornaut/archies-dog-walks) | Game                                                           |
| Chibi             | [chibis-way-home](https://github.com/andornaut/chibis-way-home)     | Game                                                           |
| Ada the Navigator | [ada-the-navigator](https://github.com/andornaut/ada-the-navigator) | Game                                                           |
| art-kit           | [art-kit](https://github.com/andornaut/art-kit)                     | Raster, frame, font and Aseprite export primitives             |
| game-kit          | [game-kit](https://github.com/andornaut/game-kit)                   | Shared TypeScript runtime, input, layout and Phaser adapters   |
| delivery-kit      | [delivery-kit](https://github.com/andornaut/delivery-kit)           | Scheduled and ad hoc delivery, with optional review triggers   |
| coordination-kit  | [coordination-kit](https://github.com/andornaut/coordination-kit)   | Role registry, coordination store, messaging, harness adapters |

Games consume kits as dev dependencies pinned to GitHub release tarballs.

## Roles and sessions

Every game has three permanent roles, Art, Gameplay and Tech. Each kit has one role, and the workspace has one App Coordinator. Each role is a long-running agent session (Claude or Codex) with its own Git worktree in the owning repository's ignored `.worktrees/` directory.

- Art and Gameplay design and build within their scope on their own branches.
- Tech owns the game's `main`, integrates reviewed work and supplies checked source and pins. After a verified transfer, the App Coordinator owns approved bus operations and the resident runner executes delivery.
- Kit roles own their kit's source, interfaces, checks and releases.
- The App Coordinator owns shared policy, routing, the registry, the scheduled reviews and the status audit. It coordinates; it does not implement game or kit work.

Substantive work goes to short-lived workers, each in its own worktree and branch. The parent role reviews and integrates their results.

The [role catalog](../reference/roles.md), generated from `roles.json`, is the authoritative list of roles, scopes and boundaries.

## coordination-kit: how roles talk and keep records

[coordination-kit](https://github.com/andornaut/coordination-kit) is the common contract every role uses through one CLI installed in the primary App Coordinator checkout, invoked as `node <root>/node_modules/@andornaut/coordination-kit/dist/cli.js --root <root>`. Every caller passes that checkout as the explicit root from any working directory.

- **Registry.** `.coordination-kit/registry.json` maps each role name to its current conversation per harness and its worktree. Senders always address roles by name. Every send resolves the recipient's current conversation, so a relaunched or transferred session keeps receiving messages without changes elsewhere. The effective registry binding fences role writes. The [messaging guide](../guides/operations.md#role-messaging) covers unbound intake and verified child work.
- **Current coordination store.** The file journal and its committed records in `.coordination-kit/coordination/` are authoritative. Coordination Kit rebuilds the query index from the journal. The store contains messages, work, decisions, holds, sessions, handoffs, review briefs and ingested runner events. See the [Coordination Kit filesystem layout](https://github.com/andornaut/coordination-kit/blob/v11.0.0/docs/reference/store.md#filesystem-layout) for record examples.
- **Messages.** Store first, wake second, pull third:
  1. `msg send` commits the message to the store. Nothing native happens before that commit.
  2. The store attempts at most one outstanding wake per recipient, skipping unregistered, unbound and held recipients. A wake directs the recipient to `coordination-kit msg inbox`. Earlier releases used the short alias in their notifications. Claude wakes through a per-role wake file that the channel server announces; Codex wakes through one guarded control-socket queue add. A wake outcome is logged apart from message state.
  3. The recipient runs `inbox`, which records its messages `delivered`.
  4. The recipient closes each message in one write: `msg done` (handled or superseded) or `msg retain` with an owner, a reason and the next boundary.

  `msg history` reads the event log, the durable record of every send, delivery and close.

- **Work records.** The owner of a work file records its lifecycle with `work start`, `work evidence`, `work block`, `work ready` and `work finish`. Verified children can record progress on linked work within the parent's admitted scope. `question open|answer|cancel` and `hold set|release` record pending user prompts and holds, and a pending question or a role hold suppresses that role's wakes. `request close` closes an imported request the role owns.
- **Sessions and handoffs.** Each role runs `session start` at startup, which refuses a held role. the App Coordinator opens a harness handoff with `handoff open` and moves it with `handoff state`; each selected role reports `handoff ready` and `handoff active`.
- **Channels.** Each Claude session runs a channel server that watches its role's wake file and emits one notification per new wake. Channels use the stable command `node <root>/node_modules/@andornaut/coordination-kit/dist/cli.js --root <root> claude channel`, so a kit upgrade needs only `npm ci` and an `/mcp` reconnect; a changed command needs a relaunch.

## delivery-kit: how games ship

[delivery-kit](https://github.com/andornaut/delivery-kit) runs one resident per
game from the [Delivery Kit installation in that game's checkout](../guides/operations.md#update-a-runner).
For scheduled reviews and event ingest, the resident calls the Coordination
Kit CLI installed in the coordinator checkout.

Each game has a fixed hourly departure slot (Ada the Navigator :00, Archie :10, Chibi :20, America/Toronto). At its slot, when `main` has new commits, the runner:

1. runs the full gate on the exact local `main` HEAD in an isolated container;
2. pushes that exact commit without force;
3. watches GitHub Actions build, test and deploy the admitted commit.

The [delivery workflow](../guides/operations.md#delivery) covers the documentation-only path. There is no release queue, rollback or revert. A failed gate or CI run is fixed forward on `main`, and the next slot ships the fix. The runner reports each step as a delivery event, and at :30 each hour calls the coordinator-installed CLI to store the App Coordinator's review brief. The runner appends events to `var/games/<g>/bus/events.jsonl`, which `events ingest` stores as messages.

## How work flows

1. The user approves work, in the owning role's session or relayed through the App Coordinator.
2. The owner starts the approved work file with `work start`. Cross-role needs travel as role-addressed messages.
3. Art and Gameplay hand finished branches to Tech, which reviews, runs focused checks and integrates into local `main`.
4. delivery-kit ships `main` at the next slot and reports gate, push, CI and deploy.
5. The App Coordinator follows the reports, routes any failure to the owning Tech and audits acceptance with `coordination-kit status`. Owners record evidence and finish through the [work lifecycle](game-policies.md#work-lifecycle).

Work records live with their repository: `docs/design/` holds the current rules for each area and `docs/work/` holds one file per request. Live progress is coordination-store records, not Git. The [Design and work files](game-policies.md#design-and-work-files) policy defines the convention.

## Scheduled reviews

The App Coordinator uses the hourly :30 review to reconcile messages and handoffs, surface owner decisions, and route blockers. [Monitoring](../guides/operations.md#monitoring) defines the review evidence and procedure.

## Ownership and authority

- Only the user makes decisions. Roles ask through structured prompts with a recommendation first, and an unanswered question blocks only the work that depends on it.
- Each role writes only its own worktree and records. Only the owner writes its work, question and hold records. The App Coordinator alone writes the registry.
- Delivery is never paused for polish. Required red gates, game-breaking failures and explicit user pauses are the only delivery blockers.
- Shared product rules live in [game policies](game-policies.md); game-specific specifications stay with each game.

## Where state lives

This example shows the primary coordinator checkout alongside Archie and one kit.
Game and kit paths are relative to the coordinator checkout in `coordination-kit.json`.

```text
workspace/
  game-coordinator/
    coordination-kit.json, roles.json           tracked workspace and role definitions
    package.json, package-lock.json   tracked kit pins
    docs/, scripts/, skills/, tests/  tracked policy, tooling and checks
    .worktrees/                      ignored task checkouts
    node_modules/                    local installation
    .coordination-kit/               ignored coordination state
      registry.json, route.json     native bindings and review route
      coordination-authority.json   selects the active file authority
      coordination/                authoritative journal and role records
      work-protocol.json           optional pointer to external state
      handoffs/archies-dog-walks/tech/current.md  Tech checkpoint
      session-frontends/           generated Claude channel configuration
    var/                             ignored delivery and historical evidence
      games/archies-dog-walks/bus/  runner state and delivery control
      handoffs/                    retained evidence and checkpoint history
      transactions/                disposable handoff attempts by repository and work ID
  archies-dog-walks/
    delivery-kit.json                tracked game delivery configuration
    package.json, package-lock.json  tracked game dependencies and pins
    docs/design/, docs/work/         tracked design and work specifications
    .worktrees/                      ignored checkout paths for role branches
      art/, gameplay/, tech/
  coordination-kit/
    .worktrees/coordinator/          ignored checkout path for the kit role
```

| Location                                                                                          | Contents                                                                                                         |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Each repository, tracked source                                                                   | Source, tests, checked configuration, lockfiles, design, approved work specifications and public decision lines. |
| Each repository, ignored `.worktrees/`                                                            | Role and task checkouts. Commits belong to the owning repository.                                                |
| Coordinator `.coordination-kit/registry.json` and `.coordination-kit/route.json`                  | Native role bindings, ownership and scheduled review routing.                                                    |
| Coordinator `.coordination-kit/coordination/` and `.coordination-kit/coordination-authority.json` | The canonical journal, committed role records and verified authority selection.                                  |
| Coordinator `var/games/<game>/bus/`                                                               | Delivery control, resident state, logs and ingest cursors.                                                       |
| Coordinator `.coordination-kit/handoffs/` and `.coordination-kit/session-frontends/`              | Live checkpoints and generated per-conversation Claude channel configuration.                                    |
| Coordinator `var/handoffs/`                                                                       | Review receipts, retained evidence and checkpoint history.                                                       |
| Coordinator `var/transactions/<repository>/<work-id>/<attempt>/`                                  | Generated handoff data removed after closure and the last consumer.                                              |
| Configured external state root, or `.coordination-kit/` when unset                                | Wake and channel state and artifacts.                                                                            |
| Coordinator `var/reviews/` and `var/scratch/`                                                     | Retained review evidence and temporary output as needed.                                                         |
| Outside the coordinator checkout                                                                  | Independent backups and restore evidence.                                                                        |
| GitHub releases                                                                                   | Immutable kit archives pinned in consumer lockfiles.                                                             |

Commit reviewable inputs. Keep live messages, questions, holds, private evidence, native IDs,
locks, generated runtime files and secret values out of Git. Keep credential references in an
approved configuration where required. See [workspace setup](../guides/setup.md#initialize-the-coordination-store)
for journal initialization and recovery.
