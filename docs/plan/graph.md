# Graph: Milestone Dependency DAG

Each node is a milestone with its own executable prompt under
[prompts/](prompts/). The [loop prompt](loop.md) walks this graph, picking the
next unblocked unfinished node from [status.md](status.md).

## Diagram

```mermaid
graph TD
    M1["M1 Extension scaffold & manifest"]
    M2["M2 Verification harness (npm test)"]
    M3["M3 Popup: name input, on/off switch, storage"]
    M4["M4 Selectors module & name matching"]
    M5["M5 Quick-create popup auto-select"]
    M6["M6 Full event page auto-select"]
    M7["M7 Robustness & live settings changes"]
    M8["M8 README"]
    M9["M9 Human smoke test on calendar.google.com"]
    M10["M10 '@time' token parser"]
    M11["M11 Add notifications without duplicates"]
    M12["M12 Trigger on title create/rename (full event page)"]

    M1 --> M2
    M2 --> M3
    M2 --> M4
    M3 --> M5
    M4 --> M5
    M4 --> M6
    M3 --> M6
    M5 --> M7
    M6 --> M7
    M7 --> M8
    M8 --> M9
    M4 --> M10
    M10 --> M11
    M11 --> M12
    M7 --> M12
    M12 --> M8

    classDef human fill:#ffe8a3,stroke:#b58900,color:#000;
    class M9 human;
```

Legend: yellow = needs a human.

## Nodes

| Node | Epic | Depends on | Prompt | Auto verification |
|------|------|------------|--------|-------------------|
| M1 | E1 | none | [prompts/M1-scaffold.md](prompts/M1-scaffold.md) | `npm run check:manifest` (or `node scripts/check-manifest.mjs`; until npm exists, a JSON parse + file-exists check) |
| M2 | E1 | M1 | [prompts/M2-verification-harness.md](prompts/M2-verification-harness.md) | `npm test` |
| M3 | E2 | M2 | [prompts/M3-popup-settings.md](prompts/M3-popup-settings.md) | `npm test` |
| M4 | E3 | M2 | [prompts/M4-selectors-matching.md](prompts/M4-selectors-matching.md) | `npm test` (unit tests for matcher) |
| M5 | E3 | M3, M4 | [prompts/M5-quick-create.md](prompts/M5-quick-create.md) | `npm test` (E2E quick-create fixture) |
| M6 | E3 | M3, M4 | [prompts/M6-full-event-page.md](prompts/M6-full-event-page.md) | `npm test` (E2E full-page fixture) |
| M7 | E3 | M5, M6 | [prompts/M7-robustness.md](prompts/M7-robustness.md) | `npm test` |
| M10 | E5 | M4 | [prompts/M10-time-token-parser.md](prompts/M10-time-token-parser.md) | `npm run test:unit` (token parser) |
| M11 | E5 | M10 | [prompts/M11-add-notifications.md](prompts/M11-add-notifications.md) | `npm test` (E2E notification fixture) |
| M12 | E5 | M7, M11 | [prompts/M12-title-trigger.md](prompts/M12-title-trigger.md) | `npm test` (E2E title create/rename) |
| M8 | E4 | M7, M12 | [prompts/M8-readme.md](prompts/M8-readme.md) | `npm test` + README checklist script |
| M9 | E4 | M8 | [prompts/M9-human-smoke-test.md](prompts/M9-human-smoke-test.md) | **Human** |

## Topological order

M1 → M2 → (M3 ∥ M4) → (M5 ∥ M6 ∥ M10) → (M7 ∥ M11) → M12 → M8 → M9

Note: M8 (README) now depends on both M7 and M12, and M9 on M8, so the README
and the human smoke test cover the "@time" notifications feature too.

Work is done locally on one machine, so parallel branches are executed one
after another in the order listed in [status.md](status.md): M1, M2, M3, M4,
M5, M6, M7, M10, M11, M12, M8, M9.
