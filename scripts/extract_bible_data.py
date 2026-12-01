#!/usr/bin/env python3
"""
Extract compact offline KJV, TSK cross-references, and Strong's/BDB/Thayer
lexicon datasets from /home/tim/Projects/bible-app/data/bible-app.sqlite.gz
into /home/tim/Projects/selah/src/data/.
"""

import gzip
import json
import os
import re
import shutil
import sqlite3
import tempfile
from pathlib import Path

DB_GZ = Path("/home/tim/Projects/bible-app/data/bible-app.sqlite.gz")
OUT_DIR = Path("/home/tim/Projects/selah/src/data")
OUT_DIR.mkdir(parents=True, exist_ok=True)

BOOK_DIVISIONS = [
    # (start_book, end_book, division, color, testament)
    (1, 5, "Law", "#D4A853", "OT"),
    (6, 17, "History", "#C2844F", "OT"),
    (18, 22, "Poetry & Wisdom", "#7FA087", "OT"),
    (23, 27, "Major Prophets", "#B8523A", "OT"),
    (28, 39, "Minor Prophets", "#9C5A6C", "OT"),
    (40, 43, "Gospels", "#5B84B1", "NT"),
    (44, 44, "Acts", "#6D97A8", "NT"),
    (45, 65, "Epistles", "#8B7BB5", "NT"),
    (66, 66, "Revelation", "#E0B96B", "NT"),
]


def get_division(book_id: int):
    for start, end, div, color, test in BOOK_DIVISIONS:
        if start <= book_id <= end:
            return div, color, test
    return "Scripture", "#D4A853", "OT"


def clean_kjv_plain(text: str) -> str:
    """Strip superscription markers and 1769 marginal curly-brace notes for clean reading prose."""
    text = re.sub(r"<<[^>]+>>\s*", "", text)
    text = re.sub(r"\s*\{[^}]+\}", "", text)
    text = text.replace("[", "").replace("]", "")
    return re.sub(r"\s+", " ", text).strip()


def extract_lexicon_summary(raw_text: str | None, strongs_def: str, code: str) -> str:
    """Clean BDB/Thayer entry into a concise, accurate, readable scholarly note."""
    if not raw_text:
        return strongs_def.strip()
    paragraphs = [p.strip() for p in raw_text.split("\n\n") if p.strip()]
    # Handle known BDB homographs where a rare homograph appears before the main Biblical meaning
    if code == "H2617" and len(paragraphs) > 1:
        paragraphs = [p for p in paragraphs if "shame, reproach" not in p]
    elif code == "H1254" and len(paragraphs) > 1:
        paragraphs = [p for p in paragraphs if "be fat" not in p]
    joined = "\n".join(paragraphs[:4])
    if len(joined) > 420:
        joined = joined[:417].rsplit(" ", 1)[0] + "…"
    return joined


def extract_script_headword(raw_text: str | None, fallback: str, code: str) -> str:
    if not raw_text:
        return fallback
    paragraphs = [p.strip() for p in raw_text.split("\n\n") if p.strip()]
    if code == "H2617" and len(paragraphs) > 1:
        paragraphs = [p for p in paragraphs if "shame, reproach" not in p]
    elif code == "H1254" and len(paragraphs) > 1:
        paragraphs = [p for p in paragraphs if "be fat" not in p]
    first = paragraphs[0] if paragraphs else raw_text
    # Extract leading Hebrew or Greek characters
    m = re.match(r"^\[?([\u0590-\u05FF\uFB1D-\uFB4F\u0370-\u03FF\u1F00-\u1FFF\-]+)", first)
    if m:
        return m.group(1)
    return fallback


# ---------------------------------------------------------------------------
# Curated Definitions
# ---------------------------------------------------------------------------

