# Third-party notices

Parts of this repository follow other projects' source code, or take facts from it. The notices below
go with them, including in the built plugin.

## 2ship2harkinian/2ship2harkinian

2 Ship 2 Harkinian, <https://github.com/2ship2harkinian/2ship2harkinian>, by its contributors,
dedicated to the public domain under CC0 1.0 Universal
(<https://creativecommons.org/publicdomain/zero/1.0/>). No notice is required; this one records where
facts about Majora's Mask come from (release 4.0.2, and commit 99a989d for `holes.ts`). Only facts are
taken, no code:

- `plugin/2ship2harkinian/bottles.ts`, `fairies.ts`, `heart-containers.ts`, `hearts.ts`, `keys.ts`,
  `sizes.ts` and `skulltulas.ts`: who or what gives each thing, and the flag kept for it.
- `plugin/2ship2harkinian/achievements.ts` and `achievements-notebook.ts`: the Bombers' Notebook's marks, when the Bombers hand
  it over, and what the Song of Time keeps and counts.
- `plugin/2ship2harkinian/enemy-health.ts` and `offsets.ts`: struct offsets and where each enemy's
  health is set.
- `plugin/2ship2harkinian/foes.ts` and `foe-evidence.ts` (a test's): what each enemy's damage table,
  colliders and code say hurts it.
- `plugin/2ship2harkinian/tools/cartridge-icons.ts`: reads its layout files, which the player's PC
  downloads.
- `plugin/zelda/tools/map/enemy-gone.ts`, `holes.ts` and `mm-collectibles.ts`: what each actor's
  parameters mean.

## RetroAchievements: titles and descriptions

https://retroachievements.org (its terms, "Achievement Data": "Achievement titles, descriptions, and related metadata may be
referenced or reused by third parties"; read 2026-12-31):

- `plugin/2ship2harkinian/achievements.ts`: the titles and descriptions of Majora's Mask's list, word for word, which are
  marked easy to miss, and its order, as taken on 2026-12-31. How each is followed is this repo's own: the logic that decides
  an achievement and the notes about the game's memory weren't opened, and none of it is here.

## python-pillow/Pillow

Pillow, <https://github.com/python-pillow/Pillow>. The local asset extractor draws textures
pixel for pixel as the Python renderer did with Pillow, so these routines follow Pillow's C code:

- `plugin/zelda/tools/resample.ts`: the convolution resize (`libImaging/Resample.c`).
- `tools/wasm/pack-texture.as`: the same resize and its alpha steps (`libImaging/Convert.c`), for texture
  packs, built into the plugin's `pack-texture.wasm`.
- `plugin/zelda/tools/icons.ts`: the NEAREST resize's source-pixel walk (`ImagingScaleAffine`,
  `libImaging/Geometry.c`).

```text
The Python Imaging Library (PIL) is

    Copyright © 1997-2011 by Secret Labs AB
    Copyright © 1995-2011 by Fredrik Lundh and contributors

Pillow is the friendly PIL fork. It is

    Copyright © 2010 by Jeffrey 'Alex' Clark and contributors

Like PIL, Pillow is licensed under the open source MIT-CMU License:

By obtaining, using, and/or copying this software and/or its associated
documentation, you agree that you have read, understood, and will comply
with the following terms and conditions:

Permission to use, copy, modify and distribute this software and its
documentation for any purpose and without fee is hereby granted,
provided that the above copyright notice appears in all copies, and that
both that copyright notice and this permission notice appear in supporting
documentation, and that the name of Secret Labs AB or the author not be
used in advertising or publicity pertaining to distribution of the software
without specific, written prior permission.

SECRET LABS AB AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS
SOFTWARE, INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS.
IN NO EVENT SHALL SECRET LABS AB OR THE AUTHOR BE LIABLE FOR ANY SPECIAL,
INDIRECT OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM
LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE
OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR
PERFORMANCE OF THIS SOFTWARE.
```
