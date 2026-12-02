# Chibi Outbreak: Wake-Up Call

Campaign brief for level design, second campaign (working title). Four chapters, 5 to 8, following the approved direction in `docs/new-chapters.zh-hant.html`. This file holds the campaign header and chapter 5; chapters 6 to 8 are added here as they are briefed. Every chapter is split into two parts (chapter 8 into three), and each part is its own map, about the size of a first-campaign chapter and 40–50 minutes for a 4-player team. A room can start on any part.

## How to read this brief

Everything in `docs/campaign.md` "How to read this brief" still holds, including the Big Hold On rules, the "b" exit steps and the lettered steps added later. What is new or different:

- **Step kinds.** The first campaign's five (`reach`, `gather`, `use`, `collect`, `holdout`) work exactly as before. A plain `holdout` step starts its timer the moment the step begins, with no button: it follows a step whose ending sets the noise going. Crescendos started by a button are still `use` steps with `holdout N s`, as in the first campaign. Three kinds are new:
  - **`escort`**: Dot's bus (in 5.26, the whole convoy) crawls along a fixed, authored route at walking pace. It moves only while at least one standing survivor is near it, and it stops while sleepers stand in the road ahead of its nose. It can't be hurt, and the step's spawns move up the road with it, so the fight keeps moving forward and there is no falling back. The step completes when the bus reaches the end of the leg. Flags name the vehicle and the route.
  - **`carry`**: heavy objects (here, fuel drums) are carried one at a time from a pickup spot to a delivery area. The carrier walks slowly and can only use a sidearm. If the carrier goes down, the object drops where they fell and anyone can pick it up. The engine appends the count to the HUD line, as for `collect`. Flags name the pickup and the delivery area.
  - **`split`**: two switches some distance apart must both be held within a short window (6 s once the first is pressed; 30 s for a solo player), so the team splits 2 + 2. Flags name both switches.
- **Carry stops in a Big Hold On.** Like the first campaign's timer stops (`gates`), a chapter 5 finale stops its timer at set points until enough objects have been carried to the delivery area. The stage script and the horde carry on while it is stopped.
- **Safe rooms.** As in the first campaign, every checkpoint is a `gather` step with `checkpoint` (the engine only saves a checkpoint on a `gather`), followed by its "b" exit. Where the design doc gives a safe room a `use` (5.14, 5.28), that job is the "b" exit.
- **Parts.** `part end` marks the last step of a part's map. It works like `chapter end`: the next part loads, and it opens in the same place as its own start safe room, numbered as a "b" step after the part-end step (5.15b). Only the last part of a chapter ends with a Big Hold On; earlier parts end on a `gather`.
- **Brutes.** Two per chapter, one in each part, each with a design name and a nickname from Pip. The finale's script adds its own Brute, as before, with no nickname.
- **Signature boss.** One per chapter (chapter 8 has two), on its own main step, never the Brute's step, following `docs/boss-contract.md`. Pip gives each one a nickname.
- **Speakers.** Wren's subtitle reads **Wren** from her first line. New speakers: **Tuttle** and **Okafor**.
- **Daylight traps.** Chapters 5 and 6 are in daylight, so the nightlight trap becomes a **security alarm**: a small box with a blinking red light over a shop or office doorway and a red sensor line sweeping the floor. The rules are the nightlight's (`TRAP.light`): 6 m, 30° half-angle, a 0.6 s warning (two beeps, the light blinks faster), then a 4 s alarm bell that wakes everything within 20 m. Shoot it and it breaks quietly.

---

## 1. Premise, cast, the clock

### Premise

The Morning Bell worked: the valley's sleepers curled up and slept. At sunrise Dot drove the No. 9 bus over the old bridge and joined the last convoy out of the valley. Then Wren came on the radio with what she hadn't said the night before: HX-9 sets. Twenty-four hours after it is breathed in, the dream hardens, and after 3:00 a.m. tonight nobody in Mallow Bay can ever be woken. The Bell only lets them rest. To wake them she needs a cure, and the cure has to be made from HX-9 itself. Every drop went to City Hall's fog machines, except one tanker that nobody can account for.

The first campaign was about getting out. This one is about going back in: the team walks toward the thickest fog on purpose, and for the first time they fight in daylight. Long sightlines, glare and heat replace the dark, so the pressure comes from terrain, fog and tiredness instead.

### What changed since the first campaign's ending

- **The Bell stops at the ridge.** Its chime carries over the valley but not past the hills to the east. Beyond the ridge the sleepers are still up, and the faint chime that does carry pulls them west toward it, onto Route 9.
- **Dot is on site.** She is driving the No. 9, not broadcasting from the Dispatch Tower. She can see the team, and they can see her.
- **Wren is still on Pinecone Hill**, keeping the Bell ringing on the four car batteries from chapter 4. She comes down only in chapter 8.
- **The convoy has a face.** It carries the 61 awake people the police took down the Galleria's freight lift (chapter 2, Sgt. Tuttle's clipboard), escorted by Sgt. Okafor's Guard section from Bridge Post 9 (chapter 4, her field orders). The team has been one step behind them all night.
- **There is fog on the sea.** This morning a lavender fog bank appeared off the coast toward Pillow Point. Nobody knows why. Chapter 5 never says; it only finds the clue.
- **Pell is missing.** His limo sat empty by the old bridge with his Executive Rest Kit open on the seat. He is somewhere ahead, asleep and walking.

### The clock

HX-9 sets 24 hours after it is breathed in. The valley breathed it at 3:00 a.m., so the deadline is **3:00 a.m. tonight**. The campaign runs on that clock, and the light moves with it:

| Chapter         | Starts                         | Light                      |
| --------------- | ------------------------------ | -------------------------- |
| 5 Snooze Button | 9:10 a.m. (part 2 about 10:50) | bright sun                 |
| 6 Daydream      | 1:30 p.m.                      | hard sun, then sea fog     |
| 7 Overtime      | 6:40 p.m.                      | sunset through glass       |
| 8 Reveille      | 11:50 p.m. to 3:00 a.m.        | stars, lanterns, thick fog |

### What the cure needs

The cure's working name is **Rise**. It needs three things, and the team learns them one at a time.

1. **The raw material: the thirteenth tanker.** Rise has to be made from HX-9 itself. The twelve tankers that went to City Hall are empty, and the Hush Works siding has thirteen bays. Chapter 5 traces the thirteenth; chapter 6 finds it.
2. **The formula.** The half-finished recipe on the hard drive Wren carried up the hill, run through the synthesiser at Dreamwell HQ to turn a whole tanker of HX-9 into Rise. Chapter 7.
3. **Reveille.** The Morning Bell's counter-tone, broadcast across the city from Dot's Dispatch Tower while the Stargazers' Club's weather rockets carry Rise into the fog. Chapter 8.

**In chapter 5 Wren only knows the first.** Her lab notebook said "I don't know how yet" (chapter 3), and that is still true: all she can say is that whatever wakes them has to be made from HX-9 itself, and the only HX-9 left is the tanker nobody can find. No one in chapter 5 mentions the formula, the synthesiser or Reveille.

### Cast

**Survivors.** The same four, with the same looks and voices as in `docs/campaign.md`: Mochi's delivery jargon, Pip's game talk and monster nicknames, Nori's deadpan label-reading, Taro's gentle proverbs and his town-wide memory for names. Two of them have arcs that pay off later in this campaign, and chapter 5 should not hint at either: Nori once signed up for Dreamwell's HX-9 trial and was rejected because it didn't work on her (chapter 7), and Taro's sister lives on Maple Loop (the ending). New in chapter 5: they have been awake for over thirty hours, nobody is allowed to nap in the haze, and they all joke about it.

**Radio voices.**

- **Dot (Dorothy Lowell)**: now driving the No. 9 herself, in her transit cardigan, handbag on the dash. Same warm bossy grandma, still "sweet pea" to everyone, still makes terrible jokes when things get loud. On site she gets to be brave in person: she hooks up a winch, she refuses to drive into a sleeper, she knows every trucker on the CB. She half-remembers the words to the Snoozle jingle and doesn't know why (a seed for chapter 8; never explained here).
- **Wren (Dr. Wren Lowell)**: on the radio from the Pinecone Hill transmitter shed, subtitled by name. Clever, guilty, kind. She is the one who knows what HX-9 does, and she gives the bad news gently and fast. She calls Dot "Mum".
- **Tuttle (Sgt. Tuttle, Mallow Bay Police)**: wrote the chapter 2 clipboard. Procedural and kindly. He counts heads every half hour and reports it ("Sixty-one, all present"), forbids napping and means it, and thanks people properly.
- **Okafor (Sgt. Okafor, Mallow Bay Guard)**: wrote the chapter 4 field orders at Bridge Post 9. Crisp, short sentences, dry humour, calls her soldiers "section". She left her guns on the sandbags for whoever came next, and she's quietly pleased it was this lot.

