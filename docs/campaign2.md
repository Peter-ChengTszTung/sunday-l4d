# Chibi Outbreak: Wake-Up Call

Campaign brief for level design, second campaign (working title). Four chapters, 5 to 8, following the approved direction in `docs/new-chapters.zh-hant.html`. This file holds the campaign header and chapter 5; chapters 6 to 8 are added here as they are briefed. Every chapter is split into two parts (chapter 8 into three), and each part is its own map, about the size of a first-campaign chapter and 40–50 minutes for a 4-player team. A room can start on any part.

## How to read this brief

Everything in `docs/campaign.md` "How to read this brief" still holds, including the Big Hold On rules, the "b" exit steps and the lettered steps added later. What is new or different:

- **Step kinds.** The first campaign's five (`reach`, `gather`, `use`, `collect`, `holdout`) work exactly as before. A plain `holdout` step starts its timer the moment the step begins, with no button: it follows a step whose ending sets the noise going. Crescendos started by a button are still `use` steps with `holdout N s`, as in the first campaign. Three kinds are new:
  - **`escort`**: Dot's bus (in 5.31, the whole convoy) crawls along a fixed, authored route at walking pace. It moves only while at least one standing survivor is near it, and it stops while sleepers stand in the road ahead of its nose. It can't be hurt, and the step's spawns move up the road with it, so the fight keeps moving forward and there is no falling back. The step completes when the bus reaches the end of the leg. Flags name the vehicle and the route.
  - **`carry`**: heavy objects (here, fuel drums) are carried one at a time from a pickup spot to a delivery area. The carrier walks slowly and can only use a sidearm. If the carrier goes down, the object drops where they fell and anyone can pick it up. The engine appends the count to the HUD line, as for `collect`. Flags name the pickup and the delivery area.
  - **`split`**: two switches some distance apart must both be held within a short window (6 s once the first is pressed; 30 s for a solo player), so the team splits 2 + 2. Flags name both switches.
