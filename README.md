# Selah (`סֶלָה`)

A calm, anti-doomscroll mobile app (React Native + Expo) pairing **classical sacred fine art**, **interactive Scripture visualizations**, and the complete offline **King James Version (KJV)** with real cross-references and Hebrew/Greek word studies.

> **Android APK**: Grab the standalone release APK from [GitHub Releases](https://github.com/timjonez/selah/releases/latest).

## Screenshots

<table>
  <tr>
    <td align="center">
      <img src="docs/screenshots/01-art-plate.png" alt="Sacred Art Plate — Gustave Doré, The Creation of Light" width="240" /><br />
      <sub><strong>Sacred Art Plate</strong><br />40 bundled masterpieces + Met Open Access</sub>
    </td>
    <td align="center">
      <img src="docs/screenshots/02-constellation.png" alt="Multi-Layer Branching Cross-Reference Constellation" width="240" /><br />
      <sub><strong>Branching Constellation</strong><br />Layer-2 bloom + unlimited TSK diving</sub>
    </td>
    <td align="center">
      <img src="docs/screenshots/03-word-spotlight.png" alt="Hebrew Word Spotlight — Selah (H5542)" width="240" /><br />
      <sub><strong>Hebrew &amp; Greek Spotlight</strong><br />66-book sparkline + BDB/Thayer lexicon</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="docs/screenshots/04-poetic-structure.png" alt="Chiastic Architecture — Psalm 23" width="240" /><br />
      <sub><strong>Poetic &amp; Chiastic Structure</strong><br />Interactive symmetry arcs &amp; center pivot</sub>
    </td>
    <td align="center">
      <img src="docs/screenshots/05-word-study.png" alt="Go Deeper — Interlinear Hebrew Word Study" width="240" /><br />
      <sub><strong>Go Deeper Word Study</strong><br />Offline KJV chapters, xrefs &amp; Strong's</sub>
    </td>
    <td align="center">
      <img src="docs/screenshots/06-poster-studio.png" alt="Poster Studio — Export Museum Plate" width="240" /><br />
      <sub><strong>Poster Studio</strong><br />Obsidian &amp; Parchment PNG export</sub>
    </td>
  </tr>
</table>

## Features

- **512+ Bundled Offline Cards + Endless Stream**
  - Curated vertical snap feed interleaving **40 Sacred Art Plates**, **240 Cross-Reference Constellations**, **200 Hebrew/Greek Word Spotlights**, **18 Poetic & Chiastic Structures**, and **14 Canonical Timelines** — plus endless procedural constellations mined from all **30,972 TSK-connected verses** and live **Met Museum Open Access** expansion as you scroll.
- **40 Bundled Classical Sacred Masterpieces + Met Museum Discovery**
  - Includes public-domain paintings, wood engravings, and illuminated manuscripts (Michelangelo, Rembrandt, Gustave Doré, Caravaggio, Raphael, Botticelli, Dürer, Vermeer, Fra Angelico, William Blake, James Tissot, El Greco, Rubens, van Gogh, Friedrich, Book of Kells, Lindisfarne Gospels, Limbourg Brothers) bundled offline in `assets/art/`.
  - Expand anytime (or automatically near the end of the feed) with live public-domain works from **The Metropolitan Museum of Art Open Access API** cached via `expo-image`.
- **Interactive Scripture Visualizations (Powered by Full-Bible Offline Data)**
  - **Multi-Layer Branching Cross-Reference Constellations**: 240 constellations backed by the full 31,102-verse **Treasury of Scripture Knowledge** graph ([xrefGraph.json](src/data/xrefGraph.json)). Tap any Layer-1 star to bloom **Layer-2 sub-branches** right on the chart, then tap **Branch** to re-center and dive across **unlimited layers** with a clickable breadcrumb trail back to root.
  - **Hebrew & Greek Word Spotlights**: 200 original-language cards with monumental Unicode script, real 66-book frequency sparklines, highlighted anchor verses, and **Strong's / BDB / Thayer** lexicon entries.
  - **Poetic & Chiastic Architectures**: 18 interactive mirrored diagrams (Psalm 1, 19, 23, 91, 103, 121, 139, Genesis 1, Isaiah 6 & 40, Beatitudes, Lord's Prayer, John 1, Romans 8, 1 Cor 13, Philippians 2, Canon Bookends) with glowing symmetry arcs.
  - **Canonical Threads & Timelines**: 14 interactive golden-thread journeys tracing motifs across biblical eras.
- **Go Deeper Reader**: Full 66-book offline KJV chapter reader (all 31,102 verses), real TSK cross-references on **every connected verse in the Bible** with one-tap *"Open Constellation"*, and word-by-word Hebrew/Greek interlinear study.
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

## Building a Standalone Android APK

With JDK 17 (`~/.local/jdks/jdk-17`) and Android SDK (`~/Android/Sdk`) installed:

```bash
cd /home/tim/Projects/selah
npx expo prebuild --platform android
cd android
JAVA_HOME=$HOME/.local/jdks/jdk-17 ANDROID_HOME=$HOME/Android/Sdk \
  ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a
```

The installable release APK is written to `android/app/build/outputs/apk/release/app-release.apk`.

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
