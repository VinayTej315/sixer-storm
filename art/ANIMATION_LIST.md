# Sixer Storm — Animation List

Every animation the game has or should have, grouped by character, with bowling covered in full. Use it as the production checklist for animators and for the image-generation pass in [ART_PROMPTS.md](ART_PROMPTS.md).

## How to read this list

| Column | Meaning |
|---|---|
| **ID** | Stable reference. Frame IDs (H, B, F, U, N, T, K, S, V) match ART_PROMPTS.md; new ones continue the numbering. |
| **When** | The game moment that triggers it. |
| **Keys** | Key poses to generate. The game tweens between them in code (squash, stretch, lean, hop, crossfade), as it does today, so 2–4 keys per action is enough. |
| **Status** | **Live**: in the game and looks right. **Live, needs frames**: plays now, but on a single render moved by code; real key poses would make it read properly. **New**: not in the game yet. **New, needs rule**: also needs a game rule that doesn't exist yet (no-balls, run-outs and so on). |
| **Pri** | **P1**: seen every ball. **P2**: seen most matches. **P3**: polish or rare. |

## How the characters are animated now (cut-out rig)

The batter, non-striker, bowler and fielders no longer play as single renders nudged by code. They are the **same artwork**, cut into jointed parts and moved by a skeleton, the way most 2D mobile games animate characters (skeletal cut-out animation, as in Spine: art pieces attached to bones, poses blended between keys at runtime so motion is smooth at any frame rate).

| Step | Tool | What it does |
|---|---|---|
| 1. Cut the art | `tools/rig_measure.py`, `tools/rig_parts.py` | Cuts each view of `hero_sheet` and `fielder_sheet` (front, three-quarter, side, back) into head, torso, upper and lower arms, thighs, shins and shoes. Nothing is redrawn. Writes `www/assets/rig_*.png`. |
| 2. Animate | Blender, `tools/blender/rig_export.py` (clips in `rig_clips.py`, solver in `rig_solve.py`) | Solves every clip on a skeleton with that character's own proportions and exports the joints 30 times a second to `www/assets/rig.js`. Run with `tools/blender/run.ps1`. |
| 3. Play | `www/js/puppet.js` | Lays each art part along its bone as seen from the game camera, picks the view of the art that matches which way that part faces, and blends between frames. Kits still recolour per team. |

Pure 2D skeletons cannot turn a head or body away from the camera; this rig handles that by swapping between the sheet's four views.

**Now moving on the rig:** stance with bat tap, backlift, eight shots by direction (drive, cover drive, cut, late cut, pull, flick, glance, lofted drive), duck, bowled reaction, walk in and off, celebration; bowler run-up, pace and spin deliveries timed to the release, follow-through; fielders ready, run, catch, throw, pick-up, dive, cheer, hands-on-head; non-striker; the home-page pose.

**Still single renders:** the umpire (his sheet has no visible arms, so signals stay as the paddle cut-in) and the banner cut-ins. **Limits of this approach:** each part is a flat piece of the original render, so limbs pointing at the camera shorten instead of truly turning, and the batter in play is assembled from the turnaround sheet instead of the three bespoke batting renders (`hero_stance`, `hero_backlift`, `hero_drive_hit`), which are no longer used in play. Bespoke frames from ART_PROMPTS.md, or 3D models made from the sheets, would lift both limits.

The statuses in the tables below were written before the rig; where a row says "Live, needs frames" for the batter, bowler or fielders, read it as "Live on the rig".

---

The art bible's conventions still apply: 512 px cells, pivot at (0.5, 0.9), feet on the same ground line, one scale per character so nobody changes size between frames. Rival characters are rendered in magenta and recoloured per team at runtime.

---

## 1. What other cricket games do

Every move in this list is original to Sixer Storm. The references show what players of the genre expect to see; they are not something to copy.

