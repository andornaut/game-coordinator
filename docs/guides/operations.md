# Operating the workspace

Use [Workspace setup](setup.md) to initialize the coordinator and register games. See [Architecture](../design/architecture.md) for ownership and state.

## Delivery

The [development and delivery policy](../design/game-policies.md#development-and-delivery) defines integration and release eligibility. The [work lifecycle](../design/game-policies.md#work-lifecycle) records progress, evidence and acceptance.

1. Art and Gameplay hand Tech an exact branch and commit. Tech reviews it and merges it into the game's local `main` once its tests pass. Kit owners integrate their approved work the same way. The integrating owner handles [task branch cleanup](#task-branch-cleanup) as part of landing.
2. Each game uses at most one resident delivery-kit runner. Hourly departures follow the America/Toronto schedule of Ada the Navigator at :00, Archie at :10 and Chibi at :20. The operational owner can submit a user-authorized ad hoc departure to the same runner. Each game's delivery control enables or pauses both kinds of departure.
3. A departure captures local `main`, runs its full gate in an isolated container and pushes that exact commit by fast-forward. GitHub Actions builds the admitted commit and deploys its artifact to Cloudflare after the required checks pass. The runner tracks CI and deployment for that same commit. When the range changes only paths under `docs/` and the runner has no pending deployment, it skips the gate and deployment, pushes the exact commit and watches required CI.
4. Failures are fixed forward with a new change on `main`. Failed trees are never retried unchanged, and nothing is reverted.

The games workspace sets `resources.memoryMiB` to `4096` in each game's `delivery-kit.json`. Local container launchers use the same 4 GiB ceiling. See [resource admission](../design/game-policies.md#resource-admission).

### Delivery control

The registry-bound bus owner with the app's `delivery:operate` permission sets its desired state. Use the configured app ID, the owner's exact role key, `enabled` or `paused` and a non-empty reason. App Coordinator manages [authority transfers](#sessions-and-handoffs).

```bash
COORDINATOR_ROOT="$(pwd -P)"
DK="$COORDINATOR_ROOT/node_modules/@andornaut/delivery-kit/dist/cli.js"
node "$DK" --root "$COORDINATOR_ROOT" control --app ID --state STATE \
  --reason 'TEXT' --requester OWNER_ROLE
node "$DK" --root "$COORDINATOR_ROOT" status --app ID
```

The operational owner uses the existing runner request command for a user-authorized ad hoc release.

```bash
node "$DK" --root "$COORDINATOR_ROOT" request --app ID --id REQUEST_ID
```

The request captures current `main`. The runner refuses it if `main` changes before departure.

`var/games/<g>/bus/delivery-control.json` persists desired state separately from the runner's observed state. Tech readiness and blockers remain separate from desired control. Status reports desired and observed control, runner identity, drain state and blockers.

Pausing blocks new scheduled and requested departures. Already admitted gates, CI watches and deployments finish, and scheduled reviews continue. Missing or invalid control fails closed until explicitly initialized or repaired.

### Update a runner

The launcher starts the Delivery Kit CLI installed in the game checkout. Tech
provides the checked game-local package pin and lockfile. The coordinator
checkout's pin supplies its operator CLI. `npm start` keeps a running resident
whose operator binding and agent socket match.

1. The [operational owner](../reference/roles.md) verifies the game-local
   package against the checked pin and validates the layout with `check-config`.
   If the game uses an installed unit, verify its executable and arguments.
2. Wait for the affected residents and shared review host to be idle and
   drained. Replace one resident at a time. Verify that the old process has
   exited and its singleton locks are free before starting its replacement.
3. Use `status --app ID` to compare resident and installed provenance and check
   the singleton locks and supported coordinator CLI. Verify the process's
   launch arguments and operator binding. Preserve the desired delivery
   control, review route and schedule. Confirm the next normal scheduled slot.

### Diagnose a stalled remote-head check

If a departure stays in checking before the attempt is captured, inspect the
existing Git and SSH children first. Reproduce the read with a short deadline,
using the same checkout, remote and SSH agent socket as the resident. For the
workspace launcher, the configured socket is `/run/user/<uid>/gcr/ssh`.

```bash
SSH_AUTH_SOCK="/run/user/$(id -u)/gcr/ssh" \
  timeout 8s git -C "$APP_CHECKOUT" ls-remote --exit-code origin refs/heads/main
```

A successful shell lookup with a different socket only verifies that shell's
authentication path. Exit 124 means the probe timed out. The read-only probe
leaves the existing attempt and delivery control in place. A Delivery Kit
remote-head timeout can release the departure lock after a fetch failure.
Verify that the configured authentication path responds before replacing an
affected resident, and use the idle and drained boundary above.

## Role messaging

All roles, in Claude and Codex, use the coordination-kit CLI installed in the primary App Coordinator checkout and pass that checkout's absolute root, including from a game or kit worktree. Invoke it as `node <root>/node_modules/@andornaut/coordination-kit/dist/cli.js --root <root> ...`, never through `npx`. Follow the [communication and recipient guards](../design/game-policies.md#communication).

Use `@andornaut/coordination-kit/build/registry` for registry SDK imports and
`@andornaut/delivery-kit/build/source-identity` for Delivery Kit source identity
helpers. Each kit's CLI is its `dist/cli.js`.

Every message is committed to the selected coordination store before any native wake. This workspace uses the file authority under `.coordination-kit/coordination/`. `msg send` is the only payload path for role-to-role coordination. Native session messages and channel notifications direct recipients to `coordination-kit msg inbox`. Earlier releases used the short alias in notifications.

Routine durable messages require no separate sender-identity decision. Confirm the scope and authority for the requested action and preserve any already open prompt. Coordination Kit 12.5 supports role-addressed message operations. With an older installed CLI, retain originals that its reconciliation guard refuses. The registry fence still governs native session operations and exact recipient wakes. `harness select` rotates the binding. Verified Codex children can perform [documented linked work operations](https://github.com/andornaut/coordination-kit/blob/v12.4.0/docs/reference/store.md#codex-workers) from their own conversations. `--worker NAME` is an unverified label.

Use the shared CLI and root prefix shown below with these arguments.

| Operation | Arguments                                                                                                  | Result                                                                                                                                                           |
| --------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Send      | `msg send [UUID] --to ROLE --body-file FILE [--intent queue\|unblock] [--link KIND=REF]...`                | Store the message, then attempt at most one guarded wake. Reuse the positional UUID if a verified retry is needed. `--link` takes values such as `work=ck-0017`. |
| Read      | `msg inbox [--include-body] [--all]`                                                                       | Collect your open inbox and record delivery. `--all` includes closed history.                                                                                    |
| Preview   | `msg inbox --peek`                                                                                         | Read metadata for your unread originals and wakes without recording delivery.                                                                                    |
| Close     | `msg done ID [--work WORK_ID] [--superseded-by ID] [--evidence REF]...`                                    | Close your own message as `handled`, or `superseded` with `--superseded-by`, in one write.                                                                       |
| Transfer  | `msg transfer ID --to work:REPO:WORK_ID\|question:ID\|message:ID --evidence REF [--acceptance MESSAGE_ID]` | Close a collected original and record its live destination and owner in one write.                                                                               |
| Retain    | `msg retain ID --reason TEXT --next-boundary TEXT [--owner ROLE]`                                          | Keep your own message open with an owner, reason and next boundary. Retain again or close later.                                                                 |
| Inspect   | `msg status ID [--include-body]`                                                                           | Read the exact message state and, with a qualified binding, the original body.                                                                                   |
| History   | `msg history [--role ROLE] [--since ISO_TIMESTAMP] [--limit N] [--include-body]`                           | Read message events in order. Original bodies use the same visibility rules as exact lookup.                                                                     |
| Diagnose  | `harness doctor --role ROLE`                                                                               | Inspect the selected role's harness capabilities, including the Claude channel command and loaded version.                                                       |

The recipient collects an original through `msg inbox` or with its own authenticated exact close or retention. Exact collection leaves other unread originals and their wakes intact. A wake leaves message state unchanged. Use [the transfer contract](https://github.com/andornaut/coordination-kit/blob/v11.0.0/docs/reference/store.md#transferring-an-unresolved-message) for required target links and cross-role acceptance.

Pull your inbox at startup, on a wake and at each safe work boundary. After an ambiguous send, look up the original ID before retrying. A guarded wake leaves the original for the recipient’s next safe pull. Escalate repeated delays by original ID and owner.

Use `harness doctor --role ROLE` to check the route and managed endpoint without sending. Session startup, `codex ready`, diagnostics and wakes use the same managed socket when no override is set. Invalid overrides fail closed. A readiness probe does not establish native question clearance.

Send a note to the App Coordinator using its current registry key. In the recipient session, read and close it.

```bash
COORDINATOR_ROOT=/absolute/path/to/game-coordinator
CK="$COORDINATOR_ROOT/node_modules/@andornaut/coordination-kit/dist/cli.js"
node "$CK" --root "$COORDINATOR_ROOT" msg send --to game-coordinator \
  --body-file /absolute/path/to/message.md --link work=ck-0017
node "$CK" --root "$COORDINATOR_ROOT" msg inbox --include-body
node "$CK" --root "$COORDINATOR_ROOT" msg done ID --work ck-0017
```

## Monitoring

Delivery Kit records the scheduled review once per hour at :30 in America/Toronto and delivers bus events as they happen. The stored brief summarizes the selected review route. Quiet slots create no inbox notice or wake. A new actionable finding sends a reference to the owner who can act, or to the App Coordinator if it needs routing. Inspect the recorded slot with `review show --app ID --slot ISO_TIMESTAMP` using the review host's ID. The App Coordinator works with owners to reconcile the workspace, including independent work.

Coordination Kit 11.2.1 surfaces eligible unread work at existing review and
question resolution boundaries. Pending questions still guard their owners.
A recovered wake prompts collection, and the recipient records handling separately.

### Review evidence

- On the admitted successor, the trusted App Coordinator owner invokes
  `runSelectedStatus(root, owner, argv, reply)` from
  `scripts/role-admission.mjs` for `review show` and exact message metadata via
  `msg status`. Pass the command and its options as an array without a root
  override. Collect original bodies through the recipient's admitted inbox
  using `runSelectedInbox`. Follow the existing handling and retention rules.
- The review records durable questions and each owner's latest answer reference without answer text. Keep these separate from local markers and exact native prompt visibility. Codex history and coarse state can leave the live prompt unknown. Verify the exact prompt with its owner or report the missing evidence and preserve its guard.
- Native queue reads are separate from the durable inbox. Check worker lineage under the actual parent. The slot's verified observations, previously verified observations and persisted archive-read progress describe different coverage. Report partial lineage, unavailable worker queues and refused acknowledgments under their owning parent, with a reason and next boundary.
- Report a newly observed failure separately from failures already reported in earlier slots. The [review reference](https://github.com/andornaut/coordination-kit/blob/v11.0.0/docs/reference/review.md) defines the recorded fields and observation limits.

### Review pass

1. Inventory open messages and ready handoffs for every registered game, kit and coordinator role, including roles outside the route. Include verified workers through supported queue reads and parent evidence. An idle session can still have a backlog.
2. Work from exact originals and owner dispositions. Prioritize user replies and dependency unblockers, then process independent work. Verify each retained item’s reason, owner and next boundary.
3. Use the existing owner pull or handoff for unread, unconfirmed or ambiguous cases. Send new confirmed unblockers with `msg send --intent unblock`. Existing wake deduplication and recipient guards apply. Reconcile ambiguity before any retry and preserve guarded originals.
4. Surface pending user decisions through their owning session's structured prompt. Preserve unanswered questions, source holds and independent work. Never answer or cancel another owner's question, interrupt or restart its turn, or treat silence as a decision. Route release failures and cross-role dependencies to the role that can resolve them.
5. Escalate items unhandled or repeatedly deferred across two scheduled slots in one packet per owner. Include each exact ID, blocker and next action. The existing review routes overdue retained dependencies once per original, owner and required action. Reuse that packet while those facts are unchanged. Ask owners to close finished or stalled jobs after preserving diagnostics. Retain protected live resources and unresolved ownership.
6. Once exact dispositions are stored, close any review notice issued for the slot in the same pass with `msg done REVIEW_ID --evidence DISPOSITIONS_REF`. Carry unresolved work and visibility limits in the disposition record and on the underlying original or its verified successor.
7. Finish each pass with exact counts of messages inspected, handled and superseded, plus unavailable scopes. Report unread messages, delivered messages awaiting disposition and retained messages separately. Identify each remaining item's owner, reason and next boundary. Record new arrivals at safe boundaries so they are included or explicitly retained for the next pass. Claim a fully drained backlog only when no open messages remain and visibility is complete.

Use the existing hourly :30 reviews without adding timers or teams. Preserve handoff and activation guards when communicating with held owners.

### Coordination storage

Keep coordination bookkeeping below 10 GB of allocated disk space. Count the local journal,
shared state, runner bookkeeping, handoffs, backups, restore verification and temporary copies
once each. Check usage during existing reviews and before allocating scratch. At 8 GB, prioritize
verified cleanup. Defer discretionary allocations that would exceed the ceiling. Inbox handling
and delivery continue.

Keep `var/handoffs/` at or below 1 GB across all owners. Use it for compact receipts and
references to exact revisions, outcomes and durable decisions. Keep design decisions in
their owning records. Use a [verified reference](../design/game-policies.md#resource-cleanup)
when the consumer can use one. Run `npm run handoffs:check` from the coordinator checkout at existing
reviews. The check reports allocated bytes by owner and returns a failure when storage exceeds
the ceiling or cannot be measured. Resolve overages through owner cleanup. This is a storage
check and adds no delivery gate.

Apply [resource cleanup](../design/game-policies.md#resource-cleanup) at shipment and transaction
closure, even below the storage threshold. Keep full queue, status and history exports in transaction
scratch while reconciling a review. Close the review with counts, dispositions, and links to the
existing records for unresolved originals, decisions and unavailable scope. When the review closes
and active references and consumers clear, delete its exports and rehearsal copies. Record cleanup
counts, verification and any retained exceptions in a compact receipt. Routine cleanup makes no
backup, restore or archive of closed metadata. Keep design decisions in the owning repositories.

During the existing review, reconcile retained payloads against live work, message and operation
records. A folder name or historical reference alone is insufficient. Verify any current use and its
owner. Remove closed derived payloads and unassociated files with no verified current use, including
copies under old handoff names. Preserve unique unshipped work, unresolved questions and active holds.

Use `store history prune` to preview eligibility and peak allocated
space without creating files. Pass `--account-path` for each bookkeeping location outside the
Kit's managed roots, including any existing external backup and restore locations. Check that
the plan preserves live work, unresolved originals, decisions, holds, runner cursors and current
deduplication keys. Apply at a verified idle and drained boundary with the same paths,
`--plan-sha256` from the preview and the existing approval reference. If interrupted, retry the
exact plan using the same paths. Check the selected journal and keep the compact result.

#### Transaction scratch

Check for a usable exact reference before creating a handoff payload. If the operation
requires local bytes, materialize them only for that operation and keep its receipt.

For source checks, record the repository, exact commit, pinned build inputs and check
outcome. Use a temporary checkout or archive only for the check that consumes it.
Retire that copy when the check finishes and the exact reference can serve subsequent
consumers. Keep the runner's verified deployment inputs while its attempt can still
retry. After successful delivery or verified abandonment, retain the compact outcome
and retire unused derived output under the existing owner boundary. Track the runner
change for a single immutable retry payload in [gc-0052](../work/gc-0052.md).

Use `var/transactions/<repository>/<work-id>/<attempt>/` in the coordinator checkout for
disposable handoff data. For a transaction without a work file, use its exact original message or
operation ID in the work ID position. Put copied sources, dependency installs, generated builds,
full logs, raw traces and captures under the attempt directory. When allocating the directory, link
it from the existing work, message or operation record with the exact ID, owner and removal boundary.
If a handoff needs the payload, identify its consumer and keep the same link. Record verified
purposes outside a transaction in the owning record with the path, owner and removal boundary.

The owner derives open or closed status from the existing work, message or operation record.
At handoff closure, record consumption and any continuing dependency on the work item.
Remove one-off dependency installs and package caches when the check and its current
consumers finish. The source pin, lockfile and compact check outcome carry forward to
shipment. An existing shared gate cache follows its own operational lifecycle.
Once the work is shipped or otherwise closed and the last consumer is done, remove the exact
attempt directory and any released legacy payloads in place. Close the link with a compact outcome
in the existing work, message or operation record. Every build input belongs in
the repository or an immutable published dependency pinned there. List any exception with
the exact owner, current consumer and removal boundary. Keep live handoffs at their current
paths until their consumers finish.

## Sessions and handoffs

Each role keeps its exact conversation IDs and one shared edit worktree. Native cwd stays at the game root, or the App Coordinator checkout for shared roles. Every role's window belongs in `codex-games` or `claude-games`. A game role's window is the first word of the game's `coordination-kit.json` name plus the role (`ada-tech`, `archie-art`, `chibi-gameplay`). The coordinator uses `app-coordinator`. Kit windows use their registered role names. Windows are alphabetical. Moving windows preserves processes and does not activate a role.

The coordination-kit registry resolves each role through its optional harness override, otherwise the registry default. Handoffs select explicit games and any included kit roles or the App Coordinator. Unselected roles retain their existing owners.

### Start the workspace

Run `npm start` from the App Coordinator checkout to bring the workspace up. It is idempotent: rerun it after a reboot, a crash or a partial start instead of launching roles or runners by hand.

```bash
npm start
npm start -- --role app-coordinator --role art-kit
npm start -- --harness claude
```

Set `deliveryStartup.<app>` in [app-coordinator.json](../../app-coordinator.json)
to `external` when another service or operator starts the runner. Startup then
resumes the role without inspecting or changing that runner. Use `coordinator`
to manage runner startup here. When an app has no entry, startup uses the
existing default and manages its runner if it has a registered bus owner.
Apps without a registered bus owner have no runner to manage.

- Every registered role resumes on the harness the registry resolves for it, through the same path as `sessions.mjs resume`. Live panes are preserved, only missing or dead slots start, and blocked slots are reported without changes.
- `--role ROLE` (repeatable) limits the roles, and limits runners to games whose bus owner is selected. `--harness claude|codex` only asserts the registry: start refuses when any selected role resolves to another harness. A harness change goes through the [game-handoff](../../skills/game-handoff/SKILL.md) skill.
- On each Claude slot it launches, start confirms only the exact "Loading development channels" prompt (option 1 highlighted, `server:delivery-kit-monitor` listed, no draft text) within 60 seconds. A directory-trust prompt or any other prompt is reported for the user to answer.
- Each game's runner operator is the registry's `operations.<game>.busOwner`. A missing runner starts with that role's registered conversation ID in `CLAUDE_CODE_SESSION_ID` or `CODEX_THREAD_ID` (the other unset) and `SSH_AUTH_SOCK=/run/user/<uid>/gcr/ssh`. A running runner whose operator variable or agent socket differs is stopped with `runner stop` and started again when idle. A busy one keeps running unless `--force-rebind` is given, which sends SIGTERM to the runner PID, waits for it to exit and starts it. Each start must report running, the runner lock held and a supported coordinator CLI.
- The output has one line per role (harness, slot state, action) and per runner (PID, operator binding, action). It exits nonzero when any role or runner is blocked.

Start reads only the operator and agent socket variables from a runner's environment. It never changes the registry, harness selection, delivery control or role holds, and leaves gate containers alone.

### Inspect and resume

Run from the primary App Coordinator checkout or pass its path with `--root`. Select each role explicitly.

```bash
node scripts/sessions.mjs plan --role app-coordinator --role art-kit
node scripts/sessions.mjs brief --role app-coordinator
```

- `plan` reports sorted exact-ID slots, catalog and tool checks and local blockers. `check` also exits nonzero for blockers. Optional role tools are reported separately from launch requirements.
- By default, `brief` writes the generated orientation artifact without delivery. Include it once in a new role's initial HOLD request after its registry entry is verified, or in an existing handoff activation packet.
- `brief --dispatch --role ROLE` completes previously unsent startup orientation after exact native identity verification for the live effective owner. It sends the brief with `msg send` under the caller's registry binding, which stores it and wakes the recipient. `--held` remains artifact-only. Do not use it for initial HOLD or handoff activation packets.
- `resume` preserves live panes and resumes only eligible missing/dead slots. A fresh resume briefly waits for the exact launched identity and sends one orientation with `msg send`. On timeout it reports the guarded `brief --dispatch` follow-up. An ambiguous send reports the original ID to inspect before retrying. `--held` suppresses standalone orientation for held preparation, including newly registered roles. Include the artifact once in the HOLD or activation packet. Another harness also needs `--harness TARGET`, asserting caller-verified source HOLD.
- `resume --new` starts Claude slots with `claude --session-id ID`, creating the conversation for a newly registered ID. Later launches resume it. It refuses Codex slots.
- Repeat `--runner-pid PID` to inspect resident socket configuration. `--handoff-marker TEXT` preserves the original marker separately from the bounded role marker.

Local inspection does not prove native project identity, pending-question state, quota or an effective Remote Control connection. The helper never selects ownership, activates work, stops frontends or changes a runner/daemon.

### Prepare fresh handoff destinations

Every Claude ↔ Codex handoff starts one fresh root conversation for each selected role. The checkpoint and durable work records supply its context. The outgoing sessions remain held until the new sessions activate. After verified source exit, future transfers have no dependency on either harness's old conversation history.

1. For a prepared handoff, record the handoff ID, scope, current registry revision, and each role's source ID and previous destination ID in its handoff evidence. Record every fresh ID before launch or registry mutation. For Codex, create an empty persistent root thread in the existing native project and role root using the [native creation transaction](../../skills/game-create/contracts.md#native-identity-transaction). For Claude, reserve a fresh UUID and use the [new-session launch path](../../skills/game-create/contracts.md#claude-path).
2. Use the installed `updateRegistry` API to replace only the selected roles' inactive `conversations[TARGET]` IDs in one revision-checked update. Verify that each destination differs from its source and previous destination, is unique across the registry, and leaves the effective source binding, worktree and hold unchanged. On a revision conflict, re-read and reconcile the exact scope and source bindings before proceeding.
3. Plan the selected roles with `node scripts/sessions.mjs plan --role ROLE --harness TARGET --held`. If an old destination occupies the canonical pane, verify its recorded identity and idle exit before clearing the slot. Preserve any live turn, pending prompt or draft and report that blocker. Launch the fresh IDs with `node scripts/sessions.mjs resume --role ROLE --harness TARGET --held --handoff-marker ID`. Add `--new` for the first Claude launch only. After ambiguity, verify the native launch before retrying and resume only the fresh ID recorded for this handoff.
4. Supply the exact role and handoff ID, current checkpoint location, and the instruction to stay held. The checkpoint links approved work, branches and proof, unresolved original messages, questions and holds. Obtain the fresh conversation's acceptance before switching the harness.

### Verify and complete a handoff

1. Verify native identities, source HOLDs, checkpoints, owned jobs and pending questions. Commit unfinished work to named branches and preserve all independent holds. Keep current checkpoints concise. Archive superseded state unchanged in sibling history before removing obsolete receipts.
2. Use the fresh destination IDs recorded for this handoff. A retry may reuse the matching live panes or resume these exact IDs. Verify effective Remote Control separately from launch flags and actual receipt. Leave directory-trust prompts to the user, including when No or exit is the default.
3. Obtain each target's exact marker/role/ID acceptance before selecting its harness. Reconcile matching existing acceptance on retries instead of repeating activation. Delivery acceptance alone is not handling.
4. The currently bound coordinator applies scoped `coordination-kit harness select` with a fresh expected registry revision, then the target validates configuration and scoped readiness. If the coordinator moves, its source applies selection and its target registers after selection. Verify that the route host's resident uses the effective target adapter and socket. Preserve delivery controls, route and cadence.
5. If the coordinator moves, after activation address COMPLETE to the exact outgoing conversation, using its verified idle pane when needed. Include the handoff IDs, registry revision and a shared exit receipt path under the handoff checkpoint. The role address now routes to the incoming coordinator, and the outgoing conversation has lost permission to send as the role. The outgoing coordinator replies in the shared receipt. Preserve pending questions and drafts if a conversation is guarded.
6. Exit held source frontends through their supported idle exit. Record the source roles exited, any blocked exits and owned MCP cleanup. If the coordinator moves, its source writes that evidence before exiting last. The bound coordinator independently checks each selected source frontend for an actual exit before marking the handoff completed. Keep scheduled review coverage pending until actual receipt at the next genuine review. Preserve runners, their gate containers and unrelated services.

If the target lacks quota, leave explicitly prepared targets idle and keep routing unchanged. If the source cannot act, the target coordinator may run the [recovery prepare](../../skills/game-handoff/SKILL.md#recovery-prepare-source-cannot-act) with the user's approval. A handoff never starts tests, builds or releases merely to move ownership.

## Rename the coordinator

For a display-name change, update the conversation and project labels, tmux
window, skills and documentation. Keep the registry ID and checkout path
stable. A display-name change needs no outage.

For a repository and checkout rename, prepare everything before opening one
maintenance window:

1. Confirm the destination names and paths. Inventory the registered roles,
   active workers, runner owners, launch roots, Git remote, review and delivery
   routes, and any absolute references to the checkout. Record the current
   registry revision, journal head, runner controls and ingest cursors.
2. Rehearse the checkout move on a disposable copy using the exact supported
   Coordination Kit rebind procedure. Verify access to the same journal,
   original messages, work, holds, pending decisions and handoffs. Keep
   external state in place. Include a stored role ID change only if explicitly
   required and rehearse its order with the checkout move. Qualify the
   reversal before booking the outage.
3. At the window, quiesce the affected writers, preserve pending prompts and
   drafts, and drain the affected runners through their supported lifecycle.
   Verify that the old processes and locks are gone. Leave unrelated
   applications and shared infrastructure running.
4. Move and rebind the checkout with writers stopped through destination
   verification. If a check fails before the new binding is published, restore
   the original checkout and cancel the prepared move using the rehearsed
   procedure. After publication, keep writers fenced and recover at the new
   checkout.
5. Rename the GitHub repository if in scope and update the remote and absolute
   launch references. Start the same registered roles and runner lanes using
   the verified paths. Check pending records, session identities, runner
   singleton locks, schedules and delivery controls. Verify the next genuine
   review and departure before removing temporary aliases and relocation
   material.

Keep unrelated kit releases and delivery repairs on their own schedules.

## Conventions

- Test suites and harnesses run in isolated containers, with only the project checkout and scratch writable. Preserve per-job CPU, memory and worker caps.
- Tooling runs through a CLI or an imported Node module. Shell is limited to thin build wrappers, and there is no Python.
- Follow the shared [worktree location policy](../design/game-policies.md#worktree-location)
  for role and task checkouts on both harnesses.

### Start a task in a worktree

From the owning repository's main checkout, create the worker branch from the
approved base and give the worker the explicit checkout path.

```sh
git worktree add -b worker/task-name .worktrees/task-name main
```

For an interactive worker, start Claude Code or Codex in that directory as a
local session. Claude Code's `--worktree` and Codex's desktop Worktree mode
create harness-managed checkouts under their own worktree roots.

Legacy checkouts can be relocated with `git worktree move` after the owner
releases the old path. A session path, pending handoff, process, mount or
unresolved hold can keep the checkout at its original location.

### Task branch cleanup

- Delete a merged local task branch after verifying its current tip is an ancestor of local `main`. Preserve `main` and permanent role branches.
- For rebased or squashed work, use the recorded integration and verify that no unique changes would be lost before deleting the task branch.
- Before removing an attached task worktree, verify that it is clean, its essential evidence has a durable reference, its owner has released it, and no consumer still uses it. Record an owner and reason for any deferred cleanup.
- Check integration against published `main` before deleting a merged GitHub task branch. Preserve protected branches and any branch used by an open pull request.
- Follow the [resource cleanup policy](../design/game-policies.md#resource-cleanup) for abandoned worktrees and branches, evidence retention and recovery archives.

## This repository

| Path                                | Committed | Contents                                                                                                  |
| ----------------------------------- | --------- | --------------------------------------------------------------------------------------------------------- |
| `README.md`                         | yes       | Project overview and documentation links                                                                  |
| `app-coordinator.json`              | yes       | Per-app runner startup responsibility                                                                     |
| `coordination-kit.json`             | yes       | Workspace configuration for games, kits, shared role names and the review schedule                        |
| `roles.json`                        | yes       | Role catalog source for the generated `docs/reference/roles.md`                                           |
| `docs/`                             | yes       | Workspace guides, shared policy, role catalog, design and work history                                    |
| `scripts/`                          | yes       | The role catalog generator, `npm start` (`start.mjs`) and the session helper (`sessions.mjs` and modules) |
| `skills/`                           | yes       | Coordinator-local skills for game creation, handoff, session recovery and status                          |
| `tests/`                            | yes       | Role catalog, session and start tests. `container/` holds the isolated check wrappers                     |
| `Makefile`                          | yes       | `make check` and `make lint` entry points                                                                 |
| `package.json`, `package-lock.json` | yes       | The pinned delivery-kit and coordination-kit releases                                                     |
| `node_modules/`                     | no        | The installed delivery-kit and coordination-kit                                                           |
| `.worktrees/`                       | no        | Worktrees for changes to this repository                                                                  |
| `.coordination-kit/`                | no        | Native bindings, review route, live checkpoints, channel config and coordination journal.                 |
| `var/`                              | no        | Historical evidence and each game's runner state (`games/<game>/bus/`).                                   |
| `.claude/`                          | no        | Harness-local files and the `skills` link to `skills/`                                                    |
| `.agents/`                          | no        | Harness-local files and the `skills` link to `skills/`                                                    |

See [where state lives](../design/architecture.md#where-state-lives) for runtime state and backup locations.

### Source checks

Run `make check` locally and in CI for ShellCheck, Markdown lint, role catalog
drift and the role and session tests.

The Node container installs dependencies from the lockfile in a temporary
working copy with lifecycle scripts disabled. It runs Markdownlint and `npm test`
using that installation. Husky runs lint-staged with Prettier on the host.