### Recurring motifs (for art and map design)

- **Snoozle** billboards and plush, as before. Past the ridge nobody has graffitied them.
- **Trails** of slippers and dropped pillows still mark where sleepers walked. In chapter 5 they flow **west**, toward the Bell, against the team. The wordless arrows along the critical path are roadworks diversion signs and **Pell's trail**: things from his Executive Rest Kit and his pyjama pockets, dropped heading east.
- **Nine** keeps turning up: the No. 9 bus, Route 9, Bertha (Loco No. 9), Bridge Post 9, a 9:00 board meeting, a snooze button that gives you nine more minutes. Nobody comments on it.
- **The fog on the sea**: a flat lavender band on the horizon, visible from every high point in part 2, never coming ashore in chapter 5.

---

## 2. Chapters

### Chapter 5: Snooze Button

**Subtitle:** Route 9 and the Coast Road
**Scale:** 30 main steps in two parts (two maps), 7 safe rooms counting both start rooms, 2 Brutes, 1 signature boss, 3 crescendos, 1 Big Hold On. About 90 minutes.
**New this chapter:** the Snorer (signature boss), the Under-Bed (special), the Hardhat (uncommon), the Stargazer (rifle), the Espresso (supply), the `escort`, `carry` and `split` steps, and the security alarm.
**Mood:** 9:10 a.m., the first sunny morning all week. Hot tarmac, glare off a thousand windscreens, heat shimmer over the car roofs. Palette: sun yellow (#f4c95d), cream (#f7efe0), sky blue (#7fb8d6), asphalt grey (#5a5f6e), and lavender (#b79be0) only where the fog is.

**The new threats, in-world:**

- _Under-Bed_: dreamed there was a monster under the bed, and crawled under to check. Hides under cars and beds with only a pair of fluffy slippers showing, giggling, and grabs the ankle of whoever walks past. The grabbed survivor can't move but can still shoot. A teammate's shove frees them, or they shoot at their own feet (80 damage). Seen first, one shot makes it crawl out. Pip calls them **Under-Dudes**.
- _Hardhat_: a roadworker who dozed off in a site vehicle and kept the hard hat on. Headshots get no bonus. Aim for the body.
- _Snorer_: see 5.15.

#### Part 1: The Viaduct

**Setting:** The Route 9 viaduct east of the old bridge, high over the Mallow River's water meadows: four lanes jammed solid with abandoned cars, an SOS emergency refuge on the hard shoulder at the back of the jam, Exit 11 with its lay-by and its off-ramp, and a closed span where the roadworks crew had the deck open for joint repairs. The Sweet Dreams Rest Stop sits on its embankment along the deck's north side, behind a fence with a service gate at the Exit 11 lay-by: a shop and café, a fuel forecourt, a fuel yard, and a truck park with a truck wash whose exit lane comes back out onto Route 9 east of the closed span. HGV pump island 4 stands on the lay-by itself, outside the service gate. The off-ramp is a slip lane running east along the deck's south edge, past the joint hole, to a long stair flight down to a landing yard by the river. Under the viaduct, the Flats Road service road runs west from there between rows of pillars in deep shade, past the roadworks compound (site office, tea cabin, tipper trucks, cones, stacked joint sections) to the crane pit and the on-ramp, a long flight that climbs back up to the rest stop's forecourt. Then the last stretch of Route 9 through a cutting to Maple Tunnel, its maintenance station by the west portal, the tunnel itself, and the east portal control room at the far mouth. Three storeys: the service road, the roadworks compound, the crane pit and the foot of the on-ramp (storey 0); the viaduct deck, the rest stop, the tunnel, the crane cab on its tower and the scaffold platform at the joint repair (storey 1); box-trailer and coach roofs in the jam and the EXIT 11 sign gantry (storey 2). Cars themselves are see-over cover, not a storey.
**Mood:** Hard white sun on the deck, cool blue shade under it. A thin lavender haze lies on the river far below and never reaches the deck.

**Intro card:**

> 9:10 a.m., and the sun is out for the first time all week. The Morning Bell put the valley to sleep, but past the ridge nobody can hear it. Dot's No. 9 sits at the back of the convoy on the Route 9 viaduct, nearly out of diesel, with four lanes of parked cars and wandering pyjamas ahead of it. Then Wren comes on the radio with something she should have said last night.

**Requirements check:** start safe room 5.1 (the SOS refuge on the hard shoulder) · checkpoints 5.9 (the shop stockroom), 5.14 (the maintenance station) · crescendos 5.5 (winch), 5.8 (crane, running horde into 5.9) · escorts 5.4 (refuge to the Exit 11 lay-by), 5.13 (the lay-by to the west portal) · carry 5.10 · split 5.11 · collect 5.7 · Brute 5.12 (the Foreman) · signature boss 5.15 (the Snorer, Maple Tunnel) · part end 5.15 (the east portal control room)

**5.1 · `use` · Start safe room**

- **Where:** The SOS emergency refuge on the viaduct's hard shoulder (storey 1), at the back of the jam: a little concrete shelter with a shutter door, a bench, the roadside emergency radio, and the notepad Dot left from the No. 9's dash. The No. 9 is parked on the hard shoulder right outside, fuel light blinking; nobody rides it in this part. Through the open shutter: four lanes of abandoned cars glaring in the sun, a fuel tanker parked across three of them, and beyond it, by the EXIT 11 gantry, the convoy's two olive Guard trucks, boxed in.
- **HUD:** `Answer Wren on the radio`
- **Radio:**
  - Wren: "Mum? Everyone? I need to tell you something. I should have said it last night."
  - Wren: "HX-9 sets after a day. After three o'clock tonight, they won't wake up. Ever."
  - Wren: "Whatever wakes them has to be made from HX-9 itself. And I made thirteen tankers."
  - Nori: "The Hush Works siding had thirteen bays. Twelve empty tankers. One bare bay."
  - Wren: "Twelve went to City Hall. Nobody knows where the thirteenth went."
  - Dot: "Then we'll go and find it, sweet pea. As soon as somebody clears me a road."
- **Flags:** opens: refuge door

**5.2 · `reach` · The jam**

- **Where:** The tanker's cab end blocks the inside lane, so the way round it is the other carriageway: across the median at the first crossover and east through the westbound jam, cars at every angle with their doors open, sun blazing off the windscreens, sleepers drifting west between them toward the faint Bell. Snoozle car alarms everywhere. Two box-trailer lorries have ladders up their tailgates onto their roofs (storey 2), perches over the lanes. The first Under-Bed waits under a hatchback in full sun, four tiles from the refuge door, slippers toward it. A silk eye mask hangs on the south guardrail by the second crossover, where the team crosses back over the median and comes west along the inside lane. The step ends on the tanker's far (east) side, by its handbrake.
- **HUD:** `Head down the viaduct`
- **Radio:**
  - Tuttle: "Sergeant Tuttle, Mallow Bay Police, up front with the convoy. Sixty-one, all present."
  - Okafor: "Okafor, Mallow Bay Guard. We're boxed in at Exit 11. Can't go forward or back."
  - Pip: "Something under that car is GIGGLING. Monster under the bed, but it's a dude. Under-Dude."
  - Nori: "Fluffy slippers under a car means someone's in there. Shoot first, then walk past."
  - Dot: "And mind the alarms. Funny. I used to know the words to that tune."
- **Flags:** none

**5.3 · `use` · The tanker**

- **Where:** A Meadow Fuels tanker truck parked diagonally across three lanes, its driver long gone: its cab end barricades the inside lane, its tank lies across lane 2, the median and lane 3, and a little pile-up fills the hard shoulder beside it. The handbrake is reached from its far (east) side, under a HANDBRAKE label. Let off, the truck rolls slowly down the deck's camber until it rests against the guardrail, opening the inside lane. The driver's docket is on the dash.
- **HUD:** `Let off the tanker's handbrake`
- **Radio:**
  - Dot: "That tanker's across three lanes. Let her handbrake off and she'll roll to the rail."
  - Taro: "The road leans left here. She'll find the rail on her own. Gently does it."
  - Mochi: "Handbrake off, nice and slow. Like sliding a pizza down a counter."
- **Flags:** opens: inside lane (the tanker rolls to the guardrail)

**5.4 · `escort` · Escort leg 1**

- **Where:** The No. 9 pulls off the hard shoulder into the opened inside lane and crawls east to the convoy at Exit 11, a long run between car walls with sleepers stepping out in front of the bus. The edges of the lane are thick with car alarms and the odd Under-Bed, so stray shots and careless flanking both cost. The leg ends on the Exit 11 lay-by on the deck's north edge, beside pump island 4 and outside the rest stop's locked service gate, level with the boxed-in Guard trucks. Across the lanes, a flatbed lorry lies on its side across the mouth of the off-ramp's slip lane. Past Exit 11, the deck is closed: ROAD CLOSED, BRIDGE JOINT WORKS.
- **HUD:** `Walk the bus up to the convoy`
- **Radio:**
  - Dot: "I'll follow you, sweet peas. Stay close or I stop. And I don't drive into sleepers."
  - Pip: "Escort mission. Everybody hates escort missions."
  - Mochi: "It's a delivery where the parcel drives itself! Keep her rolling!"
- **Flags:** escort: No. 9 (route: the refuge's hard shoulder, then the inside lane east past the tanker to the Exit 11 lay-by at pump island 4)

**5.5 · `holdout` · Crescendo 1**

- **Where:** Exit 11, between the lay-by and the off-ramp's mouth. The lorry on its side spilled a load of bed frames across the deck. A tow truck sits stuck in the jam nearby. The step begins as the bus pulls up on the lay-by: Dot climbs out, hooks the tow truck's winch to the lorry herself and starts it, and the winch drags it off the slip lane's mouth inch by inch, clanking and squealing. Sleepers come along the deck from both directions and up the off-ramp from below. The EXIT 11 sign gantry across all the lanes (storey 2, a ladder at each end) is the perch, and they climb both ladders.
- **HUD:** `Hold on while the winch pulls`
- **Radio:**
  - Dot: "Right. Somebody hold my handbag. I'm hooking up that winch myself."
  - Nori: "'Pinecone Lumber Co. 400 bed frames. Deliver to Dreamwell.' Hundreds of them."
  - Taro: "Who is buying all these beds?"
  - Okafor: "That winch will bring every sleeper on this bridge. Gantry's yours if you want it."
- **Flags:** horde · holdout 60 s · opens: the off-ramp's slip lane (the lorry is clear)

**5.6 · `reach` · Under the viaduct**

- **Where:** The Guard trucks rumble down the off-ramp and away along the roadworks haul road by the river: gravel and mud that their big wheels can take and the No. 9 can't. Dot stays parked on the lay-by on her last fumes, outside the rest stop's locked service gate. The team takes the off-ramp on foot: the slip lane runs east along the deck's south parapet, past the open joint hole (the closed span, seen from beside it), to a long stair flight down (storey 1 to storey 0) to a landing yard by the river where the haul road starts (SITE TRAFFIC ONLY). From there they turn west onto Flats Road, the service road under the viaduct: rows of pillars, deep shade, a weave of yellow DIVERSION barriers. West to the roadworks compound gate. Hardhats are thickest from here to the on-ramp.
- **HUD:** `Climb down to the service road`
- **Radio:**
  - Okafor: "Ramp's clear. We'll take the haul road by the river. Your bus would sink in it."
  - Okafor: "We'll wait for you at the Guard roadblock at Junction 12. On the coast."
  - Dot: "I'm on fumes, sweet peas. Rest stop's up the on-ramp past the roadworks."
  - Nori: "Those sleepers are wearing hard hats. Headshots won't help. Aim for the body."
  - Pip: "Headshots don't count? That's not how games work."
- **Flags:** none

**5.7 · `collect` (3 crane keys) · Sweep**

- **Where:** The roadworks compound and its edges, all in the viaduct's shade. One key hangs by the kettle in the crew's tea cabin, one is in the cab of a tipper truck parked between the pillars, and one is on the scaffold platform at the joint repair (storey 1), up a scaffold stair against pier 14, where the deck is cut open overhead and the sun falls through. The site board by the gate explains the three keys. Optional: the site office has the compound's best guns and an Espresso.
- **HUD:** `Find the crane's keys`
- **Radio:**
  - Dot: "A shipping container fell across the on-ramp. There's a crane by it. Cranes need keys."
  - Nori: "Site board: 'Crane keys kept in three places, so nobody naps in the crane.'"
  - Mochi: "Three pickups, one drop-off. That's a good route."
  - Taro: "Mind the shade under the bridge. Things like to sleep where it's cool."
- **Flags:** none

**5.8 · `use` · Crescendo 2 (the crane)**

- **Where:** The crane in its pit at the west end of the compound, beside the foot of the on-ramp, its cab on top of the tower up a ladder (storey 1). A shipping container lies across the ramp's foot. Starting the lift sets off the hazard beacons, the reversing beeps and the LOAD MOVING siren all at once, and every sleeper under the viaduct comes to hush it. The container swings clear in seconds, and the horde chases the team up the ramp.
- **HUD:** `Lift the container off the ramp`
- **Radio:**
  - Dot: "That crane beeps the whole time it moves. Everything under this bridge will hear it."
  - Pip: "Reversing beeps. In the apocalypse. They are going to LOVE this."
  - Mochi: "Lift and run, team! Straight up the ramp behind it!"
- **Flags:** horde · opens: on-ramp (the container swings clear), rest stop stockroom door

**5.9 · `gather` · Checkpoint safe room (horde run)**

- **Where:** A fighting run up the on-ramp (storey 0 to storey 1) onto the Sweet Dreams Rest Stop forecourt and into the shop: snack aisles, a coffee bar, a wall of Snoozle plush and a corner of Dreamwell Power Nap Pods. A security alarm watches the shop's front doors. The safe room is the stockroom behind the counter (red door), with Espressos on the shelf. From the forecourt the No. 9 is in plain sight through the fence, dry on the Exit 11 lay-by beside pump island 4, just the other side of the locked service gate.
- **HUD:** `Run for the rest stop shop`
- **Radio:**
  - Mochi: "Up the ramp! Red door behind the shop counter! Go, go!"
  - Nori: "Blinking red box over the shop door. Security alarm. Shoot it before it sees you."
  - Dot: "And that's my last drop of diesel, sweet peas. She's parked. Forever, unless you help."
- **Flags:** horde · checkpoint · closes: stockroom door

**5.9b · `use` · Safe-room exit**

- **Where:** The stockroom's back-door latch, out to the fuel yard behind the shop. The same latch unlocks the service gate in the deck fence, so the drum route to the bus is open.
- **HUD:** `Open the safe room door`
- **Radio:**
  - Nori: "Espresso. Double shot. Ingredients: being awake. Take one each."
  - Pip: "I've been awake for thirty-one hours. I can hear colours."
  - Mochi: "Fuel yard's out back. Let's get Dot a drink."
- **Flags:** opens: stockroom back door, service gate

**5.10 · `carry` (3 diesel drums) · Fuel for the No. 9**

- **Where:** From the fuel yard behind the shop (a stack of diesel drums) down the side alley between the shop and the café, across the forecourt and out through the service gate to the No. 9 on the lay-by, one drum at a time. The alley passes the shop's side door and the café doorway (security alarms facing across it), and the forecourt crossing skirts the car park (car alarms, an Under-Bed under the camper van).
- **HUD:** `Carry diesel to the bus`
- **Radio:**
  - Dot: "Three drums gets her to the pumps. Then we fill her up properly."
  - Mochi: "Heavy parcels! Carrier walks, everybody else covers. Signed, sealed, delivered."
  - Pip: "Carry one and you've only got your pistol. Inventory management!"
  - Taro: "Slow and steady. I was built for this part."
- **Flags:** carry: diesel drums (pickup: the fuel yard; delivery: the No. 9's filler cap, on the lay-by beside pump island 4)

**5.11 · `split` · Pump 4**

- **Where:** With three drums in, the No. 9's engine will turn over, and the bus is already parked at pump island 4, the HGV diesel pump on the lay-by. The pump only runs while its button on the island is held and, at the same time, the master switch in the shop's back office is held: one pair out on the lay-by by the bus, one pair at the far side of the shop, the whole forecourt, the deck fence and the shop's walls between them. The back office's doorway has its own security alarm. Sleepers drift in along the deck and across the forecourt the whole time.
- **HUD:** `Hold the pump and the master switch`
- **Radio:**
  - Nori: "Note on the till: 'Pump 4 needs the master switch AND the pump button. Two people.'"
  - Mochi: "Split up! Two on the pump, two in the office. Call it on three!"
  - Pip: "A co-op puzzle! I have trained my whole life for this."
  - Dot: "Fill her right up, sweet peas. It's a long way to the coast."
- **Flags:** split (the pump 4 button on the lay-by + the master switch in the back office; window 6 s, solo 30 s) · opens: truck park barrier

**5.12 · `reach` · Brute: the Foreman**

- **Where:** The rest stop's truck park, through its barrier at the forecourt's east end: rows of lorries with their cab curtains drawn, a truck wash at the far end, a row of parked cars along the deck fence, and the exit lane back out onto Route 9 east of the closed span. The way runs round the lorry rows and the truck wash, then back west along the car row to the exit booth. Under-Beds lie under the trailers; the car row is alarmed. The Brute is the **Foreman**, the roadworks crew's boss, who kipped in his pickup after the night shift (it's parked at the end of the car row): a huge hi-vis vest, a hard hat, a walkie-talkie that still squawks. The goal is the exit booth; reaching it lifts the exit barrier across the bus's lane.
- **HUD:** `Get through the truck park`
- **Radio:**
  - Dot: "Something big in a hi-vis vest is walking that truck park. With a walkie-talkie."
  - Pip: "He keeps saying 'copy' into it. Copy That. That's his name now."
  - Taro: "Same vest as Gerald's. They must hand those out to the big ones."
  - Mochi: "Spread out, keep shooting! Don't let him pin you against a lorry!"
- **Flags:** brute · opens: truck park exit barrier

**5.13 · `escort` · Escort leg 2**

- **Where:** The No. 9, full tank, leaves the lay-by through the service gate, crosses the forecourt, turns down the truck park's exit lane past the booth and comes back out onto Route 9 east of the closed span (storey 1), then along the last stretch to Maple Tunnel: lanes of jam narrowing into a cutting, sleepers coming down the banks. A coach in the jam has a ladder up its back (storey 2), a moving-fight perch the bus leaves behind. The leg ends at the tunnel's west portal, where a red-and-white barrier is down under a sign: TUNNEL CLOSED, VENTILATION OFF. The maintenance station stands beside it.
- **HUD:** `Walk the bus to Maple Tunnel`
- **Radio:**
  - Dot: "Full tank, happy bus. Same as before, sweet peas. Stay close and clear the road."
  - Tuttle: "Convoy at Junction 12. Sixty-one, all present. Nobody naps. I am counting."
  - Wren: "The Bell's running on those four car batteries. They'll hold till about midnight."
  - Pip: "Escort mission two. The sequel. Sequels are always harder."
- **Flags:** escort: No. 9 (route: the Exit 11 lay-by, through the service gate, across the forecourt and out of the truck park's exit lane, then east on Route 9 to the Maple Tunnel west portal) · opens: maintenance station door

**5.14 · `gather` · Checkpoint safe room**

- **Where:** The Maple Tunnel maintenance station: a squat concrete block by the west portal with the fan controls, a bunk, a wall of CCTV screens showing the tunnel, and supplies for what's inside it (ammo, medkits, Espressos, and a Stargazer on the rack). On the screens, dust in the tunnel streams toward the camera every few seconds, then back.
- **HUD:** `Get into the maintenance station`
- **Radio:**
  - Nori: "Tunnel camera 6. There's a man asleep across the far exit. On a mattress."
  - Dot: "That's Big Lou! He's on my CB every night. Snores on channel 9, too."
  - Taro: "And here's a rifle with a telescope strapped on. A stargazer after my own heart."
- **Flags:** checkpoint · closes: station door

**5.14b · `use` · Safe-room exit (the fans)**

- **Where:** The ventilation panel. The portal barrier won't lift with the fans off, so starting them opens the barrier and the station's tunnel door. The fans spin up, and the snoring comes back down the tube in warm gusts.
- **HUD:** `Start the tunnel fans`
- **Radio:**
  - Nori: "'Barrier opens with ventilation on.' Fans first. Then we go in."
  - Pip: "Hear that? That's not the fans. That's snoring. That's BOSS snoring."
  - Wren: "Big snores mean big lungs. When he breathes in, something has to give. Watch his nose."
- **Flags:** opens: station tunnel door, portal barrier, east portal control room door (reachable only once the Snorer has rolled clear of the mouth)

**5.15 · `gather` · Signature boss: the Snorer (part end)**

- **Where:** Maple Tunnel: a long straight tube with three lanes and abandoned cars staggered along all of them, sleepers dozing in the seats. Across the far (east) mouth lies the **Snorer**: Big Lou, a long-haul trucker, asleep on the mattress from his own cab, sideways across the exit. He never gets up. Every 6 s he snores. The exhale (2 s) is a gale reaching 18 m down the tube from his face that blows over anyone not behind a car, and it wakes a few sleepers in the cars nearby. The inhale (2.5 s) swells a bubble on his nose, and that's when to dash up to the next car. Burst the bubble at its biggest (200 damage breaks it; shots on the bubble count x3) and he chokes awake for 5 s and takes double damage, then rolls over into another lane, so every bit of cover changes. After three rolls, or when his health runs out, he rolls out of the mouth and down the embankment, still snoring, and the exit is clear. Supplies are in the maintenance station just before it. The step ends in the east portal control room beyond the mouth, which is also part 2's start room. Pip names him **Rumble Strip**.
- **HUD:** `Get through Maple Tunnel`
- **Radio:**
  - Dot: "Lou, honey, you're blocking the whole tunnel. Sweet peas, be nice. He's a sweetheart."
  - Pip: "He snores like a lorry on a rumble strip. Rumble Strip. That's his boss name."
  - Nori: "When he breathes out, get behind a car. When he breathes in, move up."
  - Taro: "When the bubble's at its biggest, pop it. A long shot. That's what the telescope's for."
  - Mochi: "He rolls lanes after a pop! Find a new car! Keep the delivery moving!"
- **Flags:** boss: snorer (across the east mouth) · part end · closes: east portal control room door

**Lore notes**

| #   | Placement                                                       | Text                                                                                                                                                                                                                   |
| --- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Notepad from the No. 9's dash, on the refuge bench (start room) | SHIFT LOG, No. 9. 6:20 a.m. Over the old bridge at the back of the convoy. Wren rang her Bell. Fuel light on since Pinecone Hollow. Everybody aboard wants a nap. Told them NO. D.                                     |
| 2   | Silk eye mask on the guardrail, the jam                         | Silk eye mask, monogrammed G.P. Tag: "Dreamwell Executive Rest Kit." The elastic is stretched, as if someone walked a long way with it pushed up on his forehead.                                                      |
| 3   | Note on a car seat, the jam                                     | 7:20 a.m. Stuck. A whole crowd in pyjamas walking WEST up the middle of the road, eyes shut, humming. Came from the coast. Locked the doors. Seat reclines all the way. Just resting my ey                             |
| 4   | Driver's docket on the tanker's dash                            | Meadow Fuels. Deliver: Sweet Dreams Rest Stop by 7:30. 7:02 parked across the lanes, sorry!! A man in silk pyjamas with one slipper walked right in front of me. Said he was late for a board meeting. Didn't look up. |
| 5   | Waybill in the overturned lorry's cab, Exit 11                  | PINECONE LUMBER CO. Load: 400 bed frames (second of two). Deliver to: Dreamwell, Pillow Point. Driver's note: swerved for sleepers, 7:31. Frames fine. Me fine. Lorry not fine.                                        |
| 6   | Headcount sheet tucked in the tow truck's wipers, Exit 11       | CONVOY HEADCOUNT, Route 9. 6:30 61. 7:00 61. 7:30 61. 8:00 61. 8:30 61. 9:00 61. All awake, all present. Snacks: low. Morale: good. Naps: NONE. Sgt. Tuttle, MBPD                                                      |
| 7   | Orders clipped inside the tow truck's door, Exit 11             | CONVOY ORDERS. Bridge Post 9 section escorts 61 civilians east on Route 9 to the county reception camp. If the road jams, haul road along the river. Wait for the No. 9 (Dot) at Junction 12. Sgt. Okafor              |
| 8   | Site board by the roadworks compound gate                       | ROUTE 9 VIADUCT JOINT REPAIR. Night crew 10 p.m. to 6 a.m. HARD HATS ON AT ALL TIMES. Crane keys kept in 3 places so NOBODY naps in the crane. (Looking at you, Doug.)                                                 |
| 9   | Logbook in the crane cab                                        | 6:05 a.m. Shift done. 6:50 purple haze coming up the river, smells lovely, like my nan's drawers. Five minutes in the cab before I drive home.                                                                         |
| 10  | Poster in the rest stop shop (safe room)                        | SWEET DREAMS REST STOP. Tired? Try a Power Nap Pod! 20 minutes, $5, free Hush spritz included. Proud partner of Dreamwell Sleep Co. Drive rested!                                                                      |
| 11  | Note taped to the shop till                                     | Pump 4 (HGV diesel) needs the master switch in the back office AND the pump button held at the same time. Two people. Yes, I know. Head office says it's "safety". Marj                                                |
| 12  | Tunnel incident log, maintenance station desk                   | AUTO LOG, MAPLE TUNNEL. 09:38 Cam 6: pedestrian dragging mattress, eastbound. 09:44 Pedestrian lying across east portal. 09:45 Wind sensors: rhythmic gusts, 6 s cycle. 09:46 Fans OFF. Tunnel CLOSED.                 |

**Map designer notes:** From the start refuge's door, the whole job should read in one look: the jam, the tanker across the lanes, the EXIT 11 gantry with the olive trucks under it, and far off in the hills the dark arch of Maple Tunnel with its name over the portal. Sleepers' slipper-and-pillow trails on the deck all point west, back toward the bus and the Bell; let them read as "this is where they came from", against the flow. The arrows along the critical path are Pell's trail (the eye mask on the guardrail by the second crossover, where 5.2 turns back) and, under the viaduct, the roadworks' own yellow DIVERSION signs, which point west along Flats Road from the off-ramp's landing yard to the on-ramp. Car-alarm traps cluster on the deck in 5.2 and along both edges of the escort lanes in 5.4 and 5.13, never in the bus's own lane, so stray fire is what sets them off. Security alarms go only on doorways: the shop's front doors, its side door and the café doorway (facing each other across the drum route's alley), and the back office (the 5.11 switch). Under-Bed hide spots: the first under a hatchback four tiles from the refuge door, slippers lit by the sun and plainly visible from the door, as the teaching spot; then under cars along the jam and the escort lanes, under the camper van by the forecourt, under the trailers and the car row in the truck park, and under cars on the east deck. Keep them out of the roadworks compound, which is the Hardhats' place, and out of the tunnel arena. The deck has long east-west sightlines with heavy glare (a sniper's road), while under the viaduct the pillar rows make short, broken sightlines in cool shade. The joint repair is a hole in the deck seen from three sides: from the deck as a closed span with barriers, from the off-ramp's slip lane as an open drop beside the parapet, and from below as daylight falling through onto the scaffold platform. The rest stop's tall Snoozle-on-a-pillow sign is visible from the deck and from under the viaduct, so the on-ramp's destination reads early. Put a PUMP 4: HGV DIESEL sign over the island and a MASTER SWITCH label in the office, both lit, so the two halves of the split find each other. The bus moves only in the two escorts, so it has three positions: on the hard shoulder outside the refuge (5.1–5.3), on the Exit 11 lay-by at pump island 4, outside the service gate (from the end of 5.4 to 5.12), and at the west portal (from the end of 5.13 on). It never goes down the off-ramp or up onto the forecourt; the forecourt and the truck park are only its way out in 5.13.

**The Snorer's arena (Maple Tunnel):** a straight tube about 30 tiles long and 9 wide: three 3-tile lanes, so a Brute-size body has room in every lane. Lou and his mattress fill the east mouth (he is the door; the end zone is behind him and opens only when he rolls out). The last 9 tiles in front of him are the gale zone. Cars are staggered so each lane has one every 4–6 tiles, a 2.5 s dash apart, and offset from the cars in the next lane, so when he rolls lanes the safe side of every car changes. Cars are low, imperfect cover: a car shelters you from his current lane, not from all three. Sleepers sit in some of the cars as commons that his exhales wake. No sleepers wait loose in the tube (density 0 apart from the cars). The tube is lit by its own sodium lamps; the bright disc of daylight behind Lou makes his silhouette and the bubble easy to read. Suggested team-call banner when he inhales: `Breathing in! Pop the bubble!`. Supplies (ammo and a medkit) sit inside the maintenance station's tunnel door. The embankment outside the east mouth is where he ends up, snoring, a non-hostile prop for part 2.

---

#### Part 2: The Coast Road

**Setting:** The coast road from Maple Tunnel's east portal: Route 9 as a two-lane road between the sea wall and the hill, with a lay-by and a coin telescope. The Forty Winks Motel: two storeys of rooms round a kidney-shaped pool, an outside gallery upstairs, a sleepy-moon neon sign on the roof, an office with a linen room behind it, a generator room and a pool plant room, and a car park with a valet stand and a hydraulic road blocker across its back exit. Behind the motel, the rear lane runs down to the coast-line railway: the Driftwood Crossing level crossing and its signal box. The railway runs on through Crumb & Daughter Auto Salvage, where flattened cars are stacked three storeys high, and under the Junction 12 interchange, where the Guard has a roadblock and a command post in the highways depot. Then the Junction 12 slip road back onto Route 9, the weigh station, and the toll plaza at the county line: eight booths, a fuel island under a canopy, the toll office, a maintenance yard, an emergency turnaround on the hard shoulder, and the county-line boom. Three storeys: the road, the motel's ground floor and pool, the railway, the scrapyard floor, the roadblock, the weigh station and the toll plaza (storey 0); the motel's upper gallery and rooms, the signal box's lever room, the weigh station office roof, the scrapyard crane's platform and the interchange flyover (storey 1); the Forty Winks sign catwalk on the motel roof and the scrapyard crane cab (storey 2). The upper gallery is an L along the motel's west and north wings, cut in two by its fallen awning halfway down the west side.
**Mood:** Late morning, sun high and hot, salt in the air. The sea is bright blue up to a flat lavender bank of fog a little way out, and it stays there.

**Intro card:**

> 10:50 a.m. Big Lou is snoring happily at the bottom of the embankment, and the No. 9 is through Maple Tunnel. On this side Route 9 runs along the sea, and the sea has a fog on it. Lavender, in broad daylight. Somewhere ahead the Guard is holding a roadblock with sixty-one people behind it, and somewhere ahead a sleepwalker is leaving a trail of very expensive slippers.

**Requirements check:** start safe room 5.15b · checkpoints 5.17, 5.25, 5.28 · crescendos 5.20 (road blocker), 5.27 (weigh station) · collect 5.18 · split 5.19 · escort 5.26 (the whole convoy) · Brute 5.21 (the Valet) · Big Hold On 5.29 (carry: 2 fuel drums; Popcorn Gatling; Brute from the emergency turnaround) · escape 5.30

**5.15b · `use` · Start safe room (part 2)**

- **Where:** The east portal control room at Maple Tunnel's far mouth: a little control block in the hillside with CCTV, a radio and a wide window over the coast road. Through it: the sea, and the lavender band of fog lying on it. The No. 9 idles outside the door.
- **HUD:** `Radio Dot from the portal`
- **Radio:**
  - Dot: "Lou's snoring at the bottom of the bank, happy as a clam. We're through, sweet peas!"
  - Wren: "You're past the Bell's reach now. Everyone asleep out there is up and walking."
  - Nori: "Look at the sea. There's fog on it. Lavender fog. In daylight."
  - Wren: "...That shouldn't be there. Nothing we made went to the coast. Not that I know of."
  - Taro: "Then we'll go and ask it."
- **Flags:** opens: control room door

**5.16 · `reach` · The coast road**

- **Where:** East along the coast road: the sea wall on one side, the hill on the other, sun on the water and the fog bank offshore. Abandoned cars facing every way, beach-hut kiosks shut, sleepers wandering up off the sand. A lay-by has a coin telescope pointed out to sea. Past the Forty Winks Motel a coach has slewed across both lanes, so the road ends at the motel's entrance.
- **HUD:** `Follow the coast road`
- **Radio:**
  - Taro: "Forty years I've watched the sky over this bay. Never seen the sea wear a fog like that."
  - Pip: "Wait. It's daytime. Why are they still sleepwalking?"
  - Wren: "Once they're under, the clock doesn't matter. Sun or moon, they keep dreaming."
  - Dot: "Road's blocked past the motel. There's a back lane behind it, through their car park."
- **Flags:** opens: linen room door

**5.17 · `gather` · Checkpoint safe room**

- **Where:** In off the coast road to the Forty Winks Motel: two storeys of rooms round a pool, the neon sleepy moon unlit on the roof. The office's front door has a security alarm. The safe room is the linen room behind the office (red door): shelves of folded towels, a laundry radio. Out front the car park's back exit is shut by a steel road blocker, raised out of the tarmac.
- **HUD:** `Get into the motel's linen room`
- **Radio:**
  - Nori: "Sign on the office: 'Wake-up calls 6:30 to 8.' I don't think anyone picked up."
  - Taro: "My Hana and I stayed here once. She stole a towel. I still have it."
  - Mochi: "Red door behind the office! Everybody in, and mind the alarm!"
- **Flags:** checkpoint · closes: linen room door

**5.17b · `use` · Safe-room exit**

- **Where:** The latch on the linen room's back door, onto the pool deck.
- **HUD:** `Open the safe room door`
- **Radio:**
  - Dot: "The car park's back gate has a steel blocker up. Needs the motel's power."
  - Nori: "Generator room needs a keycard. The clerk's ledger says she 'left it in a room.'"
  - Pip: "Which room?"
  - Nori: "It doesn't say."
- **Flags:** opens: linen room back door

**5.18 · `collect` (1 keycard) · Room search**

- **Where:** Up the north stairs to the north gallery (storey 1) and west along it to the corner. Halfway down the west gallery the awning has come down across it in a heap (AWNING DOWN), splitting the gallery in two, so the way on is room to room: in at room 21, the only room open to the gallery, and south through the connecting doors of rooms 22 to 24. (The south stairs climb only to the cut-off south half of the west gallery, a dead end.) Every bed has an Under-Bed under it. The keycard is in room 24, the night clerk's crash room, on the bedside table next to a Snoozle alarm clock. Optional: from room 24's back window a ladder climbs to the Forty Winks sign catwalk on the roof (storey 2), a rifle perch over the pool and the car park.
- **HUD:** `Find the generator room keycard`
- **Radio:**
  - Taro: "Look under every bed before you walk past it. My mother taught me that."
  - Pip: "Under-Dudes in a MOTEL. This is their natural habitat."
  - Mochi: "Room service! ...No? Okay. Room by room, team."
  - Nori: "Room 24 says 'Do Not Disturb.' We're going to disturb."
- **Flags:** opens: generator room door

**5.19 · `split` · Breaker and pool pump**

- **Where:** The breaker board in the generator room under the north stairs, and the pump lever in the pool plant room at the south end, facing each other across the pool, about 30 m apart. Both pulled inside the window drops the road blocker, whose hydraulics share the pool pump. Sleepers drift up from the beach between the two teams.
- **HUD:** `Pull the breaker and the pool pump`
- **Radio:**
  - Nori: "Breaker label: 'Car park blocker runs off the pool pump. Pull both together.'"
  - Pip: "Who designed this motel? A game designer?"
  - Mochi: "Two and two! Breaker team north, pool team south. Call it when you're ready!"
- **Flags:** split (the breaker board in the generator room + the pump lever in the pool plant room; window 6 s, solo 30 s)

**5.20 · `holdout` · Crescendo 1 (the road blocker)**

- **Where:** The power comes back all at once. The road blocker starts sinking into the tarmac, slow and grinding, the sleepy-moon neon sign lights up on the roof, and the motel PA plays its jingle on a loop ("Forty Winks, Forty Winks, rest your eyes and..."). Sleepers pour in from the beach and the coast road. Hold the pool deck and the north gallery until the blocker is flush. The north gallery (storey 1) is the perch. Because the fallen awning cuts the gallery in two, the only way up to it is the north stairs at its east end, by the generator room: one choke point to hold, with the whole pool deck below in view.
- **HUD:** `Hold on while the blocker sinks`
- **Radio:**
  - Dot: "Oh, that jingle. It's on the radio every night. Every sleeper on the beach will hum along."
  - Taro: "Up on the gallery, everyone. Stairs at both ends, so watch both."
  - Pip: "Pool party! Nobody go in the pool."
- **Flags:** horde · holdout 75 s · opens: car park road blocker

**5.21 · `reach` · Brute: the Valet**

- **Where:** The motel car park: guests' cars in neat rows, a valet stand with a key board and a name badge, car alarms on almost every car. The Brute is the **Valet**, a huge sleeper in a red waistcoat and bow tie who is still parking: he shoves cars out of his way one at a time, so the cover moves. The goal is the back exit where the blocker sank, onto the rear lane.
- **HUD:** `Get across the car park`
- **Radio:**
  - Pip: "He's parking cars. By HAND. Parallel Parker!"
  - Nori: "Name badge: 'Hi, I'm Kev. Happy to park you!' Let's not get parked."
  - Mochi: "Don't hide behind a car he can push! Keep moving!"
- **Flags:** brute

**5.22 · `reach` · Level crossing**

- **Where:** Down the rear lane behind the motel, through drifts of blown sand, to the Driftwood Crossing level crossing: barriers up, bells silent, a string of freight wagons standing right across the road. Beside the rails lie a silk slipper monogrammed G.P. and a phone, face up, ringing. The signal box stands on the far side of the line, its stairs on the outside.
- **HUD:** `Head down to the level crossing`
- **Radio:**
  - Nori: "One slipper. Silk. Monogrammed G.P."
  - Mochi: "And a phone, still ringing. '9:00, board meeting.' Somebody's late for work."
  - Taro: "Gideon Pell. Walking east in his slippers. Well. In one of them."
  - Wren: "He's sleepwalking to the office. Of course he is. He never took a day off in his life."
  - Dot: "Those wagons are parked right across the crossing. The signal box can shift them."
- **Flags:** none

**5.23 · `use` · Signal box**

- **Where:** The Driftwood Crossing signal box: the locking room below (storey 0), the lever room up the outside stairs (storey 1), long windows on the line. Throw the points lever and the wagons roll off the crossing into the loop siding, clanking downhill. The logbook lies open on the lever frame.
- **HUD:** `Throw the points in the signal box`
- **Radio:**
  - Nori: "Logbook. '2:55 a.m. The 2:10 coast freight. One lavender tanker on the tail.'"
  - Nori: "'Bound for Pillow Point.'"
  - Wren: "That's it. That's my thirteenth tanker. He sent it down the coast line."
  - Dot: "Pillow Point, then. That's where the No. 9 is going, sweet peas."
  - Pip: "Main quest updated!"
- **Flags:** opens: level crossing (the wagons roll clear)

**5.24 · `reach` · Scrapyard**

- **Where:** Dot takes the bus round by the back road, and the team goes on foot along the railway through Crumb & Daughter Auto Salvage: flattened cars stacked three storeys high make solid walls along narrow lanes (shotgun range), with a crusher and a magnet crane. Every bonnet is open and every battery tray empty, so there are no car alarms here. Under-Beds lie under the bottom row of hulks. Optional: ladders up the crane's tower reach its platform (storey 1) and its cab (storey 2), a perch over the lanes. The step ends where the railway runs under the Junction 12 interchange.
- **HUD:** `Cut through the scrapyard`
- **Radio:**
  - Dot: "That lane's too narrow for my bus. I'll go round the back road. Meet you at the Guard."
  - Okafor: "Railway runs straight under our roadblock. Quickest way in on foot."
  - Nori: "No batteries in any of these cars. So no alarms. Small mercies."
  - Taro: "Every car in here was somebody's pride and joy once."
- **Flags:** opens: roadblock mess room door

**5.25 · `gather` · Checkpoint safe room**

- **Where:** The Guard roadblock under the Junction 12 interchange, in the flyover's shade: jersey barriers, sandbags, the convoy's two olive trucks with their canvas backs rolled up (the 61 inside, waving, thermos cups on the tailgates), and the highways depot the Guard took over. The safe room is the depot's mess room (red door), with Okafor's desk and Tuttle's clipboard on it.
- **HUD:** `Get inside the Guard roadblock`
- **Radio:**
  - Okafor: "There they are. Hold your fire, section. Those four are ours."
  - Tuttle: "Sixty-one, all present. Sixty-five, counting you four. Welcome aboard."
  - Mochi: "Hi, everybody! We've been one stop behind you all night!"
  - Pip: "We found your clipboard at the mall! You're basically famous."
- **Flags:** checkpoint · closes: mess room door

**5.25b · `use` · Safe-room exit**

- **Where:** The roadblock gate switch in the mess room. It opens the mess room's yard door and lifts the roadblock's boom across the slip road. The No. 9, in off the back road, is already parked at the head of the convoy in front of the two trucks, facing up the slip road.
- **HUD:** `Open the roadblock gate`
- **Radio:**
  - Okafor: "Weigh station, then the toll plaza at the county line. Your bus leads. We follow."
  - Dot: "Me at the front? Sweet pea, I've been at the front of a bus queue since 1979."
  - Taro: "Rest a minute first. A long road is shorter on a full stomach."
- **Flags:** opens: mess room yard door, roadblock gate

**5.26 · `escort` · The whole convoy**

- **Where:** The No. 9 leads the convoy (the bus and both Guard trucks) up the Junction 12 slip road and east along Route 9, the longest escort of the chapter, about twice leg 1. Sleepers come down off the dunes, the road ahead blocks often, and the verges are lined with car alarms. A jackknifed lorry closes the main carriageway at the end, so the convoy turns into the weigh station's fenced lane. The leg ends with the convoy parked in the weigh lane, the bus on the scale.
- **HUD:** `Walk the convoy to the weigh station`
- **Radio:**
  - Okafor: "Convoy, move out. Follow the bus. If the bus stops, you stop."
  - Tuttle: "And nobody naps. Headcount every five minutes."
  - Dot: "Three vehicles, four sweet peas. Stay close and clear the road."
  - Mochi: "Biggest delivery of my life. Two trucks, one bus, sixty-one passengers!"
- **Flags:** escort: convoy (the No. 9 leads, two trucks follow; route: the Junction 12 slip road to the weigh station scale)

**5.27 · `holdout` · Crescendo 2 (the weigh station)**

- **Where:** The Route 9 weigh station: a fenced lane with a platform scale, a little office and an exit gate that only opens when the scale reads zero. The convoy crosses one vehicle at a time, the scale takes ages to settle after each, and the OVERWEIGHT bell rings the whole time. Hold the weigh lane. Sleepers come down off the dunes, up the lane behind the convoy and through a hole in the dunes' fence straight onto it. The office roof (storey 1, a ladder at the back) is the perch. When the gate lifts, the convoy rolls on to the toll plaza ahead of the team, and the toll office's door is unlocked for them.
- **HUD:** `Hold on while the convoy weighs in`
- **Radio:**
  - Nori: "'Exit gate opens when the scale reads zero.' The bell rings until it does."
  - Okafor: "One vehicle at a time over the scale. Three weigh-ins. Hold them off."
  - Pip: "Why is EVERYTHING on this road loud?"
  - Dot: "And nobody look at the number when it's my turn, sweet peas."
- **Flags:** horde · holdout 90 s · opens: weigh station exit gate, toll office door

**5.28 · `gather` · Checkpoint safe room**

- **Where:** The convoy rolls on to the toll plaza at the county line and pulls up at the fuel island under the canopy. The team goes in through the toll office's front room, off the plaza on the island's north side, and holes up in the break room behind it (red door): lockers, a microwave, a CCTV wall of the toll lanes, and the booth 4 log on the counter. A sign over the island: LAST FUEL BEFORE PILLOW POINT.
- **HUD:** `Get into the toll office`
- **Radio:**
  - Okafor: "Trucks are thirsty after that haul road. We fill up, then we go. Your bus too."
  - Dot: "Last fuel before Pillow Point. I'm not running dry in a fog, sweet peas."
  - Tuttle: "Booth 4's log. A man in one silk slipper walked through the barrier at 10:40."
- **Flags:** checkpoint · closes: toll office door

**5.28b · `use` · Safe-room exit**

- **Where:** The office's plaza door switch. It also unlocks the emergency turnaround gate on the hard shoulder behind the fuel island (the finale's lane C). Take your time: nothing spawns until someone starts the pump.
- **HUD:** `Open the plaza door`
- **Radio:**
  - Mochi: "Ready check! Medkits, ammo, espresso. Anyone need the bathroom?"
  - Nori: "That switch opens the emergency turnaround too. Behind the pumps. Someone watch it."
  - Taro: "Take your time. The road will wait. The sleepers won't."