| Game | What it animates | What we take from it |
|---|---|---|
| **Real Cricket 24 / Real Cricket Swipe** (Nautilus) | 650–700+ batting shots picked from a shot map; motion-captured fielding and catching; bowling animations added in packs (one update added 15); team huddles and player celebrations. | Shot variety by direction is the core of batting. We need at least one distinct shot per region of the field, not one hit frame for all. |
| **World Cricket Championship 3** (NextWave) | Hundreds of motion-captured batting, bowling and fielding actions; bowling actions you can assign to a bowler; control over pace, swing, spin and the spot where the ball pitches. | Bowlers should have a recognisable action type, and deliveries should differ in pace, swing, spin and length. |
| **Cricket League** (Miniclip) | Arcade scale. Batting is a swipe once the ball pitches, with a green/blue/red timing meter. Bowling is: pick a delivery type (in-swing, out-swing, off-break, flipper, plus specials), then stop a sliding bar to set its quality. | Closest to our scale. A playable bowling mode should be "pick delivery, place it, stop the bar" (section 11). |
| **Stick Cricket Clash** (Stick Sports) | The AI bowls. Bowlers are seam, swing, spin or all-rounder, fast or slow, and left- or right-arm, which changes their line. Sixes set off fireworks over the stadium. | A left-arm bowler is a free mirrored variant. Fireworks on a six. |
| **Google Doodle cricket** (2017) | One-tap timing, cartoon characters, day turning into night during the game. | Big, readable character reactions carry a very simple mechanic. We already do day, dusk and night. |
| **Real fast bowling** (biomechanics) | Run-up → bound (a jump) → back-foot contact → front-foot contact → release → follow-through. | These six phases are the bowling keys in section 3. |
| **Real umpiring** (Laws of Cricket) | Four: arm waved side to side. Six: both arms up. Out: index finger raised. Wide: both arms out. No-ball: one arm out. Bye: open hand raised. Leg bye: taps a raised knee. Free hit: arm circling above the head. Dead ball: wrists crossed and re-crossed below the waist. | The umpire signal set in section 6. |

Sources are listed at the end.

---

## 2. Batter (Storm XI, rear view in play)

### 2.1 Animations

| ID | Animation | When | Keys | Status | Pri |
|---|---|---|---|---|---|
| BA01 | Stance idle: breathing, bat tap, small glance at the field | Waiting for the ball | H2 | Live | P1 |
| BA02 | Settle and trigger step as the bowler runs in | Run-up | H2 | Live | P1 |
| BA03 | Backlift | Bowler gathers | H3 | Live | P1 |
| BA04 | Straight drive: hit, follow-through | Straight swipe | H4, H5 | Live, needs frames (no H5; one hit frame for every shot) | P1 |
| BA05 | Cover drive | Off-side swipe, along the ground | H14, H5 | New | P1 |
| BA06 | Square cut | Hard off-side swipe | H8, H9 | New | P1 |
| BA07 | Pull | Leg-side swipe on a short ball | H6, H7 | New | P1 |
| BA08 | Leg-side flick | Leg-side swipe on a full ball | H15, H5 | New | P2 |
| BA09 | Lofted drive | Loft on, straight or off side | H16, H17 | New | P1 |
| BA10 | Slog sweep | Loft on, leg side | H18, H7 | New | P2 |
| BA11 | Forward defence | An "ok"-timed hit along the ground, in place of the drive frame | H19 | New | P2 |
| BA12 | Leave: bat lifted high out of the way | No swipe on a ball outside off stump | H20 | New | P1 |
| BA13 | Duck under a bouncer | No swipe on a BOUNCER | H21 | New | P2 |
| BA14 | Dig out a yorker | Swing on a YORKER | H22 | New | P2 |
| BA15 | Swing and miss, wobble | Mistimed beyond the window | H10 | Live, needs frames | P1 |
| BA16 | Edge, then look back | CAUGHT BEHIND | H23 | Live, needs frames | P2 |
| BA17 | Bowled: look back at the stumps in shock | BOWLED | H11 | Live, needs frames | P1 |
| BA18 | Run between wickets | Top-down view after a hit | T5–T7 | Live, needs frames | P1 |
| BA19 | Dive to make the crease | Close single (needs run-outs) | N4 | New, needs rule | P3 |
| BA20 | Walk off, head down | OUT | H13 | Live, needs frames | P2 |
| BA21 | New batter walks in, taps the crease | After a wicket | H2 | Live | P2 |
| BA22 | Raise the bat to the crowd, helmet off | Batter reaches 25 and 50 (match lengths are short) | H24 | New | P2 |
| BA23 | Win celebration: bat raised, fist pump | Target reached | H12 | Live, needs frames (uses H1) | P2 |
| BA24 | Loss slump | Out of balls or wickets | H13 | Live | P3 |