CONSTELLATION_SEEDS = [
    {
        "id": "const-gen-1-1",
        "book": 1, "chapter": 1, "verse": 1,
        "title": "The First Chord of Creation",
        "subtitle": "Genesis 1:1 echoes across prophets, psalms, and the opening of John",
        "insight": "The Bible opens not with an argument for God, but with God speaking cosmos out of nothing — a cadence mirrored word-for-word in John's Gospel.",
        "moods": ["Creation", "Wonder"],
    },
    {
        "id": "const-gen-1-3",
        "book": 1, "chapter": 1, "verse": 3,
        "title": "Fiat Lux — Let There Be Light",
        "subtitle": "From primordial light to the glory shining in Christ's face",
        "insight": "Paul links Genesis 1:3 directly to inward illumination (2 Cor 4:6): the same voice that commanded light out of darkness shines into human hearts.",
        "moods": ["Creation", "Wonder"],
    },
    {
        "id": "const-exod-3-14",
        "book": 2, "chapter": 3, "verse": 14,
        "title": "The Self-Existent Name",
        "subtitle": "From the burning bush to Jesus' seven 'I AM' declarations",
        "insight": "At Horeb, God reveals His name not as a static title but as living, faithful presence — echoed across Isaiah, John 8:58, and Revelation.",
        "moods": ["Wonder", "Prophetic Imagery"],
    },
    {
        "id": "const-ps-8-3",
        "book": 19, "chapter": 8, "verse": 3,
        "title": "Moon and Stars of Thy Fingers",
        "subtitle": "Night-sky wonder woven from Job through Hebrews",
        "insight": "Ancient Israel looked up at an unpolluted night sky and felt both staggering smallness and astonishing dignity.",
        "moods": ["Wonder", "Creation"],
    },
    {
        "id": "const-ps-22-1",
        "book": 19, "chapter": 22, "verse": 1,
        "title": "The Cry from the Cross",
        "subtitle": "A lament of David sung a millennium before Golgotha",
        "insight": "When Jesus cries Psalm 22:1 from the cross, He summons the entire psalm — which moves from desolation to worldwide praise.",
        "moods": ["Lament", "Prophetic Imagery"],
    },
    {
        "id": "const-ps-23-1",
        "book": 19, "chapter": 23, "verse": 1,
        "title": "The Shepherd's Thread",
        "subtitle": "One quiet pastoral line linking Jacob, Isaiah, John 10, and Revelation",
        "insight": "Across both Testaments, the Shepherd is not a distant monarch but one who walks beside His flock through ravines and still waters.",
        "moods": ["Peace"],
    },
    {
        "id": "const-ps-46-10",
        "book": 19, "chapter": 46, "verse": 10,
        "title": "Cease Striving, Be Still",
        "subtitle": "Stillness amid upheaval from Exodus to the calmed Sea of Galilee",
        "insight": "The Hebrew 'raphah' ('be still') literally means 'let your hands drop' — releasing frantic control in the presence of God.",
        "moods": ["Peace", "Lament"],
    },
    {
        "id": "const-ps-118-22",
        "book": 19, "chapter": 118, "verse": 22,
        "title": "The Rejected Cornerstone",
        "subtitle": "One of the most cited Old Testament verses in the New Testament",
        "insight": "Quoted by Jesus, Peter, and Paul, this builder's proverb became the defining symbol of reversal in the Kingdom of God.",
        "moods": ["Prophetic Imagery", "Wisdom"],
    },
    {
        "id": "const-prov-3-5",
        "book": 20, "chapter": 3, "verse": 5,
        "title": "Whole-Hearted Trust",
        "subtitle": "Wisdom's anchor linking the Psalms, Prophets, and Sermon on the Mount",
        "insight": "Proverbs contrasts leaning on one's own fragile calculation with resting full weight upon the faithfulness of the LORD.",
        "moods": ["Wisdom", "Peace"],
    },
    {
        "id": "const-eccl-3-1",
        "book": 21, "chapter": 3, "verse": 1,
        "title": "Appointed Seasons Under Heaven",
        "subtitle": "Sacred rhythm across creation, exile, and fullness of time",
        "insight": "Qoheleth observes that human hurry cannot force a harvest; beauty unfolds in its appointed season.",
        "moods": ["Wisdom"],
    },
    {
        "id": "const-isa-6-3",
        "book": 23, "chapter": 6, "verse": 3,
        "title": "The Thrice-Holy Song",
        "subtitle": "Isaiah's throne room resonating straight into Revelation 4",
        "insight": "The only attribute of God repeated three times in Hebrew superlative: holiness that fills not just the temple, but the whole earth.",
        "moods": ["Wonder", "Prophetic Imagery"],
    },
    {
        "id": "const-isa-40-31",
        "book": 23, "chapter": 40, "verse": 31,
        "title": "Wings Like Eagles",
        "subtitle": "Waiting upon the LORD across exiles, psalms, and epistles",
        "insight": "Biblical 'waiting' (qavah) is active braided expectation — binding one's weakness to God's inexhaustible strength.",
        "moods": ["Peace", "Lament"],
    },
    {
        "id": "const-isa-53-5",
        "book": 23, "chapter": 53, "verse": 5,
        "title": "The Suffering Servant",
        "subtitle": "Wounds that bring shalom, echoed through Gospels and Epistles",
        "insight": "Seven centuries before the Gospels, Isaiah foresaw healing born not from conquest, but from vicarious suffering.",
        "moods": ["Lament", "Prophetic Imagery"],
    },
    {
        "id": "const-matt-11-28",
        "book": 40, "chapter": 11, "verse": 28,
        "title": "Come Unto Me and Rest",
        "subtitle": "Jesus' invitation echoing Jeremiah's ancient paths and Exodus rest",
        "insight": "Rather than adding another rulebook to exhausted shoulders, Jesus offers Himself as the Sabbath rest the soul seeks.",
        "moods": ["Peace", "Lament"],
    },
    {
        "id": "const-john-1-1",
        "book": 43, "chapter": 1, "verse": 1,
        "title": "The Eternal Logos",
        "subtitle": "Where Genesis 1, Proverbs 8, and First John converge",
        "insight": "John gathers Hebrew 'Wisdom' and Greek 'Logos' into a single opening verse: ultimate reality is personal, spoken love.",
        "moods": ["Creation", "Wonder", "Wisdom"],
    },
    {
        "id": "const-john-8-12",
        "book": 43, "chapter": 8, "verse": 12,
        "title": "Light of the World",
        "subtitle": "Spoken amid the Feast of Tabernacles lampstands",
        "insight": "Drawing on the pillar of fire in Exodus and Isaiah's servant light, Jesus promises light that is not merely seen, but lived.",
        "moods": ["Wonder", "Parables"],
    },
    {
        "id": "const-rom-8-28",
        "book": 45, "chapter": 8, "verse": 28,
        "title": "Woven Together for Good",
        "subtitle": "From Joseph's pit in Genesis to Paul's letter to Rome",
        "insight": "Scripture never calls evil good; instead, it traces how providence weaves even shattered threads into redemption.",
        "moods": ["Peace", "Wisdom"],
    },
    {
        "id": "const-rev-21-4",
        "book": 66, "chapter": 21, "verse": 4,
        "title": "Every Tear Wiped Away",
        "subtitle": "Isaiah 25's banquet fulfilled at the end of the canon",
        "insight": "The final vision of the Bible reaches back to Isaiah 25:8 — tenderness so personal that God Himself wipes each tear.",
        "moods": ["Lament", "Prophetic Imagery", "Peace"],
    },
]

