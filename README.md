# MANAVEX — company website

The MANAVEX site is an interactive technology studio. The homepage is a 3D room:
scrolling walks the camera up to six wall monitors (one per project), into each
project's story, across five team workstations, to an AI terminal, and out
through the exit to the project inquiry form.

Built with Django (pages, AI endpoint, inquiries) and three.js (the studio).
There is no JavaScript build step: three.js is vendored and loaded through an
import map.

## Run locally

```sh
py -3.13 -m venv .venv            # the global Python 3.13 (python3.13 -m venv .venv elsewhere)
.venv\Scripts\activate            # Windows (source .venv/bin/activate elsewhere)
python -m pip install -r requirements.txt
copy .env.example .env            # then set SECRET_KEY (and DEBUG=True for local)
python manage.py migrate
python manage.py createsuperuser  # to read inquiries in /admin/
python manage.py runserver        # http://127.0.0.1:8000/
```

Add `?no3d` to the URL to see the page without WebGL. That is also what phones,
narrow windows, reduced-motion users and browsers without WebGL2 get: the same
content as a plain, fully readable page.

## Tests

```sh
python manage.py test --settings=manavex.test_settings   # 33 tests, no network
python -m pip install -r requirements-dev.txt && python -m playwright install chromium
python e2e/check.py http://127.0.0.1:8000/ e2e/shots     # browser check + screenshots
```

`e2e/check.py` flies the camera to every marker and screenshots it, explores
the studio (a monitor clicked in the room, a desk, the artefacts, the identity
wall) and returns to the page, asks the AI guide a question, checks the
mobile layout and submits an inquiry (to the database the server uses). It exits
non-zero on console errors or a failed flow.

## Where things live

| What | File |
| --- | --- |
| Every fact on the site: company, projects, team, services, FAQs | `studio/content.py` |
| Page structure + camera markers | `studio/templates/studio/landing.html` |
| 3D scene, camera, lights, picking | `studio/static/studio/js/scene.js` |
| Explore (panels, object list) | `studio/static/studio/js/explore.js` |
| Desk artefacts + identity wall (runtime 3D) | `studio/static/studio/js/artefacts.js` |
| Animated monitor content (also the no-3D previews) | `studio/static/studio/js/screens.js` |
| AI guide (Claude + local fallback) | `studio/assistant.py` |
| AI terminal UI | `studio/static/studio/js/chat.js` |
| Inquiry model / views | `studio/models.py`, `studio/views.py` |
| Studio 3D model source / Blender bake | `tools/studio-model/studioModel.js`, `tools/studio-model/blender/studio.py` |

### Changing content

Edit `studio/content.py`. Only documented facts belong there: no invented
metrics, clients or contributors. A project's `team` lists only people with a
documented contribution. A field you don't know stays empty, and the page hides
it. The AI guide reads the same file, so it stays in step automatically.

Contact channels (email, WhatsApp, LinkedIn) are environment settings, not
content (`MANAVEX_*` in `.env`). Each button appears only once its value is set.

### How the camera works

The page contains invisible markers: `<span class="cam" data-cam="screen:2">`.
When a marker crosses the middle of the viewport the camera reaches that pose;
between markers it interpolates. To change the journey, move or add markers in
the template. Poses are defined in `scene.js` (`poses`). `data-dim` darkens the
page toward the project while "inside" a monitor; `data-light` brightens the
room at the exit.

### Explore

Beside the scroll journey, **Explore the studio** (in the hero and the nav)
steps into the room. Scrolling stops and the camera flies instead (`focus()` in
`scene.js`: one eased move at a time, so rapid clicks just re-aim it).