### 2.2 New batter frames

Use the H2–H11 rear-view template in ART_PROMPTS §3.1 with these pose lines (H24 uses the front-view H12 outfit line).

| ID | File | Pose line |
|---|---|---|
| H14 | `hero_cover_hit.png` | Playing a cover drive at the moment of impact, front foot striding toward the right side of the frame, bat coming down at an angle toward the right, head over the ball |
| H15 | `hero_flick_hit.png` | Playing a leg-side flick at the moment of impact, front foot forward, wrists turning the bat face toward the left side of the frame |
| H16 | `hero_loft_hit.png` | Hitting a big lofted drive at the moment of impact, front leg cleared out of the way, bat swinging up hard and high in front of the body |
| H17 | `hero_loft_end.png` | Finishing a huge lofted hit, bat wrapped high over the back shoulder, body twisted, both heels lifted |
| H18 | `hero_slog_hit.png` | Slog-sweeping on one knee at the moment of impact, back knee down on the grass, bat swinging hard toward the left side of the frame |
| H19 | `hero_defend.png` | Playing a forward defensive block, front foot forward, bat straight and angled down in front of the front pad, head still |
| H20 | `hero_leave.png` | Leaving the ball, bat lifted high above the head out of the way, elbows up, body still |
| H21 | `hero_duck.png` | Ducking under a bouncer, knees bent low, head down and turned away, bat held low and out of the way |
| H22 | `hero_dig_out.png` | Jamming the bat down hard onto the ground at the toes to stop a full ball, knees bent, both hands low |
| H23 | `hero_edge.png` | Flinching after the ball takes the edge of the bat, body leaning back, bat angled outward, eyes looking back over the shoulder |
| H24 | `hero_raise_bat.png` | Raising the bat high in one hand to salute the crowd after a milestone, other hand lifting the helmet off, proud smile |

---

## 3. Bowling

The bowler faces the camera in the batting view, so every bowling key is a front view. Rivals render in magenta and are recoloured per team, so one set of frames covers all 12 teams, and a left-arm bowler is the same frames mirrored.

### 3.1 The bowling action, phase by phase

These are the six phases of a real fast-bowling action, mapped onto the game's run-up timeline. The ball must leave the hand on the **release** key; the game already launches the ball at that moment.

| Phase | What the body does | Key | Timing in the game |
|---|---|---|---|
| 1. Run-up | Accelerating stride, arms pumping, ball hidden in the hand | B2, B3 (alternating) | Most of the `runup` phase; stride speeds up |
| 2. Bound | A jump off one foot; front arm reaches up, bowling arm coils back | B4 | About 0.25 s before release |
| 3. Back-foot contact | Lands side-on on the back foot, front arm high | B9 | About 0.12 s before release |
| 4. Front-foot contact | Front leg braced straight, front arm pulls down, bowling arm swings up | B10 | About 0.05 s before release |
| 5. Release | Bowling arm straight up over the head, ball leaving the fingers | B5 | Ball spawns here |
| 6. Follow-through | Arm swings down across the body, momentum carries forward, then slows | B6 | 0–0.6 s after release |

### 3.2 Pace bowler