WORD_SEEDS = [
    {
        "id": "word-selah",
        "strongs": "H5542",
        "transliteration": "Selah",
        "gloss": "Pause · Lift Up · Weigh in Silence",
        "moods": ["Peace", "Wonder"],
        "reflection": "Appearing 71 times in the Psalms and 3 times in Habakkuk, Selah interrupts the music so the heart can catch up to what was just sung.",
        "anchors": [(19, 46, 7), (19, 3, 2), (19, 62, 8), (35, 3, 3)],
    },
    {
        "id": "word-chesed",
        "strongs": "H2617",
        "transliteration": "Chesed",
        "gloss": "Steadfast Covenant Love · Lovingkindness",
        "moods": ["Peace", "Lament"],
        "reflection": "Too rich for a single English word, chesed unites loyal commitment, tender mercy, and unbreakable faithfulness — especially when undeserved.",
        "anchors": [(19, 23, 6), (25, 3, 22), (19, 136, 1), (33, 6, 8)],
    },
    {
        "id": "word-ruach",
        "strongs": "H7307",
        "transliteration": "Ruach",
        "gloss": "Breath · Wind · Living Spirit",
        "moods": ["Creation", "Wonder"],
        "reflection": "The same Hebrew word describes the wind sweeping the waters at Creation, the breath in your lungs, and the Spirit of God Himself.",
        "anchors": [(1, 1, 2), (19, 51, 11), (26, 37, 5), (19, 139, 7)],
    },
    {
        "id": "word-shalom",
        "strongs": "H7965",
        "transliteration": "Shalom",
        "gloss": "Wholeness · Restored Harmony · Peace",
        "moods": ["Peace", "Wisdom"],
        "reflection": "More than the absence of conflict, shalom names a world knitted back together — body, community, creation, and Creator in right harmony.",
        "anchors": [(4, 6, 26), (23, 26, 3), (19, 29, 11), (24, 29, 11)],
    },
    {
        "id": "word-kavod",
        "strongs": "H3519",
        "transliteration": "Kavod",
        "gloss": "Weight · Splendour · Radiant Glory",
        "moods": ["Wonder", "Prophetic Imagery"],
        "reflection": "Rooted in 'heaviness' or 'substance', kavod reminds us that God's glory is not airy spectacle — it is the truest, most substantial weight in reality.",
        "anchors": [(19, 19, 1), (23, 6, 3), (2, 33, 18), (35, 2, 14)],
    },
    {
        "id": "word-chokmah",
        "strongs": "H2451",
        "transliteration": "Chokmah",
        "gloss": "Artisan Skill · Discernment · Wisdom",
        "moods": ["Wisdom", "Creation"],
        "reflection": "First used in Exodus for craftsmen weaving beauty into the tabernacle, chokmah is practical skill in the art of living well before God.",
        "anchors": [(20, 3, 19), (20, 9, 10), (18, 28, 12), (19, 90, 12)],
    },
    {
        "id": "word-tehom",
        "strongs": "H8415",
        "transliteration": "Tehom",
        "gloss": "Primordial Deep · Unfathomed Abyss",
        "moods": ["Creation", "Lament"],
        "reflection": "From the dark waters of Genesis 1:2 to Jonah's descent and Psalm 42 ('Deep calleth unto deep'), tehom evokes awe and mystery.",
        "anchors": [(1, 1, 2), (19, 42, 7), (20, 8, 27), (19, 36, 6)],
    },
    {
        "id": "word-menuchah",
        "strongs": "H4496",
        "transliteration": "Menuchah",
        "gloss": "Resting-Place · Still Waters · Quiet Home",
        "moods": ["Peace"],
        "reflection": "In Psalm 23:2, 'still waters' is literally 'waters of menuchah' — not mere sleep, but settled belonging where anxious striving ends.",
        "anchors": [(19, 23, 2), (23, 32, 18), (19, 95, 11), (8, 1, 9)],
    },
    {
        "id": "word-bara",
        "strongs": "H1254",
        "transliteration": "Bara",
        "gloss": "To Create Anew (Exclusively God's Act)",
        "moods": ["Creation", "Wonder"],
        "reflection": "In Hebrew Scripture, bara is used exclusively with God as its subject — from fashioning galaxies in Genesis 1 to creating a clean heart in Psalm 51.",
        "anchors": [(1, 1, 1), (19, 51, 10), (23, 40, 26), (23, 65, 17)],
    },
    {
        "id": "word-logos",
        "strongs": "G3056",
        "transliteration": "Logos",
        "gloss": "Living Word · Meaning · Creative Speech",
        "moods": ["Creation", "Wonder", "Wisdom"],
        "reflection": "To Greeks, logos was the hidden rationality ordering the cosmos; to Hebrews, God's speaking word. John announces: that Word became flesh.",
        "anchors": [(43, 1, 1), (43, 1, 14), (58, 4, 12), (62, 1, 1)],
    },
    {
        "id": "word-agape",
        "strongs": "G26",
        "transliteration": "Agape",
        "gloss": "Self-Giving Love · Willing Another's Good",
        "moods": ["Peace", "Wisdom"],
        "reflection": "Rare in classical Greek literature, early Christians elevated agape to describe love defined not by impulse, but by steadfast self-gift.",
        "anchors": [(46, 13, 4), (45, 8, 39), (62, 4, 8), (43, 15, 13)],
    },
    {
        "id": "word-charis",
        "strongs": "G5485",
        "transliteration": "Charis",
        "gloss": "Grace · Beauty · Unmerited Gift",
        "moods": ["Peace", "Wonder"],
        "reflection": "Sharing a root with 'chara' (joy), charis names luminous favor poured out freely — turning obligation into gratitude.",
        "anchors": [(43, 1, 16), (47, 12, 9), (49, 2, 8), (58, 4, 16)],
    },
    {
        "id": "word-phos",
        "strongs": "G5457",
        "transliteration": "Phos",
        "gloss": "Radiance · Truth · Unconquerable Light",
        "moods": ["Creation", "Wonder", "Prophetic Imagery"],
        "reflection": "In John's Gospel and Epistles, phos is both beauty and clarity — light that darkness cannot comprehend or extinguish.",
        "anchors": [(43, 1, 5), (43, 8, 12), (40, 5, 14), (62, 1, 5)],
    },
    {
        "id": "word-eirene",
        "strongs": "G1515",
        "transliteration": "Eirene",
        "gloss": "Bound Together · Quietness · Peace",
        "moods": ["Peace"],
        "reflection": "The New Testament heir to Hebrew shalom: a peace that garrisons heart and mind even when circumstances remain turbulent.",
        "anchors": [(43, 14, 27), (50, 4, 7), (45, 5, 1), (51, 3, 15)],
    },
    {
        "id": "word-makarios",
        "strongs": "G3107",
        "transliteration": "Makarios",
        "gloss": "Deeply Blessed · Flourishing in God",
        "moods": ["Wisdom", "Parables"],
        "reflection": "Opening every Beatitude, makarios declares an upside-down flourishing: not lucky circumstance, but deep groundedness in the Kingdom.",
        "anchors": [(40, 5, 3), (40, 5, 8), (40, 5, 9), (66, 1, 3)],
    },
    {
        "id": "word-hypomone",
        "strongs": "G5281",
        "transliteration": "Hypomone",
        "gloss": "Remaining Under · Brave Endurance",
        "moods": ["Lament", "Wisdom"],
        "reflection": "Literally 'remaining beneath' a weight without collapsing — active, hopeful steadfastness that matures character.",
        "anchors": [(45, 5, 3), (59, 1, 3), (58, 12, 1), (42, 8, 15)],
    },
    {
        "id": "word-metanoia",
        "strongs": "G3341",
        "transliteration": "Metanoia",
        "gloss": "A New Mind · Turning Around",
        "moods": ["Parables", "Wisdom"],
        "reflection": "Far deeper than mere regret, metanoia ('meta' + 'nous') means perceiving reality anew and turning the whole compass of one's life homeward.",
        "anchors": [(40, 3, 8), (42, 15, 7), (45, 2, 4), (44, 11, 18)],
    },
    {
        "id": "word-splanchnizomai",
        "strongs": "G4697",
        "transliteration": "Splanchnizomai",
        "gloss": "Moved in One's Deepest Being · Visceral Compassion",
        "moods": ["Parables", "Lament"],
        "reflection": "In the Gospels, this vivid verb appears almost exclusively for Jesus — and for the father running to embrace the prodigal son.",
        "anchors": [(42, 15, 20), (42, 10, 33), (40, 9, 36), (41, 1, 41)],
    },
]

