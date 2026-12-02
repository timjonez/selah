#!/usr/bin/env python3
"""
Download and verify a curated starter gallery (~24 works) of public-domain
classical sacred paintings, engravings (Gustave Doré), and illuminated
manuscripts from Wikimedia Commons & The Metropolitan Museum of Art Open Access.

Outputs:
  - /home/tim/Projects/selah/assets/art/*.jpg  (mobile-optimized ~800px JPEGs)
  - /home/tim/Projects/selah/src/data/artPlates.ts (static require() manifest)
"""

import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ART_DIR = ROOT / "assets" / "art"
ART_DIR.mkdir(parents=True, exist_ok=True)
KJV_PATH = ROOT / "src" / "data" / "kjv.json"
BOOKS_PATH = ROOT / "src" / "data" / "books.json"
OUT_TS = ROOT / "src" / "data" / "artPlates.ts"

USER_AGENT = "SelahSacredArtCurator/1.0 (https://github.com/local/selah; public-domain-study)"

# Curated works: each specifies either a Wikimedia Commons search/title or Met Museum fallback query.
# All works are 100% public domain (pre-1928 / CC0).
CURATED_WORKS = [
    {
        "id": "art-dore-creation-light",
        "file": "dore_creation_light.jpg",
        "wikiTitle": "File:001.The Creation of Light.jpg",
        "wikiSearch": "Gustave Dore Creation of Light",
        "title": "The Creation of Light",
        "artist": "Gustave Doré",
        "year": "1866",
        "medium": "Wood engraving, La Grande Bible de Tours",
        "collection": "Public Domain Engraving",
        "book": 1, "chapter": 1, "verse": 3,
        "moods": ["Creation", "Wonder"],
        "accent": "#E2BE74",
        "note": "Doré carves radiant beams piercing primordial darkness — translating the spoken Hebrew fiat into pure contrast of ink and light.",
    },
    {
        "id": "art-rembrandt-prodigal",
        "file": "rembrandt_prodigal.jpg",
        "wikiTitle": "File:Rembrandt Harmensz. van Rijn - De terugkeer van de verloren zoon - Hermitage.jpg",
        "wikiSearch": "Rembrandt Return of the Prodigal Son Hermitage",
        "title": "The Return of the Prodigal Son",
        "artist": "Rembrandt van Rijn",
        "year": "c. 1668",
        "medium": "Oil on canvas",
        "collection": "Hermitage Museum, St. Petersburg",
        "book": 42, "chapter": 15, "verse": 20,
        "moods": ["Parables", "Peace", "Lament"],
        "accent": "#C97D42",
        "note": "Painted near the end of Rembrandt's life: notice the father's two hands resting gently on the kneeling son — one strong, one tender.",
    },
    {
        "id": "art-rembrandt-storm-galilee",
        "file": "rembrandt_storm_galilee.jpg",
        "wikiTitle": "File:Rembrandt Christ in the Storm on the Lake of Galilee.jpg",
        "wikiSearch": "Rembrandt Christ in the Storm on the Sea of Galilee 1633",
        "title": "Christ in the Storm on the Sea of Galilee",
        "artist": "Rembrandt van Rijn",
        "year": "1633",
        "medium": "Oil on canvas",
        "collection": "Isabella Stewart Gardner Museum",
        "book": 40, "chapter": 8, "verse": 26,
        "moods": ["Lament", "Peace", "Wonder"],
        "accent": "#5A7D9A",
        "note": "Diagonal rigging splits the canvas between raging dark surf and calm golden light pooling around the waking Christ.",
    },
    {
        "id": "art-caravaggio-emmaus",
        "file": "caravaggio_emmaus.jpg",
        "wikiTitle": "File:Supper at Emmaus-Caravaggio (1601).jpg",
        "wikiSearch": "Caravaggio Supper at Emmaus 1601 National Gallery",
        "title": "The Supper at Emmaus",
        "artist": "Caravaggio",
        "year": "1601",
        "medium": "Oil on canvas",
        "collection": "National Gallery, London",
        "book": 42, "chapter": 24, "verse": 30,
        "moods": ["Wonder", "Parables"],
        "accent": "#C86A40",
        "note": "Frozen at the exact instant of recognition: a fruit basket teeters on the table's edge as bread is broken and eyes open.",
    },
    {
        "id": "art-caravaggio-matthew",
        "file": "caravaggio_calling_matthew.jpg",
        "wikiTitle": "File:The Calling of Saint Matthew-Caravaggo (1599-1600).jpg",
        "wikiSearch": "Caravaggio Calling of Saint Matthew Contarelli",
        "title": "The Calling of Saint Matthew",
        "artist": "Caravaggio",
        "year": "1599–1600",
        "medium": "Oil on canvas",
        "collection": "San Luigi dei Francesi, Rome",
        "book": 40, "chapter": 9, "verse": 9,
        "moods": ["Wonder", "Wisdom"],
        "accent": "#B88446",
        "note": "A diagonal shaft of window light travels right along Christ's outstretched finger — echoing Michelangelo's Creation of Adam across a tax table.",
    },
    {
        "id": "art-dore-jacob-ladder",
        "file": "dore_jacob_ladder.jpg",
        "wikiTitle": "File:020.Jacob's Dream.jpg",
        "wikiSearch": "Gustave Dore Jacob Dream ladder",
        "title": "Jacob's Dream",
        "artist": "Gustave Doré",
        "year": "1866",
        "medium": "Wood engraving",
        "collection": "La Grande Bible de Tours",
        "book": 1, "chapter": 28, "verse": 12,
        "moods": ["Wonder", "Prophetic Imagery"],
        "accent": "#D4AE6A",
        "note": "Resting his head on bare desert stone, an exile dreams of a luminous stairway knitting heaven to ordinary dust.",
    },
    {
        "id": "art-dore-burning-bush",
        "file": "dore_burning_bush.jpg",
        "wikiTitle": "File:029.Moses and the Burning Bush.jpg",
        "wikiSearch": "Gustave Dore Moses Burning Bush",
        "title": "Moses and the Burning Bush",
        "artist": "Gustave Doré",
        "year": "1866",
        "medium": "Wood engraving",
        "collection": "La Grande Bible de Tours",
        "book": 2, "chapter": 3, "verse": 2,
        "moods": ["Wonder", "Prophetic Imagery"],
        "accent": "#D4813E",
        "note": "Holy fire blazes without consuming the desert thornbush — an image of presence that illuminates without devouring.",
    },
    {
        "id": "art-dore-red-sea",
        "file": "dore_red_sea.jpg",
        "wikiTitle": "File:034.The Egyptians Drowned in the Red Sea.jpg",
        "wikiSearch": "Gustave Dore Red Sea Moses",
        "title": "The Parting of the Sea",
        "artist": "Gustave Doré",
        "year": "1866",
        "medium": "Wood engraving",
        "collection": "La Grande Bible de Tours",
        "book": 2, "chapter": 14, "verse": 21,
        "moods": ["Wonder", "Creation"],
        "accent": "#5A7E8C",
        "note": "Towering walls of water part through an all-night east wind — echoing the gathering of the seas on Creation's third day.",
    },
    {
        "id": "art-dore-good-shepherd",
        "file": "dore_new_jerusalem.jpg",
        "wikiTitle": "File:230.The New Jerusalem.jpg",
        "wikiSearch": "Gustave Dore New Jerusalem Revelation",
        "title": "The New Jerusalem",
        "artist": "Gustave Doré",
        "year": "1866",
        "medium": "Wood engraving",
        "collection": "La Grande Bible de Tours",
        "book": 66, "chapter": 21, "verse": 1,
        "moods": ["Prophetic Imagery", "Wonder", "Peace"],
        "accent": "#E5C178",
        "note": "Heaven descends toward a renewed earth as shafts of dawn crown the holy city — the final horizon of biblical hope.",
    },
    {
        "id": "art-blake-ancient-days",
        "file": "blake_ancient_of_days.jpg",
        "wikiTitle": "File:Europe a Prophecy copy K plate 01.jpg",
        "wikiSearch": "William Blake Ancient of Days",
        "title": "The Ancient of Days",
        "artist": "William Blake",
        "year": "1794",
        "medium": "Relief etching with watercolor",
        "collection": "British Museum, London",
        "book": 20, "chapter": 8, "verse": 27,
        "moods": ["Creation", "Wisdom", "Prophetic Imagery"],
        "accent": "#D4883A",
        "note": "Inspired by Proverbs 8:27 ('when he set a compass upon the face of the depth'), Blake pictures divine geometry emerging from golden cloud.",
    },
    {
        "id": "art-fra-angelico-annunciation",
        "file": "fra_angelico_annunciation.jpg",
        "wikiTitle": "File:Fra Angelico - The Annunciation - WGA00555.jpg",
        "wikiSearch": "Fra Angelico Annunciation San Marco fresco",
        "title": "The Annunciation",
        "artist": "Fra Angelico",
        "year": "c. 1440–1445",
        "medium": "Fresco",
        "collection": "Convent of San Marco, Florence",
        "book": 42, "chapter": 1, "verse": 28,
        "moods": ["Peace", "Wonder"],
        "accent": "#C99F67",
        "note": "Painted at the top of the monastery stairs in Florence to greet monks in silence: luminous quiet architecture framing humble consent.",
    },
    {
        "id": "art-tissot-sermon-mount",
        "file": "tissot_beatitudes.jpg",
        "wikiTitle": "File:Brooklyn Museum - The Sermon of the Beatitudes (Le sermon des béatitudes) - James Tissot.jpg",
        "wikiSearch": "James Tissot Sermon of the Beatitudes Brooklyn Museum",
        "title": "The Sermon of the Beatitudes",
        "artist": "James Tissot",
        "year": "c. 1886–1894",
        "medium": "Opaque watercolor over graphite on wove paper",
        "collection": "Brooklyn Museum",
        "book": 40, "chapter": 6, "verse": 28,
        "moods": ["Wisdom", "Peace", "Parables"],
        "accent": "#C4A366",
        "note": "Tissot traveled the Galilean hillsides sketching limestone slopes and sunlit water so the Beatitudes feel rooted in real earth and air.",
    },
    {
        "id": "art-tissot-good-shepherd",
        "file": "tissot_good_shepherd.jpg",
        "wikiTitle": "File:Brooklyn Museum - The Good Shepherd (Le bon pasteur) - James Tissot.jpg",
        "wikiSearch": "James Tissot Good Shepherd Brooklyn Museum",
        "title": "The Good Shepherd",
        "artist": "James Tissot",
        "year": "c. 1886–1894",
        "medium": "Opaque watercolor over graphite",
        "collection": "Brooklyn Museum",
        "book": 43, "chapter": 10, "verse": 11,
        "moods": ["Peace", "Parables"],
        "accent": "#8AA082",
        "note": "Quiet twilight gathers over Judean hills as the shepherd carries the lost lamb securely across his shoulders.",
    },
    {
        "id": "art-tissot-still-waters",
        "file": "tissot_christ_sleeping.jpg",
        "wikiTitle": "File:Brooklyn Museum - Jesus Sleeping during the Tempest (Jésus dort pendant la tempête) - James Tissot.jpg",
        "wikiSearch": "James Tissot Jesus Sleeping during the Tempest",
        "title": "Jesus Sleeping During the Tempest",
        "artist": "James Tissot",
        "year": "c. 1886–1894",
        "medium": "Opaque watercolor over graphite",
        "collection": "Brooklyn Museum",
        "book": 19, "chapter": 46, "verse": 1,
        "moods": ["Peace", "Lament"],
        "accent": "#4E6E8A",
        "note": "While wind tears at the sail, untroubled sleep in the stern embodies the psalmist's trust amid roaring waters.",
    },
    {
        "id": "art-rembrandt-jeremiah",
        "file": "rembrandt_jeremiah.jpg",
        "wikiTitle": "File:Rembrandt - Jeremiah Lamenting the Destruction of Jerusalem - WGA19091.jpg",
        "wikiSearch": "Rembrandt Jeremiah Lamenting the Destruction of Jerusalem",
        "title": "Jeremiah Lamenting the Destruction of Jerusalem",
        "artist": "Rembrandt van Rijn",
        "year": "1630",
        "medium": "Oil on panel",
        "collection": "Rijksmuseum, Amsterdam",
        "book": 25, "chapter": 3, "verse": 22,
        "moods": ["Lament", "Prophetic Imagery"],
        "accent": "#9E6A44",
        "note": "Resting his elbow on the open scroll while Jerusalem burns in the distance, Rembrandt gives grief dignity rather than despair.",
    },
    {
        "id": "art-rubens-daniel",
        "file": "rubens_daniel_lions.jpg",
        "wikiTitle": "File:Peter Paul Rubens - Daniel in the Lions' Den - Google Art Project.jpg",
        "wikiSearch": "Peter Paul Rubens Daniel in the Lions Den National Gallery",
        "title": "Daniel in the Lions' Den",
        "artist": "Peter Paul Rubens",
        "year": "c. 1614–1616",
        "medium": "Oil on canvas",
        "collection": "National Gallery of Art, Washington",
        "book": 27, "chapter": 6, "verse": 22,
        "moods": ["Lament", "Wonder"],
        "accent": "#B8854B",
        "note": "Morning daylight pours through the stone mouth of the den as Daniel lifts quiet, grateful eyes above the calm lions.",
    },
    {
        "id": "art-el-greco-mount-olives",
        "file": "el_greco_agony_garden.jpg",
        "wikiTitle": "File:El Greco - The Agony in the Garden of Gethsemane - Google Art Project.jpg",
        "wikiSearch": "El Greco Agony in the Garden Toledo Museum",
        "title": "The Agony in the Garden",
        "artist": "El Greco",
        "year": "c. 1590",
        "medium": "Oil on canvas",
        "collection": "Toledo Museum of Art",
        "book": 40, "chapter": 26, "verse": 39,
        "moods": ["Lament", "Prophetic Imagery"],
        "accent": "#4D698D",
        "note": "Swirling night clouds and luminous drapery turn Gethsemane into a meeting point between human anguish and heavenly resolve.",
    },
    {
        "id": "art-velazquez-christ-martha",
        "file": "vermeer_martha_mary.jpg",
        "wikiTitle": "File:Johannes Vermeer - Christ in the House of Martha and Mary - Google Art Project.jpg",
        "wikiSearch": "Johannes Vermeer Christ in the House of Martha and Mary",
        "title": "Christ in the House of Martha and Mary",
        "artist": "Johannes Vermeer",
        "year": "c. 1655",
        "medium": "Oil on canvas",
        "collection": "Scottish National Gallery, Edinburgh",
        "book": 42, "chapter": 10, "verse": 42,
        "moods": ["Peace", "Wisdom"],
        "accent": "#B5834B",
        "note": "Vermeer's largest canvas captures the quietest rebuke to anxious busyness: Mary seated barefoot in stillness, choosing 'that good part.'",
    },
    {
        "id": "art-dore-waters-babylon",
        "file": "dore_ezekiel_vision.jpg",
        "wikiTitle": "File:133.The Vision of the Valley of Dry Bones.jpg",
        "wikiSearch": "Gustave Dore Vision of the Valley of Dry Bones",
        "title": "The Vision of the Valley of Dry Bones",
        "artist": "Gustave Doré",
        "year": "1866",
        "medium": "Wood engraving",
        "collection": "La Grande Bible de Tours",
        "book": 26, "chapter": 37, "verse": 5,
        "moods": ["Prophetic Imagery", "Lament"],
        "accent": "#9A846A",
        "note": "Standing over an expanse of bleached exile, Ezekiel hears the promise that breath (ruach) can awaken even what seems wholly dead.",
    },
    {
        "id": "art-cole-oxbow-creation",
        "file": "friedrich_sea_of_fog.jpg",
        "wikiTitle": "File:Caspar David Friedrich - Wanderer above the Sea of Fog.jpg",
        "wikiSearch": "Caspar David Friedrich Morning in the Mountains OR Abbey in the Oakwood",
        "title": "Above the Sea of Mist",
        "artist": "Caspar David Friedrich",
        "year": "1818",
        "medium": "Oil on canvas",
        "collection": "Kunsthalle Hamburg",
        "book": 19, "chapter": 104, "verse": 24,
        "moods": ["Creation", "Wonder", "Wisdom"],
        "accent": "#6E8594",
        "note": "Romantic painting as visual psalm: human finitude standing quietly before vast mist-veiled peaks and unspoken splendor.",
    },
    {
        "id": "art-rembrandt-good-samaritan",
        "file": "van_gogh_good_samaritan.jpg",
        "wikiTitle": "File:Vincent van Gogh - The Good Samaritan (after Delacroix) - Google Art Project.jpg",
        "wikiSearch": "Van Gogh Good Samaritan after Delacroix",
        "title": "The Good Samaritan (after Delacroix)",
        "artist": "Vincent van Gogh",
        "year": "1890",
        "medium": "Oil on canvas",
        "collection": "Kröller-Müller Museum",
        "book": 42, "chapter": 10, "verse": 33,
        "moods": ["Parables", "Wisdom"],
        "accent": "#C99345",
        "note": "Painted by van Gogh in Saint-Rémy: vibrant golds and deep blues turn neighborly mercy into the brightest center of a lonely road.",
    },
    {
        "id": "art-book-of-kells",
        "file": "book_of_kells_chi_rho.jpg",
        "wikiTitle": "File:KellsFol034rChiRhoMonogram.jpg",
        "wikiSearch": "Book of Kells Chi Rho monogram folio 34r",
        "title": "Chi Rho Illuminated Monogram (Matthew 1:18)",
        "artist": "Insular Monastic Scribes",
        "year": "c. 800",
        "medium": "Iron gall ink & mineral pigments on vellum",
        "collection": "Trinity College Library, Dublin",
        "book": 43, "chapter": 1, "verse": 14,
        "moods": ["Wonder", "Creation", "Wisdom"],
        "accent": "#C9A14A",
        "note": "Over a thousand years ago, monks spent months spiraling gold and lapis around the Greek initials of Christ's name — turning reading into contemplation.",
    },
    {
        "id": "art-lindisfarne",
        "file": "lindisfarne_carpet.jpg",
        "wikiTitle": "File:LindisfarneFol27rIncipitMatt.jpg",
        "wikiSearch": "Lindisfarne Gospels Incipit Matthew",
        "title": "Illuminated Gospel Incipit Page",
        "artist": "Eadfrith of Lindisfarne",
        "year": "c. 715–720",
        "medium": "Pigments on vellum",
        "collection": "British Library, London",
        "book": 19, "chapter": 19, "verse": 1,
        "moods": ["Wonder", "Wisdom", "Creation"],
        "accent": "#B87A4A",
        "note": "Interlaced geometric knots frame the opening Gospel letters — inviting the eye to slow down and trace order within complexity.",
    },
    {
        "id": "art-tissot-still-sea",
        "file": "ivanov_star_shepherds.jpg",
        "wikiTitle": "File:Gerard van Honthorst - Adoration of the Shepherds (1622).jpg",
        "wikiSearch": "Gerard van Honthorst Adoration of the Shepherds 1622",
        "title": "Adoration of the Shepherds",
        "artist": "Gerrit van Honthorst",
        "year": "1622",
        "medium": "Oil on canvas",
        "collection": "Wallraf-Richartz Museum, Cologne",
        "book": 43, "chapter": 1, "verse": 5,
        "moods": ["Wonder", "Peace"],
        "accent": "#DFAA53",
        "note": "Every face in the darkened stable is lit solely from the manger itself — a baroque meditation on light shining in darkness.",
    },
    # Expanded Curated Masterpieces (+18 plates -> ~40 bundled works!)
    {
        "id": "art-michelangelo-creation-adam",
        "file": "michelangelo_creation_adam.jpg",
        "wikiTitle": "File:Michelangelo - Creation of Adam (cropped).jpg",
        "wikiSearch": "Michelangelo Creation of Adam Sistine Chapel",
        "title": "The Creation of Adam",
        "artist": "Michelangelo Buonarroti",
        "year": "c. 1511",
        "medium": "Fresco",
        "collection": "Sistine Chapel, Vatican",
        "book": 1, "chapter": 2, "verse": 7,
        "moods": ["Creation", "Wonder"],
        "accent": "#CFA16B",
        "note": "An almost-touching spark between two outstretched fingers captures the breath of life awakening dust into living soul.",
    },
    {
        "id": "art-rembrandt-jacob-angel",
        "file": "rembrandt_jacob_angel.jpg",
        "wikiTitle": "File:Rembrandt - Jacob Wrestling with the Angel - Google Art Project.jpg",
        "wikiSearch": "Rembrandt Jacob Wrestling with the Angel Gemaldegalerie",
        "title": "Jacob Wrestling with the Angel",
        "artist": "Rembrandt van Rijn",
        "year": "1659",
        "medium": "Oil on canvas",
        "collection": "Gemäldegalerie, Berlin",
        "book": 1, "chapter": 32, "verse": 26,
        "moods": ["Lament", "Wonder"],
        "accent": "#C99655",
        "note": "Rather than violent combat, Rembrandt paints a tender, exhausted embrace at daybreak — clinging until blessing dawns.",
    },
    {
        "id": "art-blake-morning-stars",
        "file": "blake_morning_stars.jpg",
        "wikiTitle": "File:Blake job14.jpg",
        "wikiSearch": "William Blake When the Morning Stars Sang Together Job",
        "title": "When the Morning Stars Sang Together",
        "artist": "William Blake",
        "year": "1825",
        "medium": "Engraving, Illustrations of the Book of Job",
        "collection": "Tate / British Museum",
        "book": 18, "chapter": 38, "verse": 7,
        "moods": ["Creation", "Wonder"],
        "accent": "#D4B36A",
        "note": "Arms lifted in unbroken chorus across the night sky: Blake turns Job's whirlwind answer into cosmic music.",
    },
    {
        "id": "art-raphael-transfiguration",
        "file": "raphael_transfiguration.jpg",
        "wikiTitle": "File:Transfiguration Raphael.jpg",
        "wikiSearch": "Raphael Transfiguration Vatican Pinacoteca",
        "title": "The Transfiguration",
        "artist": "Raphael",
        "year": "1516–1520",
        "medium": "Tempera on wood",
        "collection": "Pinacoteca Vaticana",
        "book": 40, "chapter": 17, "verse": 2,
        "moods": ["Wonder", "Prophetic Imagery"],
        "accent": "#DFB868",
        "note": "Raphael's final masterpiece splits heaven's blinding calm atop Mount Tabor from human confusion in the valley below.",
    },
    {
        "id": "art-caravaggio-damascus",
        "file": "caravaggio_damascus.jpg",
        "wikiTitle": "File:Conversion on the Way to Damascus-Caravaggio (1600-1).jpg",
        "wikiSearch": "Caravaggio Conversion on the Way to Damascus Cerasi",
        "title": "Conversion on the Way to Damascus",
        "artist": "Caravaggio",
        "year": "1601",
        "medium": "Oil on canvas",
        "collection": "Santa Maria del Popolo, Rome",
        "book": 44, "chapter": 9, "verse": 3,
        "moods": ["Wonder", "Prophetic Imagery"],
        "accent": "#C97D42",
        "note": "Blinded on the road, Saul stretches open hands toward unseen radiance while a calm horse steps carefully over him.",
    },
    {
        "id": "art-durer-praying-hands",
        "file": "durer_praying_hands.jpg",
        "wikiTitle": "File:Albrecht Dürer - Praying Hands, 1508 - Google Art Project.jpg",
        "wikiSearch": "Albrecht Durer Praying Hands 1508 Albertina",
        "title": "Study of the Hands of an Apostle",
        "artist": "Albrecht Dürer",
        "year": "1508",
        "medium": "Brush and ink heightened with white on blue paper",
        "collection": "Albertina, Vienna",
        "book": 19, "chapter": 141, "verse": 2,
        "moods": ["Peace", "Wisdom", "Lament"],
        "accent": "#6E8EA8",
        "note": "Silver-white ink over deep Venetian blue paper turns weathered, ordinary working hands into quiet liturgy.",
    },
    {
        "id": "art-dore-dove-ark",
        "file": "dore_dove_ark.jpg",
        "wikiTitle": "File:007.The Dove Sent Forth from the Ark.jpg",
        "wikiSearch": "Gustave Dore Dove Sent Forth from the Ark",
        "title": "The Dove Sent Forth from the Ark",
        "artist": "Gustave Doré",
        "year": "1866",
        "medium": "Wood engraving",
        "collection": "La Grande Bible de Tours",
        "book": 1, "chapter": 8, "verse": 11,
        "moods": ["Peace", "Creation"],
        "accent": "#8AA29E",
        "note": "A single pale wing skims miles of receding grey floodwaters — the first fragile sign of peace returning to earth.",
    },
    {
        "id": "art-dore-elijah-chariot",
        "file": "dore_elijah_chariot.jpg",
        "wikiTitle": "File:103.Elijah Taken Up in a Chariot of Fire.jpg",
        "wikiSearch": "Gustave Dore Elijah Taken Up in a Chariot of Fire",
        "title": "Elijah Taken Up in a Chariot of Fire",
        "artist": "Gustave Doré",
        "year": "1866",
        "medium": "Wood engraving",
        "collection": "La Grande Bible de Tours",
        "book": 12, "chapter": 2, "verse": 11,
        "moods": ["Prophetic Imagery", "Wonder"],
        "accent": "#D48844",
        "note": "Swirling whirlwinds and blazing silhouettes turn the prophet's departure into pure nocturnal drama.",
    },
    {
        "id": "art-dore-sermon-mount",
        "file": "dore_sermon_mount.jpg",
        "wikiTitle": "File:175.The Sermon on the Mount.jpg",
        "wikiSearch": "Gustave Dore Sermon on the Mount Bible",
        "title": "The Sermon on the Mount",
        "artist": "Gustave Doré",
        "year": "1866",
        "medium": "Wood engraving",
        "collection": "La Grande Bible de Tours",
        "book": 40, "chapter": 5, "verse": 14,
        "moods": ["Wisdom", "Parables"],
        "accent": "#C9AD76",
        "note": "Sunbeams cascade across hillside listeners gathered under olive branches to hear a kingdom turned upside down.",
    },
    {
        "id": "art-dore-peaceable-kingdom",
        "file": "hicks_peaceable_kingdom.jpg",
        "wikiTitle": "File:Edward Hicks - Peaceable Kingdom - Google Art Project.jpg",
        "wikiSearch": "Edward Hicks Peaceable Kingdom National Gallery",
        "title": "The Peaceable Kingdom",
        "artist": "Edward Hicks",
        "year": "c. 1834",
        "medium": "Oil on canvas",
        "collection": "National Gallery of Art, Washington",
        "book": 23, "chapter": 11, "verse": 6,
        "moods": ["Peace", "Prophetic Imagery", "Creation"],
        "accent": "#8BA47E",
        "note": "A Quaker folk painter spent his lifetime re-imagining Isaiah 11: predators and lambs resting quietly beside a small child.",
    },
    {
        "id": "art-tissot-walking-sea",
        "file": "tissot_walking_sea.jpg",
        "wikiTitle": "File:Brooklyn Museum - Jesus Walks on the Sea (Jésus marche sur la mer) - James Tissot.jpg",
        "wikiSearch": "James Tissot Jesus Walks on the Sea Brooklyn Museum",
        "title": "Jesus Walks on the Sea",
        "artist": "James Tissot",
        "year": "c. 1886–1894",
        "medium": "Opaque watercolor over graphite",
        "collection": "Brooklyn Museum",
        "book": 40, "chapter": 14, "verse": 27,
        "moods": ["Peace", "Wonder", "Lament"],
        "accent": "#5D809E",
        "note": "Out of the fourth-watch mist over white-capped Galilean water comes calm assurance: 'Be of good cheer; it is I; be not afraid.'",
    },
    {
        "id": "art-tissot-lazarus",
        "file": "rembrandt_raising_lazarus.jpg",
        "wikiTitle": "File:Rembrandt Harmensz. van Rijn - The Raising of Lazarus - Google Art Project.jpg",
        "wikiSearch": "Rembrandt Raising of Lazarus LACMA",
        "title": "The Raising of Lazarus",
        "artist": "Rembrandt van Rijn",
        "year": "c. 1630",
        "medium": "Oil on panel",
        "collection": "Los Angeles County Museum of Art",
        "book": 43, "chapter": 11, "verse": 43,
        "moods": ["Wonder", "Lament"],
        "accent": "#B88446",
        "note": "A single raised hand cuts across cavern darkness as life answers a voice calling into the grave.",
    },
    {
        "id": "art-rembrandt-moses",
        "file": "rembrandt_moses_tablets.jpg",
        "wikiTitle": "File:Rembrandt - Moses with the Ten Commandments - Google Art Project.jpg",
        "wikiSearch": "Rembrandt Moses with the Ten Commandments Gemaldegalerie",
        "title": "Moses with the Tablets of the Law",
        "artist": "Rembrandt van Rijn",
        "year": "1659",
        "medium": "Oil on canvas",
        "collection": "Gemäldegalerie, Berlin",
        "book": 2, "chapter": 34, "verse": 29,
        "moods": ["Wisdom", "Prophetic Imagery"],
        "accent": "#BA8848",
        "note": "Warm Sinai light lingers on Moses' weathered brow as he lifts the inscribed stone tablets.",
    },
    {
        "id": "art-botticelli-nativity",
        "file": "botticelli_mystic_nativity.jpg",
        "wikiTitle": "File:Sandro Botticelli - Mystic Nativity - Google Art Project.jpg",
        "wikiSearch": "Sandro Botticelli Mystic Nativity National Gallery",
        "title": "The Mystic Nativity",
        "artist": "Sandro Botticelli",
        "year": "1500",
        "medium": "Oil on canvas",
        "collection": "National Gallery, London",
        "book": 42, "chapter": 2, "verse": 14,
        "moods": ["Wonder", "Peace"],
        "accent": "#D4A853",
        "note": "Twelve golden-ringed angels dance in a luminous dome above the stable while heaven and earth embrace below.",
    },
    {
        "id": "art-fra-angelico-noli",
        "file": "fra_angelico_noli.jpg",
        "wikiTitle": "File:Fra Angelico - Noli me tangere - WGA00572.jpg",
        "wikiSearch": "Fra Angelico Noli me tangere San Marco",
        "title": "Noli Me Tangere (The Garden Resurrection)",
        "artist": "Fra Angelico",
        "year": "c. 1440–1442",
        "medium": "Fresco",
        "collection": "Convent of San Marco, Florence",
        "book": 43, "chapter": 20, "verse": 16,
        "moods": ["Wonder", "Peace", "Creation"],
        "accent": "#7FA087",
        "note": "Wildflowers bloom across the Easter morning grass as Mary recognizes the risen Gardener by the sound of her own name.",
    },
    {
        "id": "art-millet-sower",
        "file": "van_gogh_sower_sunset.jpg",
        "wikiTitle": "File:The Sower.jpg",
        "wikiSearch": "Vincent van Gogh Sower at Sunset Kröller-Müller",
        "title": "The Sower at Sunset",
        "artist": "Vincent van Gogh",
        "year": "1888",
        "medium": "Oil on canvas",
        "collection": "Kröller-Müller Museum",
        "book": 40, "chapter": 13, "verse": 3,
        "moods": ["Parables", "Creation", "Wisdom"],
        "accent": "#DFAC47",
        "note": "Van Gogh painted the Sower over thirty times as his favorite emblem of quiet faith — scattering seed under an immense golden sun.",
    },
    {
        "id": "art-tres-riches-heures",
        "file": "limbourg_eden.jpg",
        "wikiTitle": "File:Très Riches Heures du duc de Berry - Folio 25 verso - Le Paradis terrestre.jpg",
        "wikiSearch": "Tres Riches Heures Folio 25 verso Garden of Eden",
        "title": "The Garden of Eden (Illuminated Folio)",
        "artist": "Limbourg Brothers",
        "year": "c. 1412–1416",
        "medium": "Tempera & gold leaf on vellum",
        "collection": "Musée Condé, Chantilly",
        "book": 1, "chapter": 2, "verse": 8,
        "moods": ["Creation", "Wonder"],
        "accent": "#5A84A8",
        "note": "Lapis lazuli sky and gilded Gothic fountain turn Genesis 2 into a jewel-like medieval meditation.",
    },
    {
        "id": "art-friedrich-morning-mist",
        "file": "friedrich_morning_mountains.jpg",
        "wikiTitle": "File:Caspar David Friedrich - Der Morgen im Riesengebirge - Google Art Project.jpg",
        "wikiSearch": "Caspar David Friedrich Morning in the Riesengebirge",
        "title": "Morning in the Mountains",
        "artist": "Caspar David Friedrich",
        "year": "1810–1811",
        "medium": "Oil on canvas",
        "collection": "Alte Nationalgalerie, Berlin",
        "book": 19, "chapter": 121, "verse": 1,
        "moods": ["Peace", "Creation", "Wonder"],
        "accent": "#8D9AA8",
        "note": "Dawn breaks softly across layered blue ridges — inviting the pilgrim's eye to lift above the valley mist.",
    },
]


