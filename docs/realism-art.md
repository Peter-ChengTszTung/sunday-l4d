# Mallow Bay art direction

## Game frame

The player is a survivor moving through a port town after an evacuation order, looking for friends, equipment and a route out. A 2 m grid and 4.2 m floor spacing define the authored set. Movement, the 1.22 m gameplay eye, hit envelopes, routes and objectives are fixed. Work in metres, Y up, Z along the length of props. Centre each prop pivot in the footprint at floor height. Use the supplied orientation of each procedural kit. Hands, faces and suits need to work from arm's length and at the far end of a street.

The reference viewport is 1440 × 810 at 74° vertical field of view. Target desktop play with a mouse and keyboard. Keep signs, squad actions and threats legible from a small browser window through a high-density desktop display. All runtime models, textures, effects and audio are generated in the repository. The runtime uses PlayCanvas, WebGL2 GLSL and WebAudio. No remote files, baked photographic detail or external artwork.

## Visual system

- Ground the city in salt, wet weather, civic infrastructure and personal belongings. The first material targets are the laundromat and the storm intersection in `docs/reviews/realism/grade-1`. Pastel details can survive as sun-bleached paint, upholstery and the town's fictional brands. Reserve saturated colour for a functioning light or an important object.
- Use indigo sky fill (#192837), sodium (#ffc686), warm white print (#ded8bd), oxide (#833821), institutional green (#516664), aged workwear (#4a5255), smoked glass (#25373f), faded hazard paint (#bc9145). Allow cool window light beside amber. Give the eye a darker interval between lamps.
- Let the silhouette, fabric overlap, hard-surface bevel and contact shadow describe the form. Require readable air at the neck, arms, wheel arches and table legs. Show large-scale material change first, then seams, connectors, corrosion and grit. Keep small details where players can inspect them. Avoid black outlines, luminous ground rings, uniform light strips and flat upright cards standing in for people.
- Motion starts with weight transfer. Layer breath, hand lag, fabric follow-through and a stable foot phase over the locomotion cycle. Reserve camera displacement for player movement and short gameplay signals. Retain a stable sightline and exact input timing.

## Technical frame

Use packed normalized sRGB vertex paint, linear scalar texture channels, linear light, a filmic shoulder and display-space postprocessing. Mipmap repeating surface fields and pad generated print atlases. Use a 512² aggregate map, a 512² weather map and one 2048 × 1024 print atlas. Reserve opacity in the opaque world target for screen-space reflection strength. Keep asset variation independent from gameplay randomness.

Generate geometry at runtime from controlled profiles, sweeps and analytic surfaces. Merge static parts by chunk. Share repeated complex geometry and reduce hidden or distant detail before cutting visible contours. Collision and triggers always come from the existing level. Test grounding, winding, normals, attachment pivots and skin variants in code. Also inspect the actual browser rendering at close range, from play height, in motion and at street distance. Log native captures and any remaining exceptions alongside the checks.

Source and provenance are tracked by family in the project log and generated asset inventory. Use the project revision to reproduce the source. All new graphics are authored procedurally for this project by Codex, with the existing game as the reference for scenes, semantics, dimensions and timing. No third-party art licences or attribution packages were added.
