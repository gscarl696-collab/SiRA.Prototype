# SiRA

**Smart Interdependency & Risk Analysis**, a project delivery management system. See who is waiting, and fix it today.

- **S, Smart:** supports better project management decisions.
- **I, Interdependency:** tracks task relationships, responsibilities and handovers.
- **R, Risk:** identifies potential delays and their impact.
- **A, Analysis:** evaluates project health and recommends interventions.

In a creative studio, work gets stuck between people: one late logo, and three others sit waiting. SiRA is a working prototype that shows a project manager who is holding things up, what it will break, and the smallest change that still saves the delivery date.

Entry for the Kabel.my challenge "Intelligent Project Management & Delivery".

## Open it

Double-click `index.html`. There is nothing to install and nothing to build.

Press **Show me how** for a two-minute tutorial where you do the clicking. You can start it again from **Help**.

## What it does

| The question | Where to look |
| --- | --- |
| Who do I follow up with today? | **Today**, "Your list". The most important one is on top, with the reason. |
| Who promised what, and who is waiting? | **Team**, or click any card |
| Which project needs me? | **Today**, "Projects" |
| What does one missed handover break? | **Fix this**, step 1 |
| What can still save the date? | **Fix this**, step 2. It tries every combination of up to three fixes. |
| How do we agree a new date? | **Fix this**, step 3. Nothing changes until the people involved say yes. |
| Was the work really delivered? | **Board**, "Handed over". It is done only when the receiver says it works. |
| What does a teammate see? | **See as**, at the top |

## How it decides

- **Will it be late?** Every piece of work starts when its inputs have arrived and the person is free. SiRA walks that chain forward in working days, skipping weekends and public holidays.
- **Who comes first?** Score = who is affected × how soon × warning signs. A waiting teammate counts 1, and a client whose date is at risk counts 3.
- **Which fix?** The one that loses the fewest days. If two are equal, the one that disturbs people the least. Asking the client for more time is the last resort.

## Files

```
index.html
css/
  base.css          colours, type, buttons, labels
  shell.css         top bar, side panel, dialogs, toasts
  views.css         one block per screen
  tour.css          tutorial
js/
  core/             the rules, with no screen code
    calendar.js     working days and holidays
    sample-data.js  the example studio: people, projects, cards
    engine.js       dates, scores and fixes
    actions.js      everything a person can do
    todo.js         builds "Your list"
    words.js        every plain-language sentence
    messages.js     message drafts and the chat reader
  views/            one file per screen
    today.js  board.js  timeline.js  team.js
    fix.js  my-work.js  card-panel.js  dialogs.js
  store.js          state, saving, undo
  ui.js             shared pieces and the top bar
  tour.js           the tutorial steps
  app.js            puts it together
tests/              checks for the rules
```

To change the example, edit `js/core/sample-data.js`. To change the tutorial, edit `STEPS` at the top of `js/tour.js`.

## Tests

Needs Node 20 or newer, with nothing to install.

```
npm test
```

## Good to know

- Studio Arunika, its people and its clients are made up.
- Everything stays in your browser. There is no server and no account.
- The chat reader looks for simple words such as "stuck" or "Friday". It is not AI.
- Messages are written for you, but not sent. You copy them into your own chat.
- With the demo team on, teammates reply and work by themselves when you press **Next day**. Switch it off in **Help** to do everything by hand.
