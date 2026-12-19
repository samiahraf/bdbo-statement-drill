# BdBO Statement Drill

Live at [samiahrafnirob.com/bdbo](https://samiahrafnirob.com/bdbo/).

I made this to practise for the Bangladesh Biology Olympiad (BdBO) in the
format the exam actually uses. It is aimed at Secondary students
(Class 9–10 / SSC). Each item gives you a stem and four statements, and
you mark every statement True or False. Scoring is 5/3/1/0, and there is
no negative marking.

Most quiz apps train a different skill: pick one answer out of four, and
be careful about guessing because a wrong answer costs you. BdBO regional
and first national rounds do not work like that. You get a stem with four
statements, usually about 30 items in about an hour, and each item scores
5 points if all four judgements are right, 3 for three, 1 for two, and 0
for one or none. Nothing is deducted for a wrong or unattempted
statement, so guessing costs nothing and you should answer every
statement. The app says this on the home screen too, because it changes
how you should play.

The format details come from the IBO country page for BdBO,
https://www.ibo-info.org/en/countries/nbo/bd-bangladesh-biology-olympiad-bdbo-89.html
and a BdBO beginner's guide,
https://www.tbsnews.net/features/pursuit/beginners-guide-bangladesh-biology-olympiad-671718

## What is in v1

There are two ways to practise. Chapter drill gives you short sets by
topic: cell structure, photosynthesis and respiration, human body,
genetics, ecology, and microbes and health. The timed mock is 30 items
in 60 minutes with the same 5/3/1/0 scoring.

After every set you get a statement-level review, so you can see exactly
which statements you misjudged, what the correct judgement was, and a
one-line explanation for each. If a chapter did not get full marks, the
app lists it at the end so you know what to re-drill first.

The bank has 36 original seed items, written for this project rather
than copied from past papers. Each one has a chapter tag and an
explanation for every statement. The statements are shuffled every
time a set is served, and the bank is balanced so that no position is
usually True. Guessing the same pattern every time will only get you
near-chance scores, which is how it should be: the drill is meant to
train judgement, not pattern-spotting. Your best mock score is kept
on your device only. There are no accounts.

## Run it

No build step and no dependencies. Serve the folder over HTTP (the app
fetches its question bank, so opening the file directly will not load it):

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

## Test it

```sh
node --test tests/app.test.mjs
node scripts/validate-bank.mjs
```

## Known limits

The 36 seed items still need a teacher/peer review pass before anyone
treats them as exam-grade. I would rather say that plainly than pretend
the bank has been checked when it has not.

There is no single-answer MCQ mode, no negative marking, no accounts or
leaderboards, and no short-answer or practical modes. That is deliberate:
none of those is the BdBO written format this trains for.

Items are in English for now. Bangla UI/statement support is a possible
next step.
