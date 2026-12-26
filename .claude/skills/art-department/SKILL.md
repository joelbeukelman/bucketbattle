---
name: art-department
description: Index of Bucket Battle's art and 3D skills (the art-* group) — which one to load for modeling, topology, Blender scripting, rigging, animation, texturing, asset optimization, Three.js / React Three Fiber performance, and game-dev patterns — and how they rank against the project's own rules. Use at the start of any 3D, character, asset, shader or rendering task, or when deciding which art-* skill applies.
---

# Art Department

The `art-*` skills are third-party craft knowledge, vendored after review. They make the
general craft better; **they never override this project.** When advice conflicts, the
order is:

1. The user's words in this conversation
2. `CLAUDE.md` non-negotiables, `docs/VISUAL_PRINCIPLES.md`, `docs/decisions/ADR-*.md`
3. Our own skills: `character-studio`, `asset-pipeline`, `world-builder`, `visual-review`
4. The `art-*` skills below

## Which skill for what

| Task | Load | Notes for this project |
|---|---|---|
| Any Three.js code in `apps/*` or `packages/*` (geometry, materials, lighting, disposal, instancing, mobile) | `art-threejs` | Rules target three r182+ (TSL, WebGPU); we're on **three ~0.170 with WebGL**, so skip the TSL/WebGPU/WebXR rules until we upgrade. |
| React Three Fiber components, `useFrame`, drei, zustand | `art-r3f` | Matches what we already do: mutate refs in `useFrame`, keep per-frame values out of React state (`live` objects in `packages/play/src/store.ts`). |
| Mesh topology, UVs, LODs, glTF export checks, retopology of AI image-to-3D output | `art-3d-modeling` | Its "quads for anything that deforms" applies to Blender/sculpted characters. Our procedural studio meshes are lofted primitives, given soft normals at the merge (C7, ADR-0019). |
| General modeling technique (hard surface vs organic, edge flow) | `art-modeling` | — |
| Blender interface, workflows, export | `art-blender` | Its export presets are for Unity/Unreal. **Ours are in `asset-pipeline`**: glTF binary, +Y up, 1 unit = 1 m, origin at feet. |
| Writing Blender Python (bpy/bmesh) to generate geometry | `art-blender-procedural` | Blender is Z-up; export with +Y up. Good for kit pieces (stoops, fire escapes, buckets). |
| Rigging, skin weights, IK | `art-rigging` | Bone names must stay Mixamo-style (`mixamorig*`) so animations retarget across hero and map renditions (ADR-0002). |
| Animation principles, keyframing, loops | `art-animation` | Drum loops are ~100 bpm today (`packages/characters/src/rig.ts`); battle timing will come from the audio clock. |
| UVs, PBR, texture painting | `art-texturing` | We colour through palette slots and per-facet vertex colour on soft-shaded characters (C3, C6, C7). Use PBR advice sparingly; the map rendition wants tiny nearest-filtered pixel textures (C4). |
| Poly budgets, LODs, texture compression, draw calls | `art-asset-optimization` | Our budgets are in ARCHITECTURE §7 (iPhone 12 / WKWebView); those win over its generic numbers. |
| Game architecture, object pooling, delta time, profiling | `art-game-developer` | Unity/Unreal/C++ specifics don't apply; the engine-agnostic patterns (pooling, cached references, frame-rate independence, no hard-coded values) do. Physics: **ADR-0004** (simple collision, no Rapier yet). |

## Considered and not installed

| Skill (from the article) | Why not | Where to read it |
|---|---|---|
| Shader Techniques (majiayu000 registry) | License restricted / not asserted upstream, so it can't be copied into this public repo. Mostly Unity HLSL. | https://github.com/pluginagentmarketplace/custom-plugin-game-developer |
| Code Buddy Blender Automation (phuetz/code-buddy) | The skill is no longer in the repo, and the repo is now under the Business Source License 1.1 (not MIT as the article says). | https://github.com/phuetz/code-buddy |
| CAD Agent (clawd-maf/cad-agent) | Parametric CAD for 3D printing via a Docker render server; not our pipeline. No license specified. | https://github.com/clawd-maf/cad-agent |
| DavinciDreams `unity`, `omniverse`, `vroid` skills | Engines we don't use. | https://github.com/DavinciDreams/Agent-Team-Plugins/tree/main/teams/3d-design |
| DavinciDreams agents, commands, hooks, MCP config | A hook script and MCP config run code on every session; subagents cost a cold start each. Not installed. Revisit only if the user asks, after reading `hooks/team-logger.py`. | same repo |

## Provenance and security

Every `art-*` folder has a `SOURCE.md` (repo, path, commit, license) and, where upstream ships one, a `LICENSE`.
The only local change is the `name:` field, prefixed `art-`.

Review done on 2026-12-21 before adding: all 55 files are markdown (no scripts or binaries; bundled
`.zip` archives were dropped), no `allowed-tools` grants, no hooks, no network or shell commands
beyond documented package installs and CDN examples, no instructions aimed at the assistant rather
than the reader. This follows the source article's advice (Snyk: review every SKILL.md and bundled
script; treat skills as third-party code).

**Adding or updating an `art-*` skill:** clone into the scratchpad (never run anything from it), check
the license allows redistribution in a public repo, read every file, grep for scripts, `allowed-tools`,
shell/network commands and assistant-directed instructions, copy only the skill folder, write
`SOURCE.md` with the commit, add a row above, and commit. Prefer linking over copying when the license
is unclear.
