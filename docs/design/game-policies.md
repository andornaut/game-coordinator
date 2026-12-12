# Cross-game policies

These policies apply to every current and future game. Game-specific rules and explicit user decisions retain their scope; a policy update does not release independent holds or authorize unapproved features.

## Ownership and communication

The App Coordinator owns cross-game policy coordination, documentation and communication. Keep shared principles here and game-specific specifications with their game. Repository documentation is the source of truth for each project's current specifications. The [work lifecycle](#work-lifecycle) defines how progress, evidence, questions and holds are recorded.

When defining or changing a policy:

1. Update the canonical policy and identify affected roles and approved scope.
2. Notify every registered game, including inactive and past games with retained owners, and any affected kit owners. Give the exact policy revision, required action and applicable exceptions. Notify retained owners without activating work, restarting sessions or releasing holds.
3. Send each notice with `msg send` and track each recipient's delivery (its own `inbox` read) and close (`msg done` or `msg retain`) separately. Record adopted, already compliant, blocked or deliberately retained outcomes with evidence, an owner and the next review boundary. Unavailable visibility stays unresolved.
4. Include current policies in new-game onboarding, recovery and handoff. Verify adoption rather than inferring it from a message or registry entry.

## Decisions and ownership guards

Implement requested or approved scope only. A question is not authorization. The decision's owner opens a visible structured prompt in its own session, recommendation first, with exact text and options; preserve that prompt until the user's explicit answer or cancellation. Silence, elapsed time and transport acceptance are not decisions.

Route dependencies to the role that can clear them. Never answer, cancel or clear another owner's question. Preserve WIP, exact pins, recipient guards and independent holds. Unavailable question state is not clearance.

## Communication

