---
name: game-handoff
description: Move selected game and kit roles between Claude and Codex. Prepare parks the source, send starts fresh held destination conversations, and complete transfers authority and closes the source. Use game-sessions for same-harness recovery.
---

# Game handoff

`game-handoff prepare|send|complete` for `--scope ROLE|all...`. A game moves with its Art, Gameplay and Tech. game-coordinator runs every step. Other roles get their part as a stored message (`ck msg send`) and run the verbs in their brief.

`ck` is `node <root>/node_modules/@andornaut/coordination-kit/dist/cli.js --root <root>` and `dk G` is `DELIVERY_KIT_ROOT=<root> node <game>/node_modules/@andornaut/delivery-kit/dist/cli.js`, where `<root>` is the game-coordinator checkout. Never use npx. IDs, worktrees and cwd come from `.coordination-kit/registry.json`; never duplicate an owner.

Status: `ck handoff show [--id ID]`, `dk G status --game G`.

## prepare (source)

1. `ck handoff open --scope ... --to claude|codex`.
2. `ck msg send` each in-scope role this checklist. Each role completes it, then runs `ck handoff ready`, which sets its role hold:
   - approved work integrated into `main`; unfinished work on a named branch (record name and SHA), never discarded; parent-owned workers merged and removed, or parked by branch and SHA;
   - kits: never stop mid-release (tag, assets, verification and tag CI all done, or nothing pushed); record the last tag and SHA and any candidate (SHA, archive sha256);
   - link each required input to its exact accessible revision, published digest, or evidence record. Transfer a payload only when the target cannot use a reference and has a verified current need. Record the owner and next boundary under the [coordination storage rule](../../docs/guides/operations.md#coordination-storage);
   - record consumer adoption waits and who owes what;
   - close or retain inbox items; record unanswered questions with `ck question open` and holds with `ck hold set`; preserve each pending question's exact text, options, recommendation and durable reference so the new owner can re-prompt in its new conversation;
   - release containers, workers and scratch; list operator-only leftovers with their command;
   - update `current.md`: state, branches, open work, next action.
3. Open questions do not block prepare; report prompts that hold a role. When every role is ready, deliver first: for each game whose local `main` is ahead of `origin/main`, `dk G request --game G --id ID` and wait for its COMPLETE (red goes to its Tech; a user pause stands). Then `dk G runner stop --game G` (waits for idle and drained). The review host stops last; report that reviews pause. Sessions cancel loops and crons they own.
4. `ck handoff state prepared --id ID`. Source sessions stay idle for rollback. Prepare ends here: send runs only on a new user request, never on a schedule or quota reset.

## send (source to target)

1. Check source and target quota: Claude `7d:N%`, Codex `weekly N% left`. If the target has none left, or the source cannot finish `complete` and rollback, stay at `prepared`, report, and start nothing.
2. Create and register one fresh held conversation per selected role using the [fresh destination procedure](../../docs/guides/operations.md#prepare-fresh-handoff-destinations). Reuse a destination ID only to retry this exact handoff.
3. Start each fresh destination with its current checkpoint, exact handoff ID and held instruction. On Claude, confirm only the exact "Loading development channels" prompt with option 1 highlighted, the role channel listed and no draft text. Report a directory-trust prompt to the user.
4. Start the destination game-coordinator last with "run `game-handoff complete` for the scope". Run `ck handoff state sent --id ID`.

## complete (target)

Verify every target role’s exact identity and acceptance using the [handoff procedure](../../docs/guides/operations.md#verify-and-complete-a-handoff). Obtain that acceptance before selecting the target harness.

1. The currently bound game-coordinator reads the revision and runs `ck harness select --harness TARGET --expected-revision N --role R|--app G` for the scope. If game-coordinator is transferring, its source runs the selection after collecting the target acceptance evidence. The new coordinator runs `ck session start` after selection.
2. `ck msg send` each selected peer its complete checklist, which also wakes it. Read `current.md`, run `ck session start`, and verify `main` against `origin/main` and kit tags and candidates against stored artifacts. Re-prompt recorded unanswered questions as in [game-sessions](../game-sessions/SKILL.md#resume-existing-sessions). Run `ck handoff active` for the exact handoff ID to release its hold, tell dependants who owns the work, and resume independent approved work. The new coordinator handles its own activation directly.
3. `dk G runner start --game G` for each game, with the SSH agent in its environment (`SSH_AUTH_SOCK`, or pushes fail); `status` must show one lock holder and a supported coordinator CLI. The next :30 review confirms coverage.
4. After all selected roles are active, use the [source closeout procedure](../../docs/guides/operations.md#verify-and-complete-a-handoff) to notify the outgoing coordinator, collect exit evidence and verify each source frontend ended. Run `ck handoff state completed --id ID` for each handoff after verification. Retain a compact outcome and canonical links, then remove generated transfer payloads once their consumers finish.

## Rollback (before completed)

`ck handoff state cancelled --id ID`, `ck harness select` back to the source, `dk G runner start --game G`, and `/exit` any started target frontend.

Never touch another owner's pending question, the gate containers, or anything outside game-coordinator and its games and kits. Run no tests, builds or releases only to transfer ownership.
