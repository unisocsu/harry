# 3D Prototype Foundation

This branch adds a small, neutral browser-based 3D sandbox using TypeScript, Vite, and Three.js.

## Run locally

```bash
cd qwidich
npm install
npm run dev
```

Open the local URL printed by Vite.

## Controls

- **W / A / S / D** or arrow keys: move the test object.
- **Shift**: move faster.

## Structure

- `src/main.ts`: application entry point and animation loop.
- `src/core/Input.ts`: keyboard input abstraction.
- `src/render/createScene.ts`: Three.js scene, lighting, ground, camera, and renderer.
- `src/style.css`: minimal HUD and page styling.

## Checks

```bash
npm run typecheck
npm run build
```

The simulation and rendering layers should remain separate as the project grows. Keep game rules and state independent of Three.js so they can be tested without rendering.
