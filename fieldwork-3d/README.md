# Fieldwork

This is a static WebGL 2 showcase. The distribution contains the HTML, editable JavaScript source, Three.js r180, meshoptimizer, models, textures, HDR environment, credits, browser captures and QA scripts. Serve the extracted directory unchanged at a static HTTP or HTTPS origin with JavaScript module support. There are no runtime requests to third-party sites. Opening the HTML directly with file URLs will fail in browsers that block local module and model requests.

## Navigation

- Choose Courtyard (#0), Woodland (#1) or Workshop (#2). Each selection reloads the document to release the old WebGL context and scene assets. Only the chosen environment is loaded. The browser can cache files shared across scenes.
- Drag the left stick or press WASD for horizontal movement. Use the arrows or E and Q to climb or descend. Drag on the view to look around. Pinch with two fingers or use a mouse wheel to adjust the lens.
- The numbered control cycles through three viewpoints. Reset returns to the current viewpoint. Settings include travel speed, rendering resolution, four quality presets, statistics and fullscreen when the browser advertises support.
- Medium is the default. High and Ultra retain original geometry. Low and Medium simplify selected dense meshes with meshoptimizer, subject to an error limit. Shadow maps range from 512 to 4096 pixels per side. The resolution slider sets pixels per CSS pixel independently of the preset. A higher resolution increases GPU load and memory use.

## Source

- index.html contains the controls, CSS and local module map.
- main.js sets up the renderer, lighting, presets, statistics and scene selection.
- study.js composes imported assets, poses the knight rig, fits scanned roots, maps ground materials onto imported walkway surfaces and batches repeated meshes.
- controls.js handles pointer input and keyboard flight. detail.js manages mesh density.
- assets.json and credits.html document the 33 art resources and creator credits. Preserve attribution, source links, modifications and library notices when distributing the build. Poly Haven downloads were checked against the file metadata. CC BY glTF files came from the Objaverse archive and were matched to the original Sketchfab listing IDs.
- gallery.html and screens/ contain actual Chromium screenshots. The courtyard landscape set was captured at full mesh detail before the Medium simplification pass. The portrait courtyard and other two sets use Medium.
- qa/ includes Node input checks and Python Playwright capture tools used in Cloud. These are optional development tools. The app has no installation step.

## Scope and limits

These are compact studies viewed best from the marked positions and nearby paths. Free flight allows travel through walls and beyond the built area. Outer edges, open backs, repeated vegetation, tree joins and some prop intersections can be visible. The courtyard uses two independently posed copies of the same knight, with the same rig used again in the woodland. The workshop uses a static welder model. No animation runs on the characters.

Lighting uses an HDR environment, sun, hemisphere fill, filmic mapping, static shadow maps, asset AO where supplied and approximate contact darkening on the ground. There is no screen-space AO or path tracing. Most PBR maps are 1K. Textures are distributed as compressed image files, not GPU-native KTX2. The scenes can require substantial GPU memory, particularly the woodland. Fullscreen on iOS depends on Safari and device support.

The Cloud tests used software WebGL in Chromium. They do not establish iPhone GPU performance or Safari stability. Enable Statistics to see live device FPS, draw calls and triangle counts. Statistics forces continuous rendering. Otherwise the renderer rests when the view is unchanged.
