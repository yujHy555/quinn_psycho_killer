# Quinn Psycho Killer · Jozi

Drive Quinn's shopping trolley through Braamfontein, collect golden fish, jump the fountain and explore the rooftops on foot. The portable edition is an offline game for a recent desktop browser with hardware-accelerated WebGL 2. Double-click the HTML file, then select **Drive**. Browser storage saves the workshop and preferences where available.

## Things to try

- Open **Pause → Ra Coffee** to face the pyramid on Jorissen Street. Drive across the frontage, ease off RT and slow below 12 km/h at the pickup window for a nitro refill. Leave the hatch area to order again.
- Use **RT** to accelerate, **LT** to brake or reverse, and **RB** with the throttle to boost. The edge streaks follow your speed and steering. They turn off when your device requests reduced motion. On foot, push the stick partway for a walk, fully for a run, or hold **RB** to sprint. On keyboard, hold **Shift**.
- Ride north along the green lane on Bertha Street from Juta. Cross the cast iron lids in each paved square to hear the two axles pass over them. Visit the Melle and Jorissen corner after dark to see the new office lights.

- Choose **Esc → Skate park** and drive onto the halfpipe. Pump with W or RT and carve with the steering controls. At takeoff, choose **A / Space** for a flip or **X / F** for Cat Leap. On a touchscreen tap **Leap** in the halfpipe or the claw icon on a street ramp. Quinn springs above the cart and tucks back inside before re-entry. Tap again while the cue shows an available move. Try **A → A** for a double flip or **A → X** for a flip into a leap. Higher passes give you time for a triple. Each tap queues one trick. Your best combo updates on landing. A fresh tap of X or F also works off a street ramp with enough lift. Press E or Y to queue an exit. See the [5.2 playtest guide](docs/checkpoint-5.md) for the new skyline, manhole covers and other routes.

- Take Yale Road past the Wits campus and down the residential bends. Keep left and brake for the stop line before turning onto Empire Road.
- Try **Esc → Taxi roof** to land on a moving minibus. For paws instead of wheels, press **E** first. Jump off with **Space**. You can also jump onto a passing taxi directly from street level.
- Use **Esc → Park** for the jacarandas, mown lawns and four opposing jumps. At the fountain, choose **Controls & settings → Clock** to try the night lighting. Listen as you drive away.
- Use **Esc → Downhill** for the Bertha Descent, a game-designed S-bend dropping about 14 m on the approach to the rail yard. Follow the fish to the bridge.
- Use **Esc → Bridge** for the Nelson Mandela Bridge and railway depot. Cycle **V** to Wide for a slightly higher view. Only Wide eases back automatically, by up to 10%. Orbit with the mouse to look down the rows of carriages.
- Use **Esc → Square** for the pedestrian plaza and cobbles. Try **Rooftop Run** for the suspended crossing.
- Hoot near a taxi, or stand in its path to hear its driver respond. Bins, crates, cones, loose barriers and tyres can move. The perimeter barriers keep the player on the map.
- **Cart workshop** has a free testing mode. Switch it off to buy upgrades with fish. **Customise Quinn** previews his visor on foot and helmet in the trolley.

## Controls

| Action | Keyboard and mouse | Standard gamepad |
|---|---|---|
| Move and steer | WASD or arrows | Left stick |
| Accelerate / brake and reverse | W / S | RT / LT |
| Nitro while accelerating | Hold Shift | Hold RB or R1 |
| Sprint / sneak on foot | Shift / C | RB / LB |
| Jump twice | Space | A |
| Drift / pounce | F | X |
| Cat Leap at ramp takeoff | Tap F | Tap X / Square |
| Halfpipe flip | Space | A / Cross |
| Exit / enter | E | Y |
| Hooter / meow | M | B |
| Orbit and recentre | Drag or IJKL / Q | Right stick / RS |
| Camera distance | V or scroll | Left stick press |
| Lights, workshop, map, reset | B, G, Tab, R | Pause menu |
| Pause | Esc or P | Start |

On touch devices, use the left thumbstick and action buttons. Tap or click once to enable audio if your browser blocks autoplay.

## Measure performance

The top-right counter shows live FPS while driving or walking. It counts browser animation frames over half-second intervals and resets when the game is paused or the tab is hidden. The yellow loading screen stays up while the first view is prepared.

Select **Controls & settings → Run 10-second benchmark** or press **F3** while driving. After warm-up, drive the same route in Fast, Balanced and High. Compare average FPS and the 95th percentile frame time. Lower frame times mean smoother delivery. A 100 FPS target needs 10 ms per frame and a display/browser capable of presenting at least 100 frames a second. Reported resolution is the final drawing buffer size. Counts are averages for the main render pass. Press F3 again to hide the results. The last completed run remains in settings for the session.

Physics uses a fixed 120 Hz step. Rendering uses interpolation, adaptive resolution, geometry instancing, distance culling and cached shadow maps. High adds staggered local environment captures. The lawn uses a normal-mapped ground layer with matching mower passes across nearby blades. Performance depends on the machine, browser and display refresh.

## Source

Use Node.js 22.12 or newer.

```sh
npm ci
npm test
npm run dev
```

`npm run build` produces the static site in `dist`. Use `npm run preview` to test it. `npm run portable` exports a single desktop file named `Quinn-Psycho-Killer.html`, embedding the model, images, audio, fonts and notices.

## Map and credits

The street grid is aligned to intersections near De Korte and De Beer. [Local coordinates](docs/streets.json) use metres with north toward negative Z. Street data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. A plane fitted to terrain samples approximates the neighbourhood grade, rising east and descending south. Individual hills, kerbs, the park, buildings, railway and stunt routes are game interpretations. The trains are parked.

The original character model was supplied for the project. See [art, audio and data credits](public/notices/credits.txt) and [dependency notices](public/notices/).
