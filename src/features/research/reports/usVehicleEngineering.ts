/**
 * US Vehicle Engineering: the paper beside /vehicles (Research v2).
 * Import-free pure data module so plain Node tests and Next.js builds share one source.
 * Every source listed was opened while this was written (26 Dec 2026). Excerpts are short quotes copied from those
 * pages, or say that they are paraphrases. Figures read only in search results stay on the page and out of here.
 */
const T0 = 1798352400000;
const MIN = 60000;
const OPENED = "undated page, opened 26 December 2026";
const wikiReach = { level: 4, audiences: ["general readers"], evidence: "A general encyclopedia article anyone can edit.", measured: false };

export const US_VEHICLE_REPORT = {
  version: 1,
  kind: "report",
  id: "us-vehicle-engineering",
  title: "Six Common US Cars, Six Ways to Build One",
  subject: "Vehicle Engineering",
  question: "Why are six cars you can see on any US street built so differently underneath?",
  status: "done",
  startedAt: T0,
  updatedAt: T0 + 60 * MIN,
  by: { code: "VEHICLES", emoji: "🚙" },
  premises: [
    { id: "p1", text: "A car's layout follows its main job: carrying loads, crawling over rocks, saving fuel, or going fast." },
    { id: "p2", text: "Gears, axles, springs and tyre grip follow simple sums, so the effect of each choice can be worked out." },
    { id: "p3", text: "Electric motors change the layout most, because they pull from standstill and can turn motion back into charge." },
  ],
  thinking: [
    { at: T0, kind: "plan", text: "Pick six cars that differ in one big way each: frame, axles, gearbox, power source or driven wheels.", sources: ["jeep-spec", "honda-spec"], learn: "Two trucks with frames can still differ: one has leaf springs at the back, the other two solid axles on coils." },
    { at: T0 + 10 * MIN, kind: "wrote", fills: "frame-or-unibody", text: "Wrote up what holds each car together.", sources: ["jeep-spec", "wiki-model-y"], learn: "A battery pack can be a box under the floor or be the floor itself. The Model Y has been built both ways." },
    { at: T0 + 20 * MIN, kind: "wrote", fills: "engine-direction", text: "Wrote up engine direction, driven wheels and gearing, and worked out the Rubicon's crawl ratio by hand.", sources: ["jeep-spec", "honda-spec", "wiki-10r"], learn: "Honda's sheet does list the final drive, 3.941. It was first noted as missing." },
    { at: T0 + 30 * MIN, kind: "wrote", fills: "hybrid-split", text: "Wrote up the power split from the lab's tooth counts.", sources: ["ornl", "wiki-epicyclic", "wiki-hsd"], learn: "The share of engine torque each gear gets depends only on the teeth, never on the speed." },
    { at: T0 + 40 * MIN, kind: "wrote", fills: "one-gear-electric", text: "Wrote up the one-gear electric drive and energy recovery.", sources: ["afdc-electric", "afdc-hybrid", "wiki-model-y"], learn: "The gear figure and motor types in Tesla's manual were only seen in search results, so the paper labels them." },
    { at: T0 + 50 * MIN, kind: "wrote", fills: "axles-springs-grip", text: "Wrote up axles, springs, weight shift and lockers.", sources: ["wiki-live-axle", "wiki-strut", "wiki-weight", "wiki-lsd"], learn: "A longer car shifts less weight between its axles for the same braking." },
    { at: T0 + 60 * MIN, kind: "doubt", fills: "what-is-simplified", text: "Listed what is estimated. Several Ford, Toyota and Tesla pages could not be opened, so their figures are not used as evidence here.", sources: ["ornl", "auto-data"], learn: "A 2007 gear set is a fair way to teach the idea, but it is not proof of what is in the 2025 car." },
  ],
  sections: [
    {
      id: "frame-or-unibody", heading: "1. Frame or One-Piece Body", status: "done",
      body: "Every car needs something stiff to hold its wheels, engine and people together. There are two common answers.\n\nThe Ford F-150 and Jeep Wrangler use a ladder frame: two long rails joined by cross pieces, with the body bolted on top. The frame takes the towing and twisting loads. It is strong and easy to build different bodies on, but it adds weight and height.\n\nThe Honda Civic, Toyota Camry, Tesla Model Y and Ford Mustang use a unibody. The floor, sills and roof are welded into one box, and that box is the frame. It is lighter for its stiffness and sits lower.\n\nThe electric car adds a third question: is the battery part of the structure? The Long Range Model Y on the page has 2170 cells in a pack drawn as a flat box under the floor. Some Texas-built Model Ys used a structural pack with 4680 cells instead. They look the same from the street.",
      claims: [
        { id: "c1", text: "Model Y cars have been built both with 2170 cells and with structural packs using 4680 cells.", sources: ["wiki-model-y"] },
        { id: "c2", text: "The 2026 Wrangler has solid axles with links, a track bar and coil springs at both ends.", sources: ["jeep-spec"] },
      ],
    },
    {
      id: "engine-direction", heading: "2. Engine Direction and Driven Wheels", status: "done",
      body: "Turn the engine sideways and it lines up with the front axle. The gearbox tucks in beside it and two short half shafts reach the front wheels. That is the Civic and the Camry. No shaft runs under the cabin, so there is more room inside. The price is weight at the front: Honda lists 61% of the Civic LX's weight on the front wheels.\n\nPoint the engine along the car and it lines up with a driveshaft to the back. That is the Mustang. The F-150 and Wrangler add a transfer case, which sends a second shaft forward to the front axle.\n\nGears trade speed for pull. The F-150's automatic has ten ratios, from 4.696 down to 0.636. The Civic's CVT has no steps at all: it slides anywhere between 2.526 and 0.408, then a final drive of 3.941. The Rubicon goes the other way. In low range its crawl ratio is 5.13 x 4.10 x 4.0, which is 84.1. The engine turns about 84 times for one turn of the wheels, so the Jeep can creep over a rock slowly with plenty of pull.",
      claims: [
        { id: "c3", text: "The Rubicon manual's first gear, axle and low range multiply to a crawl ratio of about 84.1.", sources: ["jeep-spec"] },
        { id: "c4", text: "The 2025 Civic LX carries 61% of its weight in front and uses a CVT with ratios from 2.526 to 0.408.", sources: ["honda-spec"] },
        { id: "c5", text: "The Ford and GM 10-speed has ratios from 4.696 in first to 0.636 in tenth.", sources: ["wiki-10r"] },
      ],
    },
    {
      id: "hybrid-split", heading: "3. How a Hybrid Splits Power", status: "done",
      body: "The Camry has no ordinary gearbox. It has a planetary gear set: a sun gear in the middle, a ring gear around the outside, and planet gears between them on a carrier. The engine turns the carrier. The sun gear is joined to a generator. The ring gear leads to the wheels, with help from a drive motor.\n\nThe speeds are tied by one rule: sun teeth x sun speed + ring teeth x ring speed = all those teeth x carrier speed. So the generator can set the engine's speed by turning faster or slower, whatever the car is doing. That is why it feels like a CVT.\n\nThe torque split never changes. The Oak Ridge lab took apart a 2007 Camry and counted 30 sun teeth and 78 ring teeth. With those, 78 / 108 of the engine's torque, 72.2%, goes to the ring and 27.8% goes to the sun. The lab gives 3.542 for the gearing from there to the wheels.\n\nPower has to add up too. What the engine and battery put in equals what reaches the wheels, plus losses. The page leaves the losses out.",
      claims: [
        { id: "c6", text: "The 2007 Camry's power split has 30 sun, 23 planet and 78 ring teeth, with 3.542 overall gearing after it.", sources: ["ornl"] },
        { id: "c7", text: "In a planetary set the sun, ring and carrier speeds are tied together by their tooth counts.", sources: ["wiki-epicyclic"] },
        { id: "c8", text: "In Toyota's hybrid layout the generator is on the sun gear, the engine on the planet carrier and the drive motor on the ring gear.", sources: ["wiki-hsd"] },
      ],
    },
    {
      id: "one-gear-electric", heading: "4. One Gear and a Battery", status: "done",
      body: "A gasoline engine makes little torque at very low speed, so it needs several gears. An electric motor pulls hardest from a standstill, then holds steady power as it speeds up. One fixed gear is enough. The page uses 9:1 for the Model Y, a figure from Tesla's owner's manual that was read in search results only.\n\nThe Long Range car has a motor at each end, so there is no shaft between the front and the back.\n\nMotors also work backwards. In regenerative braking the wheels turn the motor, the motor makes electricity, and the battery stores it. A hybrid does the same with a much smaller battery. Three things limit it: what the motor can make, what the battery can take in, and what the tyres can hold. Friction brakes do the rest.\n\nHeat matters more in an electric car, because there is no hot engine to warm the cabin. The Model Y uses a heat pump and a valve with eight ports that moves coolant around the car.",
      claims: [
        { id: "c9", text: "In an all-electric car, power from the traction battery pack drives the motor that turns the wheels.", sources: ["afdc-electric"] },
        { id: "c10", text: "A hybrid's battery is charged by regenerative braking and by its engine, not from a plug.", sources: ["afdc-hybrid"] },
        { id: "c11", text: "The Model Y has a heat pump, and its Octovalve has eight ports for coolant.", sources: ["wiki-model-y"] },
      ],
    },
    {
      id: "axles-springs-grip", heading: "5. Axles, Springs and Grip", status: "done",
      body: "A solid axle joins two wheels with one rigid beam. When one wheel climbs a bump, the other one tilts too. The axle is heavy and moves with the wheels, which hurts the ride, but it is tough. The Wrangler has one at each end. The F-150 has one at the back, on leaf springs that carry the load and hold the axle in place.\n\nWith independent suspension each wheel moves alone. A MacPherson strut puts the spring, damper and upper pivot in one leg. It leaves width free for a sideways engine, which is one reason small front-drive cars use it.\n\nGrip depends on weight. Speed up and weight shifts to the back wheels; brake and it shifts to the front. This weight transfer is the car's weight x acceleration x the height of its balance point, divided by the wheelbase. It helps the rear-drive Mustang pull away and works against a front-drive car.\n\nAn ordinary differential lets one wheel spin away the power when it loses grip. A limited-slip differential, as in the Mustang, keeps some drive on both wheels. The Rubicon's lockers go all the way and turn both together.",
      claims: [
        { id: "c12", text: "On a solid axle the wheels are joined by one beam, and the beam adds to the weight that moves with the wheels.", sources: ["wiki-live-axle"] },
        { id: "c13", text: "A longer wheelbase reduces the weight that moves between front and back.", sources: ["wiki-weight"] },
        { id: "c14", text: "A strut leaves more width for the engine, which suits sideways engines and front-wheel drive.", sources: ["wiki-strut"] },
        { id: "c15", text: "A limited-slip differential keeps power from all going to one wheel.", sources: ["wiki-lsd"] },
      ],
    },
    {
      id: "road-drag", heading: "6. Drag on the Road", status: "done",
      body: "A moving car is held back by the air and by its rolling tyres. The US EPA publishes three numbers for each car it tests. Drag in pounds is A + B x mph + C x mph squared. The C part grows fastest, which is why fast driving costs so much.\n\nAt 70 mph the tested F-150 is held back by about 213 lbf and needs about 40 hp just to keep its speed. The Civic needs about 110 lbf and 21 hp. The Camry and Model Y sit close to the Civic. For some cars B is below zero. That is not a mistake: the three numbers are only a curve fitted to a test, and the total stays above zero.\n\nThe page takes drag off the pull at each speed. That gives a worked-out 0 to 60 time and the speed where pull and drag meet. That speed is not a top speed: a limiter or the tyres hold real cars lower. The tested Wrangler had a 3.45 axle, not the Rubicon's 4.10, so its drag figures are only an estimate for the Rubicon.",
      claims: [
        { id: "c18", text: "The EPA's 2024 row for the F-150 4WD 3.5L gives A 25.9, B 0.325 and C 0.03346, which is about 213 lbf at 70 mph.", sources: ["epa-2024"] },
        { id: "c19", text: "The EPA's 2025 row for the Civic 4Dr 2.0L gives A 27.55, B -0.1589 and C 0.01902, which is about 110 lbf at 70 mph.", sources: ["epa-2025"] },
        { id: "c20", text: "The EPA's 2025 row for the Model Y Long Range AWD rates it at 390 hp.", sources: ["epa-2025"] },
      ],
    },
    {
      id: "brake-heat", heading: "7. Where the Speed Goes When You Brake", status: "done",
      body: "A moving car holds energy: half its mass times its speed squared. Twice the speed means four times the energy. A 1,305 kg car at 60 mph holds about 469 kJ, and a stop has to put all of it somewhere.\n\nIn four of the six cars it all becomes heat in the discs. The front discs take more, because braking moves weight forward. The Camry and Model Y send part of it back to the battery first. How much depends on how hard you brake, since the battery can only fill so fast. A gentle stop saves a larger share.\n\nThe heat divided by the disc's mass, and by 460 J for each kilogram and degree C, gives the temperature rise. Disc weights are estimates here, so the page lets you change them. Ten stops in a row with no cooling is a worst case: real discs cool in the air between stops.",
      claims: [
        { id: "c21", text: "A hybrid charges its battery while it slows, so less of the stop turns to heat in the brakes.", sources: ["afdc-hybrid"] },
        { id: "c22", text: "Braking moves load toward the front wheels, and a longer wheelbase makes that smaller.", sources: ["wiki-weight"] },
      ],
    },
    {
      id: "body-lean", heading: "8. Why a Body Leans in a Turn", status: "done",
      body: "In a turn the tyres pull the car inward at road level, but its weight sits higher up. That tips the body toward the outside of the turn. The lean grows with weight, height and how hard you turn. Stiffer springs make it smaller.\n\nA sway bar joins the left and right wheels. When one side rises and the other drops, the bar twists and pushes back. On a rough trail that is a drawback, because it stops the axle from following the ground. The Rubicon can unhook its front bar with a switch.\n\nReal lean is only a few degrees, so the 3D view draws it three times larger. Spring and bar stiffness are estimates, so use the lean to compare bar on with bar off, not to judge a real car.",
      claims: [
        { id: "c23", text: "The Wrangler's front suspension has a stabilizer bar along with its solid axle and coil springs.", sources: ["jeep-spec"] },
      ],
    },
    {
      id: "what-is-simplified", heading: "9. What This Page Simplifies", status: "done",
      body: "The page is for learning how layouts differ. It is not a buying guide and not a towing guide.\n\nEngine curves are modelled between two published points, peak torque and peak power. Real curves have dips. Tyre grip is one number for every car. Drag comes from EPA tests of close matches, not always the exact car.\n\nMotor torque and power, the height of the balance point, spring stiffness and gearbox losses are estimates, and the page marks them. The gear set in the Camry is from the 2007 car, because that is the one a lab took apart. The 2025 unit is not confirmed.\n\nThe Mustang mixes years: power from the 2024 car, gearing from Ford's 2026 sheet. The Mustang's weight and wheelbase come from a car database, not from Ford.\n\nThe shapes are simple blocks placed to scale by wheelbase, track width and tyre size. They show what connects to what, not the real castings.",
      claims: [
        { id: "c16", text: "The 2024 Mustang GT is listed at 3,821 lb with a 107.05 in wheelbase and rear-wheel drive.", sources: ["auto-data"] },
        { id: "c17", text: "The EPA publishes a yearly report on the technology and fuel use of new US vehicles, with data since 1975.", sources: ["epa-trends"] },
      ],
    },
  ],
  sources: [
    {
      id: "jeep-spec", title: "2026 Jeep Wrangler specifications", url: "https://s3.amazonaws.com/chryslermedia.iconicweb.com/mediasite/specs/2026_JP_Wrangler_SPl4u58u77eeicb0t51n2lc8s5fg.pdf",
      publisher: "Stellantis media site", publisherKind: "manufacturer", published: "2026 model year",
      gist: "The maker's full sheet: engines, both gearboxes, axles, low range, weights and towing limits.", forYou: "The best single sheet behind the page. Nearly every Rubicon figure is from here.",
      stance: "supports", stanceOn: "p1", stanceWhy: "The low range, lockers and solid axles are all there for slow, rough ground.",
      reach: { level: 3, audiences: ["press", "buyers"], evidence: "A maker's press sheet.", measured: false },
      excerpts: [{ id: "x1", text: "Solid axle, link coil, leading arms, track bar, coil springs, stabilizer bar", where: "Suspension, front", claims: ["c2"] }],
    },
    {
      id: "honda-spec", title: "2025 Honda Civic Sedan Specifications & Features", url: "https://hondanews.com/en-US/releases/release-c28e8d1efb94e520fef21ff3f800cb30-2025-honda-civic-sedan-specifications-features",
      publisher: "Honda", publisherKind: "manufacturer", published: "13 June 2024",
      gist: "Honda's table for every 2025 Civic sedan trim.", forYou: "Gives the CVT range, the final drive, and how the weight sits.",
      stance: "supports", stanceOn: "p1", stanceWhy: "A light car with its drivetrain in front, built to be cheap to run.",
      reach: { level: 3, audiences: ["press", "buyers"], evidence: "A maker's press release.", measured: false },
      excerpts: [{ id: "x1", text: "Weight Distribution (%) (front/rear) 61 / 39", where: "Weight table", claims: ["c4"] }, { id: "x2", text: "Ratio Range 2.526 ~ 0.408", where: "Transmission table", claims: ["c4"] }],
    },
    {
      id: "wiki-10r", title: "Ford–GM 10-speed automatic transmission", url: "https://en.wikipedia.org/wiki/Ford-GM_10-speed_automatic_transmission",
      publisher: "Wikipedia", publisherKind: "encyclopedia", published: "last edited 20 November 2026",
      gist: "All ten ratios, and which makers use the gearbox.", forYou: "The F-150 and the automatic Mustang share these ratios.",
      stance: "supports", stanceOn: "p2", stanceWhy: "Ten close steps keep the engine near its best speed.", reach: wikiReach,
      excerpts: [{ id: "x1", text: "The Ford–GM 10-speed automatic transmission is part of a joint venture between Ford Motor Company and General Motors", where: "Opening", claims: [] }],
    },
    {
      id: "ornl", title: "Evaluation of the 2010 Toyota Prius Hybrid Synergy Drive System (ORNL/TM-2010/253)", url: "https://info.ornl.gov/sites/publications/files/Pub26762.pdf",
      publisher: "Oak Ridge National Laboratory", publisherKind: "government-lab", published: "March 2011",
      gist: "A lab took Toyota hybrids apart, counted the gears and tested the motors.", forYou: "Table 2.6 has the 2007 Camry tooth counts used on the page.",
      stance: "supports", stanceOn: "p2", stanceWhy: "Counted teeth give an exact torque split.",
      reach: { level: 3, audiences: ["engineers", "researchers"], evidence: "A public report for the US Department of Energy.", measured: false },
      excerpts: [{ id: "x1", text: "The equivalent gear ratio for the Camry is (80/23) × (55/54) = 3.542", where: "Section 2.3.1, page 41", claims: ["c6"] }],
    },
    {
      id: "wiki-hsd", title: "Hybrid Synergy Drive", url: "https://en.wikipedia.org/wiki/Hybrid_Synergy_Drive",
      publisher: "Wikipedia", publisherKind: "encyclopedia", published: "last edited 16 December 2026",
      gist: "How Toyota's hybrid system is laid out and how it has changed.", forYou: "Says which machine is joined to which gear.",
      stance: "supports", stanceOn: "p3", stanceWhy: "Two electric machines replace the normal gearbox.", reach: wikiReach,
      excerpts: [{ id: "x1", text: "The HSD also combines an electric drive and a planetary gearset which performs similarly to a continuously variable transmission.", where: "Principle", claims: ["c8"] }],
    },
    {
      id: "wiki-epicyclic", title: "Epicyclic gearing", url: "https://en.wikipedia.org/wiki/Epicyclic_gearing",
      publisher: "Wikipedia", publisherKind: "encyclopedia", published: "last edited 23 November 2026",
      gist: "The maths of sun, planet and ring gears.", forYou: "The speed rule the page solves.",
      stance: "supports", stanceOn: "p2", stanceWhy: "One equation covers every speed.", reach: wikiReach,
      excerpts: [{ id: "x1", text: "Simple planetary gears have one sun, one ring, one carrier, and one planet set.", where: "Overview", claims: ["c7"] }],
    },
    {
      id: "wiki-model-y", title: "Tesla Model Y", url: "https://en.wikipedia.org/wiki/Tesla_Model_Y",
      publisher: "Wikipedia", publisherKind: "encyclopedia", published: "last edited 26 December 2026",
      gist: "History, battery types and heat system of the Model Y.", forYou: "Shows why you cannot assume every Model Y has the same pack.",
      stance: "complicates", stanceOn: "p1", stanceWhy: "One model has been built with more than one kind of floor.", reach: wikiReach,
      excerpts: [
        { id: "x1", text: "structural battery packs using 4680 cells in some Texas-built vehicles", where: "Batteries", claims: ["c1"] },
        { id: "x2", text: "The Octovalve has eight ports that move the coolant around the different systems of the vehicle.", where: "Heat pump", claims: ["c11"] },
      ],
    },
    {
      id: "afdc-hybrid", title: "How Do Hybrid Electric Cars Work?", url: "https://afdc.energy.gov/vehicles/how-do-hybrid-electric-cars-work",
      publisher: "US Department of Energy", publisherKind: "government", published: OPENED,
      gist: "A plain guide to the parts of a hybrid.", forYou: "A good first read before the gear sums.",
      stance: "supports", stanceOn: "p3", stanceWhy: "Braking energy is caught instead of lost.",
      reach: { level: 4, audiences: ["general readers"], evidence: "A public government guide.", measured: false },
      excerpts: [{ id: "x1", text: "Instead, the battery is charged through regenerative braking and by the internal combustion engine.", where: "Opening", claims: ["c10"] }],
    },
    {
      id: "afdc-electric", title: "How Do All-Electric Cars Work?", url: "https://afdc.energy.gov/vehicles/how-do-all-electric-cars-work",
      publisher: "US Department of Energy", publisherKind: "government", published: OPENED,
      gist: "A plain guide to the parts of an electric car.", forYou: "Matches the parts you can click on the Model Y.",
      stance: "supports", stanceOn: "p3", stanceWhy: "Lists far fewer drive parts than a gasoline car needs.",
      reach: { level: 4, audiences: ["general readers"], evidence: "A public government guide.", measured: false },
      excerpts: [{ id: "x1", text: "Using power from the traction battery pack, this motor drives the vehicle's wheels.", where: "Key components", claims: ["c9"] }],
    },
    {
      id: "wiki-live-axle", title: "Beam axle (live axle)", url: "https://en.wikipedia.org/wiki/Live_axle",
      publisher: "Wikipedia", publisherKind: "encyclopedia", published: "last edited 2 December 2026",
      gist: "What a solid axle is, and what is good and bad about it.", forYou: "Explains the tilt you see when you raise the bump slider.",
      stance: "supports", stanceOn: "p1", stanceWhy: "Simple and tough, at the cost of ride.", reach: wikiReach,
      excerpts: [{ id: "x1", text: "The mass of the beam is part of the unsprung weight of the vehicle, hurting ride quality.", where: "Disadvantages", claims: ["c12"] }],
    },
    {
      id: "wiki-strut", title: "MacPherson strut", url: "https://en.wikipedia.org/wiki/MacPherson_strut",
      publisher: "Wikipedia", publisherKind: "encyclopedia", published: "last edited 22 June 2026",
      gist: "History and design of the strut.", forYou: "Why small cars with sideways engines use it.",
      stance: "supports", stanceOn: "p1", stanceWhy: "The suspension is shaped by the need for engine room.", reach: wikiReach,
      excerpts: [{ id: "x1", text: "the elimination of the upper control arm allows for more width in the engine compartment", where: "Advantages", claims: ["c14"] }],
    },
    {
      id: "wiki-weight", title: "Weight transfer", url: "https://en.wikipedia.org/wiki/Weight_transfer",
      publisher: "Wikipedia", publisherKind: "encyclopedia", published: "last edited 12 October 2026",
      gist: "How load moves between the wheels when a car speeds up, brakes or turns.", forYou: "The rule behind the front and rear weight readings.",
      stance: "supports", stanceOn: "p2", stanceWhy: "The shift follows from height and length alone.", reach: wikiReach,
      excerpts: [{ id: "x1", text: "Increasing the vehicle's wheelbase (length) reduces longitudinal load transfer", where: "Load transfer", claims: ["c13"] }],
    },
    {
      id: "wiki-lsd", title: "Limited-slip differential", url: "https://en.wikipedia.org/wiki/Limited-slip_differential",
      publisher: "Wikipedia", publisherKind: "encyclopedia", published: "last edited 7 December 2026",
      gist: "Why an ordinary differential struggles when one wheel slips.", forYou: "Compare the Mustang's back axle with the Jeep's lockers.",
      stance: "supports", stanceOn: "p2", stanceWhy: "Grip at each wheel decides where useful power can go.", reach: wikiReach,
      excerpts: [{ id: "x1", text: "A limited-slip differential prevents excessive power from being allocated to one wheel, and so keeps both wheels in powered rotation.", where: "Characteristics", claims: ["c15"] }],
    },
    {
      id: "auto-data", title: "2024 Ford Mustang VII GT 5.0 V8", url: "https://auto-data.net/en/ford-mustang-vii-gt-5.0-v8-446hp-51123",
      publisher: "auto-data.net", publisherKind: "database", published: OPENED,
      gist: "A car database page with weight and size.", forYou: "Used only for the Mustang's weight, wheelbase and width between wheels.",
      stance: "neutral", stanceOn: "p2", stanceWhy: "It supplies figures, not an argument. This page lists the engine at 446 hp, a different rating from the 480 hp Ford gives for the US car.",
      reach: { level: 3, audiences: ["car buyers"], evidence: "A public car database, not a maker.", measured: false },
      excerpts: [{ id: "x1", text: "Kerb Weight 1733 kg 3821 lbs.", where: "Volume and weights", claims: ["c16"] }],
    },
    {
      id: "epa-2024", title: "2024 Test Car List Data", url: "https://www.epa.gov/system/files/documents/2025-05/24-testcar-2025-05.xlsx",
      publisher: "US Environmental Protection Agency", publisherKind: "government", published: "May 2025",
      gist: "A big table of every car the EPA tested for 2024, with its drag numbers and test weight.", forYou: "The F-150 and Mustang drag figures come from their rows.",
      stance: "supports", stanceOn: "p2", stanceWhy: "Three measured numbers give the drag at any speed.",
      reach: { level: 3, audiences: ["engineers", "researchers"], evidence: "A public US government data file.", measured: false },
      excerpts: [{ id: "x1", text: "Paraphrase: the row F150 PICKUP 4WD, 3.5L, 10-speed gives A 25.9, B 0.325, C 0.03346 at a 5,500 lb test weight.", where: "Row F150 PICKUP 4WD", claims: ["c18"] }],
    },
    {
      id: "epa-2025", title: "2025 Test Car List Data", url: "https://www.epa.gov/system/files/documents/2026-01/25-testcar-2026-01-21.xlsx",
      publisher: "US Environmental Protection Agency", publisherKind: "government", published: "21 January 2026",
      gist: "The same table for 2025 cars.", forYou: "The Civic, Camry, Model Y and Wrangler drag figures come from their rows.",
      stance: "supports", stanceOn: "p2", stanceWhy: "It lets very different cars be compared by one test.",
      reach: { level: 3, audiences: ["engineers", "researchers"], evidence: "A public US government data file.", measured: false },
      excerpts: [
        { id: "x1", text: "Paraphrase: the row CIVIC 4Dr, 2.0L, CVT gives A 27.55, B -0.1589, C 0.01902 at a 3,125 lb test weight.", where: "Row CIVIC 4Dr", claims: ["c19"] },
        { id: "x2", text: "Paraphrase: the row Model Y Long Range AWD rates the car at 390 hp.", where: "Row Model Y Long Range AWD", claims: ["c20"] },
      ],
    },
    {
      id: "epa-trends", title: "The EPA Automotive Trends Report", url: "https://www.epa.gov/automotive-trends",
      publisher: "US Environmental Protection Agency", publisherKind: "government", published: "page updated 4 December 2026",
      gist: "The yearly US report on fuel use and vehicle technology.", forYou: "Where to go for how common each kind of drivetrain is becoming.",
      stance: "neutral", stanceOn: "p1", stanceWhy: "Background reading. No figure on the page depends on it.",
      reach: { level: 4, audiences: ["policy makers", "general readers"], evidence: "A public US government report.", measured: false },
      excerpts: [{ id: "x1", text: "a uniquely comprehensive analysis of the automotive industry since 1975", where: "Opening", claims: ["c17"] }],
    },
  ],
  glossary: [
    { id: "ladder-frame", term: "ladder frame", aliases: [], def: "Two long rails joined by cross pieces, with the body bolted on top.", field: "Structure", see: ["unibody"], sources: ["jeep-spec"] },
    { id: "unibody", term: "unibody", aliases: ["one-piece body"], def: "A body whose welded panels are also its frame.", field: "Structure", see: ["ladder-frame"], sources: ["wiki-strut"] },
    { id: "half-shaft", term: "half shafts", aliases: ["half shaft"], def: "Short jointed shafts from the middle of an axle to each wheel.", field: "Driveline", see: ["driveshaft"], sources: ["honda-spec"] },
    { id: "driveshaft", term: "driveshaft", aliases: [], def: "A long shaft that carries drive along the car.", field: "Driveline", see: ["transfer-case"], sources: ["jeep-spec"] },
    { id: "transfer-case", term: "transfer case", aliases: [], def: "A gearbox behind the main one that sends drive to both axles.", field: "Driveline", see: ["crawl-ratio"], sources: ["jeep-spec"] },
    { id: "cvt", term: "CVT", aliases: ["continuously variable transmission"], def: "A gearbox that slides between ratios instead of stepping.", field: "Driveline", see: ["final-drive"], sources: ["honda-spec"] },
    { id: "final-drive", term: "final drive", aliases: [], def: "The last gear step before the wheels.", field: "Driveline", see: ["cvt"], sources: ["honda-spec"] },
    { id: "crawl-ratio", term: "crawl ratio", aliases: [], def: "How many times the engine turns for one turn of the wheels in the lowest gear.", field: "Driveline", see: ["transfer-case"], sources: ["jeep-spec"] },
    { id: "planetary-gear", term: "planetary gear set", aliases: ["planetary gear"], def: "A sun gear, planet gears on a carrier, and a ring gear, all meshed together.", field: "Hybrids", see: ["torque"], sources: ["wiki-epicyclic"] },
    { id: "torque", term: "torque", aliases: [], def: "Turning force. In the US it is given in pound-feet.", field: "Basics", see: ["crawl-ratio"], sources: ["jeep-spec"] },
    { id: "regenerative-braking", term: "regenerative braking", aliases: ["regen"], def: "Slowing the car by making its motor generate electricity.", field: "Hybrids", see: ["planetary-gear"], sources: ["afdc-hybrid"] },
    { id: "heat-pump", term: "heat pump", aliases: [], def: "A machine that moves heat from one place to another instead of making it.", field: "Electric cars", see: [], sources: ["wiki-model-y"] },
    { id: "solid-axle", term: "solid axle", aliases: ["live axle", "beam axle"], def: "One rigid beam joining two wheels.", field: "Suspension", see: ["independent-suspension"], sources: ["wiki-live-axle"] },
    { id: "independent-suspension", term: "independent suspension", aliases: [], def: "Each wheel moves up and down without moving the one across from it.", field: "Suspension", see: ["solid-axle"], sources: ["wiki-strut"] },
    { id: "weight-transfer", term: "weight transfer", aliases: [], def: "Load moving between the wheels when a car speeds up, brakes or turns.", field: "Grip", see: ["wheelbase"], sources: ["wiki-weight"] },
    { id: "wheelbase", term: "wheelbase", aliases: [], def: "The distance between the front and rear axles.", field: "Basics", see: ["weight-transfer"], sources: ["wiki-weight"] },
    { id: "limited-slip", term: "limited-slip differential", aliases: [], def: "A differential that keeps some drive on both wheels when one slips.", field: "Driveline", see: ["solid-axle"], sources: ["wiki-lsd"] },
    { id: "road-drag", term: "road drag", aliases: ["road load"], def: "The push of the air and the rolling tyres against a moving car, added together.", field: "Basics", see: ["torque"], sources: ["epa-2024", "epa-2025"] },
    { id: "sway-bar", term: "sway bar", aliases: ["stabilizer bar"], def: "A bar joining left and right wheels that twists to keep the body level.", field: "Suspension", see: ["solid-axle"], sources: ["jeep-spec"] },
  ],
  models: [],
  events: [],
  eras: [],
  matrix: { scale: "time", group: "era", depth: 3, axis: "down" },
  forUs: [
    { text: "Confirm the F-150's axle ratio, combined limit and weight from a real door sticker or towing guide, then swap the inputs for facts.", action: "vehicles:confirm-f150" },
    { text: "Find real brake disc weights, so the heat sum needs one guess fewer.", action: "vehicles:disc-weights" },
    { text: "Let two cars pull away side by side in the 3D view, to show weight shift and grip at once.", action: "vehicles:side-by-side" },
  ],
  next: [
    { question: "What is the 2025 Camry's real gear set and motor torque?", why: "It would replace the 2007 example with the car people can buy." },
    { question: "How much power does each layout lose on the way to the wheels?", why: "The page uses one estimate for every gasoline car." },
    { question: "How does a structural battery pack change repair and stiffness?", why: "It is the biggest change to the one-piece body in years." },
  ],
  closing: {
    summary: "Trucks keep a separate frame for loads. Small cars turn the engine sideways to save room. A hybrid blends an engine and two electric machines in one gear set, and an electric car needs only one gear at each end. Axles, springs and grip then decide how that power meets the road.",
    consensus: "The gear, torque split and weight transfer rules are standard mechanics. The Jeep and Honda figures come from the makers' own sheets, and the hybrid tooth counts from a national lab.",
    thesis: "None of the six layouts is best. Each one is the sensible answer to a different job, and the numbers show what it gives up to do it.",
  },
} as const;