| ID | Animation | When | Keys | Status | Pri |
|---|---|---|---|---|---|
| BW01 | Idle at the mark: tosses the ball hand to hand, polishes it on the trousers | Before the run-up | B1 | Live, needs frames (uses the sheet's front view) | P2 |
| BW02 | Walk back to the mark (back view) | After each ball | sheet back view | Live | P1 |
| BW03 | Turn at the mark | End of the walk-back | sheet side view | Live (flip in code) | P2 |
| BW04 | Run-up cycle with dust kicks | Run-up | B2, B3 | Live, needs frames | P1 |
| BW05 | Bound, back foot, front foot | Delivery stride | B4, B9, B10 | Live, needs frames (one hop on a single render) | P1 |
| BW06 | Release | Ball leaves the hand | B5 | Live, needs frames | P1 |
| BW07 | Follow-through, then settle | After release | B6 | Live, needs frames | P1 |
| BW08 | Left-arm variant | About one AI bowler in three; two of your four bowlers | mirrored | Live (frames flipped, runs in from the other side) | P2 |

### 3.3 Spin bowler

The game already picks spin for about 40% of bowlers; today it shows a SPIN badge but the same action as pace.

| ID | Animation | When | Keys | Status | Pri |
|---|---|---|---|---|---|
| SP01 | Short jog-in, four to six steps | Run-up | S2a, S2b | New | P2 |
| SP02 | Side-on hop into the crease, ball cupped near the chin | Gather | S3 | New | P2 |
| SP03 | Arm over the top with a wrist or finger flick; spin lines on the ball | Release | S4 | New | P2 |
| SP04 | Follow-through, then a short walk to the side | After release | S5 | New | P2 |
| SP05 | Off-spin vs leg-spin tell: which way the wrist turns | Release | S4, mirrored wrist | New | P3 |

### 3.4 Delivery types and how each one reads

A delivery has to read in the bowler's action, in the ball's flight and on the batter's reaction. The game already generates most of these; the gaps are in how they look.

| Delivery | Bowler tell | Ball in flight | After the bounce | Batter reaction | In game now |
|---|---|---|---|---|---|
| Good length (pace) | Normal action | Straight, fast streak | Carries to bat height | Any shot | Yes |
| Yorker | Longer final stride, arm whips through | Dips late at the toes | Hardly bounces | BA14 dig out | Yes (label only on a dot ball) |
| Bouncer | Harder thump on the front foot, grunt | Hits the pitch short | Rears to head height | BA13 duck, or BA07 pull | Yes (label only) |
| Slower ball | Same arm speed, hand rolls over at release | Floats, slower streak | Sits up | Early swing, BA15 | Yes (label only) |
| In-swinger / out-swinger | Seam tilted, shown on the ball | Curves through the air; curved trail | Straight | Any | Partly (small random curve, nothing shows it) |
| Off-cutter / leg-cutter | Fingers drag across the seam | Straight | Jags sideways off the pitch | Edge risk | New |
| Off-break / leg-break | Spin action, wrist turn | Loops above the line | Turns sharply; bigger dust puff | Any | Yes (turn and loop; no visual tell) |
| Googly | Leg-spin action | Loops | Turns the opposite way | Edge risk | New |
| Arm ball | Spin action, flatter arm | Fast and flat | Skids straight on | Bowled risk | New |
| Wide | Normal action | Far outside the line | — | Leave | Yes (banner; no umpire signal) |
| No-ball, then free hit | Front foot oversteps the crease (flash on the crease line) | Normal | Normal | Next ball has a FREE HIT ribbon | New, needs rule |

### 3.5 Bowler reactions

| ID | Animation | When | Keys | Status | Pri |
|---|---|---|---|---|---|
| BR01 | Appeal: turns to the umpire, arms up, shouting | Caught behind (later LBW) | B11 | New | P2 |
| BR02 | Wicket celebration A: arms spread wide, roaring | Any wicket | B7 | Live, needs frames | P1 |
| BR03 | Wicket celebration B: runs with arms out like wings | Every other wicket, for variety | B13 | New | P3 |
| BR04 | Hands on hips | Conceded a four | B12 | New | P2 |
| BR05 | Hands on head, watching the ball sail away | Conceded a six | B8 | Live, needs frames | P2 |
| BR06 | Fist pump | Dot ball | B7 (smaller) | New | P3 |
| BR07 | Hat-trick ball: crowd rises, bowler pauses at the top of the mark | Two wickets in two balls | B1 | New | P3 |

### 3.6 Ball, pitch and stumps

| ID | Effect | When | Status | Pri |
|---|---|---|---|---|
| BF01 | Ball spin (rotating seam) | Every delivery | Live | P1 |
| BF02 | Pace streak behind the ball | Pace deliveries | New | P2 |
| BF03 | Curved swing trail and seam tilt | Swing deliveries | New | P2 |
| BF04 | Spin lines and a fizz on the ball | Spin deliveries | New | P2 |
| BF05 | Dust puff where the ball pitches | Every bounce | Live | P1 |
| BF06 | Bigger dust puff plus a scuff mark that stays for the over | Spin bounce | New | P3 |
| BF07 | Pitch-spot ring flashes where the ball landed | Every bounce | Live | P2 |
| BF08 | Speed gun pop, e.g. "138 KM/H" | Just after release | Live | P1 |
| BF09 | Stumps rattle and fall, bails fly | BOWLED | Live | P1 |
| BF10 | Slow-motion and a zoom on the broken stumps | BOWLED | New | P2 |
| BF11 | Front-foot flash on the crease line | No-ball | New, needs rule | P3 |

### 3.7 New bowling frames

Use the B1–B8 template in ART_PROMPTS §3.3. For S frames, use that template with the spinner swap described under "Optional spin bowler".

| ID | File | Pose line |
|---|---|---|
| B9 | `bowler_backfoot.png` | Landing side-on on the back foot in the delivery stride, front arm reaching up high, bowling arm low behind the body holding the red ball |
| B10 | `bowler_frontfoot.png` | Front foot planted hard, front leg braced straight, front arm pulling down, bowling arm swinging up behind the head holding the red ball |
| B11 | `bowler_appeal.png` | Appealing to the umpire, turning to one side, both arms thrown up high, mouth wide open shouting |
| B12 | `bowler_hands_hips.png` | Standing with hands on hips, frustrated look |
| B13 | `bowler_celebrate_b.png` | Running in celebration with both arms stretched out to the sides like aeroplane wings, huge smile |
| S1 | `spinner_idle.png` | Standing at the top of a short run-up, spinning a red cricket ball from hand to hand |
| S2a / S2b | `spinner_run_a.png` / `spinner_run_b.png` | Jogging toward the viewer, left leg forward / right leg forward, ball cupped in the right hand |
| S3 | `spinner_gather.png` | Side-on hop into the delivery stride, front arm high, bowling hand cupped near the chin holding the red ball |
| S4 | `spinner_release.png` | Bowling arm swung over the top, wrist and fingers flicking the red ball with visible spin, front arm pulling down |
| S5 | `spinner_follow.png` | Follow-through after a spin delivery, bowling arm across the body, stepping to the side, no ball in hand |

---

## 4. Wicketkeeper

Seen only in the top-down view today (a fielder with role `wk`). It would be visible from the front in a playable bowling mode.

| ID | Animation | When | Keys | Status | Pri |
|---|---|---|---|---|---|
| WK01 | Crouch, rise with the ball | Every ball not hit | K1, K2 | Live, needs frames | P2 |
| WK02 | Take the ball, throw it back to the bowler | Dot ball | K2 | New | P3 |
| WK03 | Diving catch | CAUGHT BEHIND | K3 | New | P2 |
| WK04 | Appeal | Caught behind | K4 | New | P3 |
| WK05 | Stumping (whips the bails off) | Batter misses a spinner while charging | K2 | New, needs rule | P3 |

Frames: use the F1–F6 fielder template, replacing "no pads, no gloves" with "large white wicketkeeping gloves and white pads". K1 `keeper_crouch.png`: crouching low behind the stumps, gloves together in front. K2 `keeper_take.png`: rising with the ball held in both gloves. K3 `keeper_dive.png`: diving to one side with one glove stretched out. K4 `keeper_appeal.png`: both gloves raised, shouting.

---

## 5. Fielders

| ID | Animation | When | Keys | Status | Pri |
|---|---|---|---|---|---|
| FD01 | Walk in on their toes | Run-up | F1 | Live | P1 |
| FD02 | Run cycle (both views) | Chasing | F2, F3 / T2, T3 | Live, needs frames | P1 |
| FD03 | Bend and pick up on the run | Reaching a rolling ball | F7 | New | P2 |
| FD04 | Slide stop | Ball heading for the rope | F8 | New | P2 |
| FD05 | High catch | Lofted ball dropping to a fielder | F4 | Live, needs frames | P1 |
| FD06 | Low catch | Flat shot to a fielder | F9 | New | P2 |
| FD07 | Diving stop or catch | Ball just out of reach | F5 | Live, needs frames | P2 |
| FD08 | Dropped catch: ball pops out | Catch chance missed | F10 | New (catches are all-or-nothing today) | P2 |
| FD09 | Boundary juggle: catch, toss it up over the rope, step back in, catch again | Catch right at the rope | F11 | New | P3 |
| FD10 | Overarm throw to the keeper | After a stop | F6 | Live, needs frames | P1 |
| FD11 | Watch a six fly overhead, hands on head | Six over them | F12 | Live, needs frames (uses the slump) | P2 |
| FD12 | Team huddle and high fives | Wicket | F13 | New | P2 |
| FD13 | Slump | Boundary | F1 | Live | P2 |

New fielder frames use the F1–F6 template: F7 `fielder_pickup.png` (bending low while running to scoop up a red cricket ball with one hand); F8 `fielder_slide.png` (sliding along the grass on one hip to stop a red cricket ball with both hands); F9 `fielder_catch_low.png` (catching a low red cricket ball with fingers pointing down, knees deeply bent); F10 `fielder_drop.png` (fumbling a catch, the red cricket ball popping out of the hands into the air, shocked face); F11 `fielder_boundary_juggle.png` (leaning back on one foot, tossing a red cricket ball up with one hand); F12 `fielder_watch_six.png` (hands on head, watching a ball fly far overhead, mouth open); F13 `fielder_hifive.png` (jumping with one hand raised for a high five).

---

## 6. Umpire

The umpire stands at the bowler's end, facing the camera, so signals read clearly in the batting view.

| ID | Signal | Gesture | When | Keys | Status | Pri |
|---|---|---|---|---|---|---|
| UM01 | Idle, nod | Hands behind the back | Every ball | U1 | Live | P1 |
| UM02 | Four | One arm waved side to side across the chest | FOUR | U2 | Live, needs frames (paddle cut-in only) | P1 |
| UM03 | Six | Both arms straight up | SIX | U3 | New | P1 |
| UM04 | Out | Index finger raised, slowly for drama | Caught, caught behind | U4 | New | P1 |
| UM05 | Wide | Both arms straight out to the sides | WIDE | U5 | Live, needs frames (bowling mode: paddle cut-in) | P2 |
| UM06 | No-ball | One arm straight out to the side | No-ball | U6 | Live, needs frames (bowling mode: paddle cut-in) | P3 |
| UM07 | Free hit | One arm circling above the head, finger up | Ball after a no-ball | U7 | New, needs rule | P3 |
| UM08 | Bye | Open hand raised above the head | Runs off a missed ball | U8 | New, needs rule | P3 |
| UM09 | Leg bye | Taps a raised knee | Runs off the pad | U9 | New, needs rule | P3 |
| UM10 | Dead ball | Wrists crossed and re-crossed below the waist | Ball called dead | U10 | New, needs rule | P3 |

The signal plays in the field view (umpire figure) and as the existing cut-in behind the banner. U1–U5 are already in ART_PROMPTS §3.5. New frames use that template: U6 `umpire_noball.png` (one arm held straight out to the side at shoulder height); U7 `umpire_freehit.png` (one arm raised above the head, finger pointing up, circling); U8 `umpire_bye.png` (one open hand raised above the head); U9 `umpire_legbye.png` (standing on one leg, the other knee raised, one hand tapping it); U10 `umpire_deadball.png` (wrists crossed in front of the body below the waist).

---

## 7. Non-striker and partnership

| ID | Animation | When | Keys | Status | Pri |
|---|---|---|---|---|---|
| NS01 | Backing up as the ball is bowled | Run-up | N1 | Live | P1 |
| NS02 | Run (front view and top-down) | Running between wickets | N2, N3 / T6, T7 | Live, needs frames | P1 |
| NS03 | Dive to the crease | Close run (needs run-outs) | N4 | New, needs rule | P3 |
| NS04 | Mid-pitch fist bump with the striker, with a "punch" pop | Boundary, milestone, win | N1 + code | New | P2 |
| NS05 | Applaud the partner's milestone | BA22 | N1 | New | P3 |

N4 `nonstriker_dive.png`: diving forward full length along the ground with the bat stretched out ahead to reach the crease.

---

## 8. Crowd and stadium

| ID | Animation | When | Status | Pri |
|---|---|---|---|---|
| CR01 | Crowd noise that swells on big moments | Always | Live (audio only; the stands are a still image) | P2 |
| CR02 | Stands bob, then jump up and cheer | Four, six, wicket | New (needs crowd tiles C1, C2) | P2 |
| CR03 | Fireworks over the stands | Six, win | Live | P1 |
| CR04 | Camera-flash sparkles in the stands | Night matches, big moments | New | P3 |
| CR05 | Mexican wave across the stands | Between overs | New | P3 |
| CR06 | Flags waving | Always | New | P3 |
| CR07 | Ad boards flash when the ball hits them | Four along the ground | New | P3 |

---

## 9. Camera and impact

| ID | Effect | When | Status | Pri |
|---|---|---|---|---|
| CA01 | Hit-stop: a short freeze on contact | Every hit | Live | P1 |
| CA02 | Screen shake scaled to timing quality | Hit, wicket | Live | P1 |
| CA03 | Impact burst with spikes on a perfect hit | Every hit | Live | P1 |
| CA04 | Zoom punch on a perfect hit | PERFECT | New | P2 |
| CA05 | Ball cam: follows a six into the crowd before cutting to the top-down view | SIX | New | P2 |
| CA06 | Slow-motion replay of the wicket | BOWLED, CAUGHT | New | P3 |
| CA07 | Boundary-rope ripple where the ball crosses | FOUR | New | P3 |

---

## 10. Pop-ups

### 10.1 Already in the game

Result banners with letter-pop titles and character cut-ins (SIX, FOUR, OUT, WIDE, runs, dot ball); ribbons for new batter, end of over and "ON FIRE!"; timing read-out with sparkles; score bump and over-ball pops; animated intro, pause and how-to-play panels; menu, tour, shop and result-screen entrances.

### 10.2 New

| ID | Pop-up | When | Pri |
|---|---|---|---|
| PU01 | Speed gun, e.g. "138 KM/H" (built, both modes) | After every release | P1 |
| PU02 | Delivery name ("YORKER!", "BOUNCER!", "GOOGLY!") as the ball arrives, not only on a dot ball | Special deliveries | P1 |
| PU03 | "FIFTY!" / milestone banner with BA22 | Batter milestone | P2 |
| PU04 | "NEED 12 OFF 6" pulsing ribbon | Last over of a close chase | P2 |
| PU05 | "DROPPED!" toast | FD08 | P2 |
| PU06 | "ON A HAT-TRICK" ribbon (built, bowling mode) | Two wickets in two balls | P3 |
| PU07 | "FREE HIT" ribbon (built, bowling mode) | After a no-ball | P3 |
| PU08 | "MAIDEN OVER" ribbon (built, bowling mode) | Over with no runs | P3 |
| PU09 | "PARTNERSHIP 25" toast | Partnership milestone | P3 |

---

## 11. Playable bowling mode (built)

Built as the BOWLING mode on the main menu (code in `www/js/bowl.js`). The player defends a total against an AI batter. It needed no new art:

- **Two cameras.** The default is behind your bowler (his back view, the batter's front view at the far end); the batter's view is an option on the setup screen and in the pause menu.
- **Your bowler and fielders.** The magenta bowler and fielder renders are recoloured to Storm XI blue at runtime.
- **Rival batters.** The bake now writes `hero_kit.png` and adds the hero's views to `cast_kit.png` (a mask of the blue kit, helmet left alone), so the hero recolours into any rival team.

What the mode adds on screen: a bowler choice each over (pace or spin), four delivery cards per bowler, a draggable pitch marker with length bands and a dotted path showing the movement after the bounce, an accuracy needle during the run-up, wides, no-balls and free hits with umpire paddle cut-ins, speed gun, pitch-spot ring, MAIDEN OVER, ON A HAT-TRICK and FREE HIT ribbons, and a bowling results screen. The rival batter ducks under bouncers (code crouch until H21 exists).

The table below is the design it was built from.

### 11.1 Flow and its animations

| Step | What the player does | Animation | Pri |
|---|---|---|---|
| 1 | Pick a delivery | Delivery cards fan in from the bottom with a stagger; the picked card lifts and glows; locked ones shake | P1 |
| 2 | Place the ball | A pulsing ring on the pitch that the player drags; the length zone it is in (yorker, full, good, short) lights up | P1 |
| 3 | Set the quality | A needle sweeps a bar; stop it in the green. "PERFECT LINE" pop on a good stop | P1 |
| 4 | Watch the ball | Bowler action (section 3), speed gun pop, ball effects for the chosen delivery | P1 |
| 5 | Result | AI batter plays a shot from section 2; wicket triggers BR02, UM04 and the fielders' huddle | P1 |
| 6 | Between overs | Over summary card slides in; MAIDEN OVER ribbon if earned | P2 |

Delivery cards for the first version: pace (good length, yorker, bouncer, slower ball, in-swing, out-swing) and spin (off-break, leg-break, googly, arm ball). Bowlers would carry a type (pace, swing, spin) and an arm (left or right), as in Stick Cricket Clash.

---

## 12. Production order

Counts are new images to generate. Frames already listed in ART_PROMPTS.md but not generated yet are included.

| Pass | What it fixes | Frames | Count |
|---|---|---|---|
| **1. Every ball looks right** | Distinct shots per direction, bowled reaction, a real bowling action and wicket celebration, runs and throws, umpire signals | H5–H11, H14, H16, H17, H20; B2–B7, B9, B10; F2–F4, F6; U2–U4; T1–T3, T5–T7 | 32 |
| **2. Bowling variety** | Spinner action, bowler reactions, wide signal, defence/duck/dig-out | S1–S5 (6 files), B8, B11, B12; U5; H19, H21, H22 | 13 |
| **3. Fielding drama** | Pick-up, slide, low catch, drop, dive, six reaction, huddle | F5, F7–F10, F12, F13 | 7 |
| **4. Polish** | Rare shots, milestones, keeper, extra signals, extra celebrations | H12, H13, H15, H18, H23, H24; B13; K1–K4; U6–U10; N4; F11 | 18 |

70 images in all.

In code, without any new art, these can land now: speed gun (PU01), delivery-name pop (PU02), pitch-spot ring (BF07), pace/swing/spin ball trails (BF02–BF04), fireworks on a six (CR03), umpire signals drawn as cut-ins (UM03–UM05 with paddles, as UM02 does today), left-arm mirroring (BW08), zoom punch (CA04).

### Atlas budget

The hero atlas holds 4 cells today (2048 × 512). Pass 1 takes it to 15 cells (14 rear-view frames plus the title pose), so it grows to 2048 × 2048 (16 cells of 512). That is 16 MB of texture memory, fine for mid-range phones. If more space is needed, the in-play cells can drop to 384 px with no visible loss at the size the batter is drawn.

---

## Sources

- [Real Cricket 24 on the App Store](https://apps.apple.com/app/real-cricket-24/id1577721431) and [Krafton: Real Cricket](https://krafton.in/games/real-cricket): batting shot counts, motion-captured fielding, bowling animation updates
- [Real Cricket Swipe on the App Store](https://apps.apple.com/app/id6738698616): swipe batting, celebrations and huddles
- [World Cricket Championship 3: esports and bowling update](https://europeangaming.eu/portal/latest-news/2021/04/13/90345/world-cricket-championship-3-introduces-dedicated-esports-mode-with-its-latest-update/) and [WCC3 on 148Apps](https://www.148apps.com/app/1514775424/): motion-captured actions, assignable bowling actions, pace/swing/spin/pitch control
- [Cricket League beginner's guide (GamingonPhone)](https://gamingonphone.com/guides/cricket-league-beginners-guide-tips-and-strategies), [Cricket League battle guide (MuMu Player)](https://www.mumuplayer.com/blog/cricket-league-battle-guide.html) and [Cricket League on the App Store](https://apps.apple.com/app/id1580603339): delivery picker, quality bar, timing meter
- [Stick Cricket Clash on the App Store](https://apps.apple.com/app/id6444344271) and [BlueStacks character card guide](https://www.bluestacks.com/blog/game-guides/stick-cricket-clash/scc-character-cards-en.html): bowler types, left/right arm, fireworks on a six
- [Time: Google Doodle cricket game](https://time.com/4800644/google-doodle-icc-champions-trophy-cricket) and [Search Engine Land](https://searchengineland.com/womens-cricket-world-cup-2017-google-doodle-returns-cricket-inspired-video-game-278992): one-tap timing, day-to-night cycle
- [Bowling action (Wikipedia)](https://en.wikipedia.org/wiki/Bowling_action): phases of the fast-bowling action
- [Umpire (cricket) (Wikipedia)](https://en.wikipedia.org/wiki/Umpire_(cricket)) and [Gray-Nicolls: umpire signals](https://www.gray-nicolls.co.uk/blogs/the-game/what-do-the-umpire-s-signals-mean-in-cricket): umpire signals
