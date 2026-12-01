# Sixer Storm — Game Description and Art Generation Prompts

Everything here is written to be pasted into an image generator. Section 1 is the game description. Section 2 is the shared style. Sections 3–6 are the prompts. Section 7 says how to name and deliver the files so they can be dropped into the game.

**Animation list:** [ANIMATION_LIST.md](ANIMATION_LIST.md) lists every animation, which frames each one needs, and pose lines for the frames not covered here.

**Style reference:** attach your chibi batter image as a *style* reference (not a character reference). We borrow its proportions and rendering, not that exact character. Every character below is an original design in the game's own colours.

---

## 1. Game idea description

Paste this when a tool asks for project context.

```
Sixer Storm is a casual arcade cricket game for mobile, played in portrait with one thumb.
You are the batter chasing a run target. The bowler runs in, and you swipe in the direction
you want to hit, timed to the moment the ball reaches the bat. Good timing gives power.
A Ground / Loft switch lets you choose safe shots or risky sixes. After each hit the camera
cuts to a top-down view of the whole field so you can watch fielders chase the ball, take
catches, and see your runs. Modes: World Tour (12 matches across 4 cups), Quick Match, and
an endless Super Smash. Coins unlock five bats. Your team is Storm XI (blue and yellow)
against 12 fictional rival teams.

Tone: bright, cheerful, toy-like, family friendly. Big hits, confetti, cheering crowds.
Art style: stylized 3D chibi. Big heads on small bodies, large glossy eyes, soft rounded
vinyl-toy shapes, saturated colours, clean silhouettes that read at small sizes.
Everything is fictional: no real teams, players, sponsors, or logos.
```

### The three camera views (these decide what art is needed)

| View | Where it is used | What the art must look like |
|---|---|---|
| **Batting view** | Every ball | Camera behind the stumps. The **batter is seen from behind** (three-quarter rear). Bowler, umpire, non-striker and fielders **face the camera**. |
| **Top-down view** | After every hit | Whole field from above. Small figures seen from a steep overhead angle. |
| **Menus and results** | Title, shop, win/lose | Front-facing hero art, like your reference image. |

Your reference image is a front view, so it maps to the title and result screens. The in-play batter needs rear-view frames (section 3.1).

---

## 2. Shared style

### 2.1 Style tails

Each prompt below already ends with the right tail. They are listed here so you can tune them once.

**Character tail**
```
stylized 3D chibi cartoon character, oversized head on a small body (about 2.5 heads tall), big glossy expressive eyes, soft rounded shapes, smooth vinyl-toy materials, soft studio lighting with a gentle rim light, subtle ambient occlusion, bright saturated colours, clean mobile-game art, full body in frame, centered, plain flat white background, no text, no logos, no watermark
```

**Prop tail**
```
stylized 3D cartoon render, soft rounded toy-like shapes, smooth materials, soft studio lighting, subtle ambient occlusion, bright saturated colours, clean mobile-game icon, single object, centered, plain flat white background, no text, no logos, no watermark
```

**Environment tail**
```
stylized 3D cartoon environment, toy-like diorama look, soft rounded shapes, bright saturated colours, soft even lighting, clean mobile-game background, no characters in the foreground, no text, no lettering, no logos, no watermark
```

**Negative prompt (use where the tool supports it)**
```
photo, realistic, gritty, scary, dark mood, extra arms, extra legs, extra fingers, fused fingers, deformed hands, two bats, cropped, feet cut off, blurry, text, letters, logo, brand, watermark, signature, busy background, multiple characters
```

### 2.2 Colours

| Who | Colours |
|---|---|
| **Storm XI (your team)** | Royal blue `#2F6BFF` kit, yellow `#FFD23F` trim, navy `#17225E` helmet, white pads, gloves and shoes |
| **Rival players** | One bright **magenta `#FF00C8`** kit with white trim (see note) |
| **Umpire** | White hat and coat, black trousers |

**Why magenta for rivals:** the game has 12 rival teams. Generating every pose 12 times is slow and never comes out consistent. Generate rivals once in pure magenta, a colour that appears nowhere else, and the game recolours it to each team's colour. If you would rather generate one team at a time, replace "bright magenta" with the team colour from the table in section 4.6.

### 2.3 Canvas sizes

| Asset | Canvas | Background |
|---|---|---|
| Character frames (batting view) | 1024 × 1024 | Transparent, or plain white to cut out |
| Top-down figures | 512 × 512 | Transparent or white |
| Props and icons | 1024 × 1024 | Transparent or white |
| Batting-view stadium | 1080 × 2400 (9:20 portrait) | Full image |
| Top-down stadium | 1080 × 1350 (4:5 portrait) | Full image |
| Menu and other backgrounds | 1080 × 2400 | Full image |
| App icon | 1024 × 1024 | Full image |
| Store feature graphic | 1024 × 500 | Full image |

### 2.4 How to keep a character consistent across poses