def http_get_json(url: str) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read().decode("utf-8"))


def download_bytes(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=25) as resp:
        return resp.read()


def wiki_thumb_for_title(title: str, width: int = 860) -> tuple[str | None, str | None]:
    params = urllib.parse.urlencode({
        "action": "query",
        "titles": title,
        "prop": "imageinfo",
        "iiprop": "url|mime",
        "iiurlwidth": str(width),
        "format": "json",
    })
    data = http_get_json(f"https://commons.wikimedia.org/w/api.php?{params}")
    pages = data.get("query", {}).get("pages", {})
    for pid, page in pages.items():
        if pid == "-1" or "imageinfo" not in page:
            continue
        info = page["imageinfo"][0]
        thumb = info.get("thumburl") or info.get("url")
        desc = info.get("descriptionurl")
        if thumb:
            return thumb, desc
    return None, None


def wiki_search_thumb(query: str, width: int = 860) -> tuple[str | None, str | None]:
    params = urllib.parse.urlencode({
        "action": "query",
        "generator": "search",
        "gsrnamespace": "6",
        "gsrsearch": query,
        "gsrlimit": "5",
        "prop": "imageinfo",
        "iiprop": "url|mime",
        "iiurlwidth": str(width),
        "format": "json",
    })
    data = http_get_json(f"https://commons.wikimedia.org/w/api.php?{params}")
    pages = data.get("query", {}).get("pages", {})
    for page in pages.values():
        infos = page.get("imageinfo") or []
        if not infos:
            continue
        info = infos[0]
        mime = info.get("mime", "")
        if "jpeg" not in mime and "png" not in mime:
            continue
        thumb = info.get("thumburl") or info.get("url")
        if thumb:
            return thumb, info.get("descriptionurl")
    return None, None


