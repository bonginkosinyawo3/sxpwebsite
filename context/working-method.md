# How we work with Claude

Sections 1 to 6 come from the video in `context/references.md`. Sections 7 and 8 were learned from working with the owner (2 to 7 Dec 2026).

1. **Two kinds of instructions.** Use a step-by-step procedure when there is a set way to do something (e.g. new enquiry → log student → match subject and grade → send the right email). Use a goal when only the outcome is known.
2. **Context files.** `CLAUDE.md` is a slim index; each topic has its own file; each fact lives in one place.
3. **Plan first.** Agree the plan for anything with 3+ steps before building. Build one page at a time.
4. **7-part goal prompt** for each big piece of work:
   1. What we want and why (real numbers)
   2. The quality bar, described vividly, with reference sites
   3. Tools: the ones we have, plus permission to find better ones
   4. Creative freedom to change the plan
   5. Check the work three times
   6. Delivery: where the result goes and what comes back
   7. The goal restated, then work autonomously until done
   The owner can ramble loosely; Claude organises it into these seven parts for approval.
5. **Skills.** Once a repeated job works, save it as a skill. Candidates: "add a new subject page", "check a page before it goes live", "transcribe a video".
6. **Iterate.** Basic version first, then feedback rounds:
   - What's working? What isn't?
   - What could be better? What don't you like?
   - What's missing?
   - How would a learner or parent actually use this?
   - What end result do we really want?

## 7. How the owner gives feedback, and how to respond
- **The usual message is a cropped screenshot with one line.** The screenshot shows the element; the line says the change. Change that element. Apply it to every matching place when the owner says "overall", "throughout" or "do the same in other places".
- **Small steps.** "A bit", "just a bit" and "a tiny bit" each mean one small notch. Do not overshoot. If the owner says it looks worse, go back and try a smaller step or the other direction.
- **One alternative, built.** "Find a better way and let's see if it's acceptable" means: choose one option, build it, show it. Do not offer a menu.
- **Give an opinion when asked.** "Let me know if that is a good choice" gets a clear yes or no with the trade-off, after the change is made.
- **Feasibility questions** (payments, the learning platform) are answered from current official sources and filed in `plan/tech-stack.md`.
- **Read for intent.** Messages are typed fast, often on a phone. Never comment on typos.
- **Every round ends the same way:** build, check on desktop and phone, commit, push, publish the mock, then reply.
- **Replies are short and plain:** the link first, what changed in everyday words, what still needs the owner. No code talk.

The owner's vocabulary:
| Word | Meaning |
|---|---|
| soften | lower the contrast, opacity or saturation |
| flatten | less shadow depth; a smaller difference between gradient stops |
| smoothen | closer gradient stops, gentler transitions |
| whiten, grey out | move toward pure white, or toward a lighter grey |
| square up | reduce the corner radius a little |
| remove this | delete it; do not replace it |
| polished, posh, cute, beautiful | a cleaner drawn icon, consistent strokes, tidy alignment |
| clean, etiquette | even spacing, nothing touching edges, fewer elements |
| immersive | hide the navigation and give the content the space |
| overpowering | too saturated or too much shadow |
| looks like AI | a generic template pattern; replace it with something plain and human |
| blurb, box | a card or panel |

## 8. Keeping preferences current
- A new preference is written into the right file in the same turn it appears: wording in `context/tone-of-voice.md`, look and feel in `context/design-style.md`, colour and type values in `context/brand.md`, working habits here.
- "Remove this from your memory" means add the pattern to **Do not use** in `context/design-style.md`.
- A decision the owner reverses replaces the old line; it is not added beside it.
- Wording or design that Claude proposed and the owner has not yet commented on is marked as such, not as confirmed.