1. Generate the **character sheet** first (H0, B0, F0, U0) and pick the one you like.
2. Use that sheet as the **character reference** for every pose of that character.
3. Change only the pose sentence between frames. Keep every other word identical, and reuse the seed if the tool allows.
4. Keep the same framing in every frame: full body, feet on the same ground line near the bottom, character about 80% of the frame height, clear space above for the bat.
5. Do not ask for text in any image. Scores, "FOUR!", "SIX!" and button labels are drawn by the game.

---

## 3. Characters

### 3.1 Hero batter (Storm XI)

**H0 — character sheet** → `hero_sheet.png`
```
Character turnaround sheet of a young cricket batter shown four times side by side: front view, three-quarter view, side view, back view, same neutral standing pose in each. Friendly determined face, big brown eyes, short dark hair. Royal blue cricket shirt and trousers with yellow side stripes and a yellow collar, a yellow number 7 on the back of the shirt. Glossy navy blue cricket helmet with a yellow stripe and a steel face grille. White batting pads with yellow straps, white batting gloves, white shoes with yellow soles. Holding a pale willow cricket bat with a navy grip. Stylized 3D chibi cartoon character, oversized head on a small body (about 2.5 heads tall), big glossy expressive eyes, soft rounded shapes, smooth vinyl-toy materials, soft studio lighting with a gentle rim light, subtle ambient occlusion, bright saturated colours, clean mobile-game art, plain flat white background, no text, no logos, no watermark
```

**H1 — title screen hero (front view, like the reference)** → `hero_title.png`
```
A young cricket batter in a dynamic batting pose seen from the front at a three-quarter angle, knees bent, bat raised over the shoulder ready to swing, confident smile, big brown eyes. Royal blue cricket shirt and trousers with yellow side stripes and a yellow collar. Glossy navy blue cricket helmet with a yellow stripe and a steel face grille. White batting pads with yellow straps, white batting gloves, white shoes with yellow soles, pale willow cricket bat with a navy grip. Stylized 3D chibi cartoon character, oversized head on a small body (about 2.5 heads tall), big glossy expressive eyes, soft rounded shapes, smooth vinyl-toy materials, soft studio lighting with a gentle rim light, subtle ambient occlusion, bright saturated colours, clean mobile-game art, full body in frame, centered, plain flat white background, no text, no logos, no watermark
```

**H2–H11 — in-play frames (rear view).** Use this template and swap in one pose line from the table.

```
A young right-handed cricket batter seen from behind at a three-quarter rear angle, camera slightly above, body side-on and facing the right side of the frame, head turned away toward the far end of the pitch so only the side of the face and one eye show under the helmet. [POSE]. Royal blue cricket shirt and trousers with yellow side stripes, a yellow number 7 on the back of the shirt. Glossy navy blue cricket helmet with a yellow stripe and a steel face grille. White batting pads with yellow straps, white batting gloves, white shoes with yellow soles, pale willow cricket bat with a navy grip. Stylized 3D chibi cartoon character, oversized head on a small body (about 2.5 heads tall), big glossy expressive eyes, soft rounded shapes, smooth vinyl-toy materials, soft studio lighting with a gentle rim light, subtle ambient occlusion, bright saturated colours, clean mobile-game art, full body in frame, feet on the ground near the bottom edge, centered, plain flat white background, no text, no logos, no watermark
```

| # | File | [POSE] |
|---|---|---|
| H2 | `hero_stance.png` | Standing in a relaxed batting stance, knees slightly bent, bat held low with its toe resting on the ground beside the back foot |
| H3 | `hero_backlift.png` | Batting stance with the bat lifted up behind the body pointing up and back, weight balanced, ready to swing |
| H4 | `hero_drive_hit.png` | Playing a straight drive at the moment of impact, front foot stepping forward, body leaning into the shot, bat vertical and coming down in front of the pads |
| H5 | `hero_drive_end.png` | Finishing a straight drive with a high follow-through, both hands high in front of the head, bat pointing straight up, front knee bent |
| H6 | `hero_pull_hit.png` | Playing a pull shot at the moment of impact, bat swinging level at chest height across the body toward the left side of the frame |
| H7 | `hero_pull_end.png` | Finishing a pull shot, body rotated, bat wrapped around over the left shoulder and pointing to the left |
| H8 | `hero_cut_hit.png` | Playing a square cut at the moment of impact, arms stretched out to the right side of the frame, bat level and pointing right |
| H9 | `hero_cut_end.png` | Finishing a cut shot, arms extended, bat pointing up and to the right |
| H10 | `hero_miss.png` | Off balance after swinging and missing, bat finishing low across the body, surprised expression |
| H11 | `hero_bowled.png` | Looking back over the shoulder in shock, mouth open, bat hanging in one hand |

**H12–H13 — result screens (front view).** Same outfit description as H1, with these poses.

