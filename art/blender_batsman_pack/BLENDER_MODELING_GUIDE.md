# Sixer Storm — Batsman Blender 3D Modeling, Proportions & Texture Guide

This guide provides the complete geometric description, exact orthographic proportions (**Top**, **Right**, and **Front** views), Blender reference setup, and PBR/UV texture files needed to build the **Storm XI Hero Batsman (#7)** in Blender.

---

## 1. Visual & Geometric Description

- **Art Style:** Stylized 3D chibi vinyl-toy mobile character. Clean, rounded silhouettes, soft bevels, minimal noisy creases, and saturated studio materials.
- **Total Height Ratio:** **2.55 Heads Tall** (standard chibi proportion: massive helmet/head accounting for ~39% of total height, compact athletic torso, sturdy padded shins).
- **Anatomy & Mesh Breakdown:**
  1. **Head & Helmet (`Z = 0.768 m` to `1.250 m`):**
     - **Helmet Dome:** Slightly squashed ellipsoid wider than the shoulders (`0.456 m` wide × `0.456 m` shell depth), glossy navy (`#17225E`) with a raised/flush electric yellow center racing stripe (`#FFD23F`, ~`0.082 m` wide).
     - **Helmet Visor / Peak:** Rounded bill projecting forward (`+0.075 m` beyond brow) from the front brow seam.
     - **Ear Guards & Mounting Brackets:** Pill-shaped dark slate brackets (`#414A5C`) on both sides with two dark rivet pins each.
     - **Steel Face Grille:** Tubular steel wire frame (`~0.010 m` tube radius via Curve -> Bevel Depth, 3 horizontal curved bars + 2 vertical side cheek struts + chin loop), metallic grey (`#5F6876`).
     - **Face & Hair:** Smooth rounded chibi head tucked inside helmet, short dark hair (`#1D1410`) peeking around temples/nape, rounded ears, subtle button nose, gentle smile line, two thick expressive dark eyebrows, and oversized glossy brown chibi eyes (`0.088 m` tall ovals).
  2. **Torso & Jersey (`Z = 0.365 m` to `0.680 m`):**
     - **Collar:** Rounded V-fold polo collar in Electric Yellow (`#FFD23F`).
     - **Jersey & Trousers:** Continuous smooth athletic silhouette in Royal Blue (`#2F6BFF`) with symmetrical yellow side stripes running down the flanks and outer trouser seams. Bold yellow **Number `7`** centered on the upper back.
     - **Short Sleeves:** Flared cylindrical sleeve cuffs ending mid-bicep (`Z = 0.594 m`).
  3. **Arms & Batting Gloves (`X = ±0.240 m` outer span):**
     - Relaxed symmetrical standing A-pose (`~18°` outward arm angle).
     - Navy wrist sweatbands (`#17225E`) at `Z = 0.485 m`.
     - Chunky white padded batting gloves (`#F5F8FC`) with 3 vertical sausage-pad finger bolsters.
  4. **Legs, Batting Pads & Shoes (`Z = 0.000 m` to `0.365 m`):**
     - **Batting Pads:** Wrap around the shins from rounded knee rolls (`Z = 0.322 m`) down to ankle (`Z = 0.074 m`). Three vertical padded bolster ribs on the front and two bright yellow horizontal straps (`#FFD23F`) wrapping the calf behind each leg.
     - **Cricket Shoes:** Rounded chunky sneaker silhouettes (`0.240 m` heel-to-toe length), white uppers with yellow laces and yellow rubber sole rims resting flat at `Z = 0.000 m`.
  5. **Separate Prop — English Willow Cricket Bat (`prop_bat_pack/`, `0.580 m` height):**
     - **Bat is removed from all character views** so the batsman can be modeled symmetrically in clean A-pose, and provided as a standalone 3-view prop in `prop_bat_pack/`:
     - **Front (`Numpad 1`):** `prop_bat_pack/bat_ortho_front.png` -> `0.580 m` height × `0.107 m` blade width, royal blue spiral grip (`0.180 m`), blue/yellow Storm XI band.
     - **Right (`Numpad 3`):** `prop_bat_pack/bat_ortho_right.png` -> flat front hitting face, raised sweet-spot spine ridge (`0.056 m` thick), tapered rounded toe.
     - **Top (`Numpad 7`):** `prop_bat_pack/bat_ortho_top.png` -> centered `0.048 m` grip knob over triangular/beveled blade footprint.
     - Toggle the `"Prop_Bat_Refs"` collection visibility in Blender's Outliner to model the bat separately (`Plane Size: 0.699 m`, `Z Center: 0.290 m`).

---

## 2. Exact Proportions Table (1.250 m Blender Scale)

> **Blender Convention:** World origin `(0, 0, 0)` sits centered between the feet on the floor (`Z = 0.000 m`). Character faces **`-Y` (Forward)**, **`+Z` is Up**, and character's Right hand (holding the bat) is on **`-X`**.

| Anatomical Landmark | Z Height (m) | Height (% of Total) | Head Units | Width X (m) | Depth Y (m) |
|---|---|---|---|---|---|
| **Helmet Crown (Top)** | `1.250 m` | `100.0%` | `2.55 H` | `0.150 m` (stripe) | `0.150 m` |
| **Helmet Visor Brow** | `1.080 m` | `86.4%` | `2.20 H` | `0.456 m` (max shell) | `0.505 m` (incl. visor) |
| **Eyes Center Line** | `0.915 m` | `73.2%` | `1.87 H` | `0.420 m` (grille width) | `0.415 m` |
| **Chin Bottom** | `0.768 m` | `61.4%` | `1.57 H` | `0.270 m` (head) | `0.275 m` |
| **Face Grille Bottom** | `0.710 m` | `56.8%` | `1.45 H` | `0.304 m` | `0.274 m` |
| **Shoulders / Collar Top** | `0.680 m` | `54.4%` | `1.39 H` | `0.388 m` | `0.152 m` |
| **Short Sleeve Hem** | `0.594 m` | `47.5%` | `1.21 H` | `0.415 m` | `0.188 m` |
| **Waist / Jersey Hem** | `0.439 m` | `35.1%` | `0.90 H` | `0.268 m` | `0.195 m` |
| **Gloves Bottom** | `0.405 m` | `32.4%` | `0.83 H` | `0.480 m` (outer span) | `0.145 m` (glove) |
| **Crotch / Inseam** | `0.365 m` | `29.2%` | `0.74 H` | `0.250 m` (hips) | `0.185 m` |
| **Batting Pad Top (Knee)** | `0.322 m` | `25.8%` | `0.66 H` | `0.290 m` (both pads) | `0.155 m` |
| **Ankle / Pad Bottom** | `0.074 m` | `5.9%` | `0.15 H` | `0.260 m` | `0.210 m` |
| **Ground Floor (Shoe Soles)** | `0.000 m` | `0.0%` | `0.00 H` | `0.275 m` (stance width) | `0.240 m` (shoe len) |

---

## 3. Orthographic Views & Blender Setup

All reference views in `ortho_views/` are pre-normalized to **1024 × 1024 px** with identical pixel-to-meter scaling (`850 px = 1.250 m`, full image plane size = **`1.506 m`**) and ground soles locked at `Z = 0.000 m`:

- **Front View (`Numpad 1`):** `ortho_views/batsman_ortho_front.png` -> `Location: (0, +0.45, 0.625)`, `Rotation: (90°, 0°, 0°)`
- **Right View (`Numpad 3`, character's empty left side):** `ortho_views/batsman_ortho_right.png` -> `Location: (-0.45, 0, 0.625)`, `Rotation: (90°, 0°, 90°)`
- **Top View (`Numpad 7`):** `ortho_views/batsman_ortho_top.png` -> `Location: (0, 0, 1.35)`, `Rotation: (0°, 0°, 0°)`
- **Left View (`Ctrl + Numpad 3`, bat side):** `ortho_views/batsman_ortho_left.png` -> `Location: (+0.45, 0, 0.625)`, `Rotation: (90°, 0°, -90°)`
- **Back View (`Ctrl + Numpad 1`):** `ortho_views/batsman_ortho_back.png` -> `Location: (0, -0.45, 0.625)`, `Rotation: (90°, 0°, 180°)`
- **Combined Blueprint Sheet:** `ortho_views/batsman_blender_3view_blueprint.png` (2048 × 2048)

### One-Click Blender Setup Script
1. Open Blender (`File -> New -> General`) and switch to the **Scripting** workspace.
2. Open `setup_blender_batsman_refs.py` and click **Run Script** (`Alt + P`).
3. It automatically spawns the locked Front, Right, Back, and Top reference planes at exact `1.250 m` scale and creates all 11 Principled BSDF materials wired to the texture maps in `textures/`.

---

## 4. Blender Texture Maps & Material Settings

| Material Name | Albedo / Color File | Roughness | Metallic | Bump Map & Strength |
|---|---|---|---|---|
| `MAT_Kit_Atlas` | `textures/tex_batsman_kit_albedo.png` (2048×2048 UV) | `0.50` | `0.0` | Optional |
| `MAT_Jersey_Back7` | `textures/tex_jersey_back_7_albedo.png` (`#2F6BFF` + `#7`) | `tex_jersey_fabric_roughness.png` (`~0.68`) | `0.0` | `tex_jersey_fabric_bump.png` (`0.10`) |
| `MAT_Helmet_NavyStripe` | `textures/tex_helmet_navy_stripe_albedo.png` (`#17225E` + `#FFD23F`) | `0.26` (glossy vinyl) | `0.0` | None |
| `MAT_Steel_Grille` | Flat `#5F6876` | `0.28` | `0.88` | None |
| `MAT_Pads_Quilted` | `textures/tex_pads_quilted_albedo.png` (`#F5F8FC` + `#FFD23F`) | `0.40` (PU leather) | `0.0` | `tex_pads_quilted_bump.png` (`0.20`) |
| `MAT_Willow_Bat` | `textures/tex_bat_willow_albedo.png` (`#E3BA88` + grip) | `tex_bat_willow_roughness.png` | `0.0` | None |
| `MAT_Eye_Chibi_Brown` | `textures/tex_eye_chibi_brown_albedo.png` | `0.08` (glossy cornea) | `0.0` | None |
| `MAT_Skin_Chibi` | Flat `#E6AE8C` | `0.48` (soft vinyl/SSS) | `0.0` | None |
| `MAT_Hair_Dark` | Flat `#1D1410` | `0.58` | `0.0` | None |