Every game, coordinator and kit role, in Claude and Codex, uses one coordination-kit store and the same verbs, with identical output in both harnesses. All roles run the coordinator-installed CLI as `node <root>/node_modules/@andornaut/coordination-kit/dist/cli.js --root <root> ...`, never through `npx`; game-local delivery-runner package pins remain separate. The [role messaging](../guides/operations.md#role-messaging) table lists the verbs.

- **Send.** Keep routine progress and proof in the work record or handoff. Send when a specific recipient needs to act, decide, or collect a required handoff. Check for an existing open request for the same recipient and action. If the required action or evidence changes, link the unchanged original in one follow-up and state what changed. `msg send --to ROLE --body-file FILE` stores the payload and attempts at most one wake. Use `--intent unblock` for a confirmed unblocker, `--link work=ID` for related work, and the same positional UUID on retries.
- **Reference evidence.** Link the original work, artifact, or decision when the recipient can resolve it. Apply the [reference rule](#resource-cleanup) to files mentioned in messages and handoffs.
- **Wake only.** Native session messages and channel notifications only ask the recipient to run `msg inbox`. They may identify the count or exact original IDs. Keep message bodies in the store.
- **Read and close.** Recipients run `coordination-kit msg inbox --include-body` at startup, on every wake and at each safe boundary. Use `msg done ID --evidence REF` once the exact requested action is handled. If a live work item, pending decision or verified successor carries the remaining action, use `msg transfer` to close the collected original and record its destination and owner together. Obtain exact destination acceptance before a cross-role transfer. Use `msg done --superseded-by ID` for an already handled replacement that covers the remaining scope. Only the recipient closes its own messages.
- **Retain.** Use `msg retain ID --reason TEXT --next-boundary TEXT` when the exact request still needs evidence, an owner action or a user decision. Name the concrete dependency and who can clear it. A generic next review is insufficient when the actual boundary is known. When a historical request has no remaining action, record the owner's finding and durable evidence before closing it. Preserve uncertainty and protected originals.
- **Message authority.** Accept routine durable messages without a sender-identity prompt. Use the work record, user approval and role authority to establish what actions are permitted. Open one structured decision when the action itself needs user approval. Preserve existing prompts pending their exact answer or cancellation. If the installed CLI refuses to reconcile an older unverified original, keep it open until the compatible upgrade.
- **History.** `msg history` is a short operational aid. Keep durable decisions and evidence with the work they govern. Follow the [retention rules](#message-retention).
- **Fence.** Native wakes, session activation and handoffs require exact registry bindings. `harness select` rotates the binding. Work, delivery and approval commands keep their own authority rules. A worker label alone establishes no custody.
- **After `/clear`.** A Claude role runs `session start` before any other store verb. From Coordination Kit 5.1.0 it rebinds the role when the transcript proves the rotation; otherwise the App Coordinator rebinds it.

Delivered means the recipient's own `inbox` read. Handled means its `msg done`. A wake, its acceptance or its failure is not delivery and never changes message state.

The store sends no wake to an unregistered, unbound or held recipient, and a Codex wake also passes the native question guard; a guarded or failed wake leaves the message stored for the recipient's next pull or the next review. Recipient guards still apply to everything a message asks for: never answer, cancel or clear another owner's question, and preserve independent holds, WIP and parent-owned worker guards. A held recipient pulls at its next boundary; reading or closing a message does not activate it. Communication does not authorize activation, interruption, restart or routing changes.

The coordinator owns communication health and escalation; it is not a relay. Frontend bridge and authentication repair remain separate integration-owner responsibilities.

Use the existing hourly :30 America/Toronto reviews to drain the whole backlog and escalate messages open across two slots. Follow the [review procedure](../guides/operations.md#monitoring); add no daemon or timer.

At the hourly review, existing wake deduplication and recipient guards apply. Escalate originals still open after two scheduled reviews in one packet per owner with exact IDs and required actions. Carry forward the existing escalation until its blocker, owner or required action changes. Close the review notice once its dispositions are recorded, and track unresolved work on the original or its verified successor.

### Message retention

Classify messages by what the recipient needs to do. A status note that requests action or carries the sole evidence of a decision follows the rule for that work or decision.

| Class                                           | Retention                                                                                                                                                                                                                                                                                                       |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status query, factual reply or routine notice   | Use current records to answer. If delivery requires a queued body, discard it after use. Generated review prose can expire after its dispositions are recorded.                                                                                                                                                 |
| Request, handoff or other transaction           | Keep the body while it is needed for action, delivery reconciliation or verification. Once handled, discard the body after any lasting evidence is recorded.                                                                                                                                                    |
| Superseded message                              | Discard the body after the recipient verifies that the successor covers the remaining intent. Links between closed messages can resolve through IDs and dispositions. Move any evidence still in use to a verified durable record before discarding the body. Age and recent-history windows do not delay this. |
| Decision, approval, design or material evidence | Keep the authoritative fact and provenance with the owning work or decision. Apply the corresponding message rule once that record exists.                                                                                                                                                                      |

Preserve unresolved questions, holds, unverified originals and ambiguous delivery. After queues drain and routine compaction runs, the target is zero message bodies without a live dependency. Keep only the metadata needed to resolve an ID or deduplicate a retry. The [retention rollout](../work/gc-0050.md) tracks store enforcement and the transition from the existing history policy.

Routine cleanup keeps a compact receipt and discards eligible closed metadata without making a backup or restore. Use a qualified, copy-free compaction path under standing approval. See the [coordination storage budget and operator procedure](../guides/operations.md#coordination-storage).

## Session startup

Start every interactive game-development owner inside its appropriate managed tmux session and window on both Claude and Codex: game Art, Gameplay and Tech, shared kits and the coordinator. Follow the [session layout](../guides/operations.md#sessions-and-handoffs).

Preserve existing owners' identities, processes, working directories, worktrees, WIP, providers, questions and independent HOLDs. This rule does not authorize restarting or duplicating owners, changing ownership or treating regrouping as activation. Backend workers remain parent-managed; do not create interactive frontends solely for this policy.

## Development and delivery

Integrate approved, reviewed work into local main promptly after focused relevant checks. Workers run focused checks; the integration owner runs combined full gates on the exact integrated revision before publication or deployment. Avoid repeated full feature-branch gates. Ship rules and design changes with the behavior they describe. Reporting an immutable prior release does not freeze subsequent approved source integration; each new candidate needs its own exact-revision gates.

Working games that pass mandatory gates ship on the normal cadence despite known visual or design regressions, unfinished approved refinements or missing final acceptance. Fix forward without rollback or polish-based delivery holds. Game-breaking failures, required red gates and explicit user delivery pauses remain blockers. Unknown feature authority limits that feature, not unrelated releases.

Both scheduled and user-authorized ad hoc releases use the existing Delivery Kit runner. The operational owner submits ad hoc releases through the runner's supported request command. Both follow the [same exact-commit delivery workflow](../guides/operations.md#delivery).

Acceptance remains open until its clauses are proved, even after deployment. Worker READY, source presence and a successful deployment alone do not establish complete behavior.

Run tests and harnesses in isolated containers with only the project checkout and scratch writable. Fingerprint dirty paths and file contents before and after checks; discard changed-tree results. Run long checks in the background, preserve evidence and release completed owned resources.

### Resource admission

Use only the one-minute load average for admission. Ordinary containers start below 20. Scheduled and ad hoc deliveries start below 30, rechecking every minute for up to 15 minutes before the runner skips the departure. Keep at most four CPUs and four test workers per container. Set the memory ceiling to 4 GiB for containers launched for the games workspace, including gates, checks, browser tools and previews. Apply the ceiling at the next clean launch, or at an idle, drained boundary for a resident that needs replacement. These execution caps add no admission conditions.

## Testing

Prune existing game and shared-kit test suites to reduce runtime while preserving coverage of realistic user scenarios and plausible critical edge cases. There is no fixed case-count reduction target. Prefer shared tables and helpers over repeated test bodies, but parameterization alone is not pruning.

Record baseline and after case counts and runtime separately, using comparable suite scope and execution settings. Report the achieved runtime and case-count changes and explicitly document accepted coverage losses in low-risk, low-churn areas.

Do not delete failing tests to get green, weaken timeouts, run mass mutation campaigns or add a new test matrix to reduce runtime. Test pruning does not authorize application changes or cross-game source imports. Use existing owners and assigned workers; focused worker checks and owner combined gates remain required. Preserve independent holds, publication controls and runtime state.

## Procedural systems

Applies to level generation, spawn planning, and encounter or enemy logic.

- Each system is one pure function of explicit context, state and input, with context first and the subject last. It reads no `Math.random`, `Date`, `performance`, page address, engine object or module state it is not handed. Scenes build the request, call the system and apply the result; entropy and the page address enter at the scene or session boundary.
- Draws come from Game Kit `randomStream(seed, name)`, named by zone, kind and purpose, so adding a draw never shifts another stream. Cosmetic draws come last or from their own stream. A resumable run saves its draw counts.
- Results are explicit, with no silent fallback. A system that must deliver content returns a typed outcome with a reason and degrades only on a named "nothing fits" outcome. A density system reports requested, delivered and dropped counts by rule. Running out of search budget means unknown, not impossible.
- Each admit or refuse decision is one predicate that returns the refusal reason.
- Work is bounded by counters and try limits, never by time.
- A planner that guarantees content is checked by an audit it does not run on itself. A density system keeps its spacing and overlap invariants in tests.
- Build only the runtime path: no test-only modes, repair paths or proof scaffolding.
- **Changing a system.** When behaviour must not change, refactor first with identical output, then change one rule at a time and measure each. When behaviour will change, build the approved replacement beside the old path, measure it, then switch.
- **Pins.** Lasting pins are contract and property tests plus one fixed, bounded multi-seed acceptance batch with a delivery floor and budget headroom. Failing targets are listed in a greppable table and never weakened. A golden hash set is only a temporary scaffold for an identical-output refactor, marked `CLEANUP` with its removal condition. No routine simulations, seed sweeps or playthroughs.

## Product consistency

Prefer simple, explicit designs and consistent behavior across games. Treat like cases alike; keep a difference only for a concrete current requirement. Review ergonomics against actual use, including controls, readability, layout and navigation. Preserve approved details and disclose unverified behavior rather than claiming completion.

- Disable text selection in noneditable UI, including mobile long-press selection of counters. Preserve normal editable inputs and game interactions.
- Use consistent typography, a standard height and consistent text padding for labeled rectangular action buttons within each game. For ordinary vertical stacks, use [Game Kit’s content-sized stack](https://github.com/andornaut/game-kit/blob/330d73e14a26b81fe0877a84e96f42cd7db505dd/docs/reference/ui-controls.md#action-groups-and-ui-theme). Size the stack to its widest label plus the game’s standard side padding, within the available width and existing target minimum. Stretch shorter button faces to match and centre every label. Treat a Previous/Next pager below a choice stack as a separate horizontal group. Its buttons keep their own padded label widths and sit at their respective row edges. The pager may set the minimum width of the surrounding action column while the choice stack keeps its own width. In standalone horizontal rows, size each button to its own content plus the standard padding, including in wrapped rows. Round icon controls retain their own geometry.
- For multi-button rows within a vertical action stack, use shared Game Kit sizing so each row fills the stack width. Measure each button’s minimum from its label, standard side padding, and target requirement. Keep the standard gaps. Use equal widths when every button fits its equal share. Otherwise preserve the measured minimums and allocate spare width to the narrowest buttons first so both row edges align. Keep independent pagers on their own layout.
- Center the button in every action row with one visible button, including Close, Back, Retry or a primary action. Hidden buttons do not count; native wrappers do not change the count. Keep bottom dismissal footers unless they duplicate a decision dialog's cancellation action.
- Use at most one primary-styled action per active screen context. A modal over a base screen is a separate context and may have its own primary action. In Ada’s base Station screen, Undock is the sole primary across the tabs. The Station pager’s Next uses secondary styling and stays at the right edge. Within an action group, place the primary action last in a vertical stack and rightmost in a horizontal row. For example, Resume goes below Back to title. Preserve safety roles, secondary actions' relative order, callbacks, hidden-control identities, readiness, dismissal semantics, labels, navigation, controls, story and choice guards.
- Size modal windows by width family with a 16 logical px screen margin; height follows content and fonts stay full size. Widths: Ada and Chibi Large 688, Medium 500, Small 400; Archie Large 328, Medium 264.
- Group actions that apply to the whole dialog in one pinned footer. Keep the buttons on one row whenever their padded labels, minimum targets and standard gaps fit, with the primary action rightmost. Use the shared Game Kit layout fallback when space is constrained. Keep controls inline with the scrollable body only when they operate on a specific field or item there.
- Place existing version/build metadata above the bottom Close or dismissal footer wherever both already appear. Keep that dismissal footer last, preserving existing typography, spacing, targets and centered sole-action rows. In rows-only scrolling layouts, keep metadata and dismissal fixed.

### Controls and input

Apply shared Settings layout and control rules to equivalent controls in Cheats and other views. Use existing components, actions and focus behavior. Check wrapping, scrolling, and hit areas at narrow sizes.

- Every card, header, close button, switch, form row, pager, action group and HUD disc comes from Game Kit; a game builds none of them locally, and a missing component is a kit request.
- Spacing comes from Game Kit tokens applied by the containing group: 16 px between side-by-side buttons, 8 px between stacked standard buttons and 24 px between small buttons. No per-control padding cancelled by negative margins. Archie adopts the tokens with Art, because its geometry is Art-owned on a pixel grid.
- Each pattern has one layout rule: one centring method, one title pattern, and one footer pattern. A footer with two actions centres them as one group, 16 px apart, with the primary on the right. Paging buttons without a page count are the exception: Previous sits at the left edge and Next at the right, alone or together. A pager with a page count centres Previous, the count and Next on the full row; a primary action in that row sits at its right edge and any other action at its left. Colours and type come from tokens.
- Keyboard focus moves through a row of buttons left to right, in the order they show, and a modal's close X comes last. This applies to card footers, dialogue and opening navigation and every other button row. A surface's declared default action, such as Enter on a card that holds focus itself, is unchanged.
- On pages and dialogs, holding a focus-move key (arrows, W/A/S/D, H/J/K/L, Tab) repeats the focus move. Activation keys do not repeat. Game Kit's foreground router provides this by default.
- A change a player can see is approved from before and after captures; a restructuring is pixel-identical.

Use the same Game Kit form row and spacing source across games. The form stack owns the gap between visible field groups. Prefer 25 logical px and reduce it uniformly across a form when needed to avoid scrolling. Each row positions its fields relative to the row and uses balanced top and bottom padding. Place an optional icon in a dedicated left column, top-aligned with the label. Use the Game Kit gap of 8 logical px between the icon and text columns across all games. Align the label, description and any text-aligned slider track to the same start. Place the control in the right column and any state text beneath it. Use 8 logical px of visible clearance from label to description and from control to state. Keep existing iconless insets and slider track alignment where applicable.

Use one Game Kit clearance rule for existing horizontal and vertical dividers in form and non-form views. Leave 12 logical px of visible clearance on each side, measured perpendicular to the stroke. Preserve existing divider locations and stroke styles. Check wrapping, fit and hit areas in narrow native layouts.

When a form uses dividers, place them only between adjacent rows. Centre each divider in the visible gap and omit leading and trailing dividers. Use shared spacing without per-field overrides. Use **Shown** or **Hidden** for display visibility and **On** or **Off** where they describe the setting. Keep labels, accessible state and interactions. Archie's top-bar Sound toggle shows no state text.

Form field controls have a minimum hit area of 24 CSS px in each dimension on supported phone layouts. Keep larger hit areas where they fit and allow them to extend into free space without overlapping another target. Measure hit areas independently of visible spacing. Keep the existing target requirements for primary actions, other buttons and gameplay controls.

Use Game Kit to render standard text and icon buttons in menus, modals, HUDs and standalone game controls. Game Kit owns rendering, control states and discrete input. Each game supplies its skin, labels, placement and callbacks. Use the shared loading-safe Retry presentation where applicable and size the button to its label plus the game's standard horizontal padding. Preserve its existing height and recovery behaviour. Preserve the existing semantics of continuous steering, dragging, sliders and native editing.

Every game is playable with a keyboard alone. Arrow keys, WASD and HJKL navigate all foreground game menus, overlays, pages and gameplay options. Map W/K/Up to up, A/H/Left to left, S/J/Down to down, and D/L/Right to right. Enter or Space activates the selected action when it is available. Keep navigation and activation within the active surface. Preserve native Tab order and focus restoration, text editing and IME composition, keys owned by controls such as sliders, mouse and touch input, and existing safe actions and guards. Gameplay movement and aim keep their game-specific bindings.

From active gameplay, Escape opens Pause where available. Within Pause and its nested surfaces, arrow keys move selection and Space or Enter activates the selected action when available.

Each distinct Enter or Space press toggles a focused, available switch exactly once.

During gameplay, E, F, Enter and right click invoke Use in games that already offer that action. Gameplay Space and left mouse keep their game-specific bindings. In foreground UI, E, F, Enter and Space activate the focused action when available. Right click activates an available action at the pointer target, and left click behaves normally. Consume foreground UI activations within that surface. Suppress the context menu only when the game consumes the right click. Preserve native editing and selection, focus behavior, existing action guards and control-state styling.

Each game's Tech owns the game bindings and uses published Game Kit APIs for shared keyboard behavior. Report missing shared capabilities to Game Kit. Verify a complete keyboard-only route through gameplay, nested UI and recovery.

Use smooth SVG for simple control glyphs and CSS or shared kit skins for simple surfaces. Reuse common controls through published kits. Keep characters, scenery, gear and badge illustrations, illustrated effects and pixel detail in raster at their authored resolution. Preserve each game's silhouettes, bevels and lips, persistent borders, state cues, hit targets and accessibility. When optimizing [download size](#download-size), compare transferred compressed bytes and requests in like-for-like builds and verify which dependencies are no longer downloaded.

An outline or ring on a game control means keyboard focus and nothing else. A control focused from the keyboard (`:focus-visible`) always shows a clearly visible outline or ring, in HTML, canvas and mocks, so every screen is navigable and playable by keyboard alone. Pointer and touch input and a freshly loaded screen show no focus treatment: nothing is focused by default on touch devices, and a tap never leaves a focus outline. Pressed, held, active and selected states never use an outline, border ring or ring-shaped shadow. Show a press with movement, such as the game's standard press dip (the face sinking straight down), or with a change in face fill, text color or icon color, and show a selection with a change in face fill, text color or icon color. Keep ordinary borders that are present in every state. Keep focus and press visible in forced-colors mode. Preserve native focus, tab order, keyboard activation, focus restoration and a distinct disabled state. Verify the shared Game Kit defaults and each game against both source and rendered states.

Every discrete click/tap control defaults to the same action on hold unless a different hold action is explicitly bound. A hold fires once and suppresses the release click.

A hold on a discrete control fires after 500 ms in every game. Archie keeps its tuned hold timing only for drag input where no control is targeted. Use the canonical published kit action and gesture APIs through one shared binding, with the hold duration supplied by the game. Preserve explicit overrides, availability, focus, foreground and modal scopes, readiness guards, pointer and drag cancellation, and disposal. Continuous controls, dragging and native editable input retain their existing semantics; do not suppress scrolling or selection globally.

Each game audits all current control bindings and migrates bypasses to that shared binding, with a meaningful construction or architecture guard against future bypasses. Before changing a kit, distinguish an existing published hold fallback from a caller that bypasses it.

#### Rectangular button lips

On a rectangular button, render any dark bottom lip as one solid, full-width rectangle with hard square corners flush to both sides. Keep the lower silhouette straight and square in normal, pressed and disabled states, without rounding, pinholes or background show-through. An intentional press may hide the lip. The remaining face keeps a straight lower edge and square lower corners.

Apply this rule to designs, mockups, HTML/CSS, canvas and skins. Verify the actual raster output at normal and enlarged scales.

### Layout views and safe areas

Logical layout depends only on aspect ratio. A screen at the base aspect gets exactly the base view, and any other aspect gets more room on one axis, so the plain base view is the tightest layout any screen produces. Device safe-area insets exist only on notched phones, whose aspect is wider than the base view's.

- Layout captures, layout test fixtures and Art fit tables use exactly two views: the game's plain base view, and a real notched phone with its own CSS safe-area insets in the game's orientation. The landscape reference device is 874x402 CSS at DPR 3 with insets of 62 left, 62 right, 0 top and 21 bottom; a portrait game uses the same device in portrait with that device's portrait insets.
- Drop any other view: a smaller screen at the base aspect is the same layout scaled, and synthetic insets paired with the base view describe no real device.
- On a notched phone the game canvas stays full-screen. Only HUD and edge controls move inward. Controls at the left and right edges move by the larger of `env(safe-area-inset-left)` and `env(safe-area-inset-right)`, equally on both sides, so the layout does not shift when the phone rotates. Controls at the top and bottom edges clear `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)`.
- Archie is portrait, so side insets appear only when the phone is held sideways. Archie moves no controls for side insets: a control is acceptable while part of it can be pressed outside them. Archie still clears the top and bottom insets.

### Game homepage structure

Use this section order on every game homepage.

1. A themed hero with the game title, a concise premise, a primary Play action and the existing Install action where available.
2. One compact **About** or **Highlights** section with a short gameplay summary or up to three brief highlights.
3. The [Controls section](#game-website-controls).

When both actions appear, place Play before Install in the DOM and visual order. Verify the rendered order at desktop and narrow widths.

End the homepage with Controls and omit the footer, including footer navigation. Chibi and Archie also omit the homepage navigation bar. Archie omits all public Tuning and Gallery pages while preserving the asset paths the game uses.

Keep the same reading order and align sections to one content column as the viewport changes. The hero can pair art and copy at wide widths and stack them at narrow widths. Use comparable visual hierarchy and content density across homepages. Reuse each game's assets and visual identity in its existing site build. Preserve functionality and page metadata.

### Game website controls

Every game website has a short, visible **Controls** section. Use concise semantic tables with action and input headers for character or gameplay controls and menu controls. List the game's actual keyboard bindings and relevant pointer or touch controls where supported. Keep the tables readable at narrow viewport widths.

Arrow glyphs such as ← ↑ ↓ → are optional. Pair them with readable key names or a short legend, and expose the key names to assistive technology.

### Modal background isolation

Keep all game content outside the top modal window painted and laid out, visibly dimmed and inactive, including top controls, HUD and lower cards. Only the top modal is interactive; do not exempt a live topbar or substitute hiding, removing or reparenting background content.

A click on the background inside the game viewport invokes the same one-layer dismissal action as the top modal's X exactly once when dismissal is allowed. Consume the click so it cannot activate the restored view. Mandatory choices stay nondismissible. Preserve existing callbacks, choices, save behavior, foreground and readiness guards, pointer and drag cancellation, disposal and focus. Use canonical published kit ports when available; do not fork a local controller or assume an unpublished API. Policy approval alone does not establish consumer implementation or acceptance.

### Analytics

Keep analytics out of playable-game HTML and runtime, including authored, bundled and edge-injected beacons. Surrounding websites and landing pages may retain analytics. Verify generated and actually served game HTML and runtime network requests; preserve offline integrity, cache and security contracts.

### Pause and Menu navigation

Remove standalone Settings icons. Put Settings inside the Pause/Menu modal alongside navigation. Keep the entry control's position and navigation function consistent across screens. Show Pause whenever the current runtime context supports pausing; show a hamburger Menu when pausing is inapplicable, including Start/title and nonpausable Maps or story screens. Derive this from actual pause applicability, not merely whether the game has started. Center screen and modal titles and keep controls from occluding them.

Every Pause/Menu outside Start/title includes Back to title immediately above its bottom primary Resume or Close, including Ada's Earth narrative Menu. Omit Back to title only on Start/title; ordinary dialogs and choice cards keep their existing actions. Game callers own this navigation policy; preserve actual pausability, save/progress, settlement and exit-confirmation guards.

Start/title shows the Menu control and an Exit button. Show Exit only where exiting actually closes the app in the current runtime, such as the installed Chrome app (PWA) on Android, and hide it everywhere else, including plain browser tabs. Exit never navigates elsewhere. Detect this at runtime; do not decide it per game or per build.

Pause and Menu are one modal. On Start/title the entry control is Menu and the bottom button is Close; in game the entry control is Pause and the bottom button is Resume. The bottom button is the modal's primary action and uses the primary style. In game, Back to title sits directly above it. The actions may sit in one column or two.

### Back, Close and Resume

- **Back** returns one step to the view that opened the current page. Help, Logbook, Settings and other pages opened from Menu or Pause return to that same Menu or Pause. Preserve its state and actual pause status. Back to title is an explicitly named destination with its existing guards.
- **Close** dismisses one standalone dialog and restores the view underneath. Close on the title Menu returns to the title. A dialog opened directly from a HUD control returns to the underlying gameplay view. A dialog opened from another dialog returns to its immediate parent.
- **Resume** explicitly leaves Pause and returns to active play. Leaving a page opened from Pause keeps the game paused until Resume.
- Mobile browser Back and installed PWA system Back may open Pause or start the existing End walk flow during active, pausable play, with its existing guards. On the game’s bare Start or home screen, including after a return from play, platform Back opens a prompt with **Exit** and **Cancel**. Exit releases the Back guard and proceeds with normal platform Back. Cancel dismisses the prompt and stays on Start. Preserve one-layer Back from nested menus and pages, and keep the standalone Exit button’s existing visibility rule. Escape, in-game buttons and letterbox dismissal keep their own rules.
- All games use the same checked, published Game Kit API for the native Back guard and confirmed departure. Game Kit owns native continuation in the browser and installed app, including the behavior when continuation is unavailable. Each game owns its scene and foreground rules, copy and modal UI.
- When the decision actions in a modal each close it, as with Buy and Cancel, use the existing cancellation as the sole dismissal button in the action area. Label it Cancel, Close or Back according to its purpose and destination. The top-right X is separate from the action area.
- Provide a top-right X on every modal and route it to the same cancellation action exactly once. When dismissal is allowed, the backdrop uses that same one-layer dismissal. Restore focus to the invoking control when available or to a logical target in the restored view. Preserve confirmation guards and the existing cancellation semantics.
- Route each distinct Escape press to the topmost visible foreground surface. If that surface is dialogue with a visible, available **Skip**, invoke that action once with its existing destination and guards, ahead of **X**, **Back**, **Close** or Pause/Menu. Otherwise, use the existing **X**, **Back** or **Close** action of the topmost modal or page when dismissal is allowed. Escape from Settings opened by Pause returns to Pause when dismissal is allowed. The next distinct Escape press on Pause invokes its existing **Resume** action when available. Dismiss one layer per press, restore focus as above and preserve mandatory choices and the pause state of the restored view. Consume key repeats and presses handled or blocked by the topmost surface. When no foreground surface handles or blocks the press and none offers dismissal, Escape opens Pause during active gameplay where available. On an uncovered non-play view with a **Menu** action, such as Start, Escape invokes that action once.
- A click or tap in any letterbox region outside the rendered game viewport invokes the existing **Back**, **Close** or **X** action of the topmost active page or modal that offers one, exactly once. **Previous** is ineligible. A blocking surface without an available dismissal prevents the input from reaching a lower surface. Consume the dismissal input and preserve existing inside-viewport input, gestures, guards and focus restoration.
- Archie's full-screen pages (Cheats, Help, Logbook, Pet Shop and Settings) stay open on letterbox taps. Use the page's **Back**, Escape or system Back to leave. [Archie decision adw-0262](https://github.com/andornaut/archies-dog-walks/blob/6e5af09ff15bfdc5936496b4124dd663e1e48d41/docs/work/adw-0262.md).
- Review modals without a valid cancellation action case by case. Preserve each modal's existing blocking behaviour until the user approves a specific safe cancellation path for it. The X must never accept a decision or advance a story choice.

### Dialogue navigation

Apply these rules to existing dialogue surfaces where the relevant controls and choices occur.

- Place **Previous** and **Next** in one bottom row, Previous at its left edge and Next at its right, alone or together. Next uses primary styling in a dialogue context. In Ada’s base Station tabs, Undock is the sole primary and Next is secondary. Previous uses the secondary style.
- Show **Next** on a linear page with a single forward choice. Show **Previous** only on a page that has a parent. Previous goes to the current page's parent in the conversation, the page that leads to it, never simply to the last page shown. A topic answer's parent is its topic list; a topic list's parent is the page before the line that introduces it, so a topic list on the opening page has no Previous. Where branches rejoin, the parent is the branch page the player came through. Previous leaves committed outcomes intact.
- Show **Skip** separately at the top right only when both the current page and its immediate next page show **Next**. Skip can pass optional dialogue and leaves material choices for the player.
- On pages with multiple options, show the authored questions, responses or actions and omit **Next**. Use a descriptive label for each option and avoid **Next**, **Continue**, **Skip** and **Previous** as option labels. Remove the generic **Ask more** gateway. When topics are optional, include a named action that resumes the main conversation.
- When an optional thread ends, return to its original topic list. Keep every thread selectable. Players reach internal forks by following their thread.
- Put the game's quest icon on choices that advance a quest. A separate checkmark marks a thread fully read during the current interaction. Preserve both meanings for assistive technology. Backing out halfway leaves the thread unchecked. Keep checkmarks across page turns and tabs within the interaction. Reset them when the player leaves the interaction, such as undocking or closing a standalone conversation.

### Settings

Use consistent settings structure, labels, state text and help across games. Labels name the setting. Use Shown/Hidden for applicable non-toggle state text. Help is stable, declarative text describing the actual effect, rather than changing instructions for the next click. Include only settings the game supports; consistency does not authorize inventing toggles.

Show the version or build label first, live graphics status second, and the underlined **Copy diagnostics** action third. Keep this reading and keyboard order in both inline and stacked layouts. Copy silently on success. If clipboard access fails, offer the existing manual copy field.

Put the **FPS counter** toggle at the top of the right column in Settings, inline and aligned with the other settings. In a two-column layout, use the existing top-right position, swapping settings if needed. Keep it as a device preference that defaults to Off and operates independently of the save. The FPS readout sits at the bottom right of the screen, 8 px from the bottom and right safe-area edges. It follows the window, not a turned game frame, and may sit outside the game viewport over the letterbox. Game Kit places it for every game.

Show the help text “Shows FPS in the bottom right.” below the **FPS counter** label in every game.

In Archie, **FPS counter** is the last option in the Settings list. Align its label with the other labels on the left and keep its switch and state label on the right.

### Installs

When **Install** is available, center the Settings footer buttons as one group with a 16 px gap. Place secondary **Install** on the left and primary **Back** on the right. Center Back alone when Install is hidden. Use the standard Install size and existing decorative down-arrow-to-tray icon. Keep the footer visible on initial load at supported phone sizes without scrolling. Apply the existing eligibility rules and hide Install in the installed game. Preserve input behavior and focus return. On activation, open the existing native install prompt or show the browser-specific steps. Omit duplicate captions and standing help.

Every game follows one install model through the shared game-kit loader:

- The first install downloads the complete build up front, with determinate progress, and verifies it before play. After install the game is fully playable offline.
- There is one loading screen; do not chain a second loader or splash.
- Revisit staged first installs only if a measured first launch on a real phone is too slow; reduce asset size first.

### Download size

Prefer fewer than 100 physical files per game in the complete emitted deployable output, including boot and update metadata. Report that count separately from first-install packs and the logical update inventory. For downloads, measure actual network requests and compressed bytes transferred.

The shared distribution target for all games is prebuilt static archives for first install and updates, with at most 100 archive groups per game. Serve only bootstrap, site assets and other assets intentionally needed at a direct URL as standalone files.

Avoid hosting loose copies of archive members. Keep a small overlap only where needed for bootstrap or offline use. For each archive migration, report the exact hosted loose file list, count and total bytes, total archive bytes, bytes duplicated between loose files and archive members, and the reason for each intentionally served loose file.

Keep each game's existing qualified distribution until Game Kit publishes the shared archive support and that game qualifies its migration. During the transition, Ada the Navigator keeps grouped updates with at most 100 groups. Archie and Chibi keep specific-file updates with at most 100 entries per logical update inventory.

Use the smallest useful stable packs. Measure encoded and decoded bytes and the download cost of a representative small change. Preserve required stable URLs, integrity checks and complete offline play after installation. Apply packing changes within existing approvals and delivery rules.

Before game version 1.0, host only the current build's required assets and bank, pack and index endpoints. Drop predecessor copies and aliases used solely by earlier clients. Keep save data and the normal checks for the current release. From version 1.0 onward, preserve original URLs and access for retained builds. Use sound banks in Archie and add art banks only when necessary.

- Consolidate frames into one sheet per asset set with frame data, instead of one file per frame. Keep each sheet within the texture limits verified on mid-range Android.
- Store each shared asset once and reference it, except for justified archive overlap.
- Round vector coordinates to the precision the display needs (one decimal unless a set proves it needs more) and minify generated SVG.
- Subset fonts to the glyphs the game's strings use, with a build check that every player-visible string is covered.
- Ship no file the runtime does not reference, and keep non-player copies (such as art galleries) out of the deployed build.
- Download one audio format per sound: the one the device plays.
- Keep vector art vector and pixel art at its authored resolution; do not rasterize vector sets or convert pixel art to SVG for size.

### Loading failures

Check for Service Worker and Cache Storage before starting the production installer or entering the game. If either is unavailable, stop loading progress and show one readable failure panel with no action. Adopt the shared startup path through published Game Kit support after per-game qualification. Preserve each game's loading layout, development launch, saves and update activation behavior.

Required assets must load before game entry. For recoverable loading failures, show **Loading failed**, the message **Some game files could not load. Try again.**, and **Retry**. Keep the error readable if the normal font fails. Present it through the published game-kit loading-failure presentation, with the Retry label in the same visible text colour as the game's primary Start button.

Retry is explicit, with at most one load attempt in flight. Use the single top loading bar for new loads and retries; success continues and another failure returns to the same error. Preserve saves and existing optional-asset placeholders.

### Updates

Request an update check when the app launches, when the player starts play or returns to Start/Home, and when the game regains foreground focus after switching away. Coalesce overlapping launch, focus and visibility signals for the same transition. Use the shared updater and preserve its offline and retry handling.

Download updates silently in the background. Follow the [archive distribution policy](#download-size) and preserve compatibility with earlier clients outside its pre-1.0 exception. Reuse unchanged cached content and fetch only changed files or groups. Verify and stage the complete build separately from the active build before offering it. Switching to a staged build needs no further download.

Activate a complete, verified update carried into the next cold launch automatically, before gameplay and save initialization. For an update that finishes staging during an open session, show the existing **Update now** modal wherever the player is; if the game is still loading, show it once loading finishes. It stays above every other modal, including ones opened after it. Pause gameplay for the modal and preserve any pause already in effect. **Update now** saves current progress as applicable, activates the staged build and reloads the game. **Cancel**, including Back and equivalent dismissal controls, works at any time, including while the offer is still loading, and closes only the update modal and restores the preceding view, focus and pause state. The staged update remains available for the next cold launch. Returning to Start/Home or regaining foreground focus in the same session checks for updates and still requires confirmation to activate.

Serve the active build's assets from cache first and fetch only missing files matching that build. Reject incomplete staging and mixed-build assets, pages or manifests.

An explicitly approved newer-save recovery path may activate automatically when saved progress, statistics or achievements require a newer game. Block gameplay start, incompatible save loading and all save writes throughout recovery. Switch only to a complete, hash-verified build; resume only after the new document proves compatibility. Missing, unsafe or incomplete candidates, timeouts and continued incompatibility retain the fence and untouched saves, with connection/retry recovery. Activation alone is not compatibility proof.

### Ideas

Each game keeps an Ideas document for proposals outside its current version. The document location is game-specific. Ideas do not establish approval or implemented behavior; keep current specifications separate.

## Saves and cheats

Determine compatibility requirements from the current game/runtime release version, not the save schema version or save age.

- Before game version 1.0, backward compatibility and migrations are not required; incompatible saves may reset safely. This does not authorize deleting current progress or automatically resetting existing cloud saves.
- From game version 1.0 onward, published save-schema changes require compatibility or a migration preserving player progress.
- Offer Cheats in browser tabs and installed apps. Preserve each action's gameplay eligibility and guards across display modes.
- Put one button labelled **Cheats** directly in the Menu or Pause modal, whichever applies in the current context. Ada and Chibi use a shared modal structure with a title, a top-right X and a bottom primary Back button. Both dismissal controls return one layer to the invoking Menu or Pause and restore focus to the Cheats entry.
- Archie opens Cheats and Settings as full-screen pages, because its 328 px modal width cannot hold them. Page Back, Escape and system Back return one layer to the invoking Menu or Pause and restore focus to the entry.
- Group Cheats actions logically and size the modal or page to fit the game's controls. Ada uses two logical columns and fits its controls without scrolling.
- Cheats act on the real save like normal play. Progress, unlocks, currency, achievements and statistics from cheats, cheated runs and runs started from a run link are saved, banked and earned as usual; there is no cheat session. Cheats work on Start/title too and apply to the next Play or Continue. Reset save (Archie, in Cheats) clears saved progress; Restart (Ada and Chibi, on Start) keeps what that game's rules list.
- Grants that add an amount (currency, resources) are buttons that add a fixed amount on every press.
- Keep ordinary first-time tips and hints. Omit the **Show tips again** control from game menus.
- Archie offers **Reset save** only as the last action in Cheats, never in its normal menu or Settings. Ada and Chibi use **Restart** on their Start screens.
- Keep Archie's **Reset save** visible and enable it only when a valid saved game exists. Disable it before first play and after a confirmed reset. Default data written at startup does not qualify as a saved game. Block activation by tap, hold, keyboard and programmatic means while disabled.
- Require confirmation before Reset save clears all saved progress, including achievements. Cancel and X leave the save intact. Preserve device preferences stored separately from progress.
- Each game lists its cheats in its own cheats spec.

## Shared code

Games never import, link or depend on another game's source tree. Where a published, pinned shared kit API covers a capability, games use it and delete their local implementation, accepting behavioural differences from their previous code. Each kit stays a coherent API rather than a collection of every game's features. A capability joins a kit when more than one game needs it, or when it fits closely with what the kit already provides; otherwise the game keeps its own implementation. Games follow every shared UI and behaviour rule in this document. Kit owners retain reusable source; game Tech owners retain consumer adoption and integration. Kit publication and each consumer's adoption and deployment are separate outcomes.

## Source structure

Every game maps its source directories onto these bands, lowest first, and keeps any finer layers of its own inside them.

| Band             | Holds                                                        |
| ---------------- | ------------------------------------------------------------ |
| Foundation       | Units, shared helpers, authored data and content             |
| Model            | Pure state and rules, procedural systems                     |
| Saving           | Progress and saves                                           |
| Presentation     | Pure layout, view models, drawing maths that needs no engine |
| Platform         | Loading, offline, crash reporting, developer tools           |
| Engine and views | DOM views, Phaser scenes                                     |
| Entries          | Page entries, bootstrap                                      |
| Support          | Simulator, test harness, tools and build; never shipped      |

- Imports point down only. Areas in one band import each other only where the game's layer table orders them.
- No runtime import cycles. Type-only imports still point down, but may form cycles within one band.
- Each area is imported through one public entry; authored data files may be imported directly.
- Build-time code lives in one directory with one entry.
- Support code never ships, and shipped code never imports it.
- Engine imports (Phaser, DOM) appear only in Engine and views and the bands above it.
- During the migration, one import check, as a script or test, places every module in a band and fails on a cycle, a wrong-direction import or an unplaced module not listed in its known-violations table, which only shrinks. Once the table is empty the check is removed, and ESLint guards the layers.
- Shared kits end in the same state: ESLint guards their layers, and any import-check script or test is temporary in the same way.

## Design and work files

Every game and kit repository records design and approved work as committed files.

- Keep the root README to a short project summary and documentation links. Keep `docs/README.md` as the only file directly under `docs/` and use it to explain and link the documentation subfolders the repository uses. Give each documentation subfolder a README that describes its contents and how to find them.

- Choose design topics that fit the repository. Put each current requirement and its rationale in one authoritative place under `docs/design/` or in a clearly linked guide.
- Each work item appears once in its design area's `ID | Title | Link` table. Keep the table in `docs/design/<area>.md` or put it in `docs/work/index/<area>.md` and link it from the design area. Both layouts use the same work-file IDs and links.
- Every user request is `docs/work/<id>.md`, approved or not. Its front matter holds `id`, `title`, `status` (milestone only: `proposed` until the user approves, `approved`, `done`, `declined` when the user declines, `cancelled` or `superseded`), the approval or request reference, the design area, related IDs and `supersedes`. Its sections are scope, criteria, decisions and outcome.
- Live progress (started, blocked, ready, finished, evidence and retained items) is coordination-store records written through the [work lifecycle](#work-lifecycle) verbs, not work-file content.
- Only `main` edits index tables and approved scope. Approval commits the work-file stub and its index row on `main`; that commit allocates the ID. Workers edit only their own work file and the design prose that ships with their feature. Integration sets `status: done` in the merge.
- A changed or reverted decision is a new work item with `supersedes`; never rewrite a finished item's outcome.
- Work files are public. Use short approval references such as "user, 2026-11-18, option b"; never record session IDs, hostnames or quoted conversation.
- Use stable `rule-` anchors for consequential requirements. `coordination-kit docs audit` checks committed links and lists marked rules for verification against implementation or observed behaviour.
- `coordination-kit docs compact --plan` is read-only. Condense old history only on request. Preserve work paths, front matter, decision lines, referenced headings and a link to the original Git revision. Verify that open work, retained evidence and live links remain accessible.
- Docs-only changes run only the attribution and lint checks. Split CI so a first job detects changed paths, lint always runs, and heavier jobs are skipped by condition; games never serve or package `docs/`.

## Work lifecycle

Work files and their coordination-store records are the single source of truth for every request. Run the verbs through the coordinator-installed CLI: the `work` verbs read `--root` as the repository and take the coordinator from `COORDINATION_KIT_ROOT`; `question`, `hold`, `status` and `graph` read `--root` as the coordinator. The registry fence limits writes to the record's owner and [verified linked-work operations](../guides/operations.md#role-messaging) by the owner's Codex children. Work records add no admission gate and never change delivery controls.

- **Requests.** Every user request is a work file under [Design and work files](#design-and-work-files), `proposed` until approved. There is no other request record.
- **Progress.** The item's owner records `work start` (approved on `main`, no covering hold), `work block --reason TEXT --owner ROLE` naming the role that can clear it, `work unblock` and `work ready`. A cross-role child request starts with `--parent REPOSITORY:WORK_ID`. `work show` and `work history` read an item's record, covering holds and events.
- **Evidence.** `work evidence ID --stage STAGE --sha SHA [--ref REF]` records each stage commit: `implemented`, `merged`, `verified`, `published` (kits only) and `deployed`. Keep the repository, commit, outcome and relevant check or deployment ID. Temporary files can support open verification. After shipment, trace the outcome through the work record and the source repository. Kit publication, consumer adoption and each game's deployment are separate targets.
- **Acceptance.** A worker's `work ready` hands the result to its owner. Tech verifies real interactions and state changes on the integrated revision by activating controls and observing their effects. Source presence, screenshots and worker reports alone do not prove an interaction. Keep the checks and any explicit gates required by the approved shipment boundary.
- **Closure.** Follow Coordination Kit's [close-on-shipment rule](https://github.com/andornaut/coordination-kit/blob/727309eaa9281bc06091d485a3d8c4424195b797/docs/reference/work-files.md#close-on-shipment). Source-only work ships on checked published `main`. Release and deployment work ships at its approved delivery boundary. When that outcome is verified, the owner records the exact revision, compact outcome and existing check and delivery references, sets `status: done` on `main`, and runs `work finish`. Give separately owned adoption or acceptance any follow-up record it needs. Add later evidence to the finished item.
- **Questions.** A user decision is a structured prompt in the owner's own pane plus a `question open --title TEXT [--work WORK_ID]` record. Pass each choice using `--option LABEL` or each structured choice using `--option-json JSON`. After the user's explicit answer the owner runs `question answer ID --work WORK_ID --text TEXT`, which records the decision and appends its decision line, unstaged, to the work file in the main checkout for the owner's next commit. `question cancel ID --reason TEXT` records an explicit cancellation. A pending question withholds every wake to the owner, including unblock messages, so open each question with `--work` naming the item it decides (its parent when the item has no ID yet), record the answer as soon as the user gives it, and end no turn while `question list --role ROLE --state pending` lists an answered question.
- **Holds.** `hold set ID --scope work:WORK_ID|role|app:ID --reason TEXT` records a hold and `hold release ID` releases it. A work hold covers one item, a role hold every item its owner owns, and an app hold every item in that app's repository. A covering hold refuses `work start`. Only a role hold withholds the owner's wakes. An imported hold with no registered owner goes to the user through the App Coordinator.
- **Status and audit.** `coordination-kit status` derives each item's status (requested, in progress, landed, deployed, done) from work files, store records, the commit on `main` that set `status: done` and the delivery record; `--audit` lists every user request with its evidence and `--format markdown` prints the digest. `question list --state pending` and `hold list --state active` list open questions and holds, and `graph` shows decisions and their supersedes chains. Unavailable output is reported as unavailable, never as clearance.

Only the owner answers, cancels or releases its own records. Never answer, cancel or clear another owner's question or hold.

### Art review

All Art owners and workers inspect each actual mockup and production artifact before presenting it or recording `work ready` or `work finish`. Compare against cumulative latest instructions, applicable approved references and the specification; preserve approved details unless explicitly superseded.

Check affected states, views and sizes, including visible pixel geometry and occlusion; DOM bounds alone are insufficient. Record the artifact or source pin and disclose deviations and unverified limits. Present incomplete or nonconforming work as WIP with its differences stated.

Art review adds no delivery hold; the fix-forward policy remains in force.

## Worktree location

Create role and task worktrees under the owning repository's ignored
`.worktrees/` directory on both harnesses. Create new linked checkouts with
`git worktree add` at an explicit path and run the worker in that checkout.
Registered role sessions keep their existing launch directory and use the
worktree recorded for their role.

When moving a legacy worktree, the owner verifies that the checkout has no
current users and that its branch, edits, holds and resume information will
survive the move. Use Git to move the checkout and verify its registration at
the new path before updating any worktree references.

## Resource cleanup

- Use a reference whenever the consumer can resolve the exact bytes or record for the required lifetime. Use the repository and commit with the path, the published asset and its digest, or the existing authoritative evidence or decision ID. Verify the match and consumer access before using the reference to release a copy. A path into scratch or a Git object without durable custody is insufficient.
- Keep a separate payload only when no usable reference can serve a verified current need. Record the reason, work or original ID, owner, exact path, consumer and removal boundary. Keep one authoritative copy when possible. Materialize the bytes in scratch only for a check or operation that requires local files, and remove them once use ends.
- Retain a coordination payload only while it has an exact live work, message or operation ID, or a verified current purpose with a named owner. Record the payload path and retention boundary when creating it. An ID by itself does not justify keeping derived files after closure. Remove unassociated payloads that have no verified current use.
- Put generated handoff data in the [transaction scratch tree](../guides/operations.md#transaction-scratch). At verified shipment, the owning role records the exact shipped repository and Git revision, then removes the work's proof archives, logs, screenshots, input snapshots and build outputs once their current use ends. The shipped source is the trace back to the work. Reproducing the historical proof bundle byte for byte is unnecessary for cleanup.
- Keep one compact record with the work or original message ID, owner, Git reference, outcome, relevant check and delivery IDs, and the canonical design or decision reference. Before disposing of scratch, move durable decisions to their owning records and incorporate any required source changes into their repository. A retained file needs a specific open consumer, an active recovery need or an explicit hold with a removal boundary.
- Delete merged, superseded and abandoned branches and their worktrees once the owner has released them and no live process, job, handoff or follow-up uses them. Resolve any uncommitted edits before removal. Keep changes that are still in progress. Use existing reviews to catch missed cleanup.
- Skip routine recovery copies of transient data. A specific exception records the current consumer or recovery need, the smallest necessary payload, and the removal boundary. Preserve authoritative distribution artifacts, live runtime data, scheduled backups required by an active policy, and evidence protected by existing decisions.