| # | File | Pose sentence to use instead |
|---|---|---|
| H12 | `hero_celebrate.png` | Celebrating a win seen from the front, bat raised high in one hand, other fist pumping, huge smile, helmet on |
| H13 | `hero_out.png` | Walking off seen from the front, head down, shoulders slumped, bat tucked under one arm, sad expression |

### 3.1a Hero faces (expressions for the home screen and celebrations)

**H14 — face sheet** → `hero_faces.png` (1536 × 512, plain white background). Use `hero_sheet.png` as the character reference. The game cuts the six heads apart and swaps them in as he moves, so keep every head the same size, angle and position in its cell.
```
Expression sheet of the same young cricket batter's head, shown six times side by side in a single row, each head seen from the front at the same slight three-quarter angle, same size, same position and same lighting in each cell, helmet on with the face clearly visible through the steel grille: 1 relaxed neutral look, 2 eyes closed in a blink, 3 confident closed-mouth smile, 4 fierce shout with mouth open and eyebrows down, 5 joyful laughing grin with eyes squeezed shut, 6 surprised look with eyebrows up and mouth in a small O. Friendly determined face, big brown eyes, short dark hair. Glossy navy blue cricket helmet with a yellow stripe and a steel face grille, yellow collar of a royal blue shirt just visible. Stylized 3D chibi cartoon character, big glossy expressive eyes, soft rounded shapes, smooth vinyl-toy materials, soft studio lighting with a gentle rim light, subtle ambient occlusion, bright saturated colours, clean mobile-game art, plain flat white background, no text, no logos, no watermark
```

### 3.1b Female batter (Storm XI)

She shares the hero's kit and animations, so only her sheet and faces are needed. Generate the sheet at the same size and framing as `hero_sheet.png` (four figures side by side, feet on the same ground line).

**Delivered:** "Storm Striker #7", from `art/Sixer_Storm_Female_Player_Art_Bible.pdf` (pulled out with `tools/pdf_extract.py`): `heroine_sheet.png` (the turnaround, rigged in game as `RIG.heroine`), `heroine_title.png`, `heroine_stance.png`, `heroine_drive_hit.png`. The bible's atlases are built by `tools/heroine_atlas.py` into `art/sprites/heroine/` (`female_player_master_spritesheet` 4096 × 2048 and `female_player_actions_grid` 4 × 2 × 512, each with its JSON). Still wanted: W1, her face sheet (the bible has none).

**W0 — character sheet** → `heroine_sheet.png`
```
Character turnaround sheet of a young female cricket batter shown four times side by side: front view, three-quarter view, side view, back view, same neutral standing pose in each. Friendly determined face, big brown eyes, dark hair in a high ponytail that comes out of the back of the helmet. Royal blue cricket shirt and trousers with yellow side stripes and a yellow collar, a yellow number 7 on the back of the shirt. Glossy navy blue cricket helmet with a yellow stripe and a steel face grille. White batting pads with yellow straps, white batting gloves, white shoes with yellow soles. Holding a pale willow cricket bat with a navy grip. Stylized 3D chibi cartoon character, oversized head on a small body (about 2.5 heads tall), big glossy expressive eyes, soft rounded shapes, smooth vinyl-toy materials, soft studio lighting with a gentle rim light, subtle ambient occlusion, bright saturated colours, clean mobile-game art, plain flat white background, no text, no logos, no watermark
```

**W1 — face sheet** → `heroine_faces.png` (1536 × 512). Use `heroine_sheet.png` as the character reference and the H14 prompt, with "young female cricket batter" and "dark hair in a high ponytail" in place of the hero's description.

### 3.2 Non-striker (your second batter, facing the camera)

Same outfit description as H1.

| # | File | Pose sentence |
|---|---|---|
| N1 | `nonstriker_idle.png` | Standing relaxed seen from the front, camera slightly above, leaning on the bat with one hand, watching |
| N2 | `nonstriker_run_a.png` | Running toward the viewer seen from the front, left leg forward, bat carried low in one hand |
| N3 | `nonstriker_run_b.png` | Running toward the viewer seen from the front, right leg forward, bat carried low in one hand |

### 3.3 Bowler (rival)

**B0 — character sheet** → `bowler_sheet.png`
```
Character turnaround sheet of a cricket fast bowler shown four times side by side: front view, three-quarter view, side view, back view, same neutral standing pose in each. Tall athletic build, confident grin, big eyes, a white sweatband on one wrist. Bright magenta cricket shirt and trousers with white side stripes and a white collar, matching bright magenta cap with a peak, white shoes. Holding a red cricket ball. Stylized 3D chibi cartoon character, oversized head on a small body (about 2.5 heads tall), big glossy expressive eyes, soft rounded shapes, smooth vinyl-toy materials, soft studio lighting with a gentle rim light, subtle ambient occlusion, bright saturated colours, clean mobile-game art, plain flat white background, no text, no logos, no watermark
```

