# Dress and walk

A game at `/play` for anyone, with no account. Someone picks a show, dresses a model for its client, walks them down the catwalk to a beat, and gets marks with reasons. Linked from the front page.

It keeps nothing on the server: no tables, no API, no tracking. Best marks, the lookbook, the pace and the last look are in the browser's own storage (`saved.ts`), under `dress-and-walk`.

## Where things are

| File in `lib/game` | What it holds |
| --- | --- |
| `clothes.ts` | The wardrobe. Each item has a `cut` for the drawing, and how warm and dressy it is for the marks |
| `look.ts` | What the model wears, and how that's written in a link |
| `shows.ts` | The twelve shows and what each client asks for |
| `judge.ts` | The marks for the clothes: five of ten, each with its reason |
| `walk.ts` | The beat, the cues, and the marks for timing |
| `shape.ts` | The figure's measurements, joints and poses |
| `sound.ts`, `picture.ts` | Music made from tones and noise, and saving a picture |

The screens and drawings are in `components/game`.

## How it fits together

- **Clothes are cut, not placed.** `shape.ts` works out the body's outline and joints from a build and a pose, and `garments.tsx` cuts every garment from those numbers. So one jumper fits four builds, stands, walks and poses. A new item is usually one line in `clothes.ts`.
- **Nobody is undressed.** The figure wears a plain vest and shorts underneath.
- **A walk** is 25 cues in 28 beats: steps, and four poses. Each cue is answered once. A press with nothing due costs a quarter of a cue, so hammering the button scores next to nothing. "Just watch" plays it without pressing, and then the clothes count for all 100.
- **Today's show** changes with the day in London, and is the same for everyone.
- **A link** (`/play?look=…&show=…`) holds the whole look. `readLook` leaves out anything that isn't in the wardrobe.
- With "reduce motion" on, there are no flashes, bobbing or stumbles. Flashes are never more than three a second.

A test climbs towards the best marks for every show, so a show that can't be won fails. Run it with `node --test tests/platform/game.test.mjs`.

## Not done

- A delay in wireless headphones isn't allowed for. With those, follow the dots, not the sound.
- It's in English only.
- There's no list of everyone's best marks, because marks come from the browser and could be made up.
