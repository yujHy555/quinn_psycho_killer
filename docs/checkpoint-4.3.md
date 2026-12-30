# Jozi 4.3 driving check

## Quinn in motion

Open the portable HTML, select **Drive** and pick **High** under **Esc → Controls & settings**. Hold **W + Shift** or **RT + RB** and gently weave left and right. Watch the line between Quinn’s helmet and the back of his head. The head, body and tail should stay with the cart as the scenery moves. The shadow map still refreshes at its normal rate for each graphics setting.

In Three.js r180 a shadow pass could mark the current bone texture as ready for the following frame. Skipping the next shadow pass then left the body one frame behind the helmet and cart. The fix detects a reused texture version immediately before the body is drawn and updates the bones from the current world transforms.

The focused WebGL check used 90 consecutive frames with a 10 ms simulation interval on Balanced. It measured the largest translation error among the body bones relative to their expected transforms. At a 0.5 mm threshold, the 4.2 run had 18 stale frames and peaked at 199 mm. The 4.3 run had none and peaked at 0.004 mm. A separate check of 280 frame submissions each on Fast, Balanced and High also found no stale poses. The latter check skipped pixel drawing. These are pose tests with controlled timing. They do not measure the frame rate of a graphics card.

## De Beer and De Korte

The concrete foundation used to rise through the depressed asphalt and a separate dark disc. Both streets now use a continuous mesh that follows the tyre contact surface. The smaller potholes sit clear of the centre stripes. The De Beer one is 32 m north of De Korte. The De Korte one is 28 m west of De Beer.

The automated tests exercise the shadow cache, check that interior road edges each belong to two triangles, compare the surface with collision heights in both depressions and drive through them. Run `npm test` from the project directory after installing dependencies.