STRUCTURES_DEF = [
    {
        "id": "struct-psalm-23",
        "title": "The Shepherd's Valley Pivot",
        "subtitle": "Psalm 23 · Concentric Chiasm",
        "book": 19, "chapter": 23, "verse": 4,
        "refLabel": "Psalm 23:1–6",
        "pattern": "chiasm",
        "moods": ["Peace", "Lament"],
        "insight": "Right at the center of Psalm 23, the grammar quietly shifts from talking ABOUT God ('He leadeth me') to speaking directly TO God ('for Thou art with me') — right inside the darkest valley.",
        "tiers": [
            {"label": "A", "pair": "A′", "heading": "The LORD My Shepherd", "ref": (19, 23, 1), "note": "Covenant name 'YHWH' opens the psalm in abundance."},
            {"label": "B", "pair": "B′", "heading": "Green Pastures & Still Waters", "ref": (19, 23, 2), "note": "Rest and nourishment gently provided."},
            {"label": "C", "pair": "C′", "heading": "Paths of Righteousness", "ref": (19, 23, 3), "note": "Soul restored and guided along right tracks."},
            {"label": "X", "pair": None, "heading": "PIVOT · Thou Art With Me", "ref": (19, 23, 4), "note": "The exact center of the Hebrew poem: third-person becomes intimate 'Thou' inside the valley of shadow."},
            {"label": "C′", "pair": "C", "heading": "A Table in Adversity", "ref": (19, 23, 5), "note": "Hospitality and anointing even surrounded by foes."},
            {"label": "A′", "pair": "A", "heading": "The House of the LORD Forever", "ref": (19, 23, 6), "note": "Closes with 'YHWH' and unending homecoming."},
        ],
    },
    {
        "id": "struct-genesis-1",
        "title": "Forming & Filling",
        "subtitle": "Genesis 1 · Six-Day Parallel Matrix + Sabbath Crown",
        "book": 1, "chapter": 1, "verse": 1,
        "refLabel": "Genesis 1:3–2:3",
        "pattern": "parallel",
        "moods": ["Creation", "Wonder"],
        "insight": "Genesis 1 is sculpted like a cathedral: Days 1–3 resolve 'without form' by carving three realms, while Days 4–6 resolve 'void' by filling each matching realm with rulers — crowned by Day 7 rest.",
        "tiers": [
            {"label": "1 ↔ 4", "pair": "1 ↔ 4", "heading": "Light & Darkness  ↔  Sun, Moon & Stars", "ref": (1, 1, 3), "note": "Day 1 creates time and light; Day 4 appoints celestial lamps to govern them (v.14)."},
            {"label": "2 ↔ 5", "pair": "2 ↔ 5", "heading": "Sky & Sea  ↔  Birds & Sea Creatures", "ref": (1, 1, 6), "note": "Day 2 parts waters above and below; Day 5 fills ocean depths and open sky with life (v.20)."},
            {"label": "3 ↔ 6", "pair": "3 ↔ 6", "heading": "Dry Land & Flora  ↔  Land Animals & Humanity", "ref": (1, 1, 9), "note": "Day 3 raises fertile earth; Day 6 populates it with creatures and God's image-bearers (v.26)."},
            {"label": "7", "pair": None, "heading": "CROWN · Sacred Rest (Sabbath)", "ref": (1, 2, 3), "note": "The climax of creation is not a monument in space, but a sanctuary in time."},
        ],
    },
    {
        "id": "struct-john-1",
        "title": "The Prologue Chiasm",
        "subtitle": "John 1:1–18 · Mirrored Descent & Ascent",
        "book": 43, "chapter": 1, "verse": 12,
        "refLabel": "John 1:1–18",
        "pattern": "chiasm",
        "moods": ["Wonder", "Creation"],
        "insight": "John's Prologue folds like origami around verse 12: the cosmic Word descends from eternity into human flesh so that mortals may become children of God.",
        "tiers": [
            {"label": "A", "pair": "A′", "heading": "The Word With God", "ref": (43, 1, 1), "note": "Eternal communion before creation."},
            {"label": "B", "pair": "B′", "heading": "All Things Made Through Him", "ref": (43, 1, 3), "note": "Creation springs from His life and light."},
            {"label": "C", "pair": "C′", "heading": "John Bears Witness to the Light", "ref": (43, 1, 7), "note": "The Baptist testifies before the coming."},
            {"label": "X", "pair": None, "heading": "PIVOT · Power to Become Sons of God", "ref": (43, 1, 12), "note": "The architectural center: adoption into God's own family by receiving Him."},
            {"label": "C′", "pair": "C", "heading": "John Cries: He Was Before Me", "ref": (43, 1, 15), "note": "The Baptist's second witness confirms His supremacy."},
            {"label": "B′", "pair": "B", "heading": "The Word Became Flesh · Grace for Grace", "ref": (43, 1, 14), "note": "New creation dawns in tabernacling presence."},
            {"label": "A′", "pair": "A", "heading": "In the Bosom of the Father", "ref": (43, 1, 18), "note": "Returns to the Father's side — now revealing Him to us."},
        ],
    },
    {
        "id": "struct-psalm-121",
        "title": "The Pilgrim's Staircase",
        "subtitle": "Psalm 121 · Hebrew Stepwise Parallelism",
        "book": 19, "chapter": 121, "verse": 1,
        "refLabel": "Psalm 121:1–8",
        "pattern": "steps",
        "moods": ["Peace", "Wonder"],
        "insight": "Sung by pilgrims climbing the hills to Jerusalem, each verse catches a key word from the line before ('help', 'keep', 'slumber') and lifts it one step higher.",
        "tiers": [
            {"label": "I", "pair": "II", "heading": "Lifting Eyes to the Hills → Help", "ref": (19, 121, 1), "note": "Opens with a traveler's anxious question on mountain roads."},
            {"label": "II", "pair": "I", "heading": "Help → Maker of Heaven and Earth", "ref": (19, 121, 2), "note": "Catches 'help' and anchors it above the hills themselves."},
            {"label": "III", "pair": "IV", "heading": "He That Keepeth → Will Not Slumber", "ref": (19, 121, 3), "note": "Introduces the sixfold refrain of 'shamar' (keep/guard)."},
            {"label": "IV", "pair": "III", "heading": "Keeper of Israel → Neither Slumber Nor Sleep", "ref": (19, 121, 4), "note": "Echoes and deepens the sleepless watchfulness."},
            {"label": "V", "pair": "VI", "heading": "Shade by Day & Moon by Night", "ref": (19, 121, 6), "note": "Total merism: every hour of sun and nightfall covered."},
            {"label": "VI", "pair": "V", "heading": "Going Out & Coming In Forevermore", "ref": (19, 121, 8), "note": "The staircase opens onto eternity."},
        ],
    },
    {
        "id": "struct-phil-2",
        "title": "The Great Descent & Exaltation",
        "subtitle": "Philippians 2:6–11 · The V-Shaped Christ Hymn",
        "book": 50, "chapter": 2, "verse": 8,
        "refLabel": "Philippians 2:6–11",
        "pattern": "chiasm",
        "moods": ["Wonder", "Lament"],
        "insight": "One of the earliest Christian hymns traces a breathtaking downward arc from the form of God to a Roman cross — before God Himself reverses gravity at the lowest point.",
        "tiers": [
            {"label": "↓ 1", "pair": "↑ 1", "heading": "In the Form of God", "ref": (50, 2, 6), "note": "Did not grasp equality with God for self-advantage."},
            {"label": "↓ 2", "pair": "↑ 2", "heading": "Emptied Himself · Form of a Servant", "ref": (50, 2, 7), "note": "Greek 'ekenosen' — poured Himself out in human likeness."},
            {"label": "X", "pair": None, "heading": "NADIR · Even the Death of the Cross", "ref": (50, 2, 8), "note": "The absolute lowest rung of ancient shame becomes the turning point of history."},
            {"label": "↑ 2", "pair": "↓ 2", "heading": "Highly Exalted · The Name Above Every Name", "ref": (50, 2, 9), "note": "Notice who acts now: 'Wherefore God also hath highly exalted him.'"},
            {"label": "↑ 1", "pair": "↓ 1", "heading": "Every Knee Bow & Every Tongue Confess", "ref": (50, 2, 10), "note": "Echoes Isaiah 45:23 — cosmic worship to the glory of the Father."},
        ],
    },
    {
        "id": "struct-beatitudes",
        "title": "The Kingdom Envelope",
        "subtitle": "Matthew 5:3–10 · Balanced Quartets & Inclusio",
        "book": 40, "chapter": 5, "verse": 3,
        "refLabel": "Matthew 5:3–10",
        "pattern": "parallel",
        "moods": ["Wisdom", "Parables"],
        "insight": "Eight Beatitudes form two four-line stanzas of exactly 36 Greek words each, framed top and bottom by the present-tense promise: 'theirs IS the kingdom of heaven.'",
        "tiers": [
            {"label": "A", "pair": "A′", "heading": "Poor in Spirit · Theirs IS the Kingdom", "ref": (40, 5, 3), "note": "Opening bookend in the present tense."},
            {"label": "B", "pair": "B′", "heading": "Mourning, Meek & Hungering for Righteousness", "ref": (40, 5, 6), "note": "First quartet: empty hands oriented toward God."},
            {"label": "B′", "pair": "B", "heading": "Merciful, Pure in Heart & Peacemakers", "ref": (40, 5, 9), "note": "Second quartet: active mercy flowing toward neighbors."},
            {"label": "A′", "pair": "A", "heading": "Persecuted for Righteousness · Theirs IS the Kingdom", "ref": (40, 5, 10), "note": "Closing bookend seals the whole composition."},
        ],
    },
    {
        "id": "struct-isaiah-6",
        "title": "Vision, Undoing & Calling",
        "subtitle": "Isaiah 6:1–8 · Four Movements of Sacred Encounter",
        "book": 23, "chapter": 6, "verse": 3,
        "refLabel": "Isaiah 6:1–8",
        "pattern": "steps",
        "moods": ["Wonder", "Prophetic Imagery"],
        "insight": "True encounter with holiness follows an unhurried liturgical sequence: awe precedes honesty, grace precedes commissioning.",
        "tiers": [
            {"label": "1", "pair": "4", "heading": "Awe · High and Lifted Up", "ref": (23, 6, 1), "note": "In the year an earthly king died, Isaiah sees the undying King."},
            {"label": "2", "pair": "3", "heading": "Undoing · Woe Is Me, Unclean Lips", "ref": (23, 6, 5), "note": "Nearness to pure light reveals every hidden fracture."},
            {"label": "3", "pair": "2", "heading": "Cleansing · Live Coal from the Altar", "ref": (23, 6, 7), "note": "Mercy initiates what human effort could never scrub clean."},
            {"label": "4", "pair": "1", "heading": "Sending · Here Am I; Send Me", "ref": (23, 6, 8), "note": "Forgiven lips become willing messengers."},
        ],
    },
    {
        "id": "struct-psalm-139",
        "title": "Four Horizons of Being Known",
        "subtitle": "Psalm 139 · From Interior Depth to Cosmic Distance",
        "book": 19, "chapter": 139, "verse": 14,
        "refLabel": "Psalm 139:1–18",
        "pattern": "parallel",
        "moods": ["Wonder", "Peace"],
        "insight": "Four six-verse stanzas expand outward and inward at once: God knows every word before it forms, meets us beyond the dawn, and wove us in secret.",
        "tiers": [
            {"label": "I", "pair": "IV", "heading": "Searched & Known (vv.1–6)", "ref": (19, 139, 1), "note": "Every sitting down, rising up, and half-formed thought."},
            {"label": "II", "pair": "III", "heading": "Wings of the Morning (vv.7–12)", "ref": (19, 139, 9), "note": "Even darkness is not dark to Thee."},
            {"label": "III", "pair": "II", "heading": "Fearfully & Wonderfully Made (vv.13–16)", "ref": (19, 139, 14), "note": "Intricately woven like tapestry in the hidden depths."},
            {"label": "IV", "pair": "I", "heading": "Precious Thoughts Like Sand (vv.17–18)", "ref": (19, 139, 17), "note": "Waking to find God still present."},
        ],
    },
    {
        "id": "struct-1cor-13",
        "title": "The Architecture of Love",
        "subtitle": "1 Corinthians 13 · Three Movements in Prose-Poetry",
        "book": 46, "chapter": 13, "verse": 4,
        "refLabel": "1 Corinthians 13:1–13",
        "pattern": "chiasm",
        "moods": ["Wisdom", "Peace"],
        "insight": "Paul surrounds his portrait of love with two contrasting frames: dazzling gifts that ring hollow without love, and partial sight destined to give way to face-to-face knowing.",
        "tiers": [
            {"label": "A", "pair": "A′", "heading": "Sounding Brass Without Love (vv.1–3)", "ref": (46, 13, 1), "note": "Eloquence, knowledge, and sacrifice empty without agape."},
            {"label": "X", "pair": None, "heading": "CENTER · Fifteen Verbs of Love (vv.4–7)", "ref": (46, 13, 4), "note": "In Greek, every trait here is a verb — love is not a mood, it is practiced action."},
            {"label": "A′", "pair": "A", "heading": "Through a Glass Darkly → Face to Face (vv.8–13)", "ref": (46, 13, 12), "note": "Prophecies and tongues cease; faith, hope, and love abide."},
        ],
    },
    {
        "id": "struct-eccl-3",
        "title": "Fourteen Polarities of Time",
        "subtitle": "Ecclesiastes 3:1–8 · Seven Pairs of Contrasts",
        "book": 21, "chapter": 3, "verse": 1,
        "refLabel": "Ecclesiastes 3:1–11",
        "pattern": "parallel",
        "moods": ["Wisdom", "Lament"],
        "insight": "Fourteen opposite pairs (2 × 7, the number of completeness) cover the full span of human experience — leading to v.11: 'He hath set eternity in their heart.'",
        "tiers": [
            {"label": "1–2", "pair": "1–2", "heading": "Born & Die · Plant & Pluck Up", "ref": (21, 3, 2), "note": "The biological bounds of every living thing."},
            {"label": "3–4", "pair": "3–4", "heading": "Weep & Laugh · Mourn & Dance", "ref": (21, 3, 4), "note": "Grief and joy each have their legitimate hour."},
            {"label": "5–6", "pair": "5–6", "heading": "Keep Silence & Speak · Embrace & Refrain", "ref": (21, 3, 7), "note": "Wisdom knows when words heal and when quiet serves."},
            {"label": "∞", "pair": None, "heading": "HORIZON · Beautiful in His Time", "ref": (21, 3, 11), "note": "Eternity aches inside mortal time."},
        ],
    },
]

