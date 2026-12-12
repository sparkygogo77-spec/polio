# texmake

The ground behind J's notes and a long prompt, made from the right-click wheel (Ground → Plain, Spectrum, Texture, Mine).

| File | Holds |
| --- | --- |
| `paint.ts` | What a ground is (a recipe, never a picture), the patterns, the tile, its CSS `background`. No React |
| `shelf.ts` | Mine, and the last spectrum, texture and drawing (`polio.texmake.v1`) |
| `Maker.tsx` | The wheel's tags: `SpectrumMaker`, `TextureMaker` (with the 16 × 16 pad), `MineGrid` |
| `groundKeys.tsx` | The Ground key's own ring |

The ground worn now is `paint` in `agents/coordpanel/noteBox.ts`; `groundOf` there draws it for the notes and the line.