**B1–B8 — template**
```
A cricket fast bowler seen from the front, camera slightly above, facing the viewer. [POSE]. Tall athletic build, big eyes, a white sweatband on one wrist. Bright magenta cricket shirt and trousers with white side stripes and a white collar, matching bright magenta cap with a peak, white shoes. Stylized 3D chibi cartoon character, oversized head on a small body (about 2.5 heads tall), big glossy expressive eyes, soft rounded shapes, smooth vinyl-toy materials, soft studio lighting with a gentle rim light, subtle ambient occlusion, bright saturated colours, clean mobile-game art, full body in frame, feet near the bottom edge, centered, plain flat white background, no text, no logos, no watermark
```

| # | File | [POSE] |
|---|---|---|
| B1 | `bowler_idle.png` | Standing at the top of the run-up, tossing a red cricket ball in one hand, focused look |
| B2 | `bowler_run_a.png` | Sprinting toward the viewer, left leg forward, arms pumping, red ball gripped in the right hand |
| B3 | `bowler_run_b.png` | Sprinting toward the viewer, right leg forward, arms pumping, red ball gripped in the right hand |
| B4 | `bowler_gather.png` | Leaping into the delivery stride, front arm stretched high, bowling arm coiled back and low holding the red ball |
| B5 | `bowler_release.png` | At the moment of release, bowling arm straight up over the head with the red ball just leaving the fingers, front arm pulling down |
| B6 | `bowler_follow.png` | Follow-through after bowling, bowling arm swung down across the body, leaning forward, no ball in hand |
| B7 | `bowler_celebrate.png` | Celebrating a wicket, both arms spread wide, roaring with joy |
| B8 | `bowler_despair.png` | Hands on head in disbelief after being hit for six |

**Optional spin bowler:** reuse B0–B8 and replace "fast bowler, tall athletic build, a white sweatband on one wrist" with "spin bowler, slim build, a white headband, sleeves rolled up". Save with the prefix `spinner_`.

### 3.4 Fielder (rival)

**F0 — character sheet** → `fielder_sheet.png`
Use the B0 prompt, replacing "cricket fast bowler … holding a red cricket ball" with "cricket fielder, medium build, cheerful alert face, big eyes, empty hands".

**F1–F6 — template**
```
A cricket fielder seen from the front, camera slightly above, facing the viewer. [POSE]. Medium build, cheerful alert face, big eyes. Bright magenta cricket shirt and trousers with white side stripes and a white collar, matching bright magenta cap with a peak, white shoes, no pads, no gloves. Stylized 3D chibi cartoon character, oversized head on a small body (about 2.5 heads tall), big glossy expressive eyes, soft rounded shapes, smooth vinyl-toy materials, soft studio lighting with a gentle rim light, subtle ambient occlusion, bright saturated colours, clean mobile-game art, full body in frame, feet near the bottom edge, centered, plain flat white background, no text, no logos, no watermark
```

| # | File | [POSE] |
|---|---|---|
| F1 | `fielder_ready.png` | Crouched in a ready stance, knees bent, hands out in front, watching closely |
| F2 | `fielder_run_a.png` | Running hard, left leg forward, arms pumping |
| F3 | `fielder_run_b.png` | Running hard, right leg forward, arms pumping |
| F4 | `fielder_catch.png` | Reaching up with both hands cupped above the head to catch a red cricket ball, eyes on the ball |
| F5 | `fielder_dive.png` | Diving full stretch to one side along the ground, one arm reaching out toward a red cricket ball |
| F6 | `fielder_throw.png` | Throwing the red cricket ball overarm, front arm pointing at the target, back arm cocked |

### 3.5 Umpire

**U1–U5 — template** (generate U1 first and use it as the reference for the rest)
```
A cheerful elderly cricket umpire seen from the front, camera slightly above, facing the viewer. [POSE]. Round friendly face, grey moustache, big eyes. White wide-brimmed sun hat, white coat-style shirt, black trousers, white shoes. Stylized 3D chibi cartoon character, oversized head on a small body (about 2.5 heads tall), big glossy expressive eyes, soft rounded shapes, smooth vinyl-toy materials, soft studio lighting with a gentle rim light, subtle ambient occlusion, bright saturated colours, clean mobile-game art, full body in frame, feet near the bottom edge, centered, plain flat white background, no text, no logos, no watermark
```

| # | File | [POSE] |
|---|---|---|
| U1 | `umpire_idle.png` | Standing upright with hands clasped behind the back, calm expression |
| U2 | `umpire_four.png` | Signalling four, one arm sweeping out to the side at chest height |
| U3 | `umpire_six.png` | Signalling six, both arms raised straight up above the head, smiling |
| U4 | `umpire_out.png` | Signalling out, one arm raised with the index finger pointing up, serious face |
| U5 | `umpire_wide.png` | Signalling wide, both arms stretched straight out to the sides |

### 3.6 Top-down figures (for the field view)