- **Carry stops in a Big Hold On.** Like the first campaign's timer stops (`gates`), a chapter 5 finale stops its timer at set points until enough objects have been carried to the delivery area. The stage script and the horde carry on while it is stopped.
- **Safe rooms.** As in the first campaign, every checkpoint is a `gather` step with `checkpoint` (the engine only saves a checkpoint on a `gather`), followed by its "b" exit. Where the design doc gives a safe room a `use` (the toll office's plaza door, 5.34b), that job is the "b" exit. The tunnel fans, which the design doc gave to the maintenance station, are now a crescendo step of their own (5.17) after the station's plain exit.
- **Four safe rooms per part.** Each part has its start safe room and three checkpoints, as chapters 1–4 do. Every stretch between two safe rooms, except the last (the boss in part 1, the Big Hold On in part 2), should measure at least about 700 m of critical path in `shared/validate.ts`, ideally 800–1300 m, and none much shorter than its neighbours. Each part's map designer notes end with a stretch table to aim for.
- **Radio needs walking time.** A step's radio lines play when it starts, so a step with four or more lines needs a long walk or a timer under it. Short steps (safe-room exits, short hops into a safe room) carry three lines at most.
- **Parts.** `part end` marks the last step of a part's map. It works like `chapter end`: the next part loads, and it opens in the same place as its own start safe room, numbered as a "b" step after the part-end step (5.18b). Only the last part of a chapter ends with a Big Hold On; earlier parts end on a `gather`.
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
**Scale:** 36 main steps in two parts (two maps, 18 steps each), 8 safe rooms (each part: its start room and three checkpoints), 2 Brutes, 1 signature boss, 5 crescendos, 1 Big Hold On. About 100 minutes.
**New this chapter:** the Snorer (signature boss), the Under-Bed (special), the Hardhat (uncommon), the Stargazer (rifle), the Espresso (supply), the `escort`, `carry` and `split` steps, and the security alarm.
**Mood:** 9:10 a.m., the first sunny morning all week. Hot tarmac, glare off a thousand windscreens, heat shimmer over the car roofs. Palette: sun yellow (#f4c95d), cream (#f7efe0), sky blue (#7fb8d6), asphalt grey (#5a5f6e), and lavender (#b79be0) only where the fog is.

**The new threats, in-world:**

- _Under-Bed_: dreamed there was a monster under the bed, and crawled under to check. Hides under cars and beds with only a pair of fluffy slippers showing, giggling, and grabs the ankle of whoever walks past. The grabbed survivor can't move but can still shoot. A teammate's shove frees them, or they shoot at their own feet (80 damage). Seen first, one shot makes it crawl out. Pip calls them **Under-Dudes**.
- _Hardhat_: a roadworker who dozed off in a site vehicle and kept the hard hat on. Headshots get no bonus. Aim for the body.
- _Snorer_: see 5.18.

#### Part 1: The Viaduct

**Setting:** The Route 9 viaduct east of the old bridge, high over the Mallow River's water meadows: four lanes jammed solid with abandoned cars, an SOS emergency refuge on the hard shoulder at the back of the jam, Exit 11 with its lay-by and its off-ramp, and a closed span where the roadworks crew had the deck open for joint repairs. The Sweet Dreams Rest Stop sits on its embankment along the deck's north side, behind a fence with a service gate at the Exit 11 lay-by: a shop and café, a fuel forecourt, a fuel yard, and a truck park with a truck wash whose exit lane comes back out onto Route 9 east of the closed span. HGV pump island 4 stands on the lay-by itself, outside the service gate. At the truck park's far east end, beside the truck wash and the exit lane's booth, is the Drivers' Lounge. The off-ramp is a slip lane running east along the deck's south edge, past the joint hole, to a long stair flight down to a landing yard by the river. Under the viaduct, the Flats Road service road runs west from there between rows of pillars in deep shade, past the roadworks compound (site office, tea cabin, tipper trucks, cones, stacked joint sections) to the crane pit and the on-ramp, a long flight that climbs back up to the rest stop's forecourt. Then the last spans of Route 9 off the viaduct's east abutment and up the Maple Cutting, a long climb between rock walls, with Big Lou's lorry abandoned on its hard shoulder and the Maple Hill highways depot (gritter garage, salt dome, stores) notched into its north wall near the top. At the head of the cutting is Maple Tunnel: its maintenance station beside the west portal, the fan house on top of the portal, the tunnel itself, and the east portal control room at the far mouth. Three storeys: the service road, the roadworks compound, the crane pit and the foot of the on-ramp (storey 0); the viaduct deck, the rest stop, the cutting, the depot yard, the portal apron, the tunnel, the crane cab on its tower and the scaffold platform at the joint repair (storey 1); box-trailer and coach roofs in the jam, the EXIT 11 sign gantry, the salt dome's conveyor gantry, the fan house and its roof, and the fan gallery just inside the tunnel mouth (storey 2). Cars themselves are see-over cover, not a storey.
**Mood:** Hard white sun on the deck, cool blue shade under it. A thin lavender haze lies on the river far below and never reaches the deck.

**Intro card:**

> 9:10 a.m., and the sun is out for the first time all week. The Morning Bell put the valley to sleep, but past the ridge nobody can hear it. Dot's No. 9 sits at the back of the convoy on the Route 9 viaduct, nearly out of diesel, with four lanes of parked cars and wandering pyjamas ahead of it. Then Wren comes on the radio with something she should have said last night.

**Requirements check:** start safe room 5.1 (the SOS refuge on the hard shoulder) · checkpoints 5.9 (the shop stockroom), 5.13 (the Drivers' Lounge), 5.16 (the maintenance station) · crescendos 5.5 (winch), 5.8 (crane, running horde into 5.9), 5.17 (tunnel fans) · escorts 5.4 (refuge to the Exit 11 lay-by), 5.14 (the lay-by up the Maple Cutting to the highways depot) · carry 5.10 · split 5.11 · collects 5.7 (crane keys), 5.15 (coolant) · Brute 5.12 (the Foreman) · signature boss 5.18 (the Snorer, Maple Tunnel) · part end 5.18 (the east portal control room)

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

- **Where:** The rest stop's truck park, through its barrier at the forecourt's east end: rows of lorries with their cab curtains drawn, a truck wash at the far end, a row of parked cars along the deck fence, and the exit lane back out onto Route 9 east of the closed span. The truck park is big (about 70 × 35 tiles): the way runs east down the outer lorry row, round the truck wash, back west along the car row by the deck fence, and east again down the middle row to the Drivers' Lounge beside the exit booth, a loop of about 300 m. Under-Beds lie under the trailers; the car row is alarmed. The Brute is the **Foreman**, the roadworks crew's boss, who kipped in his pickup after the night shift (it's parked at the west end of the car row): a huge hi-vis vest, a hard hat, a walkie-talkie that still squawks. The goal is the Drivers' Lounge porch; the exit barrier across the bus's lane stays down until 5.13b.
- **HUD:** `Get through the truck park`
- **Radio:**
  - Dot: "Something big in a hi-vis vest is walking that truck park. With a walkie-talkie."
  - Pip: "He keeps saying 'copy' into it. Copy That. That's his name now."
  - Taro: "Same vest as Gerald's. They must hand those out to the big ones."
  - Mochi: "Spread out, keep shooting! Don't let him pin you against a lorry!"
- **Flags:** brute · opens: Drivers' Lounge door

**5.13 · `gather` · Checkpoint safe room (new)**

- **Where:** The Sweet Dreams Drivers' Lounge at the truck park's far east end, beside the truck wash and the exit booth: sagging sofas, a TV showing a test card, a coin shower block, a pie warmer, vending machines, Espressos, and the night attendant's desk with the EXIT BARRIER button. The safe room is the lounge itself (red door). Its window looks over the exit lane, and past the fence the No. 9 still waits on the lay-by.
- **HUD:** `Get into the Drivers' Lounge`
- **Radio:**
  - Mochi: "Drivers' Lounge, by the truck wash! Red door! Everybody in!"
  - Nori: "Sign on the sofa: 'No sleeping on the sofas.' Underlined three times."
  - Dot: "The truckers' lounge! Many a cuppa in there. Mind the sofas, sweet peas. They swallow you."
- **Flags:** checkpoint · closes: Drivers' Lounge door

**5.13b · `use` · Safe-room exit (the exit barrier)**

- **Where:** The EXIT BARRIER button on the attendant's desk. It opens the lounge's yard door and lifts the barrier across the truck park's exit lane, so the bus's way out to Route 9 is open.
- **HUD:** `Lift the exit barrier`
- **Radio:**
  - Pip: "Thirty-two hours awake. The vending machine just winked at me."
  - Taro: "That sofa is calling my name. I am not answering."
  - Dot: "Barrier's up! Off the bridge and up the hill to the tunnel, sweet peas."
- **Flags:** opens: Drivers' Lounge yard door, truck park exit barrier

**5.14 · `escort` · Escort leg 2 (up the cutting)**

- **Where:** The No. 9, full tank, leaves the lay-by through the service gate, crosses the forecourt, turns down the truck park's exit lane past the lounge and the booth and comes back out onto Route 9 east of the closed span (storey 1). Then the last spans of the viaduct (about 75 m of jam), off the east abutment onto solid ground, and up the **Maple Cutting**: about 125 m of climb between rock walls two storeys high, four lanes of jam narrowing to two and the hard shoulder, sleepers sliding down both banks. A coach in the jam on the last spans has a ladder up its back (storey 2), a moving-fight perch the bus leaves behind. Halfway up the cutting, **Big Lou's lorry** stands on the hard shoulder: a long-haul rig with LOU painted over the cab, CB aerial bent, the cab door open and the bunk stripped bare, and two long scuff lines in the dust where a mattress was dragged on up the hill. The bus squeezes past it. Near the top the No. 9 starts to steam, and the leg ends at the gate of the Maple Hill highways depot, about 20 tiles short of the portal, with the bus boiling over: steam from the grille, the needle in the red. The tunnel's west portal is in sight above, its barrier down under a sign: TUNNEL CLOSED, VENTILATION OFF.
- **HUD:** `Walk the bus up the cutting`
- **Radio:**
  - Dot: "Full tank, happy bus. Same as before, sweet peas. Stay close and clear the road."
  - Tuttle: "Convoy at Junction 12. Sixty-one, all present. Nobody naps. I am counting."
  - Wren: "The Bell's running on those four car batteries. They'll hold till about midnight."
  - Pip: "Escort mission two. The sequel. Sequels are always harder."
  - Dot: "Ooh, she doesn't like this hill. Hear that whistle? That's her kettle voice."
- **Flags:** escort: No. 9 (route: the Exit 11 lay-by, through the service gate, across the forecourt and out of the truck park's exit lane, then east on Route 9 over the last spans and up the Maple Cutting to the highways depot gate)

**5.15 · `collect` (3 coolant jugs) · The highways depot (new)**

- **Where:** The Maple Hill highways depot, notched into the cutting's north wall just below the portal: a yard about 30 × 20 tiles with a gritter garage (two orange gritter lorries, their ploughs up for the summer), a white salt dome with a conveyor gantry climbing its side (storey 2), a stores cage, and a weather mast with its hut. One jug is in the stores cage, one in a gritter's cab, one at the top of the salt dome's conveyor gantry, which looks over the whole cutting and the portal. The depot whiteboard by the gate explains where. The depot crew dozed off here too, so Hardhats share the yard with the sleepers coming up the cutting. The loop through all three is about 250 m. Picking up the third jug completes the step (Dot fills the radiator off-screen); the station is about 20 tiles up the road from the depot gate.
- **HUD:** `Find coolant for the bus`
- **Radio:**
  - Dot: "Oh, sweet peas. She's boiling over. Too much hill and too much sun."
  - Nori: "Whiteboard: 'Coolant: stores cage, gritter cab, salt dome. PUT THEM BACK.'"
  - Pip: "A fetch quest. In a heatwave. This game has a sense of humour."
  - Mochi: "Three jugs, one thirsty customer. Express delivery!"
  - Taro: "Even a bus wants a drink of water on a day like this."
- **Flags:** opens: maintenance station door

**5.16 · `gather` · Checkpoint safe room**

- **Where:** From the depot gate up the last 20 tiles of road to the portal apron. The Maple Tunnel maintenance station: a squat concrete block by the west portal with the fan readouts, a bunk, a wall of CCTV screens showing the tunnel, and supplies for what's inside it (ammo, medkits, Espressos, and a Stargazer on the rack). On the screens, dust in the tunnel streams toward the camera every few seconds, then back. While the team is inside, Dot tops up the radiator and creeps the No. 9 up to the portal barrier (the bus moves there when the station door closes).
- **HUD:** `Get into the maintenance station`
- **Radio:**
  - Nori: "Tunnel camera 6. There's a man asleep across the far exit. On a mattress."
  - Dot: "That's Big Lou! He's on my CB every night. Snores on channel 9, too."
  - Taro: "And here's a rifle with a telescope strapped on. A stargazer after my own heart."
- **Flags:** checkpoint · closes: station door

**5.16b · `use` · Safe-room exit**

- **Where:** The latch on the station's front door, back out onto the portal apron and the head of the cutting. The fan controls aren't in here: the ventilation panel is in the fan house on top of the portal, up a stair cut into the cutting's north wall.
- **HUD:** `Open the safe room door`
- **Radio:**
  - Nori: "'Barrier opens with ventilation on.' Panel's in the fan house. On top of the portal."
  - Dot: "Those fans roar like a jumbo jet. Start them and every sleeper in the cutting comes to complain."
  - Mochi: "Up the stairs, fans on, hold the roof, then in. Four-stop route."
- **Flags:** opens: station door

**5.17 · `use` · Crescendo 3 (the tunnel fans) (new, split from the old 5.14b)**

- **Where:** The fan house on top of the west portal (storey 2): up a stair of about 10 tiles cut into the cutting's north wall from the apron, a small plant room with the ventilation panel (JET FANS 1–6, a big START), and a flat roof with a parapet over the portal face. The roof looks straight back down the cutting, the longest open sightline in the part (about 150 m of road), which is the Stargazer's place. From the plant room's back door a short mesh **fan gallery** runs in under the tunnel's ceiling, just inside the mouth among the first jet fans, and its rail looks straight down the lit tube: about 30 tiles away, against the bright disc of the far mouth, Lou on his mattress, his nose bubble swelling and the gusts pushing dust down the tube toward the team. The fans start with a jet-engine roar and every sleeper in the cutting comes to hush them: up the road from the depot, and sliding down both banks onto the apron. Hold the roof (the stair and a service ladder at its far end are the two ways up) until the fans reach speed and the barrier lifts.
- **HUD:** `Start the tunnel fans`
- **Radio:**
  - Pip: "Hear that? That's not the fans. That's snoring. That's BOSS snoring."
  - Wren: "Big snores mean big lungs. When he breathes in, something has to give. Watch his nose."
  - Taro: "Look down the tube through the telescope. There's his nose. Watch the bubble grow."
  - Mochi: "Hold the roof till the barrier's up! Then down the stairs and in!"
- **Flags:** horde · holdout 35 s · opens: portal barrier, station tunnel door, east portal control room door (reachable only once the Snorer has rolled clear of the mouth)

**5.18 · `gather` · Signature boss: the Snorer (part end)**

- **Where:** Maple Tunnel: a long straight tube with three lanes and abandoned cars staggered along all of them, sleepers dozing in the seats. Across the far (east) mouth lies the **Snorer**: Big Lou, a long-haul trucker, asleep on the mattress from his own cab, sideways across the exit. He never gets up. Every 6 s he snores. The exhale (2 s) is a gale reaching 18 m down the tube from his face that blows over anyone not behind a car, and it wakes a few sleepers in the cars nearby. The inhale (2.5 s) swells a bubble on his nose, and that's when to dash up to the next car. Burst the bubble at its biggest (200 damage breaks it; shots on the bubble count x3) and he chokes awake for 5 s and takes double damage, then rolls over into another lane, so every bit of cover changes. After three rolls, or when his health runs out, he rolls out of the mouth and down the embankment, still snoring, and the exit is clear. From the fan house to the barrier and through the tube to the control room is about 150–200 m. Supplies are in the maintenance station just before it. The step ends in the east portal control room beyond the mouth, which is also part 2's start room. Pip names him **Rumble Strip**.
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
| 13  | Noticeboard in the Drivers' Lounge (safe room)                  | SWEET DREAMS DRIVERS' LOUNGE. Showers $2. Pies till 10. NO SLEEPING ON THE SOFAS. This means you, Lou. (You know which Lou.) Marj                                                                                      |
| 14  | Run sheet on the dash of Lou's lorry, the Maple Cutting         | LOU'S RUN SHEET. Thurs: Pinecone Hollow to Pillow Point. Load: 9,000 pillows (Dreamwell). Pie at Sweet Dreams. Do NOT nap in the cab, Louis. Last time you snored the windows out.                                     |
| 15  | Whiteboard by the highways depot gate                           | MAPLE HILL DEPOT. HEATWAVE: 31°C in the cutting!! Buses boiling over at the top of the hill all week. Spare coolant: stores cage, gritter cab, salt dome gantry. PUT THEM BACK. Gritters off till November. Mo         |

**Map designer notes:** From the start refuge's door, the whole job should read in one look: the jam, the tanker across the lanes, the EXIT 11 gantry with the olive trucks under it, and far off in the hills the notch of the Maple Cutting, the depot's white salt dome near its top and the dark arch of Maple Tunnel with its name over the portal. Sleepers' slipper-and-pillow trails on the deck all point west, back toward the bus and the Bell; let them read as "this is where they came from", against the flow. The way markers along the critical path are Pell's trail (the eye mask on the guardrail by the second crossover, where 5.2 turns back) and the roadworks' own yellow DIVERSION road signs: at the two crossovers on the deck, and under the viaduct, where they point west along Flats Road from the off-ramp's landing yard to the on-ramp. In the cutting, Pell's trail goes on: a little monogrammed G.P. earplug case ("Executive Rest Kit") on the depot gate's post, where the bus stops. Lou's trail runs alongside it: his open lorry, the mattress scuffs up the road from its cab, and the run sheet on its dash (note 14), with his name also on the lounge noticeboard (note 13), so by the time Dot names him in 5.16 the players have met him three times without seeing him. Car-alarm traps cluster on the deck in 5.2 and along both edges of the escort lanes in 5.4 and 5.14 (deck and cutting alike), never in the bus's own lane, so stray fire is what sets them off. Security alarms go only on doorways: the shop's front doors, its side door and the café doorway (facing each other across the drum route's alley), and the back office (the 5.11 switch). Under-Bed hide spots: the first under a hatchback four tiles from the refuge door, slippers lit by the sun and plainly visible from the door, as the teaching spot; then under cars along the jam and the escort lanes, under the camper van by the forecourt, under the trailers and the car row in the truck park, and under cars on the east deck and in the cutting's jam. Keep them out of the roadworks compound and the highways depot, which are the Hardhats' places, and out of the fan house, the apron and the tunnel arena. The deck has long east-west sightlines with heavy glare (a sniper's road), while under the viaduct the pillar rows make short, broken sightlines in cool shade. The joint repair is a hole in the deck seen from three sides: from the deck as a closed span with barriers, from the off-ramp's slip lane as an open drop beside the parapet, and from below as daylight falling through onto the scaffold platform. The rest stop's tall Snoozle-on-a-pillow sign is visible from the deck and from under the viaduct, so the on-ramp's destination reads early. Put a PUMP 4: HGV DIESEL sign over the island and a MASTER SWITCH label in the office, both lit, so the two halves of the split find each other. The bus moves in the two escorts and once off-screen, so it has four positions: on the hard shoulder outside the refuge (5.1–5.3), on the Exit 11 lay-by at pump island 4, outside the service gate (from the end of 5.4 to 5.13b), steaming at the highways depot gate (end of 5.14 to 5.15), and at the west portal barrier (from the moment the station door closes in 5.16 on). It never goes down the off-ramp or up onto the forecourt; the forecourt and the truck park are only its way out in 5.14. The cutting climbs steadily but stays on storey 1 (any ramp the builder allows); its rock walls are solid, and the banks the sleepers slide down are spawn edges, not paths. Sign the fan house's stair from the apron (FAN HOUSE, the tunnel crew's yellow spray at the stair's foot) and light the START button through the plant room's window, so 5.16b's "up the stairs" reads from the station door. The fan gallery is the teaching view for the boss, so keep it short (4–5 tiles), fenced and fight-free: the mouth of the tube under it must be tall enough for a storey-2 walkway, or, if the storey stack can't do that, give the plant room a wide window onto a straight vent shaft that frames the tube, Lou and the far daylight disc. If the boss only exists from 5.18, a mattress-and-silhouette prop with the bubble animating on the 6 s cycle does the job.

**Stretch targets (part 1), critical-path metres:**

| Stretch                          | Was  | Target    | What fills it                                                                                                                          |
| -------------------------------- | ---- | --------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 5.1 refuge → 5.9 shop stockroom  | 1238 | 1000–1250 | unchanged: jam, escort 1, winch, under the viaduct, keys, crane run                                                                    |
| 5.9b → 5.13 Drivers' Lounge      | —    | 850–1000  | carry, split, Brute loop round the truck park (~300 m; lengthen this if short)                                                         |
| 5.13b → 5.16 maintenance station | —    | 850–1000  | escort 2 (~550 m: forecourt and exit lane ~150, last spans ~75, cutting ~125 plus the abutment), depot loop ~250, depot to station ~40 |
| 5.16b → 5.18 end (boss)          | 122  | 150–200   | stair up to the fan house, the fan holdout, down and through the tube                                                                  |

**The Snorer's arena (Maple Tunnel):** a straight tube about 30 tiles long and 9 wide: three 3-tile lanes, so a Brute-size body has room in every lane. Lou and his mattress fill the east mouth (he is the door; the end zone is behind him and opens only when he rolls out). The last 9 tiles in front of him are the gale zone. Cars are staggered so each lane has one every 4–6 tiles, a 2.5 s dash apart, and offset from the cars in the next lane, so when he rolls lanes the safe side of every car changes. Cars are low, imperfect cover: a car shelters you from his current lane, not from all three. Sleepers sit in some of the cars as commons that his exhales wake. No sleepers wait loose in the tube (density 0 apart from the cars). The tube is lit by its own sodium lamps; the bright disc of daylight behind Lou makes his silhouette and the bubble easy to read. Suggested team-call banner when he inhales: `Breathing in! Pop the bubble!`. Supplies (ammo and a medkit) sit inside the maintenance station's tunnel door. The embankment outside the east mouth is where he rolls off, snoring; in part 2 he lies on the beach at the foot of the hill, a non-hostile prop.

---

#### Part 2: The Coast Road

**Setting:** The coast road from Maple Tunnel's east portal, which sits high on the hillside: Route 9 zigzags down the slope in three long hairpins to the shore, then runs east as a two-lane road between the sea wall and the hill. Halfway along, a slewed coach closes it, and the way round is the beach below the sea wall: soft sand, a row of beach huts on stilts, and Sandy's Beach Shop, whose back door opens on the sand and whose front opens on a lay-by with a coin telescope. Big Lou lies asleep on the beach where his roll down the hill ended. Near the motel the road is pinched by a pile-up of alarmed cars, and past the motel a rockfall off the headland buries it. The Forty Winks Motel: two storeys of rooms round a kidney-shaped pool, an outside gallery upstairs, a sleepy-moon neon sign on the roof, an office with a linen room behind it (the linen room's back door opens on the pool deck), a generator room and a pool plant room, a service lane down its sea side to a gate in the pool fence, and a car park with a valet stand and a hydraulic road blocker across its back exit. Behind the motel, the rear lane runs down to the coast-line railway: the Driftwood Crossing level crossing and its signal box. The railway runs on through Crumb & Daughter Auto Salvage, where flattened cars are stacked three storeys high, and under the Junction 12 interchange, where the Guard has a roadblock and a command post in the highways depot. Then the Junction 12 slip road back onto Route 9, the weigh station, the dunes between the road and the sea with the toll staff's boardwalk through them, and the toll plaza at the county line: eight booths, a fuel island under a canopy, the toll office with the staff car park behind it, a maintenance yard, an emergency turnaround on the hard shoulder, and the county-line boom. Three storeys: the coast road below the hairpins, the beach, the motel's ground floor and pool, the dunes, the railway, the scrapyard floor, the roadblock, the weigh station and the toll plaza (storey 0); the east portal, its control room and the top hairpin (the hairpins are the ramp down), the motel's upper gallery and rooms, the signal box's lever room, the weigh station office roof, the scrapyard crane's platform and the interchange flyover (storey 1); the Forty Winks sign catwalk on the motel roof and the scrapyard crane cab (storey 2). The upper gallery is an L along the motel's west and north wings, cut in two by its fallen awning halfway down the west side.
**Mood:** Late morning, sun high and hot, salt in the air. The sea is bright blue up to a flat lavender bank of fog a little way out, and it stays there.

**Intro card:**

> 10:50 a.m. Big Lou is snoring happily on the beach at the bottom of the hill, and the No. 9 is through Maple Tunnel. On this side Route 9 runs along the sea, and the sea has a fog on it. Lavender, in broad daylight. Somewhere ahead the Guard is holding a roadblock with sixty-one people behind it, and somewhere ahead a sleepwalker is leaving a trail of very expensive slippers.

**Requirements check:** start safe room 5.18b · checkpoints 5.22 (the linen room), 5.30 (the roadblock mess room), 5.34 (the toll office break room) · crescendos 5.25 (road blocker), 5.32 (weigh station) · collect 5.23 · split 5.24 · escort 5.31 (the whole convoy) · Brute 5.26 (the Valet) · Big Hold On 5.35 (carry: 2 fuel drums; Popcorn Gatling; Brute from the emergency turnaround) · escape 5.36

**5.18b · `use` · Start safe room (part 2)**

- **Where:** The east portal control room at Maple Tunnel's far mouth, high on the hillside (storey 1): a little control block with CCTV, a radio and a wide window over the coast. Through it: the sea, the lavender band of fog lying on it, the hairpin road zigzagging down the hill, and far below on the sand by a row of beach huts, Big Lou on his mattress at the end of a long furrow torn straight down the slope. The No. 9 idles outside the door.
- **HUD:** `Radio Dot from the portal`
- **Radio:**
  - Dot: "Lou's snoring at the bottom of the bank, happy as a clam. We're through, sweet peas!"
  - Wren: "You're past the Bell's reach now. Everyone asleep out there is up and walking."
  - Nori: "Look at the sea. There's fog on it. Lavender fog. In daylight."
  - Wren: "...That shouldn't be there. Nothing we made went to the coast. Not that I know of."
  - Taro: "Then we'll go and ask it."
- **Flags:** opens: control room door

**5.19 · `reach` · The hill road (reworked)**

- **Where:** Down from the portal on foot. The No. 9 can't come this way (Dot takes the back road inland and is off the map until 5.30). Route 9 zigzags down the hillside in three hairpin legs, each about 40 tiles long, a two-lane road with a low wall on the drop side, abandoned cars facing every way and sleepers wandering up and down it. Lou's furrow (flattened gorse, a burst pillow, his trucker cap on a wall) crosses every leg, straight down the slope: he took the short way. The slope between the legs is a steep bank, never a path. At the bottom the road turns east along the shore, the sea wall on one side and the hill on the other, sun on the water and the fog bank offshore, for about 50 tiles to the **slewed coach**: a Snoozeland day-trip coach across both lanes, nose against the hill and tail on the sea wall, the jam piled solid behind it. Beside it, the sea-wall steps go down to the sand. About 350 m in all, so this step carries the long radio set.
- **HUD:** `Follow the road down to the sea`
- **Radio:**
  - Taro: "Forty years I've watched the sky over this bay. Never seen the sea wear a fog like that."
  - Pip: "Wait. It's daytime. Why are they still sleepwalking?"
  - Wren: "Once they're under, the clock doesn't matter. Sun or moon, they keep dreaming."
  - Dot: "Truckers on my CB say a coach is stuck across the coast road. I'll take the back road round."
  - Dot: "Meet you at the Guard, sweet peas. Okafor's had the kettle on since ten."
- **Flags:** none

**5.20 · `reach` · The beach (new)**

- **Where:** Down the sea-wall steps onto the beach (still storey 0, a sand strip about 45 × 8 tiles under the sea wall): soft sand, deckchairs, dressing gowns and slippers trailing down to the water, and a row of beach huts on little stilts, an Under-Bed under the first one with its slippers in the sun. Big Lou lies at the end of his furrow by the huts, asleep on his mattress, harmless: every 6 s his snore flaps the hut doors and lifts a puff of sand. The way back up is **Sandy's Beach Shop**, built into the sea wall: in at its back door on the sand, through the shop (buckets, spades, ice lollies, sun cream; a security alarm over the front doorway, its sensor sweeping the shop floor), and out of the front onto the coast-road lay-by with the coin telescope, east of the coach. About 200 m.
- **HUD:** `Go round by the beach`
- **Radio:**
  - Mochi: "Coach across the road. Detour! Down the steps, along the sand, back up through the shop!"
  - Pip: "Rumble Strip! He rolled all the way down. Boss defeated. Boss... napping."
  - Taro: "Let sleeping truckers lie. Walk round the mattress."
  - Nori: "Slippers sticking out under that hut. Under-Dude. And an alarm over the shop's front door."
- **Flags:** none

**5.21 · `reach` · The motel's back way (new)**

- **Where:** East from the lay-by along the coast road toward the Forty Winks, whose unlit sleepy moon has been in view since the tunnel. Just short of the motel, a pile-up of cars, every one with a Snoozle alarm, chokes the road: the way through is a gap between the wrecks and the sea wall, 2–3 tiles wide and about 15 tiles long, with an Under-Bed under one of the wrecks. The pile-up runs on across the motel's front: the office door and the car park's entrance (CAR PARK FULL, the valet's chain across it) are boxed in by cars, and past the motel a rockfall off the headland buries both lanes (ROAD CLOSED). So the way in is round the back: down the service lane along the motel's sea side, past bins, laundry carts and the humming outside wall of the pool plant room, to the gate in the pool fence. About 200 m.
- **HUD:** `Sneak round the back of the motel`
- **Radio:**
  - Nori: "Every car in that pile-up has an alarm. One stray shot and the whole street sings."
  - Pip: "Stealth section! Nobody sneeze."
  - Mochi: "Front's boxed in. Tradesman's entrance! Round the back, past the bins!"
  - Dot: "The Forty Winks? Oh, I know it. Lovely pool. Terrible jingle."
- **Flags:** opens: linen room pool door

**5.22 · `gather` · Checkpoint safe room**

- **Where:** Through the pool gate onto the pool deck: the kidney pool glittering, sunbeds, a couple of sleepers drifting on inflatables, two storeys of rooms round it, the neon sleepy moon unlit on the roof. The safe room is the linen room behind the office, entered by its back door off the pool deck (red door): shelves of folded towels, a laundry radio. Its window looks out over the car park, where the back exit is shut by a steel road blocker raised out of the tarmac. About 50 m from the gate.
- **HUD:** `Get into the motel's linen room`
- **Radio:**
  - Nori: "Pool sign: 'No running. No diving. No napping on the sunbeds.' Two out of three."
  - Taro: "My Hana and I stayed here once. She stole a towel. I still have it."
  - Mochi: "Red door off the pool deck! Everybody in!"
- **Flags:** checkpoint · closes: linen room pool door

**5.22b · `use` · Safe-room exit**

- **Where:** The latch on the linen room's inner door, into the motel office: the clerk's desk and ledger, a WAKE-UP CALLS 6:30 TO 8 sign, and a security alarm over the boxed-in front door, its sensor sweeping the office floor. The office's side door opens at the foot of the north stairs.
- **HUD:** `Open the safe room door`
- **Radio:**
  - Dot: "The car park's back gate has a steel blocker up. Needs the motel's power."
  - Nori: "Generator room needs a keycard. The clerk's ledger says she 'left it in a room.'"
  - Pip: "Which room?"
  - Nori: "It doesn't say."
- **Flags:** opens: linen room office door

**5.23 · `collect` (1 keycard) · Room search**

- **Where:** Out of the office's side door and up the north stairs to the north gallery (storey 1) and west along it to the corner. Halfway down the west gallery the awning has come down across it in a heap (AWNING DOWN), splitting the gallery in two, so the way on is room to room: in at room 21, the only room open to the gallery, and south through the connecting doors of rooms 22 to 24. (The south stairs climb only to the cut-off south half of the west gallery, a dead end.) Every bed has an Under-Bed under it. The keycard is in room 24, the night clerk's crash room, on the bedside table next to a Snoozle alarm clock. Optional: from room 24's back window a ladder climbs to the Forty Winks sign catwalk on the roof (storey 2), a rifle perch over the pool and the car park.
- **HUD:** `Find the generator room keycard`
- **Radio:**
  - Taro: "Look under every bed before you walk past it. My mother taught me that."
  - Pip: "Under-Dudes in a MOTEL. This is their natural habitat."
  - Mochi: "Room service! ...No? Okay. Room by room, team."
  - Nori: "Room 24 says 'Do Not Disturb.' We're going to disturb."
- **Flags:** opens: generator room door

**5.24 · `split` · Breaker and pool pump**

- **Where:** The breaker board in the generator room under the north stairs, and the pump lever in the pool plant room at the south end, facing each other across the pool, about 30 m apart. Both pulled inside the window drops the road blocker, whose hydraulics share the pool pump. Sleepers drift up from the beach between the two teams.
- **HUD:** `Pull the breaker and the pool pump`
- **Radio:**
  - Nori: "Breaker label: 'Car park blocker runs off the pool pump. Pull both together.'"
  - Pip: "Who designed this motel? A game designer?"
  - Mochi: "Two and two! Breaker team north, pool team south. Call it when you're ready!"
- **Flags:** split (the breaker board in the generator room + the pump lever in the pool plant room; window 6 s, solo 30 s)

**5.25 · `holdout` · Crescendo 1 (the road blocker)**

- **Where:** The power comes back all at once. The road blocker starts sinking into the tarmac, slow and grinding, the sleepy-moon neon sign lights up on the roof, and the motel PA plays its jingle on a loop ("Forty Winks, Forty Winks, rest your eyes and..."). Sleepers pour in from the beach and the coast road. Hold the pool deck and the north gallery until the blocker is flush. The north gallery (storey 1) is the perch. Because the fallen awning cuts the gallery in two, the only way up to it is the north stairs at its east end, by the generator room: one choke point to hold, with the whole pool deck below in view.
- **HUD:** `Hold on while the blocker sinks`
- **Radio:**
  - Dot: "Oh, that jingle. It's on the radio every night. Every sleeper on the beach will hum along."
  - Taro: "Up on the gallery, everyone. Only one stair up, so we watch that one."
  - Pip: "Pool party! Nobody go in the pool."
- **Flags:** horde · holdout 75 s · opens: car park road blocker

**5.26 · `reach` · Brute: the Valet**

- **Where:** The motel car park: guests' cars in neat rows, a valet stand with a key board and a name badge, car alarms on almost every car. The Brute is the **Valet**, a huge sleeper in a red waistcoat and bow tie who is still parking: he shoves cars out of his way one at a time, so the cover moves. The goal is the back exit where the blocker sank, onto the rear lane.
- **HUD:** `Get across the car park`
- **Radio:**
  - Pip: "He's parking cars. By HAND. Parallel Parker!"
  - Nori: "Name badge: 'Hi, I'm Kev. Happy to park you!' Let's not get parked."
  - Mochi: "Don't hide behind a car he can push! Keep moving!"
- **Flags:** brute

**5.27 · `reach` · Level crossing**

- **Where:** Down the rear lane behind the motel, through drifts of blown sand, to the Driftwood Crossing level crossing: barriers up, bells silent, a string of freight wagons standing right across the road. Beside the rails lie a silk slipper monogrammed G.P. and a phone, face up, ringing. The signal box stands on the far side of the line, its stairs on the outside.
- **HUD:** `Head down to the level crossing`
- **Radio:**
  - Nori: "One slipper. Silk. Monogrammed G.P."
  - Mochi: "And a phone, still ringing. '9:00, board meeting.' Somebody's late for work."
  - Taro: "Gideon Pell. Walking east in his slippers. Well. In one of them."
  - Wren: "He's sleepwalking to the office. Of course he is. He never took a day off in his life."
  - Dot: "Those wagons are parked right across the crossing. The signal box can shift them."
- **Flags:** none

**5.28 · `use` · Signal box**

- **Where:** The Driftwood Crossing signal box: the locking room below (storey 0), the lever room up the outside stairs (storey 1), long windows on the line. Throw the points lever and the wagons roll off the crossing into the loop siding, clanking downhill. The logbook lies open on the lever frame.
- **HUD:** `Throw the points in the signal box`
- **Radio:**
  - Nori: "Logbook. '2:55 a.m. The 2:10 coast freight. One lavender tanker on the tail.'"
  - Nori: "'Bound for Pillow Point.'"
  - Wren: "That's it. That's my thirteenth tanker. He sent it down the coast line."
  - Dot: "Pillow Point, then. That's where the No. 9 is going, sweet peas."
  - Pip: "Main quest updated!"
- **Flags:** opens: level crossing (the wagons roll clear)

**5.29 · `reach` · Scrapyard**

- **Where:** The team goes on foot along the railway through Crumb & Daughter Auto Salvage: flattened cars stacked three storeys high make solid walls along narrow lanes (shotgun range), with a crusher and a magnet crane. Every bonnet is open and every battery tray empty, so there are no car alarms here. Under-Beds lie under the bottom row of hulks. Optional: ladders up the crane's tower reach its platform (storey 1) and its cab (storey 2), a perch over the lanes. The step ends where the railway runs under the Junction 12 interchange.
- **HUD:** `Cut through the scrapyard`
- **Radio:**
  - Dot: "Back road's nearly done, sweet peas. I'll be at the Guard before you."
  - Okafor: "Railway runs straight under our roadblock. Quickest way in on foot."
  - Nori: "No batteries in any of these cars. So no alarms. Small mercies."
  - Taro: "Every car in here was somebody's pride and joy once."
- **Flags:** opens: roadblock mess room door

**5.30 · `gather` · Checkpoint safe room**

- **Where:** The Guard roadblock under the Junction 12 interchange, in the flyover's shade: jersey barriers, sandbags, the convoy's two olive trucks with their canvas backs rolled up (the 61 inside, waving, thermos cups on the tailgates), and the highways depot the Guard took over. The safe room is the depot's mess room (red door), with Okafor's desk and Tuttle's clipboard on it.
- **HUD:** `Get inside the Guard roadblock`
- **Radio:**
  - Okafor: "There they are. Hold your fire, section. Those four are ours."
  - Tuttle: "Sixty-one, all present. Sixty-five, counting you four. Welcome aboard."
  - Mochi: "Hi, everybody! We've been one stop behind you all night!"
  - Pip: "We found your clipboard at the mall! You're basically famous."
- **Flags:** checkpoint · closes: mess room door

**5.30b · `use` · Safe-room exit**

- **Where:** The roadblock gate switch in the mess room. It opens the mess room's yard door and lifts the roadblock's boom across the slip road. The No. 9, in off the back road, is already parked at the head of the convoy in front of the two trucks, facing up the slip road.
- **HUD:** `Open the roadblock gate`
- **Radio:**
  - Okafor: "Weigh station, then the toll plaza at the county line. Your bus leads. We follow."
  - Dot: "Me at the front? Sweet pea, I've been at the front of a bus queue since 1979."
  - Taro: "Rest a minute first. A long road is shorter on a full stomach."
- **Flags:** opens: mess room yard door, roadblock gate

**5.31 · `escort` · The whole convoy**

- **Where:** The No. 9 leads the convoy (the bus and both Guard trucks) up the Junction 12 slip road (about 60 tiles, climbing to the main carriageway) and east along Route 9 between the hill and the dunes (about 190 tiles), the longest escort of the chapter, about 500 m, roughly twice leg 1. Sleepers come down off the dunes, the road ahead blocks often, and the verges are lined with car alarms. A jackknifed lorry closes the main carriageway at the end, so the convoy turns into the weigh station's fenced lane. The leg ends with the convoy parked in the weigh lane, the bus on the scale.
- **HUD:** `Walk the convoy to the weigh station`
- **Radio:**
  - Okafor: "Convoy, move out. Follow the bus. If the bus stops, you stop."
  - Tuttle: "And nobody naps. Headcount every five minutes."
  - Dot: "Three vehicles, four sweet peas. Stay close and clear the road."
  - Mochi: "Biggest delivery of my life. Two trucks, one bus, sixty-one passengers!"
- **Flags:** escort: convoy (the No. 9 leads, two trucks follow; route: the Junction 12 slip road to the weigh station scale)

**5.32 · `holdout` · Crescendo 2 (the weigh station)**

- **Where:** The Route 9 weigh station: a fenced lane with a platform scale, a little office and an exit gate that only opens when the scale reads zero. The convoy crosses one vehicle at a time, the scale takes ages to settle after each, and the OVERWEIGHT bell rings the whole time. Hold the weigh lane. Sleepers come down off the dunes, up the lane behind the convoy and through a hole in the dunes' fence straight onto it. The office roof (storey 1, a ladder at the back) is the perch. When the gate lifts, the convoy rolls on to the toll plaza ahead of the team. The gate drops again behind the last truck, sleepers pile onto the scale after it, and with them on it the scale never reads zero, so the team's way on is the hole in the dunes' fence.
- **HUD:** `Hold on while the convoy weighs in`
- **Radio:**
  - Nori: "'Exit gate opens when the scale reads zero.' The bell rings until it does."
  - Okafor: "One vehicle at a time over the scale. Three weigh-ins. Hold them off."
  - Pip: "Why is EVERYTHING on this road loud?"
  - Dot: "And nobody look at the number when it's my turn, sweet peas."
- **Flags:** horde · holdout 90 s · opens: weigh station exit gate (for the convoy only; it shuts behind the last truck)

**5.33 · `reach` · The dunes (new)**

- **Where:** Through the hole in the dunes' fence beside the weigh lane and onto the toll staff's boardwalk, which winds east through the dunes between the road and the sea: a plank walk 2–3 tiles wide between dune crests a storey high, marram grass, sand blown across the planks, short sightlines where sleepers come over the crests from the beach side. The sea and the fog bank are on the left the whole way, and the toll plaza's canopy and its LAST FUEL sign show over the dunes ahead. The boardwalk comes out in the toll staff car park on the plaza's north side, behind the toll office: a handful of staff cars (alarmed, one with an Under-Bed under it). About 250–300 m. The convoy is out of sight on the plaza, so this is the team alone between two loud places.
- **HUD:** `Cut through the dunes to the tolls`
- **Radio:**
  - Okafor: "Gate's shut behind us. Scale won't read zero with sleepers sat on it. Come round by the dunes."
  - Pip: "The scale is weighing SLEEPERS now. Overweight! Ha. ...Sorry."
  - Nori: "Sign: 'Toll staff path. Keep to the boardwalk. Mind the terns.'"
  - Tuttle: "Convoy at the tolls. Sixty-one, all present. Waiting on four."
  - Mochi: "Last leg! Boardwalk, staff car park, back door. Go, go!"
- **Flags:** opens: toll office back door

**5.34 · `gather` · Checkpoint safe room**

- **Where:** The convoy has pulled up at the toll plaza's fuel island under the canopy. The team comes off the boardwalk through the staff car park and in by the toll office's back door (red door) to the break room: lockers, a microwave, a CCTV wall of the toll lanes, and the booth 4 log on the counter. The front room beyond opens on the plaza on the island's north side. A sign over the island: LAST FUEL BEFORE PILLOW POINT. About 40 m from the boardwalk's end.
- **HUD:** `Get into the toll office`
- **Radio:**
  - Okafor: "Trucks are thirsty after that haul road. We fill up, then we go. Your bus too."
  - Dot: "Last fuel before Pillow Point. I'm not running dry in a fog, sweet peas."
  - Tuttle: "Booth 4's log. A man in one silk slipper walked through the barrier at 10:40."
- **Flags:** checkpoint · closes: toll office back door

**5.34b · `use` · Safe-room exit**

- **Where:** The office's plaza door switch, through the front room onto the plaza. It also unlocks the emergency turnaround gate on the hard shoulder behind the fuel island (the finale's lane C). Take your time: nothing spawns until someone starts the pump.
- **HUD:** `Open the plaza door`
- **Radio:**
  - Mochi: "Ready check! Medkits, ammo, espresso. Anyone need the bathroom?"
  - Nori: "That switch opens the emergency turnaround too. Behind the pumps. Someone watch it."
  - Taro: "Take your time. The road will wait. The sleepers won't."
- **Flags:** opens: plaza door, emergency turnaround gate

**5.35 · `use` · Big Hold On (finale)**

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

**5.36 · `gather` · Chapter end (vehicle)**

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
| 13  | Trucker's cap on the hill road wall, Lou's furrow | Trucker's cap, LOU stitched on the brim. Smells of diesel and pie. Inside the band: "If found, return to channel 9."                                                                                 |
| 14  | Chalkboard in Sandy's Beach Shop                  | SANDY'S BEACH SHOP. Buckets, spades, ice lollies, sun cream. 7:40: everybody's gone down to the water in their dressing gowns?? Gone to see. Back in 5 mins. S                                       |
| 15  | Sign at the boardwalk's start, by the weigh lane  | COUNTY LINE TOLLS. Staff path through the dunes. Keep to the boardwalk. Mind the terns. No napping in the dunes (yes, even on breaks).                                                               |

**Map designer notes:** The fog bank on the sea is the part's constant landmark: a flat lavender band a little way offshore, visible from the control room window, the hill road, the coast road, the beach, the gallery, the sign catwalk, the signal box and the dunes, and it never comes ashore. The Forty Winks sleepy-moon sign is visible from the tunnel mouth and from every hairpin so the motel reads as the next stop. The coast road must never read as one straight jog: the hairpins turn the view three times, the slewed coach is visible from the bottom hairpin as the reason for the detour, and the beach shop's door on the sand is lit and signed (SANDY'S, a bucket-and-spade board) so "back up through the shop" needs no words. Big Lou on the beach is a landmark, not a fight: give him room (no spawns within 8 tiles), and his furrow, cut straight down the slope and across every hairpin, is the visual joke that he took the short way down. The pile-up near the motel is the part's alarm lesson: a narrow squeeze with alarms on both sides, an Under-Bed in it, and no reason to shoot if the team is careful. Box in the motel's front completely (cars nosed into the office door and the CAR PARK FULL chain across the car park entrance), so the Valet's car park is unreachable before 5.26 and the service lane down the sea side is the only way in. Sleepers' trails here run the other way, down to the sand: dressing gowns and slippers from the motel rooms to the beach, which the beach step walks right across. The trail along the critical path is Pell's: a line of footprints in the sand drifts on the rear lane, one bare foot and one slipper, leading to the crossing; an empty HX-9 Pillow Mist bottle ("complimentary") on the track in the scrapyard; and the silk belt of his dressing gown snagged on the roadblock's wire. Car alarms cluster in the pile-up by the motel (5.21), in the motel car park (dense, around the Valet, so his pushing sets them off), in the toll staff car park, and along the 5.31 verges; a few on the hill road; none in the scrapyard, where every bonnet is open and every battery tray empty, which should read at a glance. Security alarms go on the motel office's front door (its sensor sweeps the office floor the team crosses in 5.22b), the generator room door (the 5.24 north team's door) and the front doorway of Sandy's Beach Shop. Under-Bed hide spots: under the first beach hut, slippers in the sun, as part 2's first sighting; under a wreck in the motel pile-up; under every bed in rooms 21–24 and in the two open rooms of the north wing, with room 21's slippers poking out in the sunlight from the window; under cars in the motel car park; under the bottom row of hulks in the scrapyard; under one staff car behind the toll office. None in the toll plaza arena. The fallen awning splits the upper gallery: from the north stairs the gallery runs west and round the corner to room 21 and stops at the heap, and the south stairs reach only the stub beyond it; put the AWNING DOWN sign where the team first sees the heap, so "room to room" needs no explanation. Sightlines: long and bright down the hairpins and along the coast road; open but low on the beach, under the sea wall; medium round the pool, with the gallery looking down on it; tight and walled in the scrapyard; short and broken by dune crests on the boardwalk; wide open on the plaza. Name badge on the valet stand: HI, I'M KEV. HAPPY TO PARK YOU! The weigh station gets a big ZERO TO EXIT sign over the gate and a scale readout that counts down. At the roadblock, the 61 are props: hands waving over tailgates, thermos cups, a kid's drawing of the No. 9 taped to a truck. Signal box: label the lever (POINTS: LOOP SIDING) and light the logbook on the frame. The weigh station's gate drops back behind the last truck in 5.32, and the hole in the dunes' fence next to the weigh lane (the one the sleepers used during the holdout) gets a BOARDWALK sign and a lamp, so the way on reads. The bus's position changes between steps: idling outside the control room (5.18b), then off the map on the back road from 5.19 while the team goes on foot, then at the head of the convoy in the roadblock yard (5.30 on), on the weigh station scale with the trucks behind it (end of 5.31 to 5.32), and at the toll plaza's fuel island, parked along it behind the gun's nest, from 5.33 for the finale and the escape (5.33–5.36). It is the same bus throughout: the one that leads the convoy onto the scale is the one at the fuel island.

**Stretch targets (part 2), critical-path metres:**

| Stretch                             | Was  | Target    | What fills it                                                                                                  |
| ----------------------------------- | ---- | --------- | -------------------------------------------------------------------------------------------------------------- |
| 5.18b portal → 5.22 linen room      | 324  | 800–950   | hairpins ~250, coast road to the coach ~100, beach and shop ~200, pile-up and service lane ~200, pool deck ~50 |
| 5.22b → 5.30 roadblock mess room    | 1234 | 1100–1250 | unchanged: keycard, split, blocker, Valet, crossing, signal box, scrapyard                                     |
| 5.30b → 5.34 toll office break room | 570  | 800–900   | convoy escort ~500 (slip road ~120, Route 9 ~380), weigh lane ~60, dunes boardwalk 250–300, staff car park ~40 |
| 5.34b → 5.36 finale and escape      | 66   | exempt    | Big Hold On                                                                                                    |

**The toll plaza (Big Hold On):** the plaza runs west to east: the eight booths in a row across the road, then the open apron, then the fuel island under its canopy with the toll office on its north side, then the county-line boom. Keep at least 25 m of open apron between the nest and the booths, with nothing taller than the sandbags in between, so the gun looks straight down both booth rows. Sign and light the booth rows for the gunner (NORTH BOOTHS in teal, SOUTH BOOTHS in gold) so "Both booth rows!" matches what they see. The booth cage between booths 4 and 5 gets a big gold FUEL DRUMS label and a lamp, readable from the nest in two seconds. The maintenance yard by the turnaround gets a second, smaller FUEL DRUMS label in red, so the choice reads. The turnaround is signed EMERGENCY VEHICLES ONLY and lit: it's the one thing the gunner can't see, which is why somebody else watches it. Cover on the apron is low and imperfect: the toll islands' kerbs, a couple of cars, the canopy pillars. The arena has no sleepers waiting (density 0). The county-line boom is the bus's exit, nothing more.

---

## 3. Chapter transitions

- **4 → 5:** At sunrise the No. 9 crosses the old bridge with the Morning Bell ringing behind it and joins the tail of Okafor's convoy, heading east on Route 9. Past the ridge the Bell fades out. By nine the bus is nearly dry, stuck in a jam on the viaduct, and Wren comes on the radio.
- **5, part 1 → part 2:** Big Lou rolls out of Maple Tunnel's east mouth and down the embankment, still snoring, and keeps rolling all the way down the hill to the beach. The team walks out into the east portal control room, the end zone of part 1's map and the start room of part 2's, and the No. 9 drives through the tube behind them.
- **5 → 6:** At the county line the convoy turns north for the reception camp, and the No. 9 turns south down the Pillow Point road into the edge of the fog. It reaches the Pillow Point sea wall in the early afternoon. The road beyond is buried in sand and sleepers, so Dot parks against the sea wall, and the team goes on foot from the lifeguard station on the boardwalk.
