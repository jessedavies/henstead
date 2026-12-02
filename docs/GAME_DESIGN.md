# Henstead: game design

The one feeling: **cosy abundance with small surprises.** No fail state, no timers you can lose to, no streaks. Predators spook and steal; nothing dies.

Design rules (from the Brain's personal playbook and tensions):
- Surprise lives in the content, never the structure (T5). Clearing, building and collecting always work the same way; what turns up varies.
- Open loops are allowed here because the stakes are zero (T4): silhouettes in the journal, a sparkle the dog has found, an order you can almost fill.
- Strip clerical effort, keep the choices (T6). The windmill sows for you; where to put it is yours.
- Design the peak and the ending: the reveal card is the peak, the day-end card is the ending.

## Loops

### Seconds: tend
Walk, clear, collect, pet, whistle. Every action answers with sound, particles and a number that goes up.

### One day (about 3.5 minutes)
1. **Dawn reveal.** Eggs appear in the coops, coloured by breed. A rare egg is called out.
2. **Morning event.** One small thing changes: rain, a parcel on the doorstep, a fairy ring, a stray hen, a sunny "double yolk" day.
3. **Orders.** The noticeboard by the coop holds up to three neighbour requests ("3 brown eggs"). Each pays rosettes and a gift.
4. **Day work.** Clear land (finds), tend hens (hearts), build, fill orders.
5. **Dusk.** Hens walk home. The dog can help.
6. **The ending.** When the last hen is in, the day-end card shows what the day gave you. "Sleep" skips the night.

### Weeks: grow
- **Farm level** (rosettes from everything). Each level unlocks something to build and says so with a card.
- **Field journal**: finds, breeds, egg colours, visitors. Silhouettes for what's missing.
- **Hearts**: pet each hen once a day. Hearts raise the chance of her breed's special egg; five hearts can lay golden.
- **Breeds**: buy or hatch. Chicks take their mother's breed; a rare cross gives an olive egger.

## Reward schedule
| Source | Schedule | Why |
|---|---|---|
| Finds under obstacles | Variable (about 1 in 4), with a pity timer: never more than 5 clears without one | The variable reward makes clearing a hunt; the pity timer keeps it fair |
| First of each find | Reveal card, journal page | The peak moment |
| Orders | Fixed, posted daily | Something certain to aim at |
| Hearts | Fixed, once per hen per day | A gentle daily ritual, no penalty for missing it |
| Rare eggs | Variable, rising with hearts | Care pays, but not on a timer |
| Level ups | Fixed thresholds | Long-term pull, and the gate for new buildings |

## Systems

### Eggs and breeds
Eggs are still the only currency, but the basket knows colours. Spending takes the commonest colour first, so rare eggs are kept for orders.

| Breed | Look | Egg | Special |
|---|---|---|---|
| Leghorn | cream | cream | |
| Rhode Island Red | russet | brown | |
| Australorp | slate | brown | |
| Orpington | buff | cream | |
| Marans | chestnut | dark brown, speckled | |
| Araucana | blue-grey | sky blue | |
| Olive Egger | sage | olive | from a rare cross |
Any hen at five hearts has a small chance of a golden egg.

### Hearts and traits
Pet a hen (E when near, or the button on her card) once a day: +1 heart, up to 5. Every hen has one trait with one small effect:
Nosy (follows the dog), Bossy (eats first at patches), Shy (spooks easily, never strays), Brave (the hawk can't spook her), Sleepy (first home at dusk), Greedy (gets hungry faster, lays more rare eggs).

### Finds and the journal
About one obstacle in four hides a find. The collie sniffs within range: a "!" and a sparkle mark the obstacle. Finds go into the inventory, and most can be placed as decorations. The journal has pages for finds, breeds, eggs and visitors.

### Orders
Up to three at once, one new each morning. Each asks for eggs of given colours, and pays rosettes plus a gift from the inventory pool. Orders never expire.

### Levels and unlocks
| Level | Unlock |
|---|---|
| 2 | Nest box (+2 coop room) |
| 3 | Hay bale, Araucana hens |
| 4 | Duck pond |
| 5 | Noticeboard gets a third order slot, Marans hens |
| 6 | Windmill (sows nearby feed patches at dawn) |
| 7+ | Flower beds, more decor |

### Weather and morning events
Rain: feed grows twice as fast, mushrooms appear on cleared ground, the sky greys. Fairy ring: appears near the forest edge, worth a find when you visit. Parcel: a gift on the doorstep. Stray hen: joins if there's room. Sunny day: hens lay a little better tonight.

### Smart building: extensions and proximity
Placing something next to the right neighbour does more than placing it alone. The build preview says exactly what, before you commit, and rings what it touches.

| Placement | What happens |
|---|---|
| Fences drawn into a loop | A pen. Fences snap to the nearest grid edge and can be drawn by dragging; every joint gets a post. A closed pen shows a straw floor, and with its gate shut the fox can't reach hens inside. |
| Gate on a fence | Swaps the fence for a gate. |
| Covered run on a coop's front | Level 2, 6 eggs. Wire roof: hawks can't reach hens inside. Gate shut: nor can the fox or snake, and the eggs are safe too. Widens with the coop. |
| Coop beside a coop | Extends it sideways into one longer coop (up to 3 bays). 8 eggs instead of 12, +4 room per storey. |
| Coop on top of a coop | Adds an upstairs with its own door and ramp (level 4). 10 eggs, +4 room per bay. |
| Bigger coops | Get a weathervane rooster, so the upgrade shows from across the farm. |
| Hay bale on a hay bale | Stacks, up to three. |
| Nest box beside a coop | +2 room, up to two per bay. |
| Feed patch touching patches | A field: +15% growth per neighbour (up to 4). |
| Feed patch near a well (6) | Watered: +50% growth. |
| Feed patch near a beehive (8) | Bees: +20% growth. |
| Windmill (12) | Sows every empty feed patch near it at dawn. |
| Feeder (4.5) | Hungry hens nearby feed themselves; they walk to it when there's no ripe patch. |
| Dust bath | A spooked hen walks over, bathes for five seconds, and can lay again tonight. |
| Lantern (12) | Hens nearby walk home faster at dusk. |
| Scarecrow (9) | Hawks leave nearby hens alone. |

The coop is Henstead's own model (`src/buildings.ts`), modular so extensions read as one building: barn-red planks with white trim on stone footings, a slate roof, round gable windows, a nest-box lean-to, a hen ramp and a straw nest where the eggs show in their colours.

### How hens get around
Hens live in regions: every patch of ground they can walk to without crossing a wall. They only pick places in their own region, walk straight when nothing's in the way and follow the grid path (through an open gate) when a fence is, and give up on a spot after two seconds of not getting anywhere. Flocking only pulls on hens on the same side of a fence. In testing, hens spent 0.1 seconds in 40 pressed against a wall.
