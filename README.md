# Final Boss fight

Explore an isometric foundry across six linked missions in this Phaser 4 and TypeScript game.

## Run

Use Node 24 and the checked-in lockfile. Run `npm ci` on a fresh checkout, then `npm run dev`. Open the Vite address, normally http://localhost:8080. Use a WebGL-capable browser. Select **Start game** or press Enter. Press Escape or P to pause and resume. You start inside a sealed deployment bay. Hold D from the spawn point to approach the striped shutter. It opens automatically.

Run `npm test` for headless simulation tests and an automated campaign run and traversal of both branches. Run `npm run build` to type-check and bundle into dist. Use `npm run preview` to serve that directory over HTTP.

## Play

| Input | Action |
| --- | --- |
| WASD or arrows | Move relative to the screen |
| Hold left mouse button | Fire toward the cursor |
| 1 / 2 / 3 / 4 or weapon slots | Blast cannon / pulse rifle / scatter cannon / arc laser |
| R | Reload from reserves. Switching guns cancels an unfinished reload. |
| Shift | Sprint |
| E | Use the marked console |
| M or click the minimap | Open the facility map. Press M or Escape to return. |
| F | Toggle the suit light with high effects enabled |
| Escape or P | Pause, restart or adjust audio, camera shake, HUD opacity and effects |
| Enter | Restart after victory or defeat |

Leave the deployment bay and activate the intake security terminal. Explore either research branch and continue toward the tunnels. When power fails, aim the flashlight and follow the route to the generator. Restore power and reach the core entrance. Defeat Crucible to unlock the shutdown terminal. Sidestep the red laser sight and leave orange blast circles before they fill. Watch for shrinking missile rings and take cover from gunfire. At half health Crucible overheats, increasing each salvo from three missiles to five and each gun burst from six rounds to eight.

The edge arrow follows walkable turns toward the numbered door highlighted on the facility map. After you cross the last doorway it guides you to the objective. Amber shutters open on approach and close when you move away. Red shutters stay locked until the required objective is complete.

Press 1 to equip the blast cannon. Aim at the floor or an enemy. Solid cover blocks splash damage.

Zombies pursue you through open shutters. Dodge when they flash orange or shoot them to recover rifle rounds. Shoot breakable lab equipment for supplies.

Aim manually with the mouse cursor on desktop or drag the right thumbstick on mobile. Solid cover blocks shots. Release Fire to face your movement direction.

Turn your phone sideways to play. On supported browsers, Enter landscape requests fullscreen and landscape orientation. If rotation is blocked, enable auto-rotate and turn the phone manually. Returning to portrait during combat pauses the game. Rotate back and tap Resume. Tablets support both orientations.  Drag the left pad to move and hold the right Fire button to shoot. Tap a numbered slot to equip it or the weapon panel to cycle. Push the left pad to its edge to sprint. Tap Reload or Use beside a terminal.

On a standard gamepad, use the D-pad and A to navigate. Move and aim with the sticks. RT fires, A interacts, X reloads, Y cycles weapons, RB toggles the light, and pressing the left stick sprints. View opens the map and Start pauses.

## Development

Run `npm run art` to regenerate the facility, player and blast artwork. See [artwork sources](scripts/source/README.md) for details.

### Horde encounters

After deployment, each occupied section outside the Foundry Core locks its shutters red and sends three groups through four marked service passages until cleared. Blocking every entrance makes the group wait. Watch for the Rivet-9 hunter’s red aiming line—its three shots follow the locked heading, so move sideways or get behind solid equipment.

## Android

Use a reachable HTTPS deployment of the built `dist` folder. From the Android browser menu, choose Install app or Add to Home screen where supported. The web app requests fullscreen landscape when launched from its icon. The regular browser version also works without installation. On a desktop, use the Full screen menu option and Escape to leave fullscreen.