- **Flags:** opens: plaza door, emergency turnaround gate

**5.29 · `use` · Big Hold On (finale)**

- **Where:** The fuel island on the plaza apron, east of the booths. The pump is old and slow and roars like a tractor, and its ad screen plays the Snoozle jingle while it runs. Filling the convoy takes two and a half minutes, and every sleeper on Route 9 comes to hush it. This is the carry finale: the pump's day tank runs dry twice, and the timer stops until someone carries a fuel drum to the island. Okafor's section stays in the trucks with the 61.
  - **Lane A:** the north booths (1 to 4), from the Route 9 jam west of the plaza (spawn zone: the far half of the westbound approach beyond the booths). Live in every wave.
  - **Lane B:** the south booths (5 to 8), from the weigh station's exit road and the jackknifed lorry (spawn zones: the weigh station exit road and the far half of the south approach). Opens with wave 2.
  - **Lane C (flank):** the emergency turnaround, a gap in the central reservation on the hard shoulder east of the island, fed from the far carriageway behind the toll office. Behind the gun and outside its arc. Brute and special pushes.
  - **Gun:** the county-line checkpoint's **Popcorn Gatling** in a sandbag nest at the west edge of the fuel island, a canopy pillar and the No. 9 at its back, facing west at the booths. The north and south booth rows sit about 40° either side of its facing, 30–35 m away, both inside its ±80° arc, with open apron in front of it. The turnaround is behind it.
  - **Drums:** two drum stores. The **booth cage**, a fenced cage on the island between booths 4 and 5, about 28 m in front of the nest and inside the gun's arc, so the gunner covers whoever runs for it. The **maintenance yard** beside the turnaround, a short run east of the island (about 20 m from the canopy's edge) but on lane C's side, outside every arc. Under the gun or out of its sight: the team chooses.
  - **Timer stops:** at 45 s ("The pump's run dry! Fetch a drum!") and at 115 s ("Dry again! One more drum!"), each until that many drums in total have been carried to the island. Each stop lands at the start of a wave (wave 2, then the final), like Bertha's stalls in chapter 3.
  - **Supply stand:** by the pump, kept: four medkits, two ammo piles, a firebomb, a rattle and two Espressos for the drum runners.
  - **Escape:** the No. 9's door opens about 4 tiles from the pump, with the trickle coming from all three lanes. When everyone is aboard, the bus leads the convoy through the county-line boom east of the plaza.