**Template**
```
[WHO] seen from high above at a steep bird's-eye angle, looking almost straight down so the top of the head and the shoulders are the main shapes, tiny simplified figure. [POSE]. Stylized 3D chibi cartoon character, oversized head, soft rounded shapes, smooth vinyl-toy materials, soft even lighting, soft round drop shadow directly underneath, bright saturated colours, clean mobile-game art, whole figure in frame, centered, plain flat white background, no text, no logos, no watermark
```

| # | File | [WHO] | [POSE] |
|---|---|---|---|
| T1 | `top_fielder_idle.png` | A cricket fielder in a bright magenta kit and bright magenta cap | Standing ready with arms slightly out |
| T2 | `top_fielder_run_a.png` | Same | Running, left leg forward |
| T3 | `top_fielder_run_b.png` | Same | Running, right leg forward |
| T4 | `top_keeper.png` | A wicketkeeper in a bright magenta kit and cap, with large white keeping gloves and white pads | Crouching low with gloves together |
| T5 | `top_batter_idle.png` | A cricket batter in a royal blue kit with yellow trim, navy helmet with a yellow stripe, white pads | Standing holding a bat |
| T6 | `top_batter_run_a.png` | Same | Running with the bat, left leg forward |
| T7 | `top_batter_run_b.png` | Same | Running with the bat, right leg forward |
| T8 | `top_umpire.png` | A cricket umpire in a white wide-brimmed hat, white coat and black trousers | Standing still |

### 3.7 Crowd

**C1 — seated crowd tile** → `crowd_tile.png` (1024 × 512)
```
Seamless tileable pattern of rows of tiny chibi cricket fans sitting in stadium seats, seen from the front, evenly spaced rows that repeat cleanly at the left, right, top and bottom edges, fans in mixed bright colours with a few flags and foam fingers, simple happy faces, evenly lit with no strong shadows. Stylized 3D cartoon render, soft rounded toy-like shapes, bright saturated colours, clean mobile-game texture, no text, no lettering, no logos, no watermark
```

**C2 — cheering crowd tile** → `crowd_tile_cheer.png` (1024 × 512)
Same prompt, replacing "sitting in stadium seats" with "jumping up from their seats with arms in the air, cheering wildly".

---

## 4. Props

### 4.1 Bats (shop items)

**Template**
```
A cricket bat standing upright at a slight angle, [DESIGN]. Stylized 3D cartoon render, soft rounded toy-like shapes, smooth materials, soft studio lighting, subtle ambient occlusion, bright saturated colours, clean mobile-game icon, single object, centered, plain flat white background, no text, no logos, no watermark
```

| # | File | In-game bat | [DESIGN] |
|---|---|---|---|
| P1 | `bat_willow_classic.png` | Willow Classic (starter) | Natural pale willow wood blade, navy rubber grip, one simple blue and yellow stripe sticker |
| P2 | `bat_thunder_blade.png` | Thunder Blade (power) | Electric blue and silver blade with white lightning-bolt shapes, faint cyan glow along the edges, black grip |
| P3 | `bat_precision_pro.png` | Precision Pro (timing) | Mint green and white blade with a clean carbon-fibre pattern and a round target ring emblem, white grip |
| P4 | `bat_inferno.png` | Inferno (power and timing) | Blade with an orange-to-red flame gradient, glowing ember cracks, dark charred edges, red grip |
| P5 | `bat_golden_legend.png` | Golden Legend (best) | Polished solid gold blade engraved with laurel leaf patterns, tiny sparkles, royal purple grip |

### 4.2 Ball and stumps

| # | File | Prompt body (add the **prop tail** from section 2.1) |
|---|---|---|
| P6 | `ball_red.png` | A shiny red leather cricket ball with a raised white stitched seam around the middle |
| P7 | `ball_white.png` | A shiny white leather cricket ball with a raised dark green stitched seam around the middle |
| P8 | `stumps.png` | A set of three wooden cricket stumps standing upright in a row with two small wooden bails resting on top, seen from the front |
| P9 | `stumps_broken.png` | A set of three wooden cricket stumps knocked apart and leaning at different angles, two bails flying into the air above them, seen from the front |
| P10 | `bail.png` | A single small wooden cricket bail, seen from the side |
| P11 | `pitch_strip.png` (512 × 2048) | A cricket pitch seen from directly above in a flat orthographic view, a long pale tan rectangle of rolled clay running top to bottom, slightly worn darker patches near both ends, white painted crease lines near both ends, no stumps, fills the whole image edge to edge |

### 4.3 Kit items (shop and decoration)

| # | File | Prompt body (add the **prop tail**) |
|---|---|---|
| P12 | `helmet.png` | A glossy navy blue cricket helmet with a yellow stripe and a steel face grille, three-quarter view |
| P13 | `pads.png` | A pair of white cricket batting pads with yellow straps, standing upright side by side |
| P14 | `gloves.png` | A pair of chunky white cricket batting gloves with yellow finger padding |

### 4.4 Rewards and icons

