# Level-Up vs Rank-Up Animation Comparison

All **8 full-screen animations** rendered directly from [`LevelUpOverlay.jsx`](../src/components/LevelUpOverlay.jsx) and [`RankUpOverlay.jsx`](../src/components/RankUpOverlay.jsx) in headless Chrome (`1280×720`) at peak visual intensity.

---

## Visual Previews

| Level Up! (Gold & Sky Aura) | F-Rank — Unawakened (Slate Shield) |
| :---: | :---: |
| ![Level Up!](./animations/anim_levelup.png) | ![F-Rank](./animations/anim_rank_F.png) |

| E-Rank — Novice Hunter (Sky Gate) | D-Rank — Apprentice (Emerald Power) |
| :---: | :---: |
| ![E-Rank](./animations/anim_rank_E.png) | ![D-Rank](./animations/anim_rank_D.png) |

| C-Rank — Code Striker (Golden Ki Surge) | B-Rank — Vanguard (Blazing Ascent) |
| :---: | :---: |
| ![C-Rank](./animations/anim_rank_C.png) | ![B-Rank](./animations/anim_rank_B.png) |

| A-Rank — System Ace (Crimson Elite) | S-Rank — Shadow Monarch (Cyan & Violet Supreme) |
| :---: | :---: |
| ![A-Rank](./animations/anim_rank_A.png) | ![S-Rank](./animations/anim_rank_S.png) |

---

## Side-by-Side Specification Comparison

| Animation | Icon | Primary / Secondary | Duration | Rays | Sparkles | Shockwave Rings | Screen Shake | Special Layers | Tagline |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- | :--- |
| **Level Up!** | `Zap` | `#fbbf24` Gold / `#38bdf8` Sky | `3.8s` | 10 | 18 | 2 | No | Impact flash, rising ki rays, pulsing aura halo | *"Your consistency just broke through — keep the aura rising!"* |
| **F-Rank** (`Unawakened`) | `Shield` | `#cbd5e1` / `#64748b` (Slate) | `4.8s` | 8 | 16 | 2 | No | Vertical pillar, slash beam, dual rotating sigils, shattering old badge | *"Back from the shadows. The climb resumes."* |
| **E-Rank** (`Novice Hunter`) | `Sparkles` | `#38bdf8` / `#0284c7` (Sky) | `5.2s` | 10 | 20 | 2 | No | Vertical pillar, slash beam, dual rotating sigils, shattering old badge | *"Awakening complete. Your first gate just shattered."* |
| **D-Rank** (`Apprentice`) | `Zap` | `#34d399` / `#059669` (Emerald) | `5.4s` | 12 | 22 | 2 | No | Vertical pillar, slash beam, dual rotating sigils, shattering old badge | *"Steady discipline forged into real power."* |
| **C-Rank** (`Code Striker`) | `Swords` | `#fbbf24` / `#d97706` (Amber) | `5.6s` | 14 | 26 | 3 | **Yes** | Vertical pillar, slash beam, dual rotating sigils, triple shockwave, impact shake | *"Limit broken! Golden ki surge unlocked."* |
| **B-Rank** (`Vanguard`) | `Flame` | `#fb923c` / `#ea580c` (Orange) | `5.8s` | 16 | 28 | 3 | **Yes** | Vertical pillar, slash beam, dual rotating sigils, triple shockwave, impact shake | *"Blazing ascent! Your momentum is unstoppable."* |
| **A-Rank** (`System Ace`) | `Zap` | `#fb7185` / `#e11d48` (Rose) | `6.0s` | 18 | 30 | 3 | **Yes** | Vertical pillar, slash beam, dual rotating sigils, triple shockwave, impact shake | *"Elite threshold crossed. The system recognizes you."* |
| **S-Rank** (`Shadow Monarch`) | `Crown` | `#22d3ee` / `#a855f7` (Cyan/Violet) | `6.6s` | 22 | 34 | 3 | **Yes** | Vertical pillar, slash beam, dual rotating sigils, triple shockwave, impact shake | *"ARISE. Supreme Monarch rank achieved."* |

---

## Key Progression Differences

- **Level Up vs Rank Up**: Level-Up (`3.8s`) is a snappy burst focused on the `LV. X → LV. Y` jump. Rank-Up (`4.8s`–`6.6s`) is a full theatrical reveal with a **vertical energy pillar**, **diagonal slash beam**, **dual counter-rotating geometric sigils**, and the **old rank badge shattering** before the new rank crest slams in.
- **Tier Escalation (F → S)**: Rays scale from `8` → `22`, sparkles from `16` → `34`, and duration from `4.8s` → `6.6s`.
- **Breakthrough Jump at C-Rank+**: Starting at `C-Rank`, animations unlock a **3rd white shockwave ring** and **impact screen shake** (`rnkup-shake`) for heavier visual punch.
- **Dismissal**: All 8 overlays support click-anywhere, `Continue`, `Escape`, `Enter`, or `Space` to close early.
