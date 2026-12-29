# Quinn Psycho Killer

An orange tabby follows a trail of golden time fish across the roofs of Meridian City. The clock in Quinn’s scarf points to the same skyline six thousand years later, when giant mushrooms and floating stones have taken the place of towers.

![Quinn title screen](docs/menu.webp)

## Play

Use a recent WebGL 2 browser with hardware acceleration. The downloaded single-file edition opens directly on desktop. For a phone or tablet use a hosted build. Progress and settings are saved in the current browser when storage is available. Level Select starts either era from the beginning.

| Action | Keyboard and mouse | Standard gamepad | Touch |
|---|---|---|---|
| Move or drive | WASD or arrows | Left stick | Left stick |
| Look | Drag or I J K L | Right stick | Swipe outside the buttons |
| Recenter | Q | Press right stick | Auto camera |
| Jump | Space | A or Cross | Up arrow |
| Pounce | F | X or Square | Claws |
| Ride, exit, launch | E | Y or Triangle | Play symbol |
| Sprint or turbo | Shift | Right trigger | Toggle bolt |
| Sneak | C | Left trigger | Toggle paw |
| Meow | M | B or Circle | Cat |
| Pause | Esc or P | Start or Options | Pause |

Use the mouse wheel to adjust follow distance. In the cart, forward and back control acceleration and reverse, and left and right steer. The vehicle camera reserves space for the handle and wheels. If a browser blocks audio when using only a controller, click or tap once to enable audio.

## Routes

**Rooftop Rush · Meridian City, 1926.** Drive the cart or take the high route on the right. The upper walkway and the rope bridge share one pickup. Look above the three boxes to the left of the second landing, then head right for the striped hurdles. After collecting the first four fish, walk into the tube on foot. On the last roof climb the timber lookout on the left, cross over to the right-hand hurdle, then head back toward the owl. Seven fish wake Baron Tick.

![The bridge and rooftop crossing](docs/bridge.webp)

**Sporefall · Meridian Wilds, 8026.** Follow the path along the cliff and look on both sides of the ridge. Jump toward the glowing centers of five moving islands. After landing, follow the switchback uphill and down into the moth’s clearing. Seven fish wake Vesper.

![The canyon crossing](docs/islands.webp)

**The guardians.** The number of strikes per sequence rises after each hit. Jump over Baron Tick’s bright moving ring. Move sideways after Vesper locks the beam’s direction. Watch for the green opening, then close the distance and pounce. Three successful hits open the portal. Use the nearest checkpoint after a fall.

### Views from the playable build

| Rooftop Rush | Sporefall |
|---|---|
| [Full cart view](docs/cart.webp) | [Switchback](docs/ridge.webp) |
| [Baron Tick’s shockwave](docs/owl.webp) | [Vesper’s wings](docs/vesper.webp) |
| [Radio tower](docs/mast.webp) | [Crystal islands](docs/islands.webp) |

## Run and build

Use Node.js 22.12 or newer. From the project folder run

```sh
npm ci
npm test
npm run dev -- --host 0.0.0.0 --port 3000
```

Open [localhost](http://localhost:3000) on the machine hosting the project. Devices on a trusted local network can use that machine’s LAN address and port if the firewall permits it.

- `npm run build` creates a static site in `dist`.
- `npm run preview` serves the production site locally.
- `npm run portable` creates the desktop file `Quinn-Psycho-Killer.html` with local artwork, fonts, model, audio and notices embedded.
- For Vercel, import the GitHub repository, select Vite, choose `main` as the production branch and keep `npm run build` and `dist` as the build settings. Pull requests can then be used to review changes on preview URLs. No database or API keys are required.

## Art and animation

![Knit and clock detail](docs/watch.webp)

Quinn uses the supplied skinned GLB. The animation mixer blends its clips for movement, sneak, bite, idle, falling, sitting and meowing. [Four ground samples](docs/slope.webp) estimate the slope, then a small correction moves each ankle at paw contact. A separate cloth simulation handles the scarf. The watch uses a painted dial, moving hands, a polished case and a reflective crystal.

Open [the editable lantern mushroom](artwork/Sporefall.blend) in Blender 4.3. The browser loads its exported geometry from `public/art/lantern.glb`. Keep the object names, UVs and unit height intact. Save changes, then run `npm run export-art`. Set `BLENDER_BIN` to the Blender executable if it is outside PATH. The optional `npm run sculpt` regenerates **both** the Blender scene and GLB from the script and overwrites manual edits. Commit any hand edits first.

The illustrations inform the palette, silhouettes, lighting and HUD. The playable course uses 3D geometry, a painted distant sky, instanced vegetation, a directional light probe, baked roof occlusion, shadow maps and contact shadows. Reflections approximate the environment. Moving props are outside the static occlusion bake. Auto adjusts resolution and shadows for slower frames. Eco prioritizes performance, and High increases resolution and shadow quality.

## Testing and next milestones

The Node suite drives both routes using game inputs. It also checks bridge deformation, railing constraints, flag anchors, tube entry, cart handling, moving cargo, breakaway hurdles, footsteps and recovery. Physics advances at 120 fixed steps per simulated second, independently of drawing.

1. **Device pass.** Check frame pacing, thermal behavior, multitouch and Bluetooth controllers on a physical iPhone, a midrange Android and a laptop. Target 60 fps where hardware allows and measure sustained performance on each profile.
2. **Art pass.** Prioritize close-up hair and fur, additional hand-authored building silhouettes and more variations of the distant vegetation. Compare the same camera angles on High and Eco before adding detail.
3. **Playtest.** Record missed landings, camera obstructions and time to first boss hit. Tune checkpoint spacing and attack windows from play sessions before adding another era.

Quinn’s model was provided for this project. The meow and rolling caster recordings were generated with Sound. Other contact and action effects use Web Audio. Third-party notices for Three.js, cannon-es and both font families are in [public/notices](public/notices).
