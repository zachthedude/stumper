# Stumper

**A physics game where you write the question that fools the bots.**

Play it: **https://zachthedude.github.io/stumper/** (no sign-in, nothing to install, about ten minutes)

![Stumper's home page: Hugo the bot stands in front of the word stumper, with the rest of the class in a row below](images/home.png)

Each bot in Stumper believes one real physics misconception and follows it exactly. Hugo thinks heavier things fall faster. Wendy thinks a wider swing takes longer. Your job is to set up an experiment that catches them out. You can't trap a misconception you don't understand, so building the trap is how you learn the physics.

Made for [ConstructEd 2026](https://constructed-2026.devpost.com/): *build beyond the right answer.*

## The problem

A right answer doesn't prove understanding. A student who believes heavy things fall faster can still score well, as long as the test questions happen to agree with that belief. Physics education research has measured this gap for decades with concept tests such as the Force Concept Inventory. In Hake's survey of 6,542 students, courses taught mainly by lecture averaged a normalized gain of 0.23 on those tests. Courses built around interactive engagement averaged 0.48. ([Hake 1998](https://web.mit.edu/jrankin/www/Active_Learning/hake_active_phys.pdf))

Most practice tools check the answer and move on. Stumper checks the reason as well.

## How a level works

1. **Set up the experiment.** Change the numbers in the question (masses, heights, string lengths, speeds) with the − and + buttons, or type them. A live sketch updates as you go.
2. **Answer it yourself and say why.** Pick what really happens, then pick the reason you would give. One reason is right. The other two are common misconceptions that often still lead to the right answer.
3. **Predict each bot.** Each bot's rule is on its desk. Reading a misconception well is half of catching it.
4. **Run it.** Each bot writes out its working by hand, and gets stamped **TRAPPED** if it's wrong or **LUCKY** if its broken rule happened to land on the right answer.
5. **Watch the real physics.** An animation plays the experiment with your numbers: strobe images of falling balls, turning-effect bars on a plank, pendulums swinging at their true periods. Drag through time to look at any moment.

![Four bots on the final level, each with handwritten working and a red TRAPPED stamp](images/stamps.png)

## The six levels

| # | Level | Topic | Goal |
|---|---|---|---|
| 1 | Galileo's drop | Falling | Trap Hugo and Ari, who both think mass changes fall time |
| 2 | Tell them apart | Balance plank | Make Hugo (mass only) and Farah (distance only) give *different* wrong answers, so a wrong answer shows which mistake a student made |
| 3 | The question that hides everything | Pendulums | Find a setup that both bots get *right* for the wrong reason |
| 4 | Off the ledge | Sideways launch | Trap Fay and Stu, who think sideways speed changes how fast a ball falls |
| 5 | Where mistakes hide | Floating | Make "heavy things sink" give the right answer while "big things float" fails |
| 6 | Four rules, one plank | Balance plank | Trap four rules at once, modelled on Siegler's balance-scale studies |

The three goal types match three kinds of test question:

- **Trap:** every bot answers wrong.
- **Diagnose:** every bot is wrong *and* each gives a different answer, so any wrong answer points to one misconception. Diagnostic tests are written this way.
- **Disguise:** bots with broken rules get it right. Questions like this give a misconception full marks, which is how it can survive years of good grades.

Every solved level adds your question to a **question bank**, as a multiple-choice item with each wrong option labelled by the misconception it catches. Teachers can copy or print it.

## What makes it more than a quiz

**The reason step finds right answers given for the wrong reason.** The answer and the reason are scored separately, following the two-tier diagnostic test format (Treagust 1988). When the answer is right and the reason is wrong, Stumper says so plainly: a test would have marked it correct. The report collects these cases under their own heading.

![Result card: "Right answer, wrong reason" highlighted above an animation of a balanced plank](images/explain.png)

**A before-and-after check measures the change.** An optional 5-question check, one question per topic, can be taken before the levels and again after them with new numbers. It scores two things: the right answer, and the right answer with the right reason. Before-check answers stay hidden so the comparison is fair. Each check question is built so that the misconceptions it targets lead to a wrong answer, and `test.mjs` enforces this.

**The animations can be scrubbed.** Each explanation animation has a time slider. A student can stop at the moment one ball lands and see that the other has fallen exactly as far.

**Hints come in three steps.** After a failed run you can ask for a nudge, then a more specific pointer, then a setup that works. A stuck student, or a judge in a hurry, can always finish a level.

**A teacher link carries the report.** "Copy link for my teacher" packs a summary into the link itself: before-and-after scores, right answers with wrong reasons, misconceptions the student's answers matched, and runs and hints per level. The teacher opens a read-only report. There are no accounts and no server, and the link holds only level numbers, choices and counts.

**A class view adds the links up.** A teacher pastes every link students sent into `#/class` and sees how many students matched each misconception, the class average on both checks, and how many right answers came with a wrong reason. The misconceptions are sorted so the most common one is first.

![Class view built from three sample reports, with Hugo's "heavier things fall faster" matched by 3 of 3 students at the top](images/class.png)

## Keeping the physics honest

A misconception game that teaches a misconception by accident would be worse than none, so the rules are pinned down:

- Bots are exact rules written as code, not AI role-play. Hugo's answer is the same every time.
- Comparisons use whole-number arithmetic (cross-multiplying), so no bot is ever "wrong" because of rounding.
- Masses are given as masses (kg, g), not weights.
- The falling and launch levels say "Ignore air resistance". The pendulum question says "Times within 1% count as the same". At 15° a wider swing really is about 0.4% slower, and the explanation says so.
- A balanced plank stays still. An unbalanced one turns faster and faster until its end hits the ground.
- History is stated with care: Galileo's Pisa drop is described as a story historians doubt. The documented test is Stevin's 1586 drop in Delft ([Delft tower experiment](https://en.wikipedia.org/wiki/Delft_tower_experiment)).

`node test.mjs` brute-forces every allowed setup for every level and checks that:

- each bot rule gives the hand-worked answers;
- every level can be solved, its starting setup doesn't already solve it, and its worked example passes;
- levels are real puzzles: under 45% of valid setups win, with level 1 exempt as the tutorial;
- each level's "aha" explanation is true for **every** winning setup, so the copy can't drift from the physics;
- each topic has exactly one right reason, each level has two hints, and every before/after check question is valid and discriminating.

## What it measures

Inside the app, for each student:

- answer key accuracy, and how often the answer *and* the reason are right;
- right answers given for a wrong reason, listed one by one;
- misconceptions the student may share: cases where their own answer key matched a bot's wrong answer;
- how well they predict each misconception bot;
- before-and-after check scores.

Across a class, the class view adds these up per misconception, so a teacher can see which rule to reteach first.

A classroom pilot could compare a class that plays Stumper with one that does ordinary practice questions on the same topics, using the before-and-after check plus a published concept inventory. The main measure would be the share of students giving the right answer *for the right reason*.

## Run it locally

It's a static site with no build step and no dependencies.

```
python -m http.server 8000
```

Then open http://localhost:8000. To run the physics and level checks (Node 18 or newer):

```
node test.mjs
```

## Files

| File | What it holds |
|---|---|
| `levels.js` | Topics, bots, levels, reasons, hints and the before/after check, as pure functions |
| `scenes.js` | The canvas animations, one per topic, drawn from the student's numbers |
| `app.js` | Pages, the run sequence, stamps, question bank, report, teacher view and class view |
| `home.js` | The home page: pick a bot from the class, each with its own colour theme, and start its level |
| `faces.js` | The bot drawings, shared by the levels and the home page |
| `style.css` | The look: each page takes one bot's colours from the home page, with red used only for marking |
| `test.mjs` | The solver and physics checks |

## Accessibility and privacy

- Plays fully by keyboard. Number fields respond to arrow keys, and the − and + buttons let a student change a number without typing.
- Works at 390 px wide. Respects reduced-motion settings by showing each animation's final frame.
- Every animation has a text description, and all text, including labels inside the animations, meets WCAG AA contrast.
- Progress stays in the browser's local storage. Nothing is sent anywhere unless the student copies the teacher link and shares it. The class view reads pasted links in the teacher's browser and uploads nothing. Each link carries a random id so the class view can tell two students apart, never a name.

## Research it builds on

- Siegler, R. S. (1976). Three aspects of cognitive development. *Cognitive Psychology*, 8, 481–520. The balance-scale rules behind levels 2 and 6.
- Treagust, D. F. (1988). Development and use of diagnostic tests to evaluate students' misconceptions in science. *International Journal of Science Education*, 10(2), 159–169. The two-tier answer-and-reason format.
- Hestenes, D., Wells, M., & Swackhamer, G. (1992). Force Concept Inventory. *The Physics Teacher*, 30, 141–158.
- Hake, R. R. (1998). Interactive-engagement versus traditional methods: A six-thousand-student survey of mechanics test data for introductory physics courses. *American Journal of Physics*, 66, 64–74. [PDF](https://web.mit.edu/jrankin/www/Active_Learning/hake_active_phys.pdf)

## Credits

Built for ConstructEd 2026 with [Claude Code](https://claude.com/claude-code) as a coding assistant. Fonts: Schibsted Grotesk and Kalam, via Google Fonts.