- **HUD:** `Fill up the convoy`
- **Radio:**
  - Dot: "This pump is older than me and twice as loud. Every sleeper on Route 9 will hear it."
  - Nori: "'Day tank: 40 litres.' It'll run dry. Drums in the cage between the booths."
  - Okafor: "There's a Gatling in the checkpoint nest. It sees both booth rows. Not the turnaround."
  - Pip: "Popcorn Gatling. My old friend. We meet again."
  - Mochi: "Drum runners, stay where the gun can see you! Somebody watch the turnaround!"
  - Tuttle: "Sixty-one, all present. Let's make it sixty-five at the county line."
- **Holdout script (feed lines):** wave 35 s, lane A ("Here they come! North booths!") · breather 10 s ("Breather! Reload and patch up!") · wave 35 s, A + B, 2 specials ("Both booth rows! Watch the turnaround!"; first drum stop) · Brute 25 s, lane C ("A Brute at the turnaround!") · breather 10 s ("Breather! One more push!") · final 35 s, A + B ("Last push! Fill her up!"; second drum stop)
- **Flags:** horde · big (Big Hold On, carry: 2 fuel drums; lanes A north booths, B south booths, C emergency turnaround; mount: minigun) · holdout 150 s plus drum stops · opens: bus door

**5.30 · `gather` · Chapter end (vehicle)**