| # | File | Prompt body (add the **prop tail**) |
|---|---|---|
| P15 | `coin.png` | A thick shiny gold coin with a raised rim and an embossed cricket ball in the middle, seen from the front |
| P16 | `star_gold.png` | A chunky glossy gold five-pointed star with rounded points and a soft highlight |
| P17 | `star_empty.png` | A chunky five-pointed star with rounded points in flat dark slate grey, same shape as a reward star but unlit |
| P18 | `padlock.png` | A chunky rounded silver padlock, closed, seen from the front |

### 4.5 Trophies (one per cup)

| # | File | Prompt body (add the **prop tail**) |
|---|---|---|
| P19 | `trophy_rookie_cup.png` | A small bronze trophy cup with two handles and a star on the front, on a short wooden base |
| P20 | `trophy_city_league.png` | A polished silver shield trophy embossed with a simple city skyline, on a dark wooden base |
| P21 | `trophy_national.png` | A tall gold trophy cup with two curved handles and blue ribbons tied to them, on a marble base |
| P22 | `trophy_world_finals.png` | A grand golden trophy shaped like a globe held up by two curved arms with a cricket ball on top, small jewels around the base, sparkling |

### 4.6 Team badges

**Template** (1024 × 1024)
```
A round sports team emblem badge for a fictional cricket team, featuring [MASCOT], bold simple shapes, thick clean rim, main colours [COLOUR 1] and [COLOUR 2]. Stylized 3D cartoon render with a glossy enamel-pin look, soft studio lighting, bright saturated colours, clean mobile-game icon, single object, centered, plain flat white background, no letters, no text, no logos, no watermark
```

| File | Team | [MASCOT] | [COLOUR 1] | [COLOUR 2] |
|---|---|---|---|---|
| `badge_storm_xi.png` | Storm XI (you) | a lightning bolt striking a cricket ball | royal blue `#2F6BFF` | yellow `#FFD23F` |
| `badge_royal_tigers.png` | Royal Tigers | a roaring tiger head wearing a small crown | orange `#F6A21A` | purple `#3A1D6E` |
| `badge_emerald_vipers.png` | Emerald Vipers | a coiled viper with its head raised | emerald `#19C37D` | dark green `#083B2A` |
| `badge_crimson_kings.png` | Crimson Kings | a royal crown above two crossed cricket bats | crimson `#E23B4A` | maroon `#3A0A14` |
| `badge_desert_falcons.png` | Desert Falcons | a falcon in flight over a sand dune | sand gold `#E9B44C` | brown `#5A3210` |
| `badge_ocean_sharks.png` | Ocean Sharks | a shark bursting through a wave | aqua `#19B5E6` | navy `#0A2B55` |
| `badge_iron_rhinos.png` | Iron Rhinos | a charging rhino head with a metal horn | steel grey `#9AA7B8` | charcoal `#1D2633` |
| `badge_blaze_lions.png` | Blaze Lions | a lion head with a mane made of flames | orange `#FF6B2C` | dark red `#40140A` |
| `badge_thunder_bolts.png` | Thunder Bolts | a storm cloud throwing three lightning bolts | violet `#A06BFF` | indigo `#1C1140` |
| `badge_night_owls.png` | Night Owls | an owl with wide eyes in front of a crescent moon | gold `#C9A227` | midnight blue `#23253F` |
| `badge_jungle_panthers.png` | Jungle Panthers | a panther head framed by jungle leaves | mint `#3DDC97` | deep green `#102A26` |
| `badge_scarlet_hawks.png` | Scarlet Hawks | a fierce hawk head in profile | scarlet pink `#FF4F79` | wine `#3D0F24` |
| `badge_golden_empire.png` | Golden Empire | a laurel wreath around a five-pointed star | gold `#FFD23F` | bronze `#4A2B00` |

### 4.7 Stadium pieces

| # | File | Prompt body (add the **prop tail**) |
|---|---|---|
| P23 | `ad_boards.png` (2048 × 256) | A long straight row of blank advertising boards for a sports ground seen from the front, each panel a different bright solid colour with a thin white border, completely blank with nothing printed on them, repeats cleanly at the left and right edges |
| P24 | `floodlight.png` | A tall stadium floodlight tower, a slim grey mast with a large rectangular bank of round lamps at the top, lamps glowing warm white |
| P25 | `sight_screen.png` | A large plain dark navy rectangular sight screen on a low wheeled frame, seen from the front |
| P26 | `scoreboard.png` | A chunky stadium scoreboard with a blank dark screen and a rounded blue frame on two posts, nothing shown on the screen |

### 4.8 Effects