TIMELINES_DEF = [
    {
        "id": "time-light",
        "title": "The Thread of Light",
        "subtitle": "From the first spoken dawn to a city needing no sun",
        "moods": ["Creation", "Wonder", "Prophetic Imagery"],
        "insight": "Trace a single golden motif from the very first page of Scripture to the very last.",
        "waypoints": [
            {"era": "Creation", "label": "First Dawn", "ref": (1, 1, 3)},
            {"era": "Exodus", "label": "Pillar of Fire", "ref": (2, 13, 21)},
            {"era": "Psalms", "label": "My Light & Salvation", "ref": (19, 27, 1)},
            {"era": "Prophets", "label": "Arise, Shine", "ref": (23, 60, 1)},
            {"era": "Gospels", "label": "Unconquered Light", "ref": (43, 1, 5)},
            {"era": "New Creation", "label": "No Night There", "ref": (66, 22, 5)},
        ],
    },
    {
        "id": "time-garden",
        "title": "From Garden to Garden-City",
        "subtitle": "The Bible begins beside a river and ends beside the River of Life",
        "moods": ["Creation", "Prophetic Imagery"],
        "insight": "Scripture does not merely rewind to Eden — it heals history into a garden-city where heaven and earth dwell together.",
        "waypoints": [
            {"era": "Genesis", "label": "Eden Planted", "ref": (1, 2, 8)},
            {"era": "Exile", "label": "Way Guarded", "ref": (1, 3, 24)},
            {"era": "Prophets", "label": "Desert Blossoms", "ref": (23, 35, 1)},
            {"era": "Passion", "label": "Gethsemane", "ref": (40, 26, 36)},
            {"era": "Resurrection", "label": "Garden Tomb", "ref": (43, 19, 41)},
            {"era": "Consummation", "label": "Tree of Life", "ref": (66, 22, 2)},
        ],
    },
    {
        "id": "time-shepherd",
        "title": "The Shepherd Across a Millennium",
        "subtitle": "How Israel's quietest image became the face of God's care",
        "moods": ["Peace", "Prophetic Imagery"],
        "insight": "Kings boasted of chariots; Israel's God chose the humility of a shepherd carrying lambs close to His chest.",
        "waypoints": [
            {"era": "Patriarchs", "label": "Jacob's Blessing", "ref": (1, 48, 15)},
            {"era": "Kingdom", "label": "Still Waters", "ref": (19, 23, 1)},
            {"era": "Exile", "label": "Carried in His Bosom", "ref": (23, 40, 11)},
            {"era": "Promise", "label": "I Myself Will Seek", "ref": (26, 34, 11)},
            {"era": "Gospels", "label": "The Good Shepherd", "ref": (43, 10, 11)},
            {"era": "Revelation", "label": "Living Fountains", "ref": (66, 7, 17)},
        ],
    },
    {
        "id": "time-wilderness",
        "title": "Stations of the Wilderness",
        "subtitle": "Learning daily bread between Egypt and Promise",
        "moods": ["Lament", "Wonder", "Peace"],
        "insight": "The desert was never wasted mileage — it was the quiet classroom where former slaves learned to trust daily grace.",
        "waypoints": [
            {"era": "Shore", "label": "Stand Still at the Sea", "ref": (2, 14, 13)},
            {"era": "Marah", "label": "Bitter Made Sweet", "ref": (2, 15, 25)},
            {"era": "Wilderness", "label": "Morning Manna", "ref": (2, 16, 15)},
            {"era": "Sinai", "label": "Fire & Cloud", "ref": (2, 19, 18)},
            {"era": "Tabernacle", "label": "Glory Fills the Tent", "ref": (2, 40, 34)},
        ],
    },
    {
        "id": "time-parables",
        "title": "The Hidden Kingdom in Parables",
        "subtitle": "Seeds, yeast, buried treasure, and a running father",
        "moods": ["Parables", "Wisdom"],
        "insight": "Jesus rarely lectured in abstractions — He told stories ordinary enough to remember for a lifetime and deep enough to unsettle every assumption.",
        "waypoints": [
            {"era": "Galilee", "label": "The Sower", "ref": (40, 13, 3)},
            {"era": "Smallness", "label": "Mustard Seed", "ref": (40, 13, 31)},
            {"era": "Joy", "label": "Treasure in a Field", "ref": (40, 13, 44)},
            {"era": "Mercy", "label": "Good Samaritan", "ref": (42, 10, 33)},
            {"era": "Homecoming", "label": "The Waiting Father", "ref": (42, 15, 20)},
        ],
    },
    {
        "id": "time-lament",
        "title": "Songs in the Night",
        "subtitle": "How Scripture gives honest language to grief without rushing hope",
        "moods": ["Lament", "Peace"],
        "insight": "Over a third of the Psalms are laments. The Bible never shames honest tears — it carries them into God's presence until morning.",
        "waypoints": [
            {"era": "Job", "label": "Honest Dust", "ref": (18, 19, 25)},
            {"era": "David", "label": "How Long, O LORD?", "ref": (19, 13, 1)},
            {"era": "Korah", "label": "Why Cast Down?", "ref": (19, 42, 11)},
            {"era": "Jeremiah", "label": "New Every Morning", "ref": (25, 3, 22)},
            {"era": "Habakkuk", "label": "Though the Fig Tree Blossom Not", "ref": (35, 3, 17)},
            {"era": "Paul", "label": "Weight of Glory", "ref": (47, 4, 17)},
        ],
    },
    {
        "id": "time-presence",
        "title": "Where Heaven Meets Earth",
        "subtitle": "From tent to stone temple to incarnate Word to living sanctuary",
        "moods": ["Wonder", "Prophetic Imagery"],
        "insight": "The deepest longing of the biblical narrative is 'Immanuel' — God dwelling right in the midst of His people.",
        "waypoints": [
            {"era": "Wilderness", "label": "The Tabernacle", "ref": (2, 40, 34)},
            {"era": "Jerusalem", "label": "Solomon's Temple", "ref": (11, 8, 10)},
            {"era": "Incarnation", "label": "Pitched His Tent Among Us", "ref": (43, 1, 14)},
            {"era": "Church", "label": "Living Stones", "ref": (60, 2, 5)},
            {"era": "New Jerusalem", "label": "God Himself Is the Temple", "ref": (66, 21, 22)},
        ],
    },
    {
        "id": "time-wisdom",
        "title": "The Path of Wisdom",
        "subtitle": "Where is wisdom found, and what is the place of understanding?",
        "moods": ["Wisdom"],
        "insight": "Biblical wisdom begins not with cleverness, but with awe — and ends in the gentle humility of Christ.",
        "waypoints": [
            {"era": "Job", "label": "Hidden Beyond Mines", "ref": (18, 28, 12)},
            {"era": "Proverbs", "label": "Beginning of Knowledge", "ref": (20, 1, 7)},
            {"era": "Creation", "label": "Master Artisan", "ref": (20, 8, 30)},
            {"era": "James", "label": "Ask Generously", "ref": (59, 1, 5)},
            {"era": "Colossians", "label": "All Treasures Hidden in Him", "ref": (51, 2, 3)},
        ],
    },
]

