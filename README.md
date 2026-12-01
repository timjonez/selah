# Selah (`סֶלָה`)

A calm, anti-doomscroll mobile app (React Native + Expo) pairing **classical sacred fine art**, **interactive Scripture visualizations**, and the complete offline **King James Version (KJV)** with real cross-references and Hebrew/Greek word studies.

## Features

- **Full-Screen Vertical Snap Feed with Gentle Stopping Points**
  - Curated 6-card mini-arcs mixing **Sacred Art Plates**, **Cross-Reference Constellations**, **Hebrew/Greek Word Spotlights**, **Poetic & Chiastic Structures**, and **Canonical Timelines**.
  - Every arc lands on a **Selah Pause Card** with a toggleable breathing guide and an honest *"Rest for now"* stillness screen instead of endless algorithmic capture.
- **22 Bundled Classical Sacred Masterpieces + Met Museum Discovery**
  - Includes public-domain paintings, wood engravings, and illuminated manuscripts (Rembrandt, Gustave Doré, Caravaggio, Vermeer, Fra Angelico, William Blake, James Tissot, El Greco, Rubens, Book of Kells, Lindisfarne Gospels) bundled offline in `assets/art/`.
  - Expand anytime with live public-domain works from **The Metropolitan Museum of Art Open Access API** cached via `expo-image`.
- **Interactive Scripture Visualizations (Powered by Real Offline Data)**
  - **Cross-Reference Constellations**: 18 interactive star-maps & 66-book canonical arc ribbons built from **Treasury of Scripture Knowledge** cross-references. Tap any glowing star to inspect the connected KJV verse and jump to its chapter.
  - **Hebrew & Greek Word Spotlights**: 18 deep-dive cards with monumental Unicode script, real 66-book frequency sparklines, highlighted anchor verses, and **Strong's / BDB / Thayer** lexicon entries.
  - **Poetic & Chiastic Architectures**: Interactive mirrored diagrams (Psalm 23, Genesis 1, John 1, Philippians 2, Psalm 121, Beatitudes, etc.) with glowing symmetry arcs.
  - **Canonical Threads & Timelines**: Step through biblical motifs across eras along an interactive golden thread.
- **Go Deeper Reader**: Full 66-book offline KJV chapter reader (all 31,102 verses), TSK cross-reference jumper, and word-by-word Hebrew/Greek interlinear study.
- **Mood & Theme Tuner**: Steer the feed by *Curated Mix*, *Wonder*, *Peace*, *Lament*, *Wisdom*, *Parables*, *Creation*, or *Prophetic Imagery*.
- **Saved Gallery & Poster Studio**: Bookmark cards to your print room and export clean **Obsidian Gallery** or **Illuminated Parchment** posters to Photos / Share Sheet (or PNG download on Web).
- **Optional Ambient Soundscape (Muted by Default)**: Three seamless offline soundscapes (*Cathedral Drone*, *Still Waters*, *Harp Stillness*).

## Running Selah

```bash
cd /home/tim/Projects/selah
npm start
```

- **Phone (iOS or Android)**: Scan the QR code with **Expo Go**.
- **Web Preview**: `npm run web`

## Regenerating Offline Datasets & Assets

```bash
# Re-extract KJV, TSK cross-references, and Strong's/BDB/Thayer from ../bible-app/data/bible-app.sqlite.gz
python3 scripts/extract_bible_data.py

# Re-synthesize seamless looping ambient WAV soundscapes
python3 scripts/generate_ambient_audio.py

# Re-fetch public-domain sacred art plates from Wikimedia Commons
python3 scripts/fetch_sacred_art.py
```

## Sources & Attribution

- **King James Version (1769)** & **Treasury of Scripture Knowledge** & **Strong's Concordance (1890)**: Public Domain.
- **Brown-Driver-Briggs Hebrew Lexicon**: Public-domain 1906 text; structured Strong's markup via the [Open Scriptures Hebrew Bible Project](https://github.com/openscriptures/HebrewLexicon) (**CC BY 4.0**).
- **Thayer's Greek-English Lexicon**: Public-domain 1889 text via CC0 dataset.
- **Classical Artworks**: Public Domain (PD-Old via Wikimedia Commons; live discovery via The Metropolitan Museum of Art Open Access, **CC0**).