| # | File | Prompt body (add: *stylized cartoon game effect, bright saturated colours, isolated on a plain flat black background, no text, no watermark*) |
|---|---|---|
| V1 | `fx_hit_spark.png` | A sharp starburst impact flash, white centre with yellow spikes and a few small flying sparks |
| V2 | `fx_dust.png` | A small soft puff of tan dust kicked up from dry ground |
| V3 | `fx_confetti.png` | A burst of paper confetti pieces in red, yellow, green, blue and white, scattered evenly |
| V4 | `fx_fire_trail.png` | A streak of orange and yellow flame with a tapering tail, flowing from right to left |
| V5 | `fx_firework.png` | A round firework explosion with gold and pink trails |

---

## 5. Environments

### 5.1 Batting-view stadium (the main gameplay background)

The game draws the pitch, crease lines, stumps, ball and players itself so that the ball's flight lines up exactly. So this background must be an **empty stadium with plain grass down the middle and no pitch**.

**Template** (1080 × 2400)
```
An empty cricket stadium seen from ground level at one end of the field, camera about four metres above the ground looking straight ahead across the grass toward the far grandstand. The lower two thirds of the image is a bright green cricket outfield with neat mowing stripes running across it, completely empty, with no pitch, no markings, no stumps and no players. At the far edge of the grass is a white boundary rope and a straight row of blank brightly coloured advertising boards with nothing printed on them. Behind them, a huge curved grandstand packed with thousands of tiny colourful fans fills the width of the image, with a white roof rim and one tall floodlight tower at the far left and one at the far right. The horizon sits about one third of the way down from the top. The top fifth of the image is open sky, kept clear. [TIME OF DAY]. Vertical portrait composition, symmetrical. Stylized 3D cartoon environment, toy-like diorama look, soft rounded shapes, bright saturated colours, soft even lighting, clean mobile-game background, no characters in the foreground, no text, no lettering, no logos, no watermark
```

| # | File | [TIME OF DAY] |
|---|---|---|
| E1 | `stadium_bat_day.png` | Bright sunny afternoon, clear blue sky with a few puffy white clouds |
| E2 | `stadium_bat_dusk.png` | Golden-hour sunset, orange and purple sky, long warm light, floodlights just switched on |
| E3 | `stadium_bat_night.png` | Night match, deep navy sky with stars, floodlights blazing with a soft glow, field brightly lit and vivid |

### 5.2 Top-down stadium (the field view after a hit)

**Template** (1080 × 1350)
```
A cricket stadium seen from directly above in a true top-down orthographic view. In the centre is an oval green cricket field with neat mowing stripes, slightly taller than it is wide (about 8 wide to 9 tall), with a white boundary rope around its edge and a thin dashed white circle in the middle of the field. A pale tan rectangular cricket pitch runs vertically in the exact centre of the field. Just outside the rope is a ring of blank brightly coloured advertising boards with nothing printed on them. Grandstands packed with tiny colourful fans surround the field on all sides, with a white stadium roof rim around the outside. Outside the stadium is plain dark navy. [TIME OF DAY]. No players anywhere. Vertical portrait composition, stadium centred and filling the image. Stylized 3D cartoon environment, toy-like diorama look, soft rounded shapes, bright saturated colours, soft even lighting, clean mobile-game background, no text, no lettering, no logos, no watermark
```

| # | File | [TIME OF DAY] |
|---|---|---|
| E4 | `stadium_top_day.png` | Bright daylight, soft shadows |
| E5 | `stadium_top_dusk.png` | Warm orange sunset light with long soft shadows |
| E6 | `stadium_top_night.png` | Night, the field brightly floodlit, the stands dimmer with small camera-flash sparkles |

### 5.3 Menu and screen backgrounds (1080 × 2400)

| # | File | Prompt body (add the **environment tail** from section 2.1) |
|---|---|---|
| E7 | `bg_menu.png` | A cricket stadium at night seen from the middle of the pitch looking up at a packed glowing grandstand, floodlights with soft lens glow, drifting confetti, slightly out of focus so buttons can sit on top, the top third darker and clear for a logo, the middle and lower area calm and uncluttered, vertical portrait composition |
| E8 | `bg_shop.png` | A cosy cricket team locker room, wooden lockers and a bench, a wall rack with empty bat holders, a kit bag, warm overhead lights, the central area clear and uncluttered so item cards can sit on top, vertical portrait composition |
| E9 | `bg_tour_map.png` | A playful illustrated world map seen from above with four small cricket stadiums on islands joined by a dotted path, from a tiny village ground at the bottom to a grand floodlit stadium at the top, clouds and sea around them, vertical portrait composition |
| E10 | `bg_victory.png` | A cricket stadium at night bursting with celebration, fireworks in gold and blue above the grandstand, confetti raining down, crowd cheering, the centre kept clear for a result panel, vertical portrait composition |
| E11 | `bg_defeat.png` | A quiet cricket stadium at dusk after a match, emptying stands, dim floodlights, a few leaves on the grass, calm blue-grey mood, the centre kept clear for a result panel, vertical portrait composition |

---

## 6. Interface and store art (optional)

The game already draws its own buttons, score bar, timing meter and field map, and they must stay sharp at any screen size. Only replace them if you want a fully matching look.

