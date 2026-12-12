# App Coordinator

[![Source checks](https://github.com/andornaut/game-coordinator/actions/workflows/source.yml/badge.svg)](https://github.com/andornaut/game-coordinator/actions/workflows/source.yml)

App Coordinator manages shared policy, roles and delivery across applications.
For one app, use Coordination Kit for collaboration, Delivery Kit for delivery
lanes, or both together. This repository manages Ada the Navigator, Archie,
Chibi and four shared kits. The checkout and operational role key are
`game-coordinator`.

- [Choose a setup](docs/design/architecture.md#choose-a-setup) for one app or a shared workspace.
- [Set up one app](docs/guides/single-app.md) with either kit or both.
- [Documentation index](docs/README.md)
- <a id="projects"></a>[Projects](docs/design/architecture.md#projects), <a id="roles"></a>[role catalog](docs/reference/roles.md) and [architecture](docs/design/architecture.md)
- [Workspace setup](docs/guides/setup.md), <a id="delivery"></a>[delivery](docs/guides/operations.md#delivery) and <a id="delivery-control"></a>[delivery controls](docs/guides/operations.md#delivery-control)
- <a id="role-messaging"></a>[Role messaging](docs/guides/operations.md#role-messaging) and <a id="monitoring"></a>[scheduled review procedure](docs/guides/operations.md#monitoring)
- Bring the workspace up with `npm start` ([start the workspace](docs/guides/operations.md#start-the-workspace)). A harness change goes through the game-handoff skill.
- <a id="sessions-and-handoffs"></a>[Sessions and handoffs](docs/guides/operations.md#sessions-and-handoffs) and <a id="inspect-and-resume"></a>[inspect and resume](docs/guides/operations.md#inspect-and-resume)
- [Cross-game policies](docs/design/game-policies.md), <a id="conventions"></a>[conventions](docs/guides/operations.md#conventions) and <a id="task-branch-cleanup"></a>[task branch cleanup](docs/guides/operations.md#task-branch-cleanup)
- <a id="this-repository"></a>[Repository layout](docs/guides/operations.md#this-repository) and <a id="source-checks"></a>[source checks](docs/guides/operations.md#source-checks)
