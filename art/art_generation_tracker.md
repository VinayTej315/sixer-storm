# Sixer Storm — Art Generation Tracker

This tracker monitors progress against [ART_PROMPTS.md](file:///c:/GAME_DEV/2D%20cricket%20game/art/ART_PROMPTS.md).

## 1. Generation Strategy & Priority Passes

According to the pipeline guidelines, character turnarounds/sheets are generated first to lock in the chibi style and proportions (2.5 heads tall, soft vinyl toy aesthetic, saturated team kits).

### Phase 1: Foundational Character Sheets & References
- [x] **H0** `hero_sheet.png` — Hero batter turnaround sheet (Front, 3/4, Side, Back) [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/characters/hero_sheet.png)
- [x] **HF0** `hero_female_sheet.png` — Hero Female batter turnaround sheet (Front, 3/4, Side, Back) [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/characters/hero_female_sheet.png)
- [x] **B0** `bowler_sheet.png` — Rival bowler turnaround sheet (Bright Magenta kit) [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/characters/bowler_sheet.png)
- [x] **F0** `fielder_sheet.png` — Rival fielder turnaround sheet (Bright Magenta kit) [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/characters/fielder_sheet.png)
- [x] **U1** `umpire_idle.png` — Core Umpire reference figure [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/characters/umpire_idle.png)

### Phase 1A: Male Hero Player Suite & Sprites
- [x] **H1** `hero_title.png` — Front 3/4 Title Hero [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/characters/hero_title.png)
- [x] **H2** `hero_stance.png` — Rear 3/4 Stance [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/characters/hero_stance.png)
- [x] **H3** `hero_backlift.png` — Backlift Anticipation [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/characters/hero_backlift.png)
- [x] **H4** `hero_drive_hit.png` — Straight Drive Impact [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/characters/hero_drive_hit.png)
- [x] **H14** `hero_faces_sheet.png` & `.json` — 6 Modular Head Expressions (`neutral`, `blink`, `smile`, `shout`, `laugh`, `surprised`) [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/characters/hero_faces_sheet.png)
- [x] **HM-V1..V4** `male_batter_front.png`, `three_quarter.png`, `side.png`, `back.png` sliced turnaround views [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/characters/)
- [x] **HM-B1..B4** `male_bowler_front.png`, `three_quarter.png`, `side.png`, `back.png` sliced turnaround views [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/characters/)
- [x] **HM-SS1** `male_players_roster_spritesheet.png` (4096 × 2048) & `.json` atlas [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/characters/male_players_roster_spritesheet.png)
- [x] **HM-SS2** `male_player_actions_grid.png` (2048 × 1024, 4x2 uniform 512px grid) [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/characters/male_player_actions_grid.png)
- [x] **HM-DOC** `Sixer_Storm_Male_Players_Art_Bible.pdf` (5 Pages, Dedicated Male Athletes Specification) [Open PDF](file:///c:/GAME_DEV/2D%20cricket%20game/art/Sixer_Storm_Male_Players_Art_Bible.pdf)
- [x] **HM-UI** `male_players_showcase.html` — Interactive 360° Turntables & Expressions Viewer [Open Showcase](file:///c:/GAME_DEV/2D%20cricket%20game/art/male_players_showcase.html)

### Phase 1B: Hero Female Player Assets & Sprites
- [x] **HF1** `hero_female_title.png` — Front 3/4 Title Hero Pose [Generated](file:///c:/GAME_DEV/2D%20cricket%20game/art/generated/characters/hero_female_title.png)
- [x] **HF2** `hero_female_stance.png` — Rear 3/4 Batting Stance [Generated](file:///c:/GAME_DEV/2D%20cricket%20game/art/generated/characters/hero_female_stance.png)
- [x] **HF3** `hero_female_drive.png` — Rear 3/4 Straight Drive Impact [Generated](file:///c:/GAME_DEV/2D%20cricket%20game/art/generated/characters/hero_female_drive.png)
- [x] **HF-V1..V4** `female_view_front.png`, `three_quarter.png`, `side.png`, `back.png` sliced turnaround views [Generated](file:///c:/GAME_DEV/2D%20cricket%20game/art/generated/characters/)
- [x] **HF-FB0** `female_bowler_sheet.png` & sliced views (`front`, `three_quarter`, `side`, `back`) — Rival Female Fast Bowler Turnaround [Generated](file:///c:/GAME_DEV/2D%20cricket%20game/art/generated/characters/female_bowler_sheet.png)
- [x] **W1** `female_faces_sheet.png` & `.json` — 6 Modular Head Expressions (`neutral`, `blink`, `smile`, `shout`, `laugh`, `surprised`) [Generated](file:///c:/GAME_DEV/2D%20cricket%20game/art/generated/characters/female_faces_sheet.png)
- [x] **HF-SS1** `female_player_master_spritesheet.png` (4096 × 2048) & `.json` atlas [Generated](file:///c:/GAME_DEV/2D%20cricket%20game/art/generated/characters/female_player_master_spritesheet.png)
- [x] **HF-SS2** `female_player_actions_grid.png` (2048 × 1024, 4x2 uniform 512px grid) [Generated](file:///c:/GAME_DEV/2D%20cricket%20game/art/generated/characters/female_player_actions_grid.png)
- [x] **HF-SS3** `female_players_roster_spritesheet.png` (4096 × 2048) & `.json` atlas [Generated](file:///c:/GAME_DEV/2D%20cricket%20game/art/generated/characters/female_players_roster_spritesheet.png)
- [x] **HF-DOC** `Sixer_Storm_Female_Players_Art_Bible.pdf` (5 Pages, Dedicated Female Athletes Specification) [Open PDF](file:///c:/GAME_DEV/2D%20cricket%20game/art/Sixer_Storm_Female_Players_Art_Bible.pdf)
- [x] **HF-UI** `female_players_showcase.html` — Interactive 360° Turntables & Expressions Viewer [Open Showcase](file:///c:/GAME_DEV/2D%20cricket%20game/art/female_players_showcase.html)

### Phase 2: In-Play Batter Frames & Sprite Sheets
- [x] **SS1** `hero_batting_spritesheet.png` (2048 × 512) & `.json` atlas [Generated](file:///c:/GAME_DEV/2D%20cricket%20game/art/generated/characters/hero_batting_spritesheet.png)
- [x] **SS2** `props_spritesheet.png` (1536 × 512) & `.json` atlas [Generated](file:///c:/GAME_DEV/2D%20cricket%20game/art/generated/props/props_spritesheet.png)
- [x] **H1** `hero_title.png` — Front 3/4 Title Hero [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/characters/hero_title.png)
- [x] **H2** `hero_stance.png` — Rear 3/4 Stance [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/characters/hero_stance.png)
- [x] **H3** `hero_backlift.png` [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/characters/hero_backlift.png)
- [x] **H4** `hero_drive_hit.png` [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/characters/hero_drive_hit.png)
- [ ] **H5** `hero_drive_end.png`
- [ ] **H6** `hero_pull_hit.png`
- [ ] **H7** `hero_pull_end.png`
- [ ] **H8** `hero_cut_hit.png`
- [ ] **H9** `hero_cut_end.png`
- [ ] **H10** `hero_miss.png`
- [ ] **H11** `hero_bowled.png`

### Phase 3: Bowler, Fielder & Umpire Actions
- [ ] **B1–B6** Bowler run-up and delivery sequence (`bowler_idle.png`, `bowler_run_a.png`, `bowler_run_b.png`, `bowler_gather.png`, `bowler_release.png`, `bowler_follow.png`)
- [ ] **F1–F3** Fielder fielding actions (`fielder_ready.png`, `fielder_run_a.png`, `fielder_run_b.png`)
- [x] **U1** `umpire_idle.png` — Idle upright stance [Generated](file:///c:/GAME_DEV/2D%20cricket%20game/art/generated/characters/umpire_idle.png)
- [x] **U2** `umpire_four.png` — Four boundary signal [Generated](file:///c:/GAME_DEV/2D%20cricket%20game/art/generated/characters/umpire_four.png)
- [x] **U3** `umpire_six.png` & `umpire_six_hero.png` — Six boundary signal & hero celebration [Generated](file:///c:/GAME_DEV/2D%20cricket%20game/art/generated/characters/umpire_six.png)
- [x] **U4** `umpire_out.png` — Out dismissal signal [Generated](file:///c:/GAME_DEV/2D%20cricket%20game/art/generated/characters/umpire_out.png)
- [x] **U5** `umpire_wide.png` — Wide delivery signal [Generated](file:///c:/GAME_DEV/2D%20cricket%20game/art/generated/characters/umpire_wide.png)
- [x] **U-SS1** `umpire_master_spritesheet.png` (2048 × 2048) & `.json` atlas [Generated](file:///c:/GAME_DEV/2D%20cricket%20game/art/generated/characters/umpire_master_spritesheet.png)
- [x] **U-SS2** `umpire_signals_grid.png` (2560 × 512, 5 uniform frames) & `.json` [Generated](file:///c:/GAME_DEV/2D%20cricket%20game/art/generated/characters/umpire_signals_grid.png)

### Phase 4: Core Props & Pitch
- [x] **P1** `bat_willow_classic.png` [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/props/bat_willow_classic.png)
- [x] **P6** `ball_red.png` [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/props/ball_red.png)
- [x] **P8** `stumps.png` [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/props/stumps.png)
- [ ] **P9** `stumps_broken.png`
- [ ] **P11** `pitch_strip.png` (512 × 2048)

> [!NOTE]
> 11 core foundational assets have been generated and structured into the game project folders. Subsequent image generation requests encountered the `gemini-3.1-flash-image` quota ceiling (resets in ~4.5 hours), at which point further batches can continue seamlessly.

### Phase 5: Stadium Environments
- [x] **E1** `stadium_bat_day.png` (1080 × 2400) [Generated](file:///C:/GAME_DEV/2D%20cricket%20game/art/generated/environments/stadium_bat_day.png)
- [ ] **E4** `stadium_top_day.png` (1080 × 1350)
- [ ] **E7** `bg_menu.png` (1080 × 2400)

### Phase 6: Top-Down Field Figures & UI/Store Art
- [ ] **T1–T8** Top-down figures
- [ ] **M1** `app_icon.png`
- [ ] **M2** `logo_emblem.png`
- [ ] **M3** `feature_graphic.png`

---

## Documentation & Production Deliverables
- [x] **Complete Master Art Bible (Full Edition)** `Sixer_Storm_Complete_Master_Art_Bible.pdf` (8 Pages, Full Color Complete Roster) [Open Master PDF](file:///c:/GAME_DEV/2D%20cricket%20game/art/Sixer_Storm_Complete_Master_Art_Bible.pdf)
- [x] **Dedicated Male Art Bible** `Sixer_Storm_Male_Players_Art_Bible.pdf` (5 Pages, Full Color) [Open Male PDF](file:///c:/GAME_DEV/2D%20cricket%20game/art/Sixer_Storm_Male_Players_Art_Bible.pdf)
- [x] **Dedicated Female Art Bible** `Sixer_Storm_Female_Players_Art_Bible.pdf` (5 Pages, Full Color) [Open Female PDF](file:///c:/GAME_DEV/2D%20cricket%20game/art/Sixer_Storm_Female_Players_Art_Bible.pdf)
- [x] **Interactive Male Showcase** `male_players_showcase.html` [Open Male Showcase](file:///c:/GAME_DEV/2D%20cricket%20game/art/male_players_showcase.html)
- [x] **Interactive Female Showcase** `female_players_showcase.html` [Open Female Showcase](file:///c:/GAME_DEV/2D%20cricket%20game/art/female_players_showcase.html)
- [x] **Complete Dual-Camera ZIP Package** `Sixer_Storm_Batsman_Animations_Dual_Camera.zip` (17.7 MB) [Open ZIP](file:///c:/GAME_DEV/2D%20cricket%20game/art/Sixer_Storm_Batsman_Animations_Dual_Camera.zip)
- [x] **Bowler Cam Refined PDF Bible** `Batsman_Bowler_Cam_Animation_Refinement_Bible.pdf` (6 Pages, Full Color) [Open Bowler Cam PDF](file:///c:/GAME_DEV/2D%20cricket%20game/art/Batsman_Bowler_Cam_Animation_Refinement_Bible.pdf)
- [x] **Behind Batsman Refined PDF Bible** `Batsman_Animation_Refinement_Bible.pdf` (6 Pages, Full Color) [Open Refinement PDF](file:///c:/GAME_DEV/2D%20cricket%20game/art/Batsman_Animation_Refinement_Bible.pdf)
- [x] **Master Bowler Cam Sprite Sheet** `batsman_refined_bowler_cam_master_spritesheet.png` (2320 × 1568, 56 Frames) [Open Sheet](file:///c:/GAME_DEV/2D%20cricket%20game/art/generated/characters/batsman_refined_bowler_cam_master_spritesheet.png)
- [x] **Master Batsman Sprite Sheet (Rear)** `batsman_refined_master_spritesheet.png` (2320 × 1568, 56 Frames) [Open Sheet](file:///c:/GAME_DEV/2D%20cricket%20game/art/generated/characters/batsman_refined_master_spritesheet.png)
- [x] **Master Bowler Cam Atlas JSON** `batsman_refined_bowler_cam_master_spritesheet.json` [Open JSON](file:///c:/GAME_DEV/2D%20cricket%20game/art/batsman_refined_bowler_cam_master_spritesheet.json)
- [x] **Master Batsman Atlas JSON (Rear)** `batsman_refined_master_spritesheet.json` [Open JSON](file:///c:/GAME_DEV/2D%20cricket%20game/art/batsman_refined_master_spritesheet.json)
- [x] **Interactive Bowler Cam Player** `refined_bowler_cam_player.html` [Open Player](file:///c:/GAME_DEV/2D%20cricket%20game/art/refined_bowler_cam_player.html)
- [x] **Interactive Batsman Player (Rear)** `refined_batsman_player.html` [Open Player](file:///c:/GAME_DEV/2D%20cricket%20game/art/refined_batsman_player.html)
- [x] **PDF Art Bible** `Sixer_Storm_Art_Bible.pdf` (6 Pages, Full Color) [Open PDF](file:///c:/GAME_DEV/2D%20cricket%20game/art/Sixer_Storm_Art_Bible.pdf)
- [x] **Interactive Showcase** `gallery.html` [Open Gallery](file:///C:/Users/Vinay%20Tej/.gemini/antigravity/brain/a1046009-6f8b-4c19-b1c4-4d000d01e213/gallery.html)
- [x] **Animation Player** `spritesheet_player.html` [Open Player](file:///C:/Users/Vinay%20Tej/.gemini/antigravity/brain/a1046009-6f8b-4c19-b1c4-4d000d01e213/spritesheet_player.html)

## Output Destinations
- Characters: `art/generated/characters/`
- Props: `art/generated/props/`
- Environments: `art/generated/environments/`
- UI: `art/generated/ui/`