| # | File | Prompt body (add: *stylized 3D cartoon game interface element, glossy candy-like plastic, soft highlight along the top, plain flat white background, completely blank with no text*) |
|---|---|---|
| UI1 | `btn_gold.png` (1024 × 256) | A wide rounded pill-shaped button in bright gold with a darker gold base edge |
| UI2 | `btn_blue.png` | Same shape in bright blue |
| UI3 | `btn_pink.png` | Same shape in hot pink |
| UI4 | `btn_purple.png` | Same shape in violet |
| UI5 | `panel.png` (1024 × 1024) | A large rounded rectangle panel in deep navy with a thin lighter border and a soft inner glow |
| UI6 | `icon_ground.png` | A round green badge showing a cricket ball rolling along grass with speed lines |
| UI7 | `icon_loft.png` | A round orange badge showing a cricket ball flying up in a high arc with a trail |

**Store art**

| # | File | Prompt |
|---|---|---|
| M1 | `app_icon.png` (1024 × 1024) | Close-up of a chibi cricket batter's face and shoulders, navy helmet with a yellow stripe and steel grille, big determined brown eyes, excited grin, swinging a bat with a red cricket ball streaking past trailing yellow sparks, bright royal blue background with soft rays, fills the whole square. Stylized 3D chibi cartoon, soft rounded shapes, smooth vinyl-toy materials, soft studio lighting, bright saturated colours, no text, no logos, no watermark |
| M2 | `logo_emblem.png` (1024 × 1024) | A bold game emblem: a red cricket ball wrapped in a swirling yellow and blue storm cloud with one lightning bolt, on a shield shape with a thick navy rim, room left above and below for a title to be added later. Stylized 3D cartoon render with a glossy enamel look, plain flat white background, no letters, no text, no watermark |
| M3 | `feature_graphic.png` (1024 × 500) | Wide banner: a chibi cricket batter in royal blue and yellow on the right smashing a red cricket ball toward the viewer with a fiery trail, a packed floodlit stadium at night behind, confetti in the air, the left third darker and clear for a title to be added later. Stylized 3D chibi cartoon, soft rounded shapes, smooth vinyl-toy materials, bright saturated colours, no text, no logos, no watermark |

Add the "SIXER STORM" title to M2 and M3 by hand afterwards. Image generators often misspell lettering.

---

## 7. Delivery

Save the finished files with the exact names above into these folders:

```
art/generated/characters/    hero_*, nonstriker_*, bowler_*, fielder_*, umpire_*, top_*, crowd_*
art/generated/props/         bat_*, ball_*, stumps*, bail, pitch_strip, helmet, pads, gloves,
                             coin, star_*, padlock, trophy_*, badge_*, ad_boards, floodlight,
                             sight_screen, scoreboard, fx_*
art/generated/environments/  stadium_bat_*, stadium_top_*, bg_*
art/generated/ui/            btn_*, panel, icon_*, app_icon, logo_emblem, feature_graphic
```

Checks before handing over:
- Characters and props have the background removed (transparent PNG).
- Every frame of one character is the same size, with the feet on the same line.
- Rival characters are in the magenta kit with nothing else magenta in the image.
- No image contains text, numbers (other than the hero's 7), or anything resembling a real brand.

### Suggested order

1. **First pass (enough to restyle the game):** H0, H2–H9, B0–B6, F1–F3, U1, T1–T8, P6–P9, P11, E1–E6.
2. **Second pass:** badges, bats, trophies, coin and stars, menu and result backgrounds, H1, H12–H13.
3. **Polish:** umpire signals, fielder catch/dive/throw, bowler reactions, crowd tiles, effects, store art.

---

## 8. How generated art gets into the game

The game does not read `art/generated/` directly. A bake step cuts each render out of its studio backdrop and packs the atlases the art bible specifies:

```
tools/.venv/Scripts/python tools/bake_art.py
```

It writes `www/assets/` (`hero.png`, `props.png`, `cast.png`, `cast_kit.png`, three stadium JPEGs, `atlas.js`). Then rebuild the APK with `bash tools/build-apk.sh`.

What the bake expects:
- **Plain light backdrop.** Renders on white or light grey are fine; transparent PNGs are not required. Floor shadows are kept as soft translucent shadows.
- **Turnaround sheets** with the four views side by side and clear space between them. The game uses the front, side and back views.
- **Rivals in pure magenta.** The bake stores the kit's shading and a mask; the game lays each team's colour over it at runtime.
- **Same file names** as in this document. Files saved as JPEG but named `.png` still work.

Currently wired in: `hero_stance`, `hero_backlift`, `hero_drive_hit`, `hero_title`, `hero_sheet`, `bowler_sheet`, `fielder_sheet`, `umpire_idle`, `bat_willow_classic`, `ball_red`, `stumps`, `stadium_bat_day`. Dusk and night stadiums, the white ball and the four coloured shop bats are derived from those by the bake until real ones are supplied.
