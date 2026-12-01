# Dreary IELTS

A static IELTS self-study and small-group tutoring platform. The current MVP focuses on short, repeatable listening practice.

## Phase 1

- A public landing page with the Phase 2 roadmap.
- A song-style listening workspace with full and warm-up versions, lyric gaps, answer checking, search, and random exercise selection.
- Simplified Chinese, Traditional Chinese, and English interface translations.
- Browser-local preferences and answers. No accounts, backend, database, or build step.
- Responsive static files suitable for direct Nginx hosting.

The exercise library currently contains original demonstration lyrics and no audio files. Add audio that you have permission to use under `assets/audio/`, then set the matching audio path in that song's JSON file under `data/listening/`. The player will enable itself when a path is present.

## Preview locally

Serve the repository root with any static file server and open its / page. For example, from the repository root:

    py -m http.server 8000

Then open http://localhost:8000/. The pages fetch JSON dictionaries and exercise data, so opening the HTML files directly with file:// is not supported.

## Content format

`data/listening.json` is the catalog of song JSON paths. Each file in `data/listening/` contains one exercise with an id, index, title, and separate full and prep versions. Each version can point to a separate audio file and contains lyric lines with `{{answer}}` gaps. To add a song, create one JSON file and add its root-relative path to the catalog. Use lowercase kebab-case names for audio files:

    assets/audio/001-first-quiet-hour-full.mp3
    assets/audio/001-first-quiet-hour-prep.mp3

## Main files

- index.html — landing page and roadmap
- listening/index.html — listening practice workspace
- assets/css/ — shared, home, and listening styles
- assets/js/ — language loader and page behavior
- locales/ — UI text for zh-CN, zh-TW, and en
- data/listening.json — catalog of song JSON files
- data/listening/*.json — one complete exercise per file
