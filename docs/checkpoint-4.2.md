# Jozi 4.2 testing notes

## Start and check performance

Open the self-contained HTML in a recent desktop browser with WebGL 2 hardware acceleration. A yellow preparation screen stays visible while the first scene is rendered. Select **Drive**. The small counter under Pause shows the average over the last half-second of gameplay. It resets on a pause or a tab change.

1. Choose **Esc → Controls & settings → Graphics → High**. Return to the game.
2. Press **F3**, drive the route for ten seconds after warm-up, then record the average FPS, p95 frame time and internal resolution. Press F3 again to dismiss the result.
3. Repeat from **Esc → Park**, **Esc → Downhill** and **Esc → Bridge**. For a useful comparison use the same window size, camera, route and display refresh rate for every run.

For 100 FPS the frame budget is 10 ms. If p95 is 10 ms, at least 95% of the sampled intervals fit that budget. A browser synced to a 60 Hz display can report roughly 60 FPS even with spare GPU capacity. The game adapts its internal resolution under load.

## Scene comparison

These are counts of visible geometry in three matching camera views, obtained by inspecting the camera frustum and active instance counts. They exclude the cost of shading, shadow maps, secondary reflections and CPU simulation. They do not measure FPS.

| View | V3 triangles | 4.2 triangles | Reduction | V3 visible batches | 4.2 visible batches |
|---|---:|---:|---:|---:|---:|
| De Korte launch | 797,542 | 626,956 | 21.4% | 652 | 525 |
| Park | 524,924 | 431,906 | 17.7% | 384 | 358 |
| Bridge | 144,160 | 60,686 | 57.9% | 50 | 39 |

The 18 display scenes and 36 business names are packed into three sheets. Nearby storefronts avoid repeating the same tenant and merchandise. Six building styles share one additional sheet. This keeps most of the detail out of the geometry.

## Routes and controls

- **Melle and De Korte** — Look east across the intersection for the green parapets, No. 17 and the cream vertical fins. Try the same windows at dusk.
- **Esc → Taxi roof** — Use this shortcut while riding, or press **E** before pausing to try it on foot. Listen for the landing on the metal roof. Jump to leave the taxi.
- **Esc → Downhill** — Follow the seven fish through the S-bend. The descent is a designed extension of the measured city grade. Press **V** for Wide. Its extra bridge pullback stops at 10%. The distance in Near and Chase stays fixed.
- **W + Shift** or **RT + RB** — Boost while accelerating. The flames come from the fitted bottles or the standard outlets. Use **M** or **B** on the gamepad for the hooter.

The workspace tests use Chromium with software-rendered WebGL and controlled frame stepping. They can catch blank frames, shader generation during launch and missing assets. The counter in those captures includes screenshot and test delays. Only a run on the target PC measures its playability.