- **Where:** Aboard the No. 9 at the fuel island. The escape trickle runs from all three lanes until everyone is inside, then the bus leads the trucks through the county-line boom.
- **HUD:** `Everybody on the bus!`
- **Radio:**
  - Dot: "Tank's full! Everybody aboard! Hold onto something. I'm not stopping for that boom!"
  - Okafor: "Convoy turns north at the county line for the camp. You go find your tanker."
  - Okafor: "Bring it back and I'll owe you a helicopter."
  - Pip: "You can't just promise people helicopters!"
  - Tuttle: "Sixty-one awake, all present. Thank you, Dot. Thank you, all four of you."
  - Wren: "Pillow Point. Please be there, tanker."
- **Flags:** chapter end · closes: bus door

**Lore notes**

| #   | Placement                                         | Text                                                                                                                                                                                                 |
| --- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Sign log on the control room desk (start room)    | ROUTE 9 MESSAGE SIGNS. 06:40 FOG ADVISORY: PILLOW POINT. 07:15 SLEEPWALKERS ON ROAD, DRIVE SLOW. 07:30 ROUTE 9 CLOSED AT J12. 09:44 MAPLE TUNNEL CLOSED: OBSTRUCTION (MATTRESS).                     |
| 2   | Plaque on the coin telescope, coast road lay-by   | PILLOW POINT, 6 MILES. On a clear day you can see the big wheel at Snoozeland! [Today you can see fog.]                                                                                              |
| 3   | Night clerk's note, Forty Winks office            | Wake-up calls 6:30 to 8:00. Nobody picked up. Went round knocking at 8:15. Every door open, every bed empty, dressing gowns down by the water. Keycard's in my room. Going for a lie-down. J         |
| 4   | Snoozle alarm clock, room 24 bedside table        | SNOOZED 9 TIMES. Sticky note on the button: "five more minutes"                                                                                                                                      |
| 5   | Label on the breaker board, generator room        | CAR PARK BLOCKER HYDRAULICS SHARED WITH POOL PUMP. Pull breaker AND pump together or it jams. Two people! Mgmt                                                                                       |
| 6   | Silk slipper beside the rails, Driftwood Crossing | A left slipper, silk, monogrammed G.P. Size 9. Sand inside. The right one is nowhere to be seen.                                                                                                     |
| 7   | Phone beside the rails, Driftwood Crossing        | Screen: "9:00 BOARD MEETING, Dreamwell HQ. Don't be late, Gideon." SNOOZE / DISMISS. Snoozed 14 times. 23 missed calls from "Board".                                                                 |
| 8   | Logbook open on the lever frame, signal box       | 2:55 a.m. The 2:10 coast freight through, on time. Extra on the tail: one lavender tanker, no number, waybill PILLOW POINT. Guard said don't write it down. Written down.                            |
| 9   | Last page of the same logbook                     | 6:40 a.m. Fog coming in off the sea. Smells of lavender. First train's not till 7:50. Kettle's on. Just resting my eyes until the                                                                    |
| 10  | Whiteboard in the scrapyard office                | ALL BATTERIES PULLED FOR RECYCLING, so NO, the alarms will NOT go off, Kevin. Stacks are 3 high, don't climb them. Crane's for me only. Ma Crumb                                                     |
| 11  | Duty log on Okafor's desk, roadblock mess room    | J12 ROADBLOCK. 10:05 Arrived by the haul road. Coast post found asleep at the barrier, walking for the beach. 10:10 Coffee now mandatory. Nobody rests their eyes. Waiting on the No. 9. Sgt. Okafor |
| 12  | Booth 4 log, toll office counter                  | 10:40 a.m. Pedestrian through lane 4. Silk pyjamas, one slipper, briefcase. Wouldn't stop. Kept saying "apologies, running late". Walked on east toward Pillow Point.                                |

