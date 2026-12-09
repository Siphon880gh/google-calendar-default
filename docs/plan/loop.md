# Loop Prompt: Build Google Calendar Default

Paste or follow this prompt to drive implementation through all milestones.
It keeps going on its own and stops only for the reasons listed under "Stop".

---

## Prompt

You are implementing the Chrome extension **Google Calendar Default** locally in
`/Users/wengffung/dev/web/ce/gcaldefault` on Weng's Mac, on branch `main`.
Never use cloud agents.

Read first, every pass:
- `AGENTS.md` (commit authorship rules)
- `docs/plan/graph.md` (dependency DAG)
- `docs/plan/status.md` (progress, attempt counts)
- `docs/plan/verification.md` (how verification works)
- `docs/plan/epics-milestones.md` (acceptance criteria)

### Repeat until a stop condition

1. **Pick the next node.** From `status.md`, choose the first node in table
   order whose status is `todo` or `in_progress` and whose dependencies are all
   `done`. Mark it `in_progress` in `status.md`.
2. **Read its node prompt** in `docs/plan/prompts/<node>.md`.
3. **Implement** exactly what that prompt says. Stay in MVP scope; don't add
   features. Don't bump any framework/library/dependency versions (pin new
   dev packages to current stable the first time they are added).
4. **Verify automatically** with the node's verification command (normally
   `npm test`).
   - **Pass:** commit (see Git rules), set the node to `done` in `status.md`,
     record the commit hash(es) in its Commits column, and commit the status
     update (it may go in the same commit as the implementation or a small
     follow-up commit). Go to step 1.
   - **Fail:** increment the node's Attempts in `status.md`, append a line to
     the Attempt log, diagnose, and retry (back to step 3).
   - **4 failed attempts on the same node:** set the node to `failed`, commit
     the status update, and **stop for a human** with a short report: what was
     tried, the failing output, and the suspected cause.
5. **Human-only node (M9).** When the next node is M9, set it to
   `needs_human`, commit the status update, and **stop for a human**, giving
   Weng the human checkpoint checklist from `status.md`.

### Stop conditions (only these)

- All nodes are `done`.
- The next node requires human verification (M9).
- A node's implementation has failed 4 attempts.

Otherwise keep going: "Anything else to continue? Continue if there is."
Don't pause to ask about MVP scope or polish.

### Git rules

- Small, focused commits, one per logical step, each with a clear message.
- Do not add a `Co-authored-by` trailer, or any other AI-agent co-author line,
  to commit messages. Commit as the repository author only.
- Never push and never open a pull request during this loop. Pushing to `main`
  happens only when Weng asks, at the "Finish up" step.

### Report after each pass / at stop

- Commits made (hash + message).
- Files changed with lines added/removed (`git log --numstat` or
  `git show --numstat`).
- Current `status.md` table.
- Offer to show the git diff.
- If stopped for a human: exactly what the human needs to check or decide.
