# Come By: backlog

Ideas parked while the core herding loop is tuned. Rough priority order within each group.

## Done in build 2
- Night choice: leave eggs to hatch or keep them in the basket. Rooster (6 eggs) required for hatching. Bigger coop upgrade.
- Rooster: hens stay near him, he crows at predators, a second one fights and is traded at night for 4 eggs.
- Fox on screen at dusk from day 3.
- Clearing payoff: every 3 bushes adds an egg a night, capped at one per laying hen.

## Next (extends the current loop)
- Snake: goes for eggs in the nest, has to be spotted.
- Feed planting: sown patches lure hens (a herding tool) and raise laying.
- Hawk cover: hens near trees or a covered run cannot be targeted, which makes clearing land a trade-off.
- More things to spend eggs on, so the basket is a harder choice.
- Gather sends the dog into the bushes when the flock is spread near the edge; orbit should stay on open ground.

## Land and building
- Tree clearing: needs an upgrade (the dog can only dig bushes).
- Fence building: place fence runs to funnel hens or protect forage.
- Coop upgrades: capacity, snake-proof floor, covered run.
- Larger map revealed in rings as land is cleared; regrowth of bushes over time.

## Feel and presentation
- Authored low-poly models and animation in place of primitives.
- Recorded whistle and bark sounds, ambient farm audio, music.
- Save progress between sessions.
- Touch: virtual stick as an alternative to tap-and-drag.
- Farmer character who gives the whistles; pure whistle-command mode as a hard mode.
- Named hens with personalities beyond the single rogue.

## Tuning questions to answer by playtest
- Is Gather too strong on small flocks, too weak on large ones?
- Is Steady used at all, or is running always good enough?
- Is the gate homing pull (6 units) too forgiving?
- Is 30s of daytime the right length once there is more to do in it?

---

# Henstead (cosy farm version): backlog

## Built in the systems pass (December 2026)
Breeds with their own egg colours (7), hearts from a daily pet, traits, finds under obstacles with a sniffing dog and a pity timer, the field journal (43 pages), orders on a noticeboard, rosettes and levels with unlocks, nest box, hay bale, pond, windmill, picnic tent, market stall, morning events (rain, golden day, fairy ring, parcel, stray hen), butterflies, idle animation, a day-end card with Sleep, the paper-and-wood UI with icons rendered from the models, rounded fox and snake, save v2. See docs/GAME_DESIGN.md.

## Built in the building pass
Modular coop (sideways and upstairs extensions, weathervane), proximity bonuses with a live preview (wells, fields, bees, windmill, feeder, dust bath, lantern, scarecrow, nest boxes), hay stacking, feeder, dust bath, sunflowers, bird bath, beehive. Levels 9 to 11 now unlock things.

## Built in the pens pass
Fences draw by dragging and snap to the nearest edge, posts on every joint, closed pens show a straw floor and keep the fox out, gates swap onto fences, a covered run attaches to a coop's front. Hens path around fences, only choose places they can reach, and give up on a spot when stuck.

## Next for the systems
- Levels 12 and up unlock nothing yet. Candidates: seasons, ducks for the pond, a second farm area.
- Hens choosing nest boxes (eggs laid in the box, not only the coop's straw).
- Wearables: put a find (headphones, flower crown) on a hen.
- Balance by playtest: rosettes per day, order sizes, golden egg rate, how fast the journal fills.
- Rounded hawk; walk animation for the new fox and snake.
- Sound stings for finds and level ups (they reuse the win jingle now).

Built: farmer (KayKit Ranger, animated) with a border collie and four whistles; day and night with no fail state; laying rule (fed, housed, calm); feed patches; clearing bushes, trees and rocks; free placement of fences, gates, coops and 10 decorations; buying hens and a rooster; hatching; named hens with mood cards and status icons; gentle hawk, fox and snake; an 11-step to-do list with an arrow and pulsing buttons; fence-aware pathfinding for hens; touch controls; pause menu; saving in the browser; KayKit models throughout except predators, scarecrow and eggs; real audio and music.

## Next
- Real animals for the predators: fox, hawk and snake are still primitives. No free KayKit pack has them; neither do the paid ones, going by their descriptions.
- Scarecrow and hay bale models (also missing from KayKit).
- More to place: paths, ponds, troughs, nest boxes, sheds, trees and hedges you plant yourself.
- Hen breeds with different looks and egg colours; chicks inherit from parents.
- A reason to keep eggs beyond buying things: orders from neighbours, a market day.
- Seasons and weather (Forest EXTRA and Medieval Hexagon EXTRA have seasonal colour variants).
- Feeders you fill by hand as an alternative to feed patches.
- Rename hens; pick them up and carry them.
- Farmer customisation (KayKit Series 6 has two farmer characters).
- Fence placement: drag to paint a run instead of one piece per tap.
- Save export or cloud save (today it is per browser only).
- Pause menu for Come By.

## Not yet checked by a person
- Balance and pacing (day length, prices, how fast hens get hungry).
- The audio mix and music volume.
- Performance and touch controls on a real iPad.
