# Sprites

Put images here to replace the placeholder badges. The game runs without any.

| Folder | Subject | Recommended size | Background |
|---|---|---|---|
| `assets/` | Company and fund logos | 64 x 64 | Transparent |
| `staff/` | Everyone in the office | 64 x 64 per frame | Transparent |
| `equipment/` | Desk gear | 64 x 64 | Transparent |
| `offices/` | Office scenes | 256 x 256 | Opaque or transparent |

- **Format:** PNG. File names are lowercase with hyphens and must match `src` in `src/data/sprites.ts`.
- **Pixel art:** export at native size without smoothing. `pixelated: true` keeps edges hard when scaled. AI images are often drawn at 1024 x 1024: shrink them with nearest-neighbour sampling first. Set `pixelated: false` for smooth art.
- **States:** one file each, named `<name>-idle.png`, `<name>-active.png`, `<name>-stressed.png`. Only `idle` is required.
- **Sprite sheets:** one horizontal strip of equal frames with no gaps. Four 64 x 64 frames make a 256 x 64 file. Then add the frame data to that state in `src/data/sprites.ts`:

  ```ts
  active: {
    src: 'sprites/staff/junior-trader-active.png',
    sheet: { frameWidth: 64, frameHeight: 64, frameCount: 4, fps: 6 },
  },
  ```

Reload the page after adding a file.
