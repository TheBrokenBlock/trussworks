# TrussWorks dev log

## v1.6 — UI friendliness + stress/performance pass (2027-01-01)

Overnight pass at Cayden's request (Pi did the stress work, one core —
it's Echo-Flex-USB powered).

### UI friendliness
- Material buttons now show $/m cost inline + tooltip (cost, max length,
  what it's good at — e.g. rope "ZERO compression, push it and it folds").
- Every tool button has a tooltip; header icon buttons aria-labelled.
- Empty canvas: hint tells you to drag your first member, and the tools
  panel shows "Start from an example" (bridge/tower/arch) — examples were
  previously buried in ⚙ Advanced.
- Mobile: 44px touch targets for header/tools buttons, wider tools panel.
- Focus-visible outlines for keyboard users.

### Stress testing (tests/stress.js, new)
- 403-node / 1,122-member lattice, 10 s: finite, standing, 0 broken.
- Fire + 2 bombs + gusting wind, advanced physics + fatigue, 20 s:
  finite, particle pool capped, verdict computed.
- 120 s long run and 40-car pile: finite throughout, no NaN.
- Step time for the 1,122-member lattice was 53.6 ms/step locally —
  over frame budget. Optimizations (behavior-identical for normal-size
  builds): inlined+cached member tangent stiffness, cold fast paths in
  heat multipliers, cached node refs, bounding-box reject in
  weight/member contact, adaptive substeps + flex updates ONLY for
  >500-member structures. Result: 17.4 ms/step locally.
- On Cayden's Pi (one core): full suite 181/181 passed; stress finite
  everywhere; lattice 61 ms/step (Pi CPU is slow — that's a Pi number,
  not a phone/PC number). Pi temp peaked ~50 C.

181 tests passed x3 (was 173). Headless tests are not visual proof —
UI feel/navigation still Cayden + friends' call, real phone untested.

## v1.5 — bombs/demolition + harder campaign (2026-12-26)

Cayden: bombs to "blow up parts of your structure to see if it can still
stand... destroy like 90% of its base structure and it'll still be
standing", plus levels "much much harder at the end... hard to find a
challenge for me".

### Bombs

- 💣 Bomb tool (X, touch): click places a charge with radius preview,
  click a charge detonates it, 💥 Detonate all / D = sequential blasts
  (0.22 s apart). Radius (1–9 m) + power (0.25–3×) sliders in test panel.
- Blast: member breakage by distance falloff vs material resistance
  (wood/rope easy, deck mid, steel/cable/concrete resist small charges,
  scaled by member size + heat damage); survivors battered (permanent
  weakening + heating); nearby flammables ignite (ties into v1.4 fire);
  radial impulse to nodes/cars/weights/debris; fireball/smoke/sparks/
  shockwave ring particles; screen shake scaled by power/radius.
- Redundancy verdict (HUD + test panel): STILL STANDING / COLLAPSED,
  % members destroyed, % of base members destroyed.

### Campaign: 6 → 15 levels

Ordered easy→brutal with 💀 difficulty 1–5 in level select, all
selectable (no hard locking), existing ids b1–b3/t1–t3 + progress kept.
New: Twin Trucks (2 vehicles), Wood Only (material restriction),
The Long Haul 44 m, Demolition Day (scripted base blast), No Steel No
Mercy, The Needle (26 m, gusting wind), Firebreak (scripted fire event),
90% Base (scripted big base blast), Final Span 50 m.
Material restrictions enforced in editor; multi-vehicle win/lose;
scripted blast/fire level events.

### Verification (honest)

Headless reference builds pass in budget for: Wood Only, No Steel,
Twin Trucks, Demolition Day, The Needle, 90% Base (tests), plus earlier
manual reference runs for b1/b2/b3/b5/b6/b8/t1/t2/t3/t4 (all crossed/
stood; some reference costs above budget on towers = leaner designs
needed for stars, budgets kept from v1.0 there). Final Span (b9) is
tuned by estimate: reference truss/cable-stayed designs crossed but
broke members, so budget/vehicle were eased (50 m, 1.1 t, $14,500);
Cayden's playtest is the real verdict. Wind/blast thresholds are sharp
in this physics — late levels were tuned down from first drafts that
collapsed reference towers.

## v1.4 — fire & heat destruction sandbox (2026-12-26)

Cayden: "add some kind of way to set a bridge or structure ablaze and the
heat would make beams weaker... set the wood on fire and it would burn,
become weaker or thinner and slowly crumble... or a blowtorch on part of
it... I'm just asking you to create a destruction sandbox... realistic for
simulating structures but also just a fun game too."

### Added

- Tools in "Give it hell" + test panel (findable, touch + keys):
  🔥 Ignite (F, click/drag along members), ♨ Blowtorch (B, hold, flame
  cone + sparks, heats far faster than ambient fire, cuts steel if held),
  💧 Water (W, hold to spray/douse/cool), 🧯 Douse all.
- Per-member thermal state: temp (normalized, ~0.75 ≈ steel at half
  yield like real ~600C steel), burn (fuel consumed), char, wet,
  heat/perm/cut damage. Heat capacity + stiffness multipliers feed the
  real failure calc and solver tangent; burning members flex/sag more.
- Materials: wood ignites/burns/thins/weakens/crumbles to charred debris
  (never disappears); rope burns fast; deck burns slow; steel/cable
  don't ignite, glow dull-red→orange→yellow-white, weaken hot, cool and
  recover most strength (slight permanent loss if overheated long);
  concrete spalls slowly, doesn't burn.
- Spread: conduction through shared nodes (steel conducts fastest) +
  radiant heating of nearby members, wind-biased downwind.
  Advanced → Test: fire spread toggle + intensity slider.
- Particles: flames/embers/smoke/sparks/water, capped pool (900),
  wind drift, 2D+3D projection. Reset clears fire; saves don't persist it.

### Testing done for v1.4

- Headless suite extended (see SPEC-CHECKLIST v1.4): burn capacity loss,
  crumble unloaded, spread on/off, steel heat/weaken/cool/recover,
  torch speed + cut, concrete slow, rope>wood>deck burn rates, douse +
  water spray, loaded burning fails sooner, bounds/particle cap.
  Full suite run 3 times before shipping.
- Honest limit: game-scaled thermal model, not CFD/FEA; burn/spread
  rates are first-tuned feel values for Cayden's verdict.

## v1.3 — material flexing (2026-12-24)

Cayden clarified: "add realistic material flexing", then corrected: not
the heavy realistic-physics kind — "a bit of flex on some stuff", in the
normal/simple default mode too, not gated to advanced physics.

### Added

- **Visible transverse flexing per material** (`memberFlex` /
  `memberCurvePoint`, exposed on the TrussWorks API): wood flexes
  noticeably and springs back, steel much less, road deck moderate-low,
  concrete almost none. Simple physics shows subtle game-feel flex
  (0.8x scale); advanced shows somewhat more (1.15x) — neither is rigid.
- Deflection scales with length^1.55 and nonlinearly with stress ratio
  (~ratio^2.2 saturating: a structurally sound beam at low stress stays
  nearly straight, visible flex mainly near its limit; springs back,
  never noodly), and 1/sqrt(section inertia), so
  thicker members and solid sections flex less than thin/hollow ones.
  Hard caps: 0.30 m rigid members, 0.65 m rope/cable.
- Horizontal members sag under self-weight + load; compression members
  bow perpendicular (more when long/thin/highly stressed, stable
  per-member bow side); tension straightens sag. Yielded metal
  (bendDamage) keeps a permanent bow.
- Rope/cable sag when slack/low tension (catenary-ish curve) and
  straighten under tension; cable sags less than rope.
- Members render as smooth world-space curves in 2D and 3D; advanced
  per-segment stress colors and the deck dashed centerline follow the
  curve; fatigue marker sits on the curve midpoint. Sim flex is smoothed
  per member (`flexVec`) so it does not jitter. Build mode shows
  self-weight sag / rope hang.
- Physics/failure behaviour unchanged: visual deflection model layered
  on the axial XPBD solver, not full beam FEA.

### Testing done for v1.3

- Headless suite extended to 122 checks (wood > steel > concrete flex,
  simple-mode flex > 0 with steel/concrete ordering, advanced > simple,
  longer flexes more, thicker/solid steel flexes less, compression bow,
  rope sag vs tension, caps/finiteness at extreme load, curve endpoints
  exact, live sim smoothed flex + bridge still holds), run 3x.

## v1.2 — Cayden's first testing round fixes (2026-12-22 19:32 CST)

### Fixed / changed

- **Broken members never disappear, any mode** (simple/advanced, bend/snap).
  A break leaves two physical debris fragments, each still attached to its
  own node, free jagged end swinging/falling and resting on terrain or road
  deck. They carry no structural load. Cleared only on reset/rebuild.
  Advanced bending metal under sustained near-yield load now creeps and
  eventually tears instead of stabilizing forever.
- **Grid toggle findable:** ▦ Grid button in the main tools (simple UI),
  plus **G** key, shown in help. Default grid finer: 0.5 m minor lines,
  stronger major line every 2 m. Snap toggle also moved to main tools.
- **Flex / non-rigidity everywhere:** joints and members have slight
  realistic compliance with a logarithmic force-extension curve
  (F = EA·eps0·log(1+|strain|/eps0), eps0 scaled per material) plus joint
  compliance in series. Structures visibly flex/spring under load, then
  stiffen log-wise so forces don't rip nodes open.
- **Real-time physics feel = Poly Bridge / Poly Bridge 2** (springy
  members, visible flex, stress coloring, simulated collapse, vehicle
  interaction), per Cayden. West Point Bridge Designer is only the
  reference for structural-integrity/material settings (steel types,
  cross-sections, diameters, cost) — as Cayden put it, it "could detect a
  failure but not simulate one basically" (static pass/fail). TrussWorks
  simulates failure in real time. No Poly Bridge assets/code copied;
  behavior/feel reference only.
- **👆 Select FIXED (was pan/orbit):** click-select nodes/members/cars/
  weights and drag box-selection (with visible rectangle) work in build,
  running test and paused test, 2D and 3D, mouse and touch. Shift adds.
  Dragging selected nodes moves them in build/paused. Pan/orbit is
  separate: ✋ Pan tool, right/middle-drag, hold Space+drag, two-finger
  drag/pinch. Tap Space still pauses.
- **⚓ Anchors removable:** click an anchored node with the Anchor tool to
  turn it back into a normal node (and vice versa), or select node(s) and
  use ⚓ Anchor/Unanchor selected in the tools panel, or press **A**.
  Works live during a test, on many nodes at once, level anchors included.

### Testing done for v1.2

- Headless suite extended 66 → 95 checks, run 3×: broken-member debris
  persists in snap/bend × simple/advanced + wood, fragments finite/resting;
  grid default 0.5 m + toggle; log force curve sublinear, tangent stiffness
  drops with stretch, bridge deflects measurably under load and holds,
  heavy load (20 t) stays finite/stable; click-select node/member, box
  select, select during test with camera unmoved, 3D select; anchor →
  normal → anchor roundtrip, multi-unanchor live during test.
- Screenshots: headless Chrome blocked in this environment (see v1.1 note),
  so visual check is Cayden's open. Not claimed otherwise.

## v1.1 — give it hell (2026-12-22, Cayden's pre-test changes)

Cayden, before full testing: default collision is walls + road only, and
running a test must not lock you out — "that's the fun part… give your
creations hell."

### Added / changed

- **Collision default:** only walls/terrain and road deck collide.
  Members/nodes/cars/weights pass through each other; cars/weights still
  stack on each other. Advanced → Test → **Full collision** toggle makes
  every member solid (old behavior).
- **No test lockout:** during a running or paused test — grab & pull,
  spawn/stack cars and weights, attach ropes, delete members/nodes/objects
  live, add members/nodes live, anchor live, pause/resume, slow-mo.
  Switching tools/materials no longer stops the test.
- **🖐 Grab & pull:** spring-vector to mouse/finger on a node, member
  (weighted by grab point), car or weight; force grows with drag distance,
  shown in kN, capped; release lets go. Touch supported. Grabbing while
  paused queues the pull for resume. Grab in build mode starts the test.
- **🚗 Cars:** tap to drop (default 900 kg, adjustable in Advanced),
  stack multiple on a structure, mass label drawn, select a car/weight and
  slide its kg up/down live (test panel slider + −/+ buttons) while it sits
  on the structure.
- **Pause + rope underneath:** ⏸ pause (button or Space), drag rope from a
  car to a structure node (or node → car), resume and watch it hang/swing.
  Ropes persist in saves/exports and across test resets.
- **Test panel** (top right while testing): pause/resume, slow-mo
  1×/0.5×/0.25×/0.1×/2×, +car, +weight, selected-object mass slider.
- Contact tuning: de-penetration so dropped cars don't tunnel through the
  deck; parked-car friction so stacks stay stacked.

### Testing done for v1.1

- Headless suite extended to 66 checks, run 3×: collision defaults
  (falls through steel, rests on deck, full-collision rests on steel),
  grab spring moves node + force reported + member grab, three stacked
  cars rest/settle on deck, pause-attach-resume rope-hung car hangs below
  deck at rest length, live mass increase raises stress/deflection,
  live spawn/delete/add during test.
- Screenshots attempted; headless Chrome blocked in this session
  (WebGL domain policy), so visual check is Cayden's first open + `?hell=1` demo state.


## v1.0 — first full build (2026-12-22)

Built all at once from Cayden's spec, as requested — not a partial slice.
Cayden and his friends batch-test bugs; fixes come in rounds.
The same log is readable in-game (❓ Help → 📓 Dev log).

### Added

- 2D and 3D building (3D: orbit camera, build-layer plane, z slider in Advanced)
- Sandbox + 6 levels (3 bridges with a driving truck, 3 wind towers),
  star ratings by cost, progress saved in browser
- Node/member editor: drag members, road deck, nodes, select/move/box-select,
  delete, anchor/pin, pan/orbit, pinch + scroll zoom, mobile touch targets,
  collapsible tool panel on small screens
- Real XPBD physics simulation (honest failure, nothing scripted):
  - Simple physics (default, genuinely simulated, not dumbed down)
  - Advanced physics **toggle** (not a slider): more substeps, per-segment
    stress, buckling from section inertia, bending metal keeps pushing
    with decaying stiffness
  - Simple-physics bend mode fakes the bend visually on a broken member,
    exactly as specified
- Bend vs snap failure toggle — metal only; wood/concrete snap
- Metal fatigue toggle (advanced settings): stress-range cycles accumulate
  damage; fatigued members glow red at the midpoint and lose strength
- Materials with separate tension/compression strength: wood, steel,
  concrete (strong push, weak pull), rope (**zero** compression — it folds),
  steel cable (strong pull only), road deck
- Max member lengths: rope/cable longest (30 m), rigid members shorter
- Advanced West Point-style steel: carbon / high-strength low-alloy /
  quenched & tempered; solid/hollow square & round sections; diameter
  slider; apply to selected members; cost shown everywhere, level budgets
- Poly Bridge editor tools: symmetry, copy/paste, snapping toggle, grid,
  line fill, parabola (arch/sag) fill
- Linked repeat-floors for skyscrapers: stamp floors up; editing the
  original floor's nodes/materials updates the repeats
- Test tools: stress view (green→yellow→red with legend), drop adjustable
  weights (live during a test), tie a rope from any node to an anchor
  (live too), collision on/off for weights, wind slider + steady/gust toggle
- Progressive UI: simple tools first, 5-step tutorial, ⚙ Advanced side
  toggle reveals an organized Google Slides-style top bar
  (Physics / Failure / Steel / Editor / Repeat floors / Test / Examples)
  instead of a Photoshop wall of settings
- Saves: 8 localStorage slots + level progress + autosave.
  Export/import structures as .json files or copy-paste codes
  (browser storage is erasable — export what you love). No accounts.
- Shareable URL states: `?example=tower&adv=1&test=1&dim=3&level=b1`

### Deferred on purpose (per spec — many settings, add when core is solid)

- Springs and hydraulics
- Sinking soil / designable foundations (bonus levels + sandbox toggle later)

### Known limits / please bug-test

- **Menu navigation ease is for Cayden + friends to judge** — the builder
  already knows where everything is, so that judgement can't be faked here.
- 3D editing uses a build-layer plane; placing nodes off-plane is clunky.
- Vehicle is a single rolling mass, not a full two-axle truck.
- Fatigue uses a simplified cycle counter, not full rainflow counting.
- Physics values are game-scaled, not real-world engineering numbers.

### Testing done for v1.0

- `node --check` on the extracted inline JS: OK
- Headless logic/physics tests (`tests/run-tests.js`, 48 checks):
  materials, truss holds load, weak beam breaks, rope folds in compression /
  holds in tension, concrete compression, bend vs snap (simple ghost +
  advanced yield), fatigue accumulation on/off, tower in gusts, truck
  crossing level 1, 3D pyramid, linked repeat floors, import/export
  roundtrip + bad-code rejection, collision toggle, parabola/line/symmetry/
  copy-paste, per-segment stress, all levels load.
  Run 3× — 48/48 passed each time.
- Headless Chrome screenshots: desktop tutorial, advanced bar + test mode
  stress view, 3D tower, mobile layout. All render.
- Not yet tested: real phone touch feel, school Chromebook, real users
  finding things in the menus. That's the bug-test round.
