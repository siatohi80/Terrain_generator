# Terrain Studio

A terrain modeling app with live elevation, drawn boundaries, analysis tools, and CAD/mesh exports. Built with Three.js, Leaflet, GeoTIFF.js, polygon-clipping, and earcut. Libraries are bundled with their licenses; no package installation is required.

## Run locally

Use Node 20 or newer. From this folder run `node scripts/preview.mjs`, then open http://127.0.0.1:8766. The local Node server also provides the bounded Copernicus tile proxy. Opening index.html directly or using a plain static server will not support the additional elevation datasets.

Run `node scripts/build.mjs` to produce the deployable Worker at dist/server/index.js. The build embeds the static assets and the elevation proxy in one ES module. The source files remain in dist/; do not edit generated dist/server/index.js.

## Live site (GitHub Pages)

The public repo deploys `dist/` to GitHub Pages via `.github/workflows/pages.yml`. Pages can't run the Copernicus tile proxy, so on `*.github.io` the app uses a Cloudflare Worker instead: `https://terrain-dem-proxy.siavash-tohidi.workers.dev`. Its source is in `worker/` (it reuses `server/handler.js` and only allows requests from the GitHub Pages site and the local preview). Redeploy it with `npx wrangler deploy` from the `worker` folder.

## Features

- Draw rectangle, circle, polygon, and freehand selections on the map. Choose Build terrain to apply the drawn boundary. Non-crossing polygons are supported; holes are not. Selection dimensions range from 100 m to 30 km.
- Mapzen/AWS mixed-source elevation, plus Copernicus GLO-30 and GLO-90 via Cloud Optimized GeoTIFF range reads. The Copernicus service uses an allowlisted proxy with bounded byte ranges. Missing or restricted tiles produce an explicit error.
- Grid density from 32 to 256 cells per side, orbit/pan/zoom, grid inspection, vertical exaggeration, and six surface color styles with reversal and an elevation legend.
- Flat-bottom solids or constant vertical-thickness shells. Thickness is vertical, not a normal surface offset.
- Elevation contours with configurable intervals. Export lines as OBJ, DXF, or GeoJSON; export extruded ribbons as OBJ or STL with independent width and height. Offset outlines are cleaned into separate closed pieces, not fused with terrain. Very narrow or touching features may need refinement in a CAD tool.
- True stepped terrace geometry with flat levels and vertical risers, clipped to the selected footprint and closed to a flat base. Levels are anchored to the minimum sampled elevation. Terraces use mixed polygon topology, not a regular quad grid.
- Adjustable water elevation and opacity. Export the submerged footprint as an open OBJ surface. This is a water-level visualization, not a hydraulic model. OSM water overlays remain available separately.
- Draw a section with two map clicks, move its endpoints, and inspect an elevation-distance chart. Export 257 samples as CSV or the profile as DXF. Samples outside a concave selection remain gaps. Section elevations are not exaggerated.
- Export in full-size meters or scaled millimeters/centimeters. Set the model's longest side in millimeters. Horizontal and vertical scale information is displayed; STL always uses millimeters and the model-width control.
- OSM buildings, roads and trees share the same meter-scale geometry in the preview and OBJ export. Uploaded surface imagery exports with UVs, MTL and a PNG. Terrain OBJ bundles include metadata and attribution.
- Four differentiated presets: mint natural terrain, sky-blue imagery, lavender grayscale contours at 1.2×, and peach clay solid printing at 200 mm.

## Export details

Smooth rectangular terrain retains four-sided OBJ faces. Clipping irregular boundaries preserves interior quads and triangulates boundary pieces. Triangle OBJ and STL are also available. Terrain solid options close side and bottom faces. Water and contour lines are open geometry. Contour ribbons are separate solids; stepped terraces are a closed terrain solid.

Mesh axes are local X east, Y north, Z up. Elevations are relative to the minimum of the sampled bounding grid, plus optional thickness and exaggeration. GeoJSON contours carry true source elevation in Z. Section CSV uses meters and longitude/latitude regardless of model scale. DXF uses the selected output scale. Metadata records the source, selection, geographic bounds, grid spacing, scale, and relevant construction settings.

Terrain OBJ exports download as ZIP archives containing terrain.obj, terrain.mtl, metadata.json, README.txt, and imagery.png when uploaded imagery is enabled. Separate objects preserve editable buildings, road strips, tree trunks and crowns. Terrain quads remain intact except at clipped boundaries; context uses triangles. Textures apply only to the terrain top, with north at UV v=1. All objects use the same output scale. Roads are open draped surfaces; bridges/tunnels are not reconstructed, and objects are not boolean-unioned. Buildings and tree dimensions use tagged or estimated values. Invalid features are reported in metadata. STL remains terrain-only.

Elevation ramps, mapped water, land cover, and imported parcels are preview-only. OSM relations and polygon holes are not rendered, and buildings without height tags use an estimate. Terrain data is resampled, not survey-grade. Increasing mesh density cannot improve native DEM resolution.

## Verification

Run `node --test tests/*.test.mjs`. Tests cover preserved quads, closed/manifold surfaces and normals, circular and concave clipping, thickness, terraces at saddle junctions, contour elevations, ribbon closure, water clipping, section interpolation, STL scale/structure, clipped scene features, OBJ vertex/UV indices and scale, and standard ZIP decoding with CRC verification. A fixture sampled from the bundled Matterhorn tiles also verifies real-terrain terrace and ribbon topology.

Browser checks exercised both live Copernicus sources, circular and concave selections, closed bases, color ramps, water, terraces, ribbons, section drawing, and export dialogs.

## Data and licenses

- Mapzen/AWS Terrain Tiles: https://registry.opendata.aws/terrain-tiles/ . Attribution: https://github.com/tilezen/joerd/blob/master/docs/attribution.md . The initial Matterhorn tiles are bundled; other regions require online access.
- Copernicus DEM: https://registry.opendata.aws/copernicus-dem/ . Approximately 30 m and 90 m digital surface models, including vegetation and structures. Some GLO-30 tiles are restricted; ocean tiles are absent. License: https://copernicus-dem-30m.s3.amazonaws.com/readme.html . Copernicus DEM © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018.
- Map and geographic features: © OpenStreetMap contributors, ODbL: https://www.openstreetmap.org/copyright . Public services are intended for modest usage and may be unavailable.
- Three.js 0.170.0, Leaflet 1.9.4, GeoTIFF.js 2.1.3, polygon-clipping 0.15.7, and earcut 3.0.1 licenses are in dist/vendor/.