# Extra key verses used by Art Plates (ensures full word-study + cross-refs in verseStudy.json)
ART_PLATE_VERSES = [
    (1, 1, 3), (1, 1, 27), (1, 9, 13), (1, 28, 12), (2, 3, 2), (2, 14, 21),
    (19, 19, 1), (19, 23, 2), (19, 46, 1), (19, 104, 24), (19, 137, 1),
    (20, 8, 27), (23, 6, 1), (23, 40, 28), (23, 55, 1), (25, 3, 22),
    (26, 1, 28), (26, 37, 5), (27, 6, 22),
    (40, 4, 19), (40, 6, 28), (40, 8, 26), (40, 9, 9), (40, 14, 27), (40, 26, 39),
    (42, 1, 28), (42, 2, 10), (42, 10, 33), (42, 10, 42), (42, 15, 20), (42, 24, 30),
    (43, 1, 5), (43, 1, 14), (43, 10, 11), (43, 13, 5), (66, 21, 1), (66, 22, 1),
]


def main():
    print(f"Unpacking {DB_GZ}...")
    with tempfile.NamedTemporaryFile(suffix=".sqlite", delete=False) as tmp:
        db_path = tmp.name

    try:
        with gzip.open(DB_GZ, "rb") as f_in, open(db_path, "wb") as f_out:
            shutil.copyfileobj(f_in, f_out)

        conn = sqlite3.connect(db_path)
        cur = conn.cursor()

        # 1. Books & Full KJV
        book_rows = cur.execute("SELECT id, abbrev, name FROM books ORDER BY id").fetchall()
        book_name_by_id = {b[0]: b[2] for b in book_rows}
        book_abbrev_by_id = {b[0]: b[1] for b in book_rows}

        verse_rows = cur.execute(
            "SELECT book, chapter, verse, text FROM verses ORDER BY book, chapter, verse"
        ).fetchall()

        kjv_map: dict[tuple[int, int, int], str] = {}
        chapters_by_book: dict[int, dict[int, list[str]]] = {}
        for b, ch, v, txt in verse_rows:
            kjv_map[(b, ch, v)] = txt
            chapters_by_book.setdefault(b, {}).setdefault(ch, []).append(txt)

        books_meta = []
        kjv_array = []
        for b_id, abbrev, name in book_rows:
            div, color, test = get_division(b_id)
            ch_dict = chapters_by_book[b_id]
            ch_list = [ch_dict[c] for c in sorted(ch_dict)]
            books_meta.append({
                "id": b_id,
                "abbrev": abbrev,
                "name": name,
                "testament": test,
                "division": div,
                "divisionColor": color,
                "chapters": len(ch_list),
            })
            kjv_array.append(ch_list)

        (OUT_DIR / "books.json").write_text(
            json.dumps(books_meta, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
        )
        (OUT_DIR / "kjv.json").write_text(
            json.dumps(kjv_array, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
        )
        print(f"Wrote books.json ({len(books_meta)} books) and kjv.json ({len(verse_rows)} verses)")

        def fmt_ref(b: int, c: int, v: int) -> str:
            return f"{book_name_by_id[b]} {c}:{v}"

        def vkey(b: int, c: int, v: int) -> str:
            return f"{b}:{c}:{v}"

        # Track every verse we want full word-study + TSK data for
        study_verses: set[tuple[int, int, int]] = set(ART_PLATE_VERSES)

        # 2. Constellations from REAL TSK xrefs
        constellations = []
        for seed in CONSTELLATION_SEEDS:
            b, c, v = seed["book"], seed["chapter"], seed["verse"]
            study_verses.add((b, c, v))
            anchor_text = kjv_map[(b, c, v)]

            # Bidirectional TSK xrefs for richest graph
            out_refs = cur.execute(
                """SELECT to_book, to_chapter, to_verse FROM xrefs
                   WHERE from_book=? AND from_chapter=? AND from_verse=?""",
                (b, c, v),
            ).fetchall()
            in_refs = cur.execute(
                """SELECT from_book, from_chapter, from_verse FROM xrefs
                   WHERE to_book=? AND to_chapter=? AND to_verse=?""",
                (b, c, v),
            ).fetchall()

            all_targets = list(dict.fromkeys(out_refs + in_refs))
            all_targets = [t for t in all_targets if t != (b, c, v) and t in kjv_map]

            # Ribbon counts across all 66 books
            ribbon_counts: dict[int, int] = {}
            for tb, _, _ in all_targets:
                ribbon_counts[tb] = ribbon_counts.get(tb, 0) + 1
            book_ribbon = [{"bookId": bid, "count": cnt} for bid, cnt in sorted(ribbon_counts.items())]

            # Select 9 diverse, compelling satellite nodes (prefer cross-testament & unique books!)
            _, _, anchor_test = get_division(b)
            seen_books: set[int] = set()
            cross_test_nodes = []
            same_test_nodes = []
            for tb, tc, tv in all_targets:
                if tb in seen_books:
                    continue
                div, color, test = get_division(tb)
                node = {
                    "book": tb,
                    "chapter": tc,
                    "verse": tv,
                    "ref": fmt_ref(tb, tc, tv),
                    "bookName": book_name_by_id[tb],
                    "abbrev": book_abbrev_by_id[tb],
                    "testament": test,
                    "division": div,
                    "divisionColor": color,
                    "text": clean_kjv_plain(kjv_map[(tb, tc, tv)]),
                    "bookDistance": abs(tb - b),
                }
                seen_books.add(tb)
                if test != anchor_test:
                    cross_test_nodes.append(node)
                else:
                    same_test_nodes.append(node)

            # Balance up to 5 cross-testament + 4 same-testament (total up to 9 nodes)
            selected = cross_test_nodes[:5] + same_test_nodes[:4]
            if len(selected) < 8:
                remaining = [n for n in (cross_test_nodes[5:] + same_test_nodes[4:])]
                selected.extend(remaining[: 9 - len(selected)])
            selected.sort(key=lambda n: (n["book"], n["chapter"], n["verse"]))

            for n in selected:
                study_verses.add((n["book"], n["chapter"], n["verse"]))

            div, color, test = get_division(b)
            constellations.append({
                "id": seed["id"],
                "type": "constellation",
                "title": seed["title"],
                "subtitle": seed["subtitle"],
                "insight": seed["insight"],
                "moods": seed["moods"],
                "anchor": {
                    "book": b,
                    "chapter": c,
                    "verse": v,
                    "ref": fmt_ref(b, c, v),
                    "bookName": book_name_by_id[b],
                    "testament": test,
                    "division": div,
                    "divisionColor": color,
                    "text": clean_kjv_plain(anchor_text),
                    "rawText": anchor_text,
                },
                "totalXrefs": len(all_targets),
                "bookRibbon": book_ribbon,
                "nodes": selected,
            })

        (OUT_DIR / "constellations.json").write_text(
            json.dumps(constellations, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
        )
        print(f"Wrote constellations.json ({len(constellations)} constellations)")

        # 3. Hebrew / Greek Word Spotlights from REAL strongs + BDB/Thayer + verse_words
        words_out = []
        for ws in WORD_SEEDS:
            code = ws["strongs"]
            lang = code[0]
            num = int(code[1:])
            st_row = cur.execute(
                "SELECT lemma, pronunciation, definition FROM strongs WHERE lang=? AND num=?",
                (lang, num),
            ).fetchone()
            mod = "BDB" if lang == "H" else "Thayer"
            lex_row = cur.execute(
                "SELECT text FROM entries WHERE module=? AND headword=?", (mod, code)
            ).fetchone()
            lex_raw = lex_row[0] if lex_row else None

            # Real occurrence counts across all 66 books (handle space-separated strongs codes)
            like_exact = f"% {code} %"
            occ_rows = cur.execute(
                """SELECT book, COUNT(*) FROM verse_words
                   WHERE strongs = ? OR (' ' || strongs || ' ') LIKE ?
                   GROUP BY book""",
                (code, like_exact),
            ).fetchall()
            book_counts = [0] * 66
            total_occ = 0
            for bid, cnt in occ_rows:
                if 1 <= bid <= 66:
                    book_counts[bid - 1] = cnt
                    total_occ += cnt

            script_word = extract_script_headword(lex_raw, ws["transliteration"], code)
            lex_summary = extract_lexicon_summary(lex_raw, st_row[2] if st_row else "", code)

            anchors_out = []
            for ab, ac, av in ws["anchors"]:
                study_verses.add((ab, ac, av))
                raw_txt = kjv_map[(ab, ac, av)]
                w_spans = cur.execute(
                    """SELECT start, end_pos, strongs FROM verse_words
                       WHERE book=? AND chapter=? AND verse=? ORDER BY i""",
                    (ab, ac, av),
                ).fetchall()
                highlights = []
                for s_pos, e_pos, st_str in w_spans:
                    if code in st_str.split():
                        highlights.append([s_pos, e_pos])
                anchors_out.append({
                    "book": ab,
                    "chapter": ac,
                    "verse": av,
                    "ref": fmt_ref(ab, ac, av),
                    "rawText": raw_txt,
                    "text": clean_kjv_plain(raw_txt),
                    "highlights": highlights,
                })

            words_out.append({
                "id": ws["id"],
                "type": "word",
                "strongs": code,
                "language": "Hebrew" if lang == "H" else "Greek",
                "script": script_word,
                "transliteration": ws["transliteration"],
                "pronunciation": st_row[1] if st_row else "",
                "gloss": ws["gloss"],
                "strongsDef": (st_row[2] if st_row else "").strip(),
                "lexiconSource": "Brown-Driver-Briggs (Open Scriptures, CC BY 4.0)" if lang == "H" else "Thayer's Greek Lexicon (CC0)",
                "lexiconNote": lex_summary,
                "reflection": ws["reflection"],
                "moods": ws["moods"],
                "totalOccurrences": total_occ,
                "bookCounts": book_counts,
                "anchors": anchors_out,
            })

        (OUT_DIR / "words.json").write_text(
            json.dumps(words_out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
        )
        print(f"Wrote words.json ({len(words_out)} Hebrew/Greek word spotlights)")

        # 4. Poetic & Chiastic Structures
        structures_out = []
        for sdef in STRUCTURES_DEF:
            study_verses.add((sdef["book"], sdef["chapter"], sdef["verse"]))
            tiers_out = []
            for t in sdef["tiers"]:
                tb, tc, tv = t["ref"]
                study_verses.add((tb, tc, tv))
                tiers_out.append({
                    "label": t["label"],
                    "pair": t["pair"],
                    "heading": t["heading"],
                    "book": tb,
                    "chapter": tc,
                    "verse": tv,
                    "ref": fmt_ref(tb, tc, tv),
                    "text": clean_kjv_plain(kjv_map[(tb, tc, tv)]),
                    "note": t["note"],
                })
            structures_out.append({
                "id": sdef["id"],
                "type": "structure",
                "title": sdef["title"],
                "subtitle": sdef["subtitle"],
                "book": sdef["book"],
                "chapter": sdef["chapter"],
                "verse": sdef["verse"],
                "ref": sdef["refLabel"],
                "pattern": sdef["pattern"],
                "moods": sdef["moods"],
                "insight": sdef["insight"],
                "tiers": tiers_out,
            })

        (OUT_DIR / "structures.json").write_text(
            json.dumps(structures_out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
        )
        print(f"Wrote structures.json ({len(structures_out)} poetic structures)")

        # 5. Sacred Timelines
        timelines_out = []
        for tdef in TIMELINES_DEF:
            wps_out = []
            for wp in tdef["waypoints"]:
                wb, wc, wv = wp["ref"]
                study_verses.add((wb, wc, wv))
                div, color, test = get_division(wb)
                wps_out.append({
                    "era": wp["era"],
                    "label": wp["label"],
                    "book": wb,
                    "chapter": wc,
                    "verse": wv,
                    "ref": fmt_ref(wb, wc, wv),
                    "testament": test,
                    "divisionColor": color,
                    "text": clean_kjv_plain(kjv_map[(wb, wc, wv)]),
                })
            first_wp = wps_out[0]
            timelines_out.append({
                "id": tdef["id"],
                "type": "timeline",
                "title": tdef["title"],
                "subtitle": tdef["subtitle"],
                "book": first_wp["book"],
                "chapter": first_wp["chapter"],
                "verse": first_wp["verse"],
                "ref": f"{wps_out[0]['ref']} → {wps_out[-1]['ref']}",
                "moods": tdef["moods"],
                "insight": tdef["insight"],
                "waypoints": wps_out,
            })

        (OUT_DIR / "timelines.json").write_text(
            json.dumps(timelines_out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
        )
        print(f"Wrote timelines.json ({len(timelines_out)} sacred timelines)")

        # 6. Pre-extracted Word Study + TSK Cross-Refs for every featured verse
        strongs_cache: dict[str, dict] = {}
        verse_study: dict[str, dict] = {}

        def get_strongs_entry(code: str) -> dict | None:
            if code in strongs_cache:
                return strongs_cache[code]
            if not code or code[0] not in ("H", "G") or not code[1:].isdigit():
                return None
            lang = code[0]
            num = int(code[1:])
            st = cur.execute(
                "SELECT lemma, pronunciation, definition FROM strongs WHERE lang=? AND num=?",
                (lang, num),
            ).fetchone()
            if not st:
                return None
            mod = "BDB" if lang == "H" else "Thayer"
            lex = cur.execute(
                "SELECT text FROM entries WHERE module=? AND headword=?", (mod, code)
            ).fetchone()
            lex_raw = lex[0] if lex else None
            entry = {
                "code": code,
                "lang": "Hebrew" if lang == "H" else "Greek",
                "script": extract_script_headword(lex_raw, st[0], code),
                "lemma": st[0],
                "pronunciation": st[1],
                "def": st[2].strip(),
                "lex": extract_lexicon_summary(lex_raw, st[2], code),
            }
            strongs_cache[code] = entry
            return entry

        for b, c, v in sorted(study_verses):
            if (b, c, v) not in kjv_map:
                continue
            raw_txt = kjv_map[(b, c, v)]
            w_rows = cur.execute(
                """SELECT start, end_pos, strongs FROM verse_words
                   WHERE book=? AND chapter=? AND verse=? ORDER BY i""",
                (b, c, v),
            ).fetchall()
            words_list = []
            for s_pos, e_pos, st_str in w_rows:
                codes = [x for x in st_str.split() if x != "H853"]
                if not codes:
                    continue
                primary = codes[0]
                if get_strongs_entry(primary):
                    words_list.append({
                        "s": s_pos,
                        "e": e_pos,
                        "w": raw_txt[s_pos:e_pos].strip(),
                        "c": primary,
                    })

            # Top 10 TSK cross-references
            xr_rows = cur.execute(
                """SELECT to_book, to_chapter, to_verse FROM xrefs
                   WHERE from_book=? AND from_chapter=? AND from_verse=?
                   LIMIT 20""",
                (b, c, v),
            ).fetchall()
            if len(xr_rows) < 6:
                xr_in = cur.execute(
                    """SELECT from_book, from_chapter, from_verse FROM xrefs
                       WHERE to_book=? AND to_chapter=? AND to_verse=?
                       LIMIT 12""",
                    (b, c, v),
                ).fetchall()
                xr_rows = list(dict.fromkeys(xr_rows + xr_in))

            xrefs_clean = []
            seen_xr = set()
            for xb, xc, xv in xr_rows:
                if (xb, xc, xv) == (b, c, v) or (xb, xc, xv) in seen_xr or (xb, xc, xv) not in kjv_map:
                    continue
                seen_xr.add((xb, xc, xv))
                xrefs_clean.append([xb, xc, xv])
                if len(xrefs_clean) >= 10:
                    break

            verse_study[vkey(b, c, v)] = {
                "words": words_list,
                "xrefs": xrefs_clean,
            }

        study_payload = {
            "strongs": strongs_cache,
            "verses": verse_study,
        }
        (OUT_DIR / "verseStudy.json").write_text(
            json.dumps(study_payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
        )
        print(
            f"Wrote verseStudy.json ({len(verse_study)} featured verses, {len(strongs_cache)} unique Strong's definitions)"
        )

        conn.close()
    finally:
        if os.path.exists(db_path):
            os.unlink(db_path)


if __name__ == "__main__":
    main()