- Click any monitor, desk, desk artefact, the identity wall, the project board,
  the AI terminal or the exit — or use the list on the right, which does the
  same by keyboard. Each opens a panel with a real action (the project's story
  on the page, its site, a member's card, the AI terminal, the inquiry form).
  Escape closes the panel, then leaves.
- Leaving returns to the page where it was left, or to the section an action
  names. Target ids (`screen:k`, `desk:k`, `art:k`, `identity`, `board`, `ai`,
  `exit`) are registered in `scene.js` and match the list buttons in the template.
- Panel text comes from `content.py` via `scene_data`. Phones, narrow windows,
  reduced motion and no-WebGL get the plain page, which already carries all of it.

### 3D model

`tools/studio-model/studioModel.js` builds the room from three.js primitives.
Every object is original; no existing model is used. Props modelled from photos
have their own source file next to it (`carModel.js`, `laptopModel.js`,
`peripheralsModel.js`, `iotModel.js`, `drinkModel.js`, `cradleModel.js`,
`motoModel.js`, `tankModel.js`) but are built into `studio.glb`, not exported separately.

**The project wall** follows the approved design (`Downloads/wall/4.png`),
fitted to this 15 × 4.2 m wall: the MANAVEX logo left of centre, six
service plaques around them, circuit runs into a 2 × 3 grid of framed monitors
on the right, dark steel panels and a warm cove light. One file,
`tools/studio-model/wall_layout.json`, places everything, and three stages read it:

- `studioModel.js` builds the monitor grid, frames and cove lines;
- `blender/studio.py` adds `wall_logo`: the site's own wordmark (`studio/_wordmark.html`),
  imported as SVG curves, extruded and bevelled in white and brand orange (not baked);
- `wall_art.py` draws everything printed on the wall (steel, joints, cove
  glow, the logo's halo, plaques in Montserrat SemiBold — SIL OFL, `tools/studio-model/fonts/` — and circuits) in headless Chromium →
  `studio/static/studio/img/wall-art.webp` (6144 px, shown unlit):
  `.venv\Scripts\python tools/studio-model/wall_art.py` (~15 s; no bake needed
  unless the layout moves monitors or the logo). The wall's copy lives there,
  as in the design, not in `content.py`. `scene.js` `SCREEN_SIZE.proj` must
  match the layout's screen size.

A few pieces are added at runtime instead, by `studio/static/studio/js/artefacts.js`:
the desk artefacts (Sumant's security core, Charith's neural-network sculpture,
Vignesh's modular agent robot) and the identity wall on the left wall (the
page's own wordmark SVG, extruded, beside the neon sign). They are original
three.js geometry, lit live like the helmet, and `scene.js` places them; the
side walls' panel seams are a shader detail in `scene.js`.

Some props are Blender builds that `blender/studio.py` imports (build inputs,
not served): Jaswant's desk (`tools/desk-model`), the helmet (`tools/helmet-model`),
the role props incl. Sumant's Wi-Fi testing kit (`tools/props-model/props.py`), and
Sumant's hoodie on his chair (`tools/hoodie-model`: `print.py` draws its print in
Chromium, then `blender -b -P hoodie.py -- build` builds `build/hoodie.glb`), and
Charith's headphones (`tools/headphones-model/headphones.glb`). The headphones are
the one third-party model in the studio, used at the owner's request under CC BY 4.0;
the footer credits them, as the license requires (see that folder's `CREDITS.md`).
Rebuild those first when you change them, then run the export below.

To rebuild:

```sh
set BLENDER=D:\blender.exe                     # Blender 5.2+; or have `blender` on PATH
node tools/studio-model/export.js               # ~4 min on a laptop GPU
node tools/studio-model/export.js --stills      # + Cycles renders, ~15 min more
```

Three stages, one command:

1. **three.js** builds the studio → `tools/studio-model/build/studio-raw.glb`.
2. **Blender** (`tools/studio-model/blender/studio.py`, headless) chamfers box
   edges, lights the room, and bakes its lighting with Cycles (ambient with
   occlusion, ceiling panels, screen glow, soft shadows) into one
   2048² lightmap, stored in UV0 of every lit mesh. It also saves
   `build/studio.blend`, the whole studio with lights, to open in Blender.
3. **gltf-transform** merges, quantises and meshopt-compresses it →
   `studio/static/studio/models/studio.glb` (~1.2 MB, ~440 KB gzipped) and
   `studio-light.webp` (the lightmap, ~250 KB). These two are the only model
   files the site loads.

`scene.js` multiplies the lightmap in (its strength travels in the `studio`
node's extras). The two wall spots, the warm fill, the desk light and the exit
light stay realtime and are left out of the bake. `--stills` also renders
`build/render-{hero,wall,team}.png`. Run `python tools/studio-model/capture_screens.py`
against the running site first, and the screens in the renders show the site's
real screen content.

Stage 1 and 3 run on the three.js / gltf-transform toolchain installed in
`D:\GLB`: `tools/studio-model/node_modules` is a directory junction to
`D:\GLB\node_modules`. On another machine, run
`npm i three@0.185 @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp`
in that folder instead. Node names are the contract with `scene.js` (screens,
desks, kiosk, door, `cradle_l` / `cradle_r` which it swings), so keep them when
editing. Blender's generated names (`Mesh_12`) are blanked on export so
unnamed meshes still merge.

## AI guide

`POST /ask/` answers questions about MANAVEX from `content.py` only.

- With `ANTHROPIC_API_KEY` set, it calls Claude (`AI_MODEL`, default
  `claude-opus-5-5`) through the official `anthropic` SDK. The whole knowledge
  base goes in a prompt-cached system prompt, at low effort for fast answers.
  Server-side refusal fallbacks are on.
- Without a key, when the API fails, or when the model declines, a local router
  answers from the same facts. Anything it can't match gets: "I don't have
  enough information… contact the team".
- Throttled to 15 questions per 10 minutes per IP. History sent by the browser
  is validated server-side.

## Deploy

```sh
docker build -t manavex .
docker run -p 8000:8000 --env-file .env manavex
```

Production `.env`: `DEBUG=False`, a real `SECRET_KEY`, `ALLOWED_HOSTS`,
`CSRF_TRUSTED_ORIGINS`, `SITE_URL` (enables Open Graph tags), and
`SECURE_SSL=True` behind HTTPS. For anything beyond one container, set
`DATABASE_URL` to PostgreSQL: the default SQLite file lives inside the
container and is lost when the container is replaced. Static files are served by WhiteNoise with hashed filenames.

Inquiries are always saved (see `/admin/` → Studio → Inquiries); when
`MANAVEX_CONTACT_EMAIL` and `EMAIL_HOST` are set, each one is also emailed to
the team.

## Before launch — content still needed

- Company email, WhatsApp and LinkedIn (`.env`), and the production domain (`SITE_URL`).
- Team photos (desk tablets show monograms until then).
- Links for SEED, TheDotProject and Aqua Nest, if public. Their buttons ask the AI guide meanwhile.
- Contributors per project beyond Ranjith, if the team wants them listed.