def clean_kjv_plain(text: str) -> str:
    text = re.sub(r"<<[^>]+>>\s*", "", text)
    text = re.sub(r"\s*\{[^}]+\}", "", text)
    text = text.replace("[", "").replace("]", "")
    return re.sub(r"\s+", " ", text).strip()


def is_valid_image(data: bytes) -> bool:
    if len(data) < 12000:
        return False
    # JPEG or PNG header
    return data[:3] == b"\xff\xd8\xff" or data[:4] == b"\x89PNG"


def main():
    kjv = json.loads(KJV_PATH.read_text(encoding="utf-8"))
    books = json.loads(BOOKS_PATH.read_text(encoding="utf-8"))
    book_name = {b["id"]: b["name"] for b in books}

    downloaded = []
    for idx, work in enumerate(CURATED_WORKS, 1):
        out_path = ART_DIR / work["file"]
        source_url = ""
        if out_path.exists() and is_valid_image(out_path.read_bytes()):
            print(f"[{idx}/{len(CURATED_WORKS)}] Cached: {work['file']} ({out_path.stat().st_size // 1024} KB)")
            source_url = f"https://commons.wikimedia.org/wiki/{urllib.parse.quote(work['wikiTitle'])}"
        else:
            thumb_url = None
            desc_url = None
            try:
                thumb_url, desc_url = wiki_thumb_for_title(work["wikiTitle"])
                if not thumb_url:
                    thumb_url, desc_url = wiki_search_thumb(work["wikiSearch"])
            except Exception as exc:
                print(f"  WARN query failed for {work['id']}: {exc}")

            if not thumb_url:
                print(f"[{idx}/{len(CURATED_WORKS)}] SKIP (no URL): {work['id']}")
                continue

            try:
                img_bytes = download_bytes(thumb_url)
                if not is_valid_image(img_bytes):
                    print(f"[{idx}/{len(CURATED_WORKS)}] SKIP (invalid image): {work['id']}")
                    continue
                out_path.write_bytes(img_bytes)
                source_url = desc_url or thumb_url
                print(
                    f"[{idx}/{len(CURATED_WORKS)}] Downloaded: {work['file']} ({len(img_bytes) // 1024} KB)"
                )
            except Exception as exc:
                print(f"[{idx}/{len(CURATED_WORKS)}] SKIP (download failed): {work['id']} -> {exc}")
                continue
            time.sleep(0.35)

        b, c, v = work["book"], work["chapter"], work["verse"]
        raw_verse = kjv[b - 1][c - 1][v - 1]
        downloaded.append({
            "id": work["id"],
            "file": work["file"],
            "title": work["title"],
            "artist": work["artist"],
            "year": work["year"],
            "medium": work["medium"],
            "collection": work["collection"],
            "license": "Public Domain",
            "sourceUrl": source_url,
            "book": b,
            "chapter": c,
            "verse": v,
            "ref": f"{book_name[b]} {c}:{v}",
            "rawText": raw_verse,
            "text": clean_kjv_plain(raw_verse),
            "moods": work["moods"],
            "accent": work["accent"],
            "note": work["note"],
        })

    # Write static TypeScript manifest with Metro-safe require() calls
    lines = [
        "// Auto-generated by scripts/fetch_sacred_art.py",
        "// All bundled artworks are Public Domain (PD-Old / CC0).",
        "import type { ArtImageAsset, MoodTag } from '../types/selah';",
        "",
        "export interface BundledArtPlate {",
        "  id: string;",
        "  type: 'art';",
        "  title: string;",
        "  artist: string;",
        "  year: string;",
        "  medium: string;",
        "  collection: string;",
        "  license: string;",
        "  sourceUrl: string;",
        "  book: number;",
        "  chapter: number;",
        "  verse: number;",
        "  ref: string;",
        "  rawText: string;",
        "  text: string;",
        "  moods: MoodTag[];",
        "  accent: string;",
        "  note: string;",
        "  image: ArtImageAsset;",
        "  remoteUri?: string;",
        "}",
        "",
        "export const BUNDLED_ART_PLATES: BundledArtPlate[] = [",
    ]
    for item in downloaded:
        lines.append("  {")
        for key in [
            "id", "title", "artist", "year", "medium", "collection", "license",
            "sourceUrl", "ref", "rawText", "text", "accent", "note",
        ]:
            lines.append(f"    {key}: {json.dumps(item[key], ensure_ascii=False)},")
        lines.append("    type: 'art',")
        lines.append(f"    book: {item['book']},")
        lines.append(f"    chapter: {item['chapter']},")
        lines.append(f"    verse: {item['verse']},")
        lines.append(f"    moods: {json.dumps(item['moods'])},")
        lines.append(f"    image: require('../../assets/art/{item['file']}'),")
        lines.append("  },")
    lines.append("];")
    lines.append("")

    OUT_TS.write_text("\n".join(lines), encoding="utf-8")
    total_mb = sum((ART_DIR / d["file"]).stat().st_size for d in downloaded) / (1024 * 1024)
    print(f"\nDone! Bundled {len(downloaded)}/{len(CURATED_WORKS)} plates ({total_mb:.2f} MB) -> {OUT_TS}")


if __name__ == "__main__":
    main()