**Map designer notes:** The fog bank on the sea is the part's constant landmark: a flat lavender band a little way offshore, visible from the control room window, the coast road, the gallery, the sign catwalk and the signal box, and it never comes ashore. The Forty Winks sleepy-moon sign is visible from the tunnel mouth so the motel reads as the next stop. Sleepers' trails here run the other way, down to the sand: dressing gowns and slippers from the motel rooms to the beach. The critical-path arrows are Pell's: a line of footprints in the sand drifts on the rear lane, one bare foot and one slipper, leading to the crossing; an empty HX-9 Pillow Mist bottle ("complimentary") on the track in the scrapyard; and the silk belt of his dressing gown snagged on the roadblock's wire. Car alarms cluster in the motel car park (dense, around the Valet, so his pushing sets them off) and along the coast road and the 5.26 verges; none in the scrapyard, where every bonnet is open and every battery tray empty, which should read at a glance. Security alarms go on the motel office's front door, the generator room door (the 5.19 north team's door) and the doorway of the optional beach shop on the coast road. Under-Bed hide spots: under every bed in rooms 21–24 and in the two open rooms of the north wing, with room 21's slippers poking out in the sunlight from the window as the teaching spot; under a few cars on the coast road; under cars in the motel car park; under the bottom row of hulks in the scrapyard. None in the toll plaza arena. The fallen awning splits the upper gallery: from the north stairs the gallery runs west and round the corner to room 21 and stops at the heap, and the south stairs reach only the stub beyond it; put the AWNING DOWN sign where the team first sees the heap, so "room to room" needs no explanation. Sightlines: long and bright along the coast road; medium round the pool, with the gallery looking down on it; tight and walled in the scrapyard; wide open on the plaza. Name badge on the valet stand: HI, I'M KEV. HAPPY TO PARK YOU! The weigh station gets a big ZERO TO EXIT sign over the gate and a scale readout that counts down. At the roadblock, the 61 are props: hands waving over tailgates, thermos cups, a kid's drawing of the No. 9 taped to a truck. Signal box: label the lever (POINTS: LOOP SIDING) and light the logbook on the frame. The bus's position changes between steps: idling outside the control room (5.15b), then off the map on the back road while the team goes on foot, then at the head of the convoy in the roadblock yard (5.25 on), on the weigh station scale with the trucks behind it (end of 5.26 to 5.27), and at the toll plaza's fuel island, parked along it behind the gun's nest, for the finale and the escape (5.28–5.30). It is the same bus throughout: the one that leads the convoy onto the scale is the one at the fuel island.

