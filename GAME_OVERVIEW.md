# RIP GRANNY - Game Overview

## Introduction
Rip Granny is an endless runner (flappy-style) game where the player controls "Granny" flying through a pipe-filled level. The goal is to survive as long as possible, avoiding obstacles and collecting "Hookahs" for extra score.

## Game Mechanics
### Controls
-   **Tap / Click / Spacebar**: Flap (Jump).
    -   Clicking `Try Again` on the Game Over screen restarts the session.

### Physics
-   **Gravity**: Constant downward acceleration pulls Granny down.
-   **Jumping**: Flapping imparts an immediate upward velocity.
-   **Rotation**: Granny rotates based on vertical velocity (tilts up when jumping, nosedives when falling).

### Collision
-   **Type**: Circle-Rectangle Collision.
-   **Hitbox**: Granny is treated as a circle (90% of sprite width) to ensure fair but challenging gameplay. Pipes are treated as solid rectangles.
-   **Win/Loss**: Hitting a pipe or the ground/ceiling results in immediate "Game Over".

### Scoring
-   **Distance Score**: Increases every time you successfully pass a pipe pair.
-   **Hookas**: Collectible items (spawned as Hookah sprites) that act as a secondary score.

## Graphics & Rendering
### Engine
-   **Canvas API**: The game uses the native HTML5 `<canvas>` element for high-performance 2D rendering.

### Assets
-   **Granny**: Loaded from `assets/granny.png`.
-   **Hookah**: Loaded from `assets/Hookah.png`.
-   **Procedural Assets**:
    -   **Clouds**: Generated programmatically using pixel-art grid logic (`drawCloud`).
    -   **Pipes**: Generated programmatically using canvas drawing primitives with gradients for a retro 8-bit aesthetic (`drawPipe`).

### Transparency Handling
-   **Background Removal**: A custom algorithm (`removeBackground`) processes loaded image assets to convert white/gray backgrounds to transparent alpha channels on the fly.

## Code Structure
-   **`main.js`**: Core entry point. Handles the game loop (`requestAnimationFrame`), input listeners, state machine (`START`, `PLAYING`, `GAME_OVER`), and all rendering logic.
-   **`admob.js`**: Handles advertising integration (banners/interstitials).

## Future Improvements
-   **Sound Effects**: Add jump and score sounds.
-   **Power-ups**: Examples include invincibility or score multipliers.
