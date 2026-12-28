# Viaduct

A circuit board designer with about 290 parts and 24 templates: schematic, board layout, autorouter, 3D view, design checks, a power and polarity check, and export of factory files (Gerber X2, Excellon drill, BOM, part positions, PDF).

The app is plain HTML and JavaScript in `app/`. Electron turns it into a desktop program.

## Put it on GitHub and build it

1. Create an empty repository. Make it **public** if you want updates to work, because installed copies read its releases without signing in.
2. Upload everything in this folder, including the hidden `.github` folder. From a terminal:

   ```
   git init -b main
   git add .
   git commit -m "First version"
   git remote add origin https://github.com/YOUR-NAME/viaduct.git
   git push -u origin main
   ```
3. Open the **Actions** tab. The "Test and build" run tests the app, checks its Gerbers with a separate reader, and builds installers for Windows, Mac and Linux. They are attached to the run under **Artifacts**.

## Publish a version, or an update

```
git tag v1.0.0
git push origin v1.0.0
```

This builds the installers and creates a GitHub release. For the next update, push your changes and use a higher tag, such as `v1.0.1`. The version number comes from the tag.

| Installed copy | What happens |
|---|---|
| Windows installer, Linux AppImage | Downloads the update and asks to restart |
| Mac, Windows portable | Says a new version exists and opens the download page |

Copies check at start-up and every six hours. There is also a button under **Help**.

The installers are not signed, so Windows SmartScreen and macOS Gatekeeper warn the first time. On a Mac, allow it in System Settings, Privacy & Security. Removing the warnings, and automatic updates on Mac, need paid signing certificates.

## Run it on your computer

Install Node.js 22, then:

```
npm install
npm start        # desktop app
npm run web      # in a browser at http://localhost:8080
npm test         # engine tests
```

Interface test: serve `app/` on port 8123, then run `python test/ui_test.py out` (needs Playwright).

## Files

| Path | Purpose |
|---|---|
| `app/js/lib.js` | Core parts, symbols, footprints, KiCad footprint import |
| `app/js/parts-kicad.js` | 230 more parts, built by `tools/build-parts.py` from KiCad's libraries |
| `app/js/templates.js` | Templates as short part lists. `npm run samples` places, routes and checks them all |
| `app/js/engine.js` | Nets, pours, rule checks, placement, autorouter |
| `app/js/elec.js` | Voltage, current, burn-out and polarity checks. Part limits are at the top |
| `app/js/fab.js` | Gerber, drill, BOM, placement, ZIP and PDF |
| `app/js/draw.js`, `view3d.js`, `app.js` | Drawing, 3D view, interface |
| `electron/` | Desktop window and updates |
| `test/verify_gerbers.py` | Rebuilds the circuit from exported Gerbers with gerbonara and compares it with the schematic |

## Learning help

- **Side panel:** says what to do next on the open project, and explains the selected part. Turn it off under Help.
- **Help › Learn by building:** seven projects, from an LED to a Raspberry Pi Pico board. Each step is checked against the open design. Projects are in `app/js/course.js`. After changing one, run `node test/make-course.js <id>` to rebuild and check its finished example.
- **Help › Cheat sheets and Calculators:** wiring, part sizes, polarity, layout, ordering, soldering and fault finding. The ready circuits can be added to a schematic, and `npm test` runs the electrical check on each one.
- **Help › Build guide:** soldering order, polarity, short tests and expected voltages for the open board. It is also in the "Download everything" ZIP.

The text and circuits are in `app/js/learn.js`.

## How accuracy is checked

GitHub runs these on every change:

| What | Checked against |
|---|---|
| Voltages and currents, 400 random circuits | ngspice |
| LED current from a drawn schematic | ngspice |
| Distances between copper, and pour gaps | shapely |
| Track heating | IPC-2221 formula, outer and inner layers |
| Part positions | Every pad rebuilt from the placement file |
| Gerbers and drills for all templates | gerbonara, then compared with the schematic |

Pin numbers and pad sizes for the 230 extra parts come straight from KiCad 7. You can override any part limit in Properties.

Part limits (volts, amps) are compared with published figures by `npm test`. `test/limits-ref.json` holds 420 figures and where each came from: maker datasheets, or the parametric data JLCPCB and LCSC list for the maker's own part number (read from the open [jlcparts](https://github.com/yaqwsx/jlcparts) dataset). The test fails if the app ever allows more than the source does. Where sources disagree, the app uses the tighter figure.

- Properties and the power check report name the source for each part, or say it was not checked.
- Not checked: RFM69HW, D1 mini, A4988 module, Pico, CH330N, microSD, WS2812B-2020 and LCD 1602 supply ranges, sockets and batteries.
- Also typical, not checked: how much current a chip draws, regulator dropout and package heat limits, LED forward voltage, most chip pin current limits, and separate motor or logic supply pins.
- A source covers the exact part number it names. Copies from other makers can have lower limits.

## Limits to know about

- One schematic sheet, up to four copper layers.
- No impedance control, differential pairs, length tuning, blind vias, or full SPICE simulation.
- The power check uses typical limits and steady voltages. It does not model surges, motor kickback, static or heat build-up, or anything plugged into a connector.
- Compare each footprint with the datasheet of the part you will buy, and check the factory's preview before paying. Order a small batch first.

## Licence

MIT. `app/js/parts-kicad.js` is CC-BY-SA 4.0 because it is derived from KiCad's libraries. Includes Clipper (Boost licence) and three.js (MIT). See `THIRD_PARTY.md`.
