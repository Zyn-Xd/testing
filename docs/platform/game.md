# Dress and walk

A game at `/play` for anyone, with no account. Someone picks a show, dresses a model for its client, walks them down the catwalk to a beat, and gets marks with reasons. Linked from the front page.

It keeps nothing on the server: no tables, no API, no tracking. Best marks, the lookbook, the pace and the last look are in the browser's own storage (`saved.ts`), under `dress-and-walk`.

## Where things are

| File in `lib/game` | What it holds |
| --- | --- |
| `clothes.ts` | The wardrobe: what each item is made of, and how warm and dressy it is for the marks |
| `look.ts` | What the model wears, and how that's written in a link |
| `shows.ts` | The twelve shows and what each client asks for |
| `judge.ts` | The marks for the clothes: five of ten, each with its reason |
| `walk.ts` | The beat, the cues, and the marks for timing |
| `sound.ts` | Music made from tones and noise |
| `body/` | The model: reading the files, fitting clothes to a body, cloth, poses, and turning a pose into bones |
| `stage/` | The eight sets, and the one stage with its lights, audience and camera |

The screens are in `components/game`. The 3D files and pictures are in `public/play`, about 10 MB in all. A visitor fetches only what they put on.

## How it fits together

- **It's drawn in 3D with three.js**, the one package the game adds. `live.tsx` fetches it when someone starts dressing, so no other page and not even the game's first screen loads it. Only `body/` and `stage/` may import it, apart from `pose.ts` and `views.ts`, which the page needs earlier.
- **Clothes are tied to the body, not placed.** Every point of a garment is held by three points of the body and a distance from them (`fit.ts`). So one jumper fits eight people in four builds, and bends where they bend. Skirts and long coats (`flows`) hang between the legs.
- **What's covered isn't drawn.** Each garment lists the points of the body it hides, so skin can't poke through.
- **Cloth and patterns are worked out for each spot** in centimetres on the body (`fabric.ts`), so stripes meet at the seams.
- **Feet stay put.** A pose says where the feet are, and `solve.ts` works the legs back from that.
- **Nobody is undressed.** `withBasics` puts a plain T-shirt and joggers on until something is chosen, and there's a vest and shorts painted into the skin beneath.
- **The models aren't real people.** Their faces were made for the game.
- **A walk** is 25 cues in 28 beats: steps, and four poses. Each cue is answered once. A press with nothing due costs a quarter of a cue, so hammering the button scores next to nothing. "Just watch" plays it without pressing, and then the clothes count for all 100.
- **Today's show** changes with the day in London, and is the same for everyone.
- **A link** (`/play?look=…&show=…`) holds the whole look. `readLook` leaves out anything that isn't in the wardrobe.
- With "reduce motion" on, there are no flashes, camera cuts or stumbles. Flashes are never more than three a second.

A test climbs towards the best marks for every show, so a show that can't be won fails. Another fails if a file in `public/play` is missing or not used. Run them with `node --test tests/platform/game.test.mjs tests/platform/game-body.test.mjs`.

Without 3D (an old browser, or graphics acceleration turned off) the stage says so. Dressing, walking and marks still work.

## Not done

- A delay in wireless headphones isn't allowed for. With those, follow the dots, not the sound.
- It's in English only.
- There's no list of everyone's best marks, because marks come from the browser and could be made up.