**The toll plaza (Big Hold On):** the plaza runs west to east: the eight booths in a row across the road, then the open apron, then the fuel island under its canopy with the toll office on its north side, then the county-line boom. Keep at least 25 m of open apron between the nest and the booths, with nothing taller than the sandbags in between, so the gun looks straight down both booth rows. Sign and light the booth rows for the gunner (NORTH BOOTHS in teal, SOUTH BOOTHS in gold) so "Both booth rows!" matches what they see. The booth cage between booths 4 and 5 gets a big gold FUEL DRUMS label and a lamp, readable from the nest in two seconds. The maintenance yard by the turnaround gets a second, smaller FUEL DRUMS label in red, so the choice reads. The turnaround is signed EMERGENCY VEHICLES ONLY and lit: it's the one thing the gunner can't see, which is why somebody else watches it. Cover on the apron is low and imperfect: the toll islands' kerbs, a couple of cars, the canopy pillars. The arena has no sleepers waiting (density 0). The county-line boom is the bus's exit, nothing more.

---

## 3. Chapter transitions

- **4 → 5:** At sunrise the No. 9 crosses the old bridge with the Morning Bell ringing behind it and joins the tail of Okafor's convoy, heading east on Route 9. Past the ridge the Bell fades out. By nine the bus is nearly dry, stuck in a jam on the viaduct, and Wren comes on the radio.
- **5, part 1 → part 2:** Big Lou rolls out of Maple Tunnel's east mouth and down the embankment, still snoring. The team walks out into the east portal control room, the end zone of part 1's map and the start room of part 2's, and the No. 9 drives through the tube behind them.
- **5 → 6:** At the county line the convoy turns north for the reception camp, and the No. 9 turns south down the Pillow Point road into the edge of the fog. It reaches the Pillow Point sea wall in the early afternoon. The road beyond is buried in sand and sleepers, so Dot parks against the sea wall, and the team goes on foot from the lifeguard station on the boardwalk.
