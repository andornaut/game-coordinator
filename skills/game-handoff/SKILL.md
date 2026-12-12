---
name: game-handoff
description: Move selected game and kit roles between Claude and Codex. Prepare parks the source, send starts fresh held destination conversations, and complete transfers authority and closes the source. Use game-sessions for same-harness recovery.
---

# Game handoff

`game-handoff prepare|send|complete` for `--scope ROLE|all...`. A game moves with its Art, Gameplay and Tech. App Coordinator manages the portfolio and each selected role acts from its own brief. Read `node_modules/@andornaut/coordination-kit/skills/coordination-handoff/SKILL.md` for READY, acceptance, revision-checked selection, activation and cancellation.

In an unenrolled workspace, `ck` is `node <root>/node_modules/@andornaut/coordination-kit/dist/cli.js --root <root>` and `dk G` is `DELIVERY_KIT_ROOT=<root> node <game>/node_modules/@andornaut/delivery-kit/dist/cli.js`, where `<root>` is the App Coordinator checkout. Use the ordinary registry for IDs, worktrees and cwd. Never use npx or duplicate an owner.

On an admitted successor, the trusted App Coordinator owner calls `runSelectedHandoff(root, owner, argv, reply)` in `scripts/role-admission.mjs` for `session start`, `handoff open|ready|state|show|active` and `harness select`. Read the admitted registry projection through the session launcher for IDs, paths and the current revision. Use public role names and each stage's exact native binding. Use the admitted inbox and runner owner for their respective operations. Keep any stage that lacks a qualified owner path pending.

Status: `ck handoff show [ID]`, `dk G status --app G`.

Launch every session, including the incoming App Coordinator, through `npm start` or `scripts/sessions.mjs`, never by hand: a hand-started frontend lacks the delivery-kit channel and receives no wakes. Name the coordinator destination conversation and window `app-coordinator` on either harness. Use its exact registered role key for messages and the handoff scope.

## prepare (source)

1. Use the generic READY procedure. Before recording READY, each owner integrates checked work, parks unfinished work and workers by branch and SHA, records consumer adoption waits, and releases unused containers and scratch. Kit owners finish the current release boundary or park the exact candidate with its SHA and archive digest. Preserve exact prompt options and recommendations. Link source revisions and evidence through the [coordination storage rule](../../docs/guides/operations.md#coordination-storage).
2. When every selected role is READY, request authorized delivery for each selected game whose `main` is ahead of `origin/main` using `dk G request --app G --id ID`. Wait for COMPLETE, route red checks to Tech and preserve delivery pauses. Stop selected runners at idle, drained boundaries with `dk G runner stop --app G`, review host last. Report the review pause and stop handoff-owned loops.
3. Record `prepared` and leave source sessions idle for rollback. Send requires a separate user request.

### Recovery prepare (source cannot act)

When a source session cannot run its checklist (quota exhausted, crashed, unreachable), the target coordinator runs prepare from durable records, only with the user's approval, and states that rollback stays unavailable until the source can act again.

- Open the handoff and run `ck handoff ready` for each role with `--native-id <source id>`. Never type into, interrupt or exit a source pane before closeout.
- Read each role's `current.md` and pane scrollback for its last in-flight state. Preserve uncommitted tracked changes without touching the tree: `git stash create`, then `git branch handoff-wip/<role>-<date> <sha>`. List untracked files by path.
- Peek the inbox (`ck msg inbox --peek`) without collecting it. Record a visible, unrecorded prompt with `ck question open`, keeping its exact text and options.
- Prepend a handoff section to each `current.md` that says it was rebuilt from records, with branches, WIP, inbox IDs, questions, containers and the next action.
- A runner that is not idle cannot stop; leave it running and rebind it at complete.

## send (source to target)

1. Check source and target quota: Claude `7d:N%`, Codex `weekly N% left`. If the target has none left, stay at `prepared`, report, and start nothing. If the source cannot finish `complete` or rollback, continue only after a recovery prepare the user approved.
2. Create and register one fresh held conversation per selected role using the [fresh destination procedure](../../docs/guides/operations.md#prepare-fresh-handoff-destinations). Reuse a destination ID only to retry this exact handoff.
3. Start each fresh destination with its current checkpoint, exact handoff ID and held instruction. The held instruction forbids work and `ck session start` but allows `ck msg inbox --include-body` on an App Coordinator wake, because activation arrives as a stored message. On Claude, confirm only the exact "Loading development channels" prompt with option 1 highlighted, the role channel listed and no draft text. Report a directory-trust prompt to the user.
4. Start the destination App Coordinator last with "run `game-handoff complete` for the scope". Run `ck handoff state ID sent`.

## complete (target)

Verify every target role’s exact identity and acceptance using the [handoff procedure](../../docs/guides/operations.md#verify-and-complete-a-handoff). Obtain that acceptance before selecting the target harness.

1. Follow the generic selection and activation procedure. If App Coordinator transfers, its source selects after target acceptance, and its target registers after selection. Send the activation checklist through the durable store. Each target checks `main` against `origin/main`, verifies relevant kit tags and candidates, and re-prompts recorded unanswered questions as in [game-sessions](../game-sessions/SKILL.md#resume-existing-sessions).
2. Start or rebind selected runners with `npm start -- --role G/tech` under each target Tech operator at its authorized boundary. Verify one lock holder, a supported coordinator CLI and the next genuine :30 review.
3. Follow the [source closeout procedure](../../docs/guides/operations.md#verify-and-complete-a-handoff) for exit receipts and completion. Retain a compact outcome and canonical links, then remove generated transfer payloads once their consumers finish.

## Rollback (before completed)

`ck handoff state ID cancelled`, `ck harness select` back to the source, `dk G runner start --app G`, and `/exit` any started target frontend. After a recovery prepare, rollback waits until the source can act again.

Never touch another owner's pending question, the gate containers, or anything outside App Coordinator and its games and kits. Run no tests, builds or releases only to transfer ownership.
