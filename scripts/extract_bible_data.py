#!/usr/bin/env python3
"""
Extract compact offline KJV, full-Bible TSK cross-reference graph, 240 constellations,
200 Hebrew/Greek word spotlights, 18 poetic structures, 14 sacred timelines, and
Strong's/BDB/Thayer interlinear studies from /home/tim/Projects/bible-app/data/bible-app.sqlite.gz.
"""

import gzip
import json
import os
import re
import shutil
import sqlite3
import tempfile
from collections import defaultdict
from pathlib import Path

DB_GZ = Path("/home/tim/Projects/bible-app/data/bible-app.sqlite.gz")
OUT_DIR = Path(__file__).resolve().parent.parent / "src" / "data"
OUT_DIR.mkdir(parents=True, exist_ok=True)

BOOK_DIVISIONS = [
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
    if not raw_text:
        return strongs_def.strip()
    paragraphs = [p.strip() for p in raw_text.split("\n\n") if p.strip()]
    if code == "H2617" and len(paragraphs) > 1:
        paragraphs = [p for p in paragraphs if "shame, reproach" not in p]
    elif code == "H1254" and len(paragraphs) > 1:
        paragraphs = [p for p in paragraphs if "be fat" not in p]
    joined = "\n".join(paragraphs[:4])
    if len(joined) > 400:
        joined = joined[:397].rsplit(" ", 1)[0] + "…"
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
    m = re.match(r"^\[?([\u0590-\u05FF\uFB1D-\uFB4F\u0370-\u03FF\u1F00-\u1FFF\-]+)", first)
    if m:
        return m.group(1)
    return fallback


def infer_moods(text: str, book_id: int) -> list[str]:
    low = text.lower()
    moods = []
    if any(k in low for k in ("light", "heaven", "star", "earth", "sea", "created", "create", "morning", "waters", "breath", "sun", "moon", "garden", "tree")):
        moods.append("Creation")
    if any(k in low for k in ("peace", "rest", "still", "shepherd", "comfort", "trust", "refuge", "shelter", "sleep", "mercy", "lovingkindness", "grace", "quiet")):
        moods.append("Peace")
    if any(k in low for k in ("weep", "tear", "sorrow", "mourning", "trouble", "cry", "groan", "shadow", "affliction", "broken", "grief", "wilderness", "forsaken", "night")):
        moods.append("Lament")
    if any(k in low for k in ("wisdom", "wise", "understanding", "knowledge", "heart", "truth", "counsel", "season", "humble", "righteous", "path", "law", "word")):
        moods.append("Wisdom")
    if any(k in low for k in ("kingdom", "seed", "sower", "sheep", "flock", "vine", "treasure", "pearl", "prodigal", "neighbor", "neighbour", "feast", "wedding", "lamp")):
        moods.append("Parables")
    if any(k in low for k in ("glory", "holy", "throne", "angel", "fire", "vision", "behold", "cloud", "crown", "new jerusalem", "lamb", "trumpet", "eternal", "everlasting")):
        moods.append("Prophetic Imagery")
    if any(k in low for k in ("wonder", "marvel", "glory", "holy", "heaven", "light", "shining", "majesty", "praise", "mighty", "sing", "joy", "rejoice")):
        moods.append("Wonder")

    # Book-based gentle defaults
    if not moods:
        if book_id in (1, 18):
            moods = ["Creation", "Wonder"]
        elif book_id in (19,):
            moods = ["Peace", "Wonder"]
        elif book_id in (20, 21, 59):
            moods = ["Wisdom"]
        elif book_id in (23, 24, 25, 26, 27, 66):
            moods = ["Prophetic Imagery", "Wonder"]
        elif book_id in (40, 41, 42, 43):
            moods = ["Parables", "Wonder"]
        else:
            moods = ["Wisdom", "Peace"]

    # Deduplicate preserving order, max 3 moods
    out = []
    for m in moods:
        if m not in out:
            out.append(m)
    return out[:3]


def build_gloss_from_strongs(strongs_def: str) -> str:
    """Turn Strong's KJV gloss tail (`:--...`) into a crisp museum-grade 2-4 word gloss."""
    clean = re.sub(r"\s*\n\s*See [HG]\d+\s*$", "", strongs_def.strip(), flags=re.I)
    if ":--" in clean:
        tail = clean.split(":--", 1)[1].strip().rstrip(".")
        parts = [
            re.sub(r"\([^)]*\)|\[[^\]]*\]|X\s*", "", p).strip()
            for p in tail.split(",")
        ]
        parts = [p.title() for p in parts if 2 <= len(p) <= 24]
        dedup = []
        for p in parts:
            if p.lower() not in [d.lower() for d in dedup]:
                dedup.append(p)
        if dedup:
            return " · ".join(dedup[:3])
    # Fallback: first concise clause after semicolon
    pieces = [p.strip() for p in clean.split(";") if p.strip()]
    candidate = pieces[1] if len(pieces) > 1 else pieces[0]
    candidate = re.sub(r"\([^)]*\)", "", candidate).strip().rstrip(".,:")
    return candidate[:48].title() if candidate else "Biblical Term"


# ---------------------------------------------------------------------------
# Flagship Curated Seeds (preserved first in every pool!)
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
        "id": "word-selah", "strongs": "H5542", "transliteration": "Selah",
        "gloss": "Pause · Lift Up · Weigh in Silence", "moods": ["Peace", "Wonder"],
        "reflection": "Appearing 71 times in the Psalms and 3 times in Habakkuk, Selah interrupts the music so the heart can catch up to what was just sung.",
        "anchors": [(19, 46, 7), (19, 3, 2), (19, 62, 8), (35, 3, 3)],
    },
    {
        "id": "word-chesed", "strongs": "H2617", "transliteration": "Chesed",
        "gloss": "Steadfast Covenant Love · Lovingkindness", "moods": ["Peace", "Lament"],
        "reflection": "Too rich for a single English word, chesed unites loyal commitment, tender mercy, and unbreakable faithfulness — especially when undeserved.",
        "anchors": [(19, 23, 6), (25, 3, 22), (19, 136, 1), (33, 6, 8)],
    },
    {
        "id": "word-ruach", "strongs": "H7307", "transliteration": "Ruach",
        "gloss": "Breath · Wind · Living Spirit", "moods": ["Creation", "Wonder"],
        "reflection": "The same Hebrew word describes the wind sweeping the waters at Creation, the breath in your lungs, and the Spirit of God Himself.",
        "anchors": [(1, 1, 2), (19, 51, 11), (26, 37, 5), (19, 139, 7)],
    },
    {
        "id": "word-shalom", "strongs": "H7965", "transliteration": "Shalom",
        "gloss": "Wholeness · Restored Harmony · Peace", "moods": ["Peace", "Wisdom"],
        "reflection": "More than the absence of conflict, shalom names a world knitted back together — body, community, creation, and Creator in right harmony.",
        "anchors": [(4, 6, 26), (23, 26, 3), (19, 29, 11), (24, 29, 11)],
    },
    {
        "id": "word-kavod", "strongs": "H3519", "transliteration": "Kavod",
        "gloss": "Weight · Splendour · Radiant Glory", "moods": ["Wonder", "Prophetic Imagery"],
        "reflection": "Rooted in 'heaviness' or 'substance', kavod reminds us that God's glory is not airy spectacle — it is the truest, most substantial weight in reality.",
        "anchors": [(19, 19, 1), (23, 6, 3), (2, 33, 18), (35, 2, 14)],
    },
    {
        "id": "word-chokmah", "strongs": "H2451", "transliteration": "Chokmah",
        "gloss": "Artisan Skill · Discernment · Wisdom", "moods": ["Wisdom", "Creation"],
        "reflection": "First used in Exodus for craftsmen weaving beauty into the tabernacle, chokmah is practical skill in the art of living well before God.",
        "anchors": [(20, 3, 19), (20, 9, 10), (18, 28, 12), (19, 90, 12)],
    },
    {
        "id": "word-tehom", "strongs": "H8415", "transliteration": "Tehom",
        "gloss": "Primordial Deep · Unfathomed Abyss", "moods": ["Creation", "Lament"],
        "reflection": "From the dark waters of Genesis 1:2 to Jonah's descent and Psalm 42 ('Deep calleth unto deep'), tehom evokes awe and mystery.",
        "anchors": [(1, 1, 2), (19, 42, 7), (20, 8, 27), (19, 36, 6)],
    },
    {
        "id": "word-menuchah", "strongs": "H4496", "transliteration": "Menuchah",
        "gloss": "Resting-Place · Still Waters · Quiet Home", "moods": ["Peace"],
        "reflection": "In Psalm 23:2, 'still waters' is literally 'waters of menuchah' — not mere sleep, but settled belonging where anxious striving ends.",
        "anchors": [(19, 23, 2), (23, 32, 18), (19, 95, 11), (8, 1, 9)],
    },
    {
        "id": "word-bara", "strongs": "H1254", "transliteration": "Bara",
        "gloss": "To Create Anew (Exclusively God's Act)", "moods": ["Creation", "Wonder"],
        "reflection": "In Hebrew Scripture, bara is used exclusively with God as its subject — from fashioning galaxies in Genesis 1 to creating a clean heart in Psalm 51.",
        "anchors": [(1, 1, 1), (19, 51, 10), (23, 40, 26), (23, 65, 17)],
    },
    {
        "id": "word-logos", "strongs": "G3056", "transliteration": "Logos",
        "gloss": "Living Word · Meaning · Creative Speech", "moods": ["Creation", "Wonder", "Wisdom"],
        "reflection": "To Greeks, logos was the hidden rationality ordering the cosmos; to Hebrews, God's speaking word. John announces: that Word became flesh.",
        "anchors": [(43, 1, 1), (43, 1, 14), (58, 4, 12), (62, 1, 1)],
    },
    {
        "id": "word-agape", "strongs": "G26", "transliteration": "Agape",
        "gloss": "Self-Giving Love · Willing Another's Good", "moods": ["Peace", "Wisdom"],
        "reflection": "Rare in classical Greek literature, early Christians elevated agape to describe love defined not by impulse, but by steadfast self-gift.",
        "anchors": [(46, 13, 4), (45, 8, 39), (62, 4, 8), (43, 15, 13)],
    },
    {
        "id": "word-charis", "strongs": "G5485", "transliteration": "Charis",
        "gloss": "Grace · Beauty · Unmerited Gift", "moods": ["Peace", "Wonder"],
        "reflection": "Sharing a root with 'chara' (joy), charis names luminous favor poured out freely — turning obligation into gratitude.",
        "anchors": [(43, 1, 16), (47, 12, 9), (49, 2, 8), (58, 4, 16)],
    },
    {
        "id": "word-phos", "strongs": "G5457", "transliteration": "Phos",
        "gloss": "Radiance · Truth · Unconquerable Light", "moods": ["Creation", "Wonder", "Prophetic Imagery"],
        "reflection": "In John's Gospel and Epistles, phos is both beauty and clarity — light that darkness cannot comprehend or extinguish.",
        "anchors": [(43, 1, 5), (43, 8, 12), (40, 5, 14), (62, 1, 5)],
    },
    {
        "id": "word-eirene", "strongs": "G1515", "transliteration": "Eirene",
        "gloss": "Bound Together · Quietness · Peace", "moods": ["Peace"],
        "reflection": "The New Testament heir to Hebrew shalom: a peace that garrisons heart and mind even when circumstances remain turbulent.",
        "anchors": [(43, 14, 27), (50, 4, 7), (45, 5, 1), (51, 3, 15)],
    },
    {
        "id": "word-makarios", "strongs": "G3107", "transliteration": "Makarios",
        "gloss": "Deeply Blessed · Flourishing in God", "moods": ["Wisdom", "Parables"],
        "reflection": "Opening every Beatitude, makarios declares an upside-down flourishing: not lucky circumstance, but deep groundedness in the Kingdom.",
        "anchors": [(40, 5, 3), (40, 5, 8), (40, 5, 9), (66, 1, 3)],
    },
    {
        "id": "word-hypomone", "strongs": "G5281", "transliteration": "Hypomone",
        "gloss": "Remaining Under · Brave Endurance", "moods": ["Lament", "Wisdom"],
        "reflection": "Literally 'remaining beneath' a weight without collapsing — active, hopeful steadfastness that matures character.",
        "anchors": [(45, 5, 3), (59, 1, 3), (58, 12, 1), (42, 8, 15)],
    },
    {
        "id": "word-metanoia", "strongs": "G3341", "transliteration": "Metanoia",
        "gloss": "A New Mind · Turning Around", "moods": ["Parables", "Wisdom"],
        "reflection": "Far deeper than mere regret, metanoia ('meta' + 'nous') means perceiving reality anew and turning the whole compass of one's life homeward.",
        "anchors": [(40, 3, 8), (42, 15, 7), (45, 2, 4), (44, 11, 18)],
    },
    {
        "id": "word-splanchnizomai", "strongs": "G4697", "transliteration": "Splanchnizomai",
        "gloss": "Moved in One's Deepest Being · Visceral Compassion", "moods": ["Parables", "Lament"],
        "reflection": "In the Gospels, this vivid verb appears almost exclusively for Jesus — and for the father running to embrace the prodigal son.",
        "anchors": [(42, 15, 20), (42, 10, 33), (40, 9, 36), (41, 1, 41)],
    },
]

# Curated rich thematic Hebrew & Greek Strong's codes to auto-expand up to ~200 spotlights
CURATED_EXTRA_STRONGS = [
    # Rich Hebrew poetic, creation, worship, lament & wisdom vocabulary
    "H216", "H160", "H530", "H1285", "H1293", "H1350", "H1524", "H1697", "H1870", "H1984",
    "H2142", "H2167", "H2264", "H2388", "H2416", "H2580", "H2620", "H2896", "H2919", "H3034",
    "H3045", "H3072", "H3117", "H3205", "H3374", "H3444", "H3467", "H3556", "H3671", "H3820",
    "H3956", "H4024", "H4043", "H4159", "H4268", "H430", "H4325", "H4397", "H4467", "H4581",
    "H4686", "H4720", "H4726", "H4941", "H5159", "H5162", "H5216", "H5315", "H5375", "H5397",
    "H5414", "H5553", "H5643", "H5769", "H5828", "H5869", "H5999", "H6035", "H6041", "H6051",
    "H6153", "H6286", "H6440", "H6529", "H6662", "H6664", "H6666", "H6697", "H6738", "H6862",
    "H6918", "H6944", "H6960", "H7121", "H7200", "H7355", "H7356", "H7440", "H7462", "H7495",
    "H7522", "H7676", "H7785", "H7837", "H7892", "H7931", "H8057", "H8064", "H8085", "H8104",
    "H8121", "H8416", "H8451", "H8549", "H8605", "H8615", "H8643", "H1832", "H1588", "H6086",
    "H5104", "H4599", "H2022", "H784", "H3899", "H3196", "H8081", "H6509", "H2790", "H1824",
    # Rich Greek Gospel, Epistle & Revelation vocabulary
    "G225", "G2222", "G4102", "G1680", "G5479", "G1656", "G1391", "G932", "G4151", "G3874",
    "G373", "G2537", "G3306", "G740", "G288", "G5204", "G4166", "G4263", "G286", "G721",
    "G792", "G2246", "G3772", "G2362", "G4735", "G4678", "G1108", "G1343", "G4991", "G629",
    "G859", "G2643", "G2842", "G3466", "G602", "G386", "G166", "G40", "G5046", "G5012",
    "G4236", "G5544", "G19", "G3115", "G1466", "G4335", "G2169", "G136", "G5215", "G5568",
    "G2098", "G3141", "G3101", "G2588", "G5590", "G3563", "G4983", "G4561", "G4716", "G1242",
    "G1860", "G2817", "G5206", "G472", "G2347", "G2805", "G1144", "G3997", "G2390", "G4982",
    "G2212", "G2147", "G1492", "G1097", "G3037", "G4073", "G2344", "G3135", "G4690", "G2590",
    "G3088", "G4442", "G3507", "G4215", "G4077", "G3586", "G1504", "G4138", "G2758", "G3339",
    "G3936", "G4352", "G2127", "G2513", "G5463", "G5368", "G25", "G1325", "G3588",
]

STRUCTURES_DEF = [
    {
        "id": "struct-psalm-23", "title": "The Shepherd's Valley Pivot",
        "subtitle": "Psalm 23 · Concentric Chiasm", "book": 19, "chapter": 23, "verse": 4,
        "refLabel": "Psalm 23:1–6", "pattern": "chiasm", "moods": ["Peace", "Lament"],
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
        "id": "struct-genesis-1", "title": "Forming & Filling",
        "subtitle": "Genesis 1 · Six-Day Parallel Matrix + Sabbath Crown", "book": 1, "chapter": 1, "verse": 1,
        "refLabel": "Genesis 1:3–2:3", "pattern": "parallel", "moods": ["Creation", "Wonder"],
        "insight": "Genesis 1 is sculpted like a cathedral: Days 1–3 resolve 'without form' by carving three realms, while Days 4–6 resolve 'void' by filling each matching realm with rulers — crowned by Day 7 rest.",
        "tiers": [
            {"label": "1 ↔ 4", "pair": "1 ↔ 4", "heading": "Light & Darkness  ↔  Sun, Moon & Stars", "ref": (1, 1, 3), "note": "Day 1 creates time and light; Day 4 appoints celestial lamps to govern them (v.14)."},
            {"label": "2 ↔ 5", "pair": "2 ↔ 5", "heading": "Sky & Sea  ↔  Birds & Sea Creatures", "ref": (1, 1, 6), "note": "Day 2 parts waters above and below; Day 5 fills ocean depths and open sky with life (v.20)."},
            {"label": "3 ↔ 6", "pair": "3 ↔ 6", "heading": "Dry Land & Flora  ↔  Land Animals & Humanity", "ref": (1, 1, 9), "note": "Day 3 raises fertile earth; Day 6 populates it with creatures and God's image-bearers (v.26)."},
            {"label": "7", "pair": None, "heading": "CROWN · Sacred Rest (Sabbath)", "ref": (1, 2, 3), "note": "The climax of creation is not a monument in space, but a sanctuary in time."},
        ],
    },
    {
        "id": "struct-john-1", "title": "The Prologue Chiasm",
        "subtitle": "John 1:1–18 · Mirrored Descent & Ascent", "book": 43, "chapter": 1, "verse": 12,
        "refLabel": "John 1:1–18", "pattern": "chiasm", "moods": ["Wonder", "Creation"],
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
        "id": "struct-psalm-121", "title": "The Pilgrim's Staircase",
        "subtitle": "Psalm 121 · Hebrew Stepwise Parallelism", "book": 19, "chapter": 121, "verse": 1,
        "refLabel": "Psalm 121:1–8", "pattern": "steps", "moods": ["Peace", "Wonder"],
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
        "id": "struct-phil-2", "title": "The Great Descent & Exaltation",
        "subtitle": "Philippians 2:6–11 · The V-Shaped Christ Hymn", "book": 50, "chapter": 2, "verse": 8,
        "refLabel": "Philippians 2:6–11", "pattern": "chiasm", "moods": ["Wonder", "Lament"],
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
        "id": "struct-beatitudes", "title": "The Kingdom Envelope",
        "subtitle": "Matthew 5:3–10 · Balanced Quartets & Inclusio", "book": 40, "chapter": 5, "verse": 3,
        "refLabel": "Matthew 5:3–10", "pattern": "parallel", "moods": ["Wisdom", "Parables"],
        "insight": "Eight Beatitudes form two four-line stanzas of exactly 36 Greek words each, framed top and bottom by the present-tense promise: 'theirs IS the kingdom of heaven.'",
        "tiers": [
            {"label": "A", "pair": "A′", "heading": "Poor in Spirit · Theirs IS the Kingdom", "ref": (40, 5, 3), "note": "Opening bookend in the present tense."},
            {"label": "B", "pair": "B′", "heading": "Mourning, Meek & Hungering for Righteousness", "ref": (40, 5, 6), "note": "First quartet: empty hands oriented toward God."},
            {"label": "B′", "pair": "B", "heading": "Merciful, Pure in Heart & Peacemakers", "ref": (40, 5, 9), "note": "Second quartet: active mercy flowing toward neighbors."},
            {"label": "A′", "pair": "A", "heading": "Persecuted for Righteousness · Theirs IS the Kingdom", "ref": (40, 5, 10), "note": "Closing bookend seals the whole composition."},
        ],
    },
    {
        "id": "struct-isaiah-6", "title": "Vision, Undoing & Calling",
        "subtitle": "Isaiah 6:1–8 · Four Movements of Sacred Encounter", "book": 23, "chapter": 6, "verse": 3,
        "refLabel": "Isaiah 6:1–8", "pattern": "steps", "moods": ["Wonder", "Prophetic Imagery"],
        "insight": "True encounter with holiness follows an unhurried liturgical sequence: awe precedes honesty, grace precedes commissioning.",
        "tiers": [
            {"label": "1", "pair": "4", "heading": "Awe · High and Lifted Up", "ref": (23, 6, 1), "note": "In the year an earthly king died, Isaiah sees the undying King."},
            {"label": "2", "pair": "3", "heading": "Undoing · Woe Is Me, Unclean Lips", "ref": (23, 6, 5), "note": "Nearness to pure light reveals every hidden fracture."},
            {"label": "3", "pair": "2", "heading": "Cleansing · Live Coal from the Altar", "ref": (23, 6, 7), "note": "Mercy initiates what human effort could never scrub clean."},
            {"label": "4", "pair": "1", "heading": "Sending · Here Am I; Send Me", "ref": (23, 6, 8), "note": "Forgiven lips become willing messengers."},
        ],
    },
    {
        "id": "struct-psalm-139", "title": "Four Horizons of Being Known",
        "subtitle": "Psalm 139 · From Interior Depth to Cosmic Distance", "book": 19, "chapter": 139, "verse": 14,
        "refLabel": "Psalm 139:1–18", "pattern": "parallel", "moods": ["Wonder", "Peace"],
        "insight": "Four six-verse stanzas expand outward and inward at once: God knows every word before it forms, meets us beyond the dawn, and wove us in secret.",
        "tiers": [
            {"label": "I", "pair": "IV", "heading": "Searched & Known (vv.1–6)", "ref": (19, 139, 1), "note": "Every sitting down, rising up, and half-formed thought."},
            {"label": "II", "pair": "III", "heading": "Wings of the Morning (vv.7–12)", "ref": (19, 139, 9), "note": "Even darkness is not dark to Thee."},
            {"label": "III", "pair": "II", "heading": "Fearfully & Wonderfully Made (vv.13–16)", "ref": (19, 139, 14), "note": "Intricately woven like tapestry in the hidden depths."},
            {"label": "IV", "pair": "I", "heading": "Precious Thoughts Like Sand (vv.17–18)", "ref": (19, 139, 17), "note": "Waking to find God still present."},
        ],
    },
    {
        "id": "struct-1cor-13", "title": "The Architecture of Love",
        "subtitle": "1 Corinthians 13 · Three Movements in Prose-Poetry", "book": 46, "chapter": 13, "verse": 4,
        "refLabel": "1 Corinthians 13:1–13", "pattern": "chiasm", "moods": ["Wisdom", "Peace"],
        "insight": "Paul surrounds his portrait of love with two contrasting frames: dazzling gifts that ring hollow without love, and partial sight destined to give way to face-to-face knowing.",
        "tiers": [
            {"label": "A", "pair": "A′", "heading": "Sounding Brass Without Love (vv.1–3)", "ref": (46, 13, 1), "note": "Eloquence, knowledge, and sacrifice empty without agape."},
            {"label": "X", "pair": None, "heading": "CENTER · Fifteen Verbs of Love (vv.4–7)", "ref": (46, 13, 4), "note": "In Greek, every trait here is a verb — love is not a mood, it is practiced action."},
            {"label": "A′", "pair": "A", "heading": "Through a Glass Darkly → Face to Face (vv.8–13)", "ref": (46, 13, 12), "note": "Prophecies and tongues cease; faith, hope, and love abide."},
        ],
    },
    {
        "id": "struct-eccl-3", "title": "Fourteen Polarities of Time",
        "subtitle": "Ecclesiastes 3:1–8 · Seven Pairs of Contrasts", "book": 21, "chapter": 3, "verse": 1,
        "refLabel": "Ecclesiastes 3:1–11", "pattern": "parallel", "moods": ["Wisdom", "Lament"],
        "insight": "Fourteen opposite pairs (2 × 7, the number of completeness) cover the full span of human experience — leading to v.11: 'He hath set eternity in their heart.'",
        "tiers": [
            {"label": "1–2", "pair": "1–2", "heading": "Born & Die · Plant & Pluck Up", "ref": (21, 3, 2), "note": "The biological bounds of every living thing."},
            {"label": "3–4", "pair": "3–4", "heading": "Weep & Laugh · Mourn & Dance", "ref": (21, 3, 4), "note": "Grief and joy each have their legitimate hour."},
            {"label": "5–6", "pair": "5–6", "heading": "Keep Silence & Speak · Embrace & Refrain", "ref": (21, 3, 7), "note": "Wisdom knows when words heal and when quiet serves."},
            {"label": "∞", "pair": None, "heading": "HORIZON · Beautiful in His Time", "ref": (21, 3, 11), "note": "Eternity aches inside mortal time."},
        ],
    },
    # 8 New Curated Poetic Structures (total 18)
    {
        "id": "struct-psalm-1", "title": "Tree & Chaff — The Two Ways",
        "subtitle": "Psalm 1 · Gateway Chiasm of the Psalter", "book": 19, "chapter": 1, "verse": 3,
        "refLabel": "Psalm 1:1–6", "pattern": "chiasm", "moods": ["Wisdom", "Creation"],
        "insight": "The entire Book of Psalms opens with a sharp visual contrast: deep roots beside quiet streams versus weightless chaff scattered by wind.",
        "tiers": [
            {"label": "A", "pair": "A′", "heading": "The Way of the Righteous", "ref": (19, 1, 1), "note": "Walk, stand, sit — a downward spiral refused."},
            {"label": "B", "pair": "B′", "heading": "Delight in the Law Day & Night", "ref": (19, 1, 2), "note": "Hebrew 'hagah' — murmuring Scripture slowly like a dove."},
            {"label": "X", "pair": None, "heading": "IMAGE · Tree Planted by Rivers of Water", "ref": (19, 1, 3), "note": "Rootedness produces unhurried fruit in its own season."},
            {"label": "B′", "pair": "B", "heading": "Chaff Driven by the Wind", "ref": (19, 1, 4), "note": "Weightlessness when cut off from the living source."},
            {"label": "A′", "pair": "A", "heading": "The LORD Knoweth the Way", "ref": (19, 1, 6), "note": "Closes with intimate covenant knowing."},
        ],
    },
    {
        "id": "struct-psalm-19", "title": "Two Books: Sky & Scripture",
        "subtitle": "Psalm 19 · Creation's Speech & Torah's Song", "book": 19, "chapter": 19, "verse": 1,
        "refLabel": "Psalm 19:1–14", "pattern": "parallel", "moods": ["Creation", "Wonder", "Wisdom"],
        "insight": "C. S. Lewis called Psalm 19 the greatest poem in the Psalter: unspoken glory pouring from the sun shifts seamlessly into six radiant names for God's Word.",
        "tiers": [
            {"label": "I", "pair": "III", "heading": "Wordless Speech of the Heavens (vv.1–4)", "ref": (19, 19, 1), "note": "Day unto day uttereth speech across every language."},
            {"label": "II", "pair": "II", "heading": "The Sun's Circuit Across the Sky (vv.5–6)", "ref": (19, 19, 5), "note": "Radiant warmth from which nothing is hidden."},
            {"label": "III", "pair": "I", "heading": "Sixfold Perfection of the Law (vv.7–10)", "ref": (19, 19, 7), "note": "Sweeter than honeycomb, clearer than gold."},
            {"label": "IV", "pair": None, "heading": "PRAYER · Words of My Mouth & Heart", "ref": (19, 19, 14), "note": "The cosmos's song becomes one quiet human prayer."},
        ],
    },
    {
        "id": "struct-psalm-91", "title": "Shelter Under His Wings",
        "subtitle": "Psalm 91 · Three Voices of Refuge", "book": 19, "chapter": 91, "verse": 4,
        "refLabel": "Psalm 91:1–16", "pattern": "steps", "moods": ["Peace", "Lament"],
        "insight": "Three distinct voices speak across Psalm 91: the worshiper's confession ('My refuge'), a blessing spoken over them ('Under his wings'), and finally God Himself answering in first person ('I will be with him').",
        "tiers": [
            {"label": "1", "pair": "4", "heading": "Voice I · Dwelling in the Secret Place", "ref": (19, 91, 1), "note": "Abiding under the shadow of the Almighty."},
            {"label": "2", "pair": "3", "heading": "Voice II · Covered with Feathers & Wings", "ref": (19, 91, 4), "note": "Tender mother-bird imagery framing fearless trust."},
            {"label": "3", "pair": "2", "heading": "Angelic Charge Along the Way", "ref": (19, 91, 11), "note": "Lifted lest the foot strike against a stone."},
            {"label": "4", "pair": "1", "heading": "Voice III · God Speaks Directly: 'I Will Be With Him'", "ref": (19, 91, 15), "note": "Presence promised right inside trouble, not merely outside it."},
        ],
    },
    {
        "id": "struct-psalm-103", "title": "Bless the LORD, O My Soul",
        "subtitle": "Psalm 103 · Concentric Hymn of Compassion", "book": 19, "chapter": 103, "verse": 12,
        "refLabel": "Psalm 103:1–22", "pattern": "chiasm", "moods": ["Peace", "Wonder"],
        "insight": "Beginning and ending with the exact same self-address ('Bless the LORD, O my soul'), Psalm 103 moves from personal forgiveness to cosmic mercy as vast as east from west.",
        "tiers": [
            {"label": "A", "pair": "A′", "heading": "Bless the LORD, O My Soul", "ref": (19, 103, 1), "note": "Summoning one's whole interior being to remember."},
            {"label": "B", "pair": "B′", "heading": "Slow to Anger, Plenteous in Mercy", "ref": (19, 103, 8), "note": "Quotes Exodus 34:6 — God's self-portrait at Sinai."},
            {"label": "X", "pair": None, "heading": "CENTER · As Far as East Is from West", "ref": (19, 103, 12), "note": "An infinite horizon separating forgiven people from their guilt."},
            {"label": "B′", "pair": "B", "heading": "He Remembereth That We Are Dust", "ref": (19, 103, 14), "note": "A father's pity toward fragile, brief human grass."},
            {"label": "A′", "pair": "A", "heading": "Angels, Creation & My Soul — Bless the LORD", "ref": (19, 103, 22), "note": "A single quiet voice joins the choir of heaven."},
        ],
    },
    {
        "id": "struct-lords-prayer", "title": "The Lord's Prayer Symmetry",
        "subtitle": "Matthew 6:9–13 · Three 'Thy' Petitions + Three 'Our' Petitions", "book": 40, "chapter": 6, "verse": 9,
        "refLabel": "Matthew 6:9–13", "pattern": "parallel", "moods": ["Peace", "Wisdom"],
        "insight": "Jesus teaches prayer in two balanced halves: first orienting the heart vertically toward God's Name, Kingdom, and Will — then bringing daily bread, forgiveness, and protection horizontally before Him.",
        "tiers": [
            {"label": "↑ 1", "pair": "↓ 1", "heading": "Our Father · Hallowed Be Thy Name", "ref": (40, 6, 9), "note": "Intimacy ('Father') paired with cosmic reverence ('in heaven')."},
            {"label": "↑ 2", "pair": "↓ 2", "heading": "Thy Kingdom Come · Thy Will Be Done", "ref": (40, 6, 10), "note": "Earth knitted back into heaven's harmony."},
            {"label": "↓ 1", "pair": "↑ 1", "heading": "Give Us This Day Our Daily Bread", "ref": (40, 6, 11), "note": "Echoes wilderness manna: enough for today."},
            {"label": "↓ 2", "pair": "↑ 2", "heading": "Forgive Our Debts · Deliver Us from Evil", "ref": (40, 6, 12), "note": "Grace received becomes grace extended."},
        ],
    },
    {
        "id": "struct-romans-8", "title": "Five Unanswerable Questions",
        "subtitle": "Romans 8:31–39 · Crescendo of Unbreakable Love", "book": 45, "chapter": 8, "verse": 38,
        "refLabel": "Romans 8:31–39", "pattern": "steps", "moods": ["Peace", "Wonder", "Lament"],
        "insight": "Paul climbs a rhetorical staircase of five courtroom questions before naming ten cosmic powers — none of which can sever a soul from the love of God.",
        "tiers": [
            {"label": "Q1", "pair": "Q2", "heading": "If God Be for Us, Who Can Be Against Us?", "ref": (45, 8, 31), "note": "Every fear weighed against the One who gave His own Son."},
            {"label": "Q2", "pair": "Q1", "heading": "Who Shall Lay Anything to the Charge?", "ref": (45, 8, 33), "note": "The Judge Himself is the Justifier."},
            {"label": "Q3", "pair": "Q4", "heading": "Who Shall Separate Us from the Love of Christ?", "ref": (45, 8, 35), "note": "Tribulation, distress, famine, or sword — honest realism."},
            {"label": "Q4", "pair": "Q3", "heading": "Neither Death, Nor Life, Nor Height, Nor Depth", "ref": (45, 8, 38), "note": "Ten polarities surveyed across time and space: nothing separates."},
        ],
    },
    {
        "id": "struct-isaiah-40", "title": "Comfort & Cosmic Majesty",
        "subtitle": "Isaiah 40 · From Fragile Grass to Unfainting God", "book": 23, "chapter": 40, "verse": 28,
        "refLabel": "Isaiah 40:1–31", "pattern": "chiasm", "moods": ["Lament", "Peace", "Wonder"],
        "insight": "Spoken to exiles who thought God had forgotten them, Isaiah balances tender pastoral tenderness with galaxies held in the hollow of God's hand.",
        "tiers": [
            {"label": "A", "pair": "A′", "heading": "Comfort Ye, Comfort Ye My People", "ref": (23, 40, 1), "note": "Double imperative opening the Book of Consolation."},
            {"label": "B", "pair": "B′", "heading": "Grass Withereth, the Word Standeth Forever", "ref": (23, 40, 8), "note": "Mortal frailty contrasted with enduring promise."},
            {"label": "X", "pair": None, "heading": "PIVOT · He Calleth Every Star by Name", "ref": (23, 40, 26), "note": "The Creator who numbers constellations never loses track of one weary exile."},
            {"label": "B′", "pair": "B", "heading": "The Everlasting God Fainteth Not", "ref": (23, 40, 28), "note": "Inexhaustible strength given to the faint."},
            {"label": "A′", "pair": "A", "heading": "Mount Up with Wings as Eagles", "ref": (23, 40, 31), "note": "Waiting becomes quiet endurance for the road ahead."},
        ],
    },
    {
        "id": "struct-canon-bookends", "title": "The Grand Bookends of Scripture",
        "subtitle": "Genesis 1–3 ↔ Revelation 21–22 · The Whole Bible as One Chiasm", "book": 66, "chapter": 21, "verse": 1,
        "refLabel": "Genesis 1 ↔ Revelation 22", "pattern": "parallel", "moods": ["Creation", "Prophetic Imagery", "Wonder"],
        "insight": "Open the first two pages and the last two pages of the Bible side by side: every single motif fractured in Genesis 3 returns healed and amplified in Revelation 21–22.",
        "tiers": [
            {"label": "1 ↔ Ω", "pair": "1 ↔ Ω", "heading": "Heaven & Earth Created ↔ New Heaven & New Earth", "ref": (1, 1, 1), "note": "Gen 1:1 echoes directly into Rev 21:1."},
            {"label": "2 ↔ Ω", "pair": "2 ↔ Ω", "heading": "Sun & Night Divided ↔ No More Night", "ref": (66, 22, 5), "note": "God's own presence replaces lamp and sun."},
            {"label": "3 ↔ Ω", "pair": "3 ↔ Ω", "heading": "Tree of Life Guarded ↔ Tree of Life Healing Nations", "ref": (66, 22, 2), "note": "Access restored beside the crystal river."},
            {"label": "4 ↔ Ω", "pair": None, "heading": "CLIMAX · They Shall See His Face", "ref": (66, 22, 4), "note": "The exile of Eden ends in unobstructed communion."},
        ],
    },
]

TIMELINES_DEF = [
    {
        "id": "time-light", "title": "The Thread of Light",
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
        "id": "time-garden", "title": "From Garden to Garden-City",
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
        "id": "time-shepherd", "title": "The Shepherd Across a Millennium",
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
        "id": "time-wilderness", "title": "Stations of the Wilderness",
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
        "id": "time-parables", "title": "The Hidden Kingdom in Parables",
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
        "id": "time-lament", "title": "Songs in the Night",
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
        "id": "time-presence", "title": "Where Heaven Meets Earth",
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
        "id": "time-wisdom", "title": "The Path of Wisdom",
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
    # 6 New Curated Sacred Timelines (total 14)
    {
        "id": "time-mountains", "title": "Mountains of Encounter",
        "subtitle": "Peaks where mortals met fire, whispers, and transfigured glory",
        "moods": ["Wonder", "Prophetic Imagery"],
        "insight": "Again and again in Scripture, God calls weary people upward onto quiet stone peaks to reset their sight.",
        "waypoints": [
            {"era": "Moriah", "label": "The LORD Will Provide", "ref": (1, 22, 14)},
            {"era": "Sinai", "label": "Cloud & Covenant", "ref": (2, 24, 17)},
            {"era": "Horeb", "label": "Still Small Voice", "ref": (11, 19, 12)},
            {"era": "Galilee", "label": "Sermon on the Mount", "ref": (40, 5, 1)},
            {"era": "Tabor", "label": "Transfigured Radiance", "ref": (40, 17, 2)},
            {"era": "Zion", "label": "Mountain of the LORD", "ref": (23, 2, 2)},
        ],
    },
    {
        "id": "time-waters", "title": "Waters of Deliverance",
        "subtitle": "From parted seas to living streams flowing from the throne",
        "moods": ["Creation", "Peace", "Wonder"],
        "insight": "In ancient imagination, deep water meant chaos — yet Scripture turns water into rescue, cleansing, and unquenchable life.",
        "waypoints": [
            {"era": "Creation", "label": "Spirit Over the Waters", "ref": (1, 1, 2)},
            {"era": "Red Sea", "label": "Path Through the Deep", "ref": (2, 14, 21)},
            {"era": "Psalms", "label": "River Making Glad", "ref": (19, 46, 4)},
            {"era": "Sychar", "label": "Well of Living Water", "ref": (43, 4, 14)},
            {"era": "Eternity", "label": "Pure River of Life", "ref": (66, 22, 1)},
        ],
    },
    {
        "id": "time-meals", "title": "Tables & Sacred Meals",
        "subtitle": "God reveals Himself most tenderly when breaking bread",
        "moods": ["Peace", "Parables"],
        "insight": "From Sinai's elders eating in God's presence to Emmaus and the Marriage Supper, grace always sets a table.",
        "waypoints": [
            {"era": "Sinai", "label": "Beheld God & Ate", "ref": (2, 24, 11)},
            {"era": "Psalms", "label": "Table Before Enemies", "ref": (19, 23, 5)},
            {"era": "Isaiah", "label": "Feast of Fat Things", "ref": (23, 25, 6)},
            {"era": "Emmaus", "label": "Known in Breaking Bread", "ref": (42, 24, 30)},
            {"era": "Galilee Shore", "label": "Come and Dine", "ref": (43, 21, 12)},
        ],
    },
    {
        "id": "time-iam", "title": "The Seven 'I AM' Signs of John",
        "subtitle": "Everyday metaphors carrying the eternal Name of Exodus 3",
        "moods": ["Wonder", "Parables"],
        "insight": "Bread, light, door, shepherd, resurrection, road, vine — John shows eternity wrapped in things every hand has touched.",
        "waypoints": [
            {"era": "Bread", "label": "Bread of Life", "ref": (43, 6, 35)},
            {"era": "Light", "label": "Light of the World", "ref": (43, 8, 12)},
            {"era": "Shepherd", "label": "The Good Shepherd", "ref": (43, 10, 11)},
            {"era": "Life", "label": "Resurrection & Life", "ref": (43, 11, 25)},
            {"era": "Way", "label": "Way, Truth & Life", "ref": (43, 14, 6)},
            {"era": "Vine", "label": "The True Vine", "ref": (43, 15, 5)},
        ],
    },
    {
        "id": "time-stars", "title": "Stars, Night Skies & Promise",
        "subtitle": "When the night feels widest, Scripture points upward",
        "moods": ["Creation", "Wonder", "Peace"],
        "insight": "From Abraham counting desert stars to the Bright Morning Star of Revelation, the heavens keep covenant time.",
        "waypoints": [
            {"era": "Covenant", "label": "Count the Stars", "ref": (1, 15, 5)},
            {"era": "Job", "label": "Morning Stars Sang", "ref": (18, 38, 7)},
            {"era": "Psalms", "label": "He Calleth Them by Name", "ref": (19, 147, 4)},
            {"era": "Daniel", "label": "Shine as the Stars", "ref": (27, 12, 3)},
            {"era": "Bethlehem", "label": "His Star in the East", "ref": (40, 2, 2)},
            {"era": "Revelation", "label": "Bright & Morning Star", "ref": (66, 22, 16)},
        ],
    },
    {
        "id": "time-prayers", "title": "Quiet Prayers Across Scripture",
        "subtitle": "How saints spoke plainly to God in awe, longing, and surrender",
        "moods": ["Peace", "Lament", "Wisdom"],
        "insight": "Biblical prayer is never stiff performance — it is honest breath poured out before a listening Father.",
        "waypoints": [
            {"era": "Moses", "label": "Show Me Thy Glory", "ref": (2, 33, 18)},
            {"era": "Samuel", "label": "Speak, Thy Servant Heareth", "ref": (9, 3, 10)},
            {"era": "David", "label": "Create a Clean Heart", "ref": (19, 51, 10)},
            {"era": "Solomon", "label": "An Understanding Heart", "ref": (11, 3, 9)},
            {"era": "Gethsemane", "label": "Not My Will, But Thine", "ref": (42, 22, 42)},
            {"era": "Maranatha", "label": "Even So, Come", "ref": (66, 22, 20)},
        ],
    },
]

ART_PLATE_VERSES = [
    (1, 1, 3), (1, 1, 27), (1, 9, 13), (1, 28, 12), (2, 3, 2), (2, 14, 21),
    (19, 19, 1), (19, 23, 2), (19, 46, 1), (19, 104, 24), (19, 137, 1),
    (20, 8, 27), (23, 6, 1), (23, 40, 28), (23, 55, 1), (25, 3, 22),
    (26, 1, 28), (26, 37, 5), (27, 6, 22),
    (40, 4, 19), (40, 6, 28), (40, 8, 26), (40, 9, 9), (40, 14, 27), (40, 26, 39),
    (42, 1, 28), (42, 2, 10), (42, 10, 33), (42, 10, 42), (42, 15, 20), (42, 24, 30),
    (43, 1, 5), (43, 1, 14), (43, 10, 11), (43, 13, 5), (66, 21, 1), (66, 22, 1),
    # Extra verses for expanded art gallery
    (1, 2, 7), (1, 8, 11), (1, 22, 14), (1, 32, 26), (2, 34, 29), (9, 17, 45),
    (11, 19, 12), (18, 38, 4), (19, 8, 3), (19, 121, 1), (23, 9, 6), (23, 11, 6),
    (40, 2, 2), (40, 3, 16), (40, 14, 29), (40, 17, 2), (42, 2, 7), (43, 11, 43),
    (43, 20, 17), (44, 9, 3),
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

        # 1. Books & Full KJV + flat verse ordinal index (0..31101)
        book_rows = cur.execute("SELECT id, abbrev, name FROM books ORDER BY id").fetchall()
        book_name_by_id = {b[0]: b[2] for b in book_rows}
        book_abbrev_by_id = {b[0]: b[1] for b in book_rows}

        verse_rows = cur.execute(
            "SELECT book, chapter, verse, text FROM verses ORDER BY book, chapter, verse"
        ).fetchall()

        kjv_map: dict[tuple[int, int, int], str] = {}
        v_to_idx: dict[tuple[int, int, int], int] = {}
        idx_to_v: list[tuple[int, int, int]] = []
        chapters_by_book: dict[int, dict[int, list[str]]] = {}

        for idx, (b, ch, v, txt) in enumerate(verse_rows):
            key = (b, ch, v)
            kjv_map[key] = txt
            v_to_idx[key] = idx
            idx_to_v.append(key)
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

        # 2. Build FULL-BIBLE bidirectional TSK cross-reference graph (31,102 verses!)
        print("Building full-Bible TSK cross-reference graph...")
        raw_adj: list[list[int]] = [[] for _ in range(len(idx_to_v))]
        for fb, fc, fv, tb, tc, tv in cur.execute(
            "SELECT from_book, from_chapter, from_verse, to_book, to_chapter, to_verse FROM xrefs"
        ):
            fi = v_to_idx.get((fb, fc, fv))
            ti = v_to_idx.get((tb, tc, tv))
            if fi is not None and ti is not None and fi != ti:
                raw_adj[fi].append(ti)
                raw_adj[ti].append(fi)

        def pick_diverse_neighbors(src_idx: int, limit: int = 7) -> list[int]:
            """Pick up to `limit` TSK neighbors prioritizing cross-testament & unique books."""
            neighbors = raw_adj[src_idx]
            if not neighbors:
                return []
            sb, sc, _ = idx_to_v[src_idx]
            _, _, s_test = get_division(sb)

            dedup = list(dict.fromkeys(neighbors))
            cross_unique = []
            same_unique = []
            same_book_other_ch = []
            fallback = []
            seen_books: set[int] = set()

            for ti in dedup:
                tb, tc, _ = idx_to_v[ti]
                _, _, t_test = get_division(tb)
                if tb == sb:
                    if tc != sc:
                        same_book_other_ch.append(ti)
                    else:
                        fallback.append(ti)
                elif tb not in seen_books:
                    seen_books.add(tb)
                    if t_test != s_test:
                        cross_unique.append(ti)
                    else:
                        same_unique.append(ti)
                else:
                    fallback.append(ti)

            # Aim for rich balance: up to 4 cross-testament + 3 same-testament unique books
            picked = cross_unique[:4] + same_unique[:3]
            if len(picked) < limit:
                rest = cross_unique[4:] + same_unique[3:] + same_book_other_ch + fallback
                for ti in rest:
                    if ti not in picked:
                        picked.append(ti)
                        if len(picked) >= limit:
                            break
            return picked[:limit]

        xref_graph = [pick_diverse_neighbors(i, limit=7) for i in range(len(idx_to_v))]
        (OUT_DIR / "xrefGraph.json").write_text(
            json.dumps(xref_graph, separators=(",", ":")), encoding="utf-8"
        )
        connected_cnt = sum(1 for row in xref_graph if row)
        print(
            f"Wrote xrefGraph.json ({connected_cnt}/{len(idx_to_v)} verses connected, "
            f"{(OUT_DIR / 'xrefGraph.json').stat().st_size / 1024 / 1024:.2f} MB)"
        )

        # 3. Build 240 Rich Constellations (18 flagship + 222 auto-mined across all 66 books!)
        study_verses: set[tuple[int, int, int]] = set(ART_PLATE_VERSES)
        constellations = []
        used_const_verses: set[tuple[int, int, int]] = set()

        def make_constellation_record(
            cid: str,
            b: int,
            c: int,
            v: int,
            title: str,
            subtitle: str,
            insight: str,
            moods: list[str],
        ) -> dict:
            idx = v_to_idx[(b, c, v)]
            all_targets = list(dict.fromkeys(raw_adj[idx]))
            ribbon_counts: dict[int, int] = {}
            for ti in all_targets:
                tb = idx_to_v[ti][0]
                ribbon_counts[tb] = ribbon_counts.get(tb, 0) + 1
            book_ribbon = [
                {"bookId": bid, "count": cnt}
                for bid, cnt in sorted(ribbon_counts.items())
            ]
            return {
                "id": cid,
                "type": "constellation",
                "book": b,
                "chapter": c,
                "verse": v,
                "title": title,
                "subtitle": subtitle,
                "insight": insight,
                "moods": moods,
                "totalXrefs": len(all_targets),
                "bookRibbon": book_ribbon,
            }

        for seed in CONSTELLATION_SEEDS:
            b, c, v = seed["book"], seed["chapter"], seed["verse"]
            used_const_verses.add((b, c, v))
            study_verses.add((b, c, v))
            constellations.append(
                make_constellation_record(
                    seed["id"],
                    b,
                    c,
                    v,
                    seed["title"],
                    seed["subtitle"],
                    seed["insight"],
                    seed["moods"],
                )
            )

        # Mine 222 high-resonance verses spanning all 66 books
        candidates = []
        for idx, adj in enumerate(raw_adj):
            if len(adj) < 12:
                continue
            b, c, v = idx_to_v[idx]
            if (b, c, v) in used_const_verses:
                continue
            plain = clean_kjv_plain(kjv_map[(b, c, v)])
            if not (45 <= len(plain) <= 215):
                continue
            low = plain.lower()
            if any(
                bad in low
                for bad in ("begat", "cubits", "shekels", "sons of ", "children of ", "hundred and ", "thousand and ")
            ):
                continue
            distinct_books = {idx_to_v[ti][0] for ti in adj}
            if len(distinct_books) < 7:
                continue
            _, _, s_test = get_division(b)
            cross_books = sum(1 for tb in distinct_books if get_division(tb)[2] != s_test)
            score = len(distinct_books) * 3 + cross_books * 4 + min(len(adj), 60)
            candidates.append((score, b, c, v, len(distinct_books), cross_books, plain))

        candidates.sort(key=lambda x: -x[0])

        per_book_cap: dict[int, int] = defaultdict(int)
        used_chapters: set[tuple[int, int]] = {(s["book"], s["chapter"]) for s in CONSTELLATION_SEEDS}
        for score, b, c, v, n_books, n_cross, plain in candidates:
            if len(constellations) >= 240:
                break
            cap = 16 if b in (19, 23, 40, 42, 43, 45, 66) else 6
            if per_book_cap[b] >= cap:
                continue
            if (b, c) in used_chapters and per_book_cap[b] >= 2:
                continue

            per_book_cap[b] += 1
            used_chapters.add((b, c))
            used_const_verses.add((b, c, v))
            if len(constellations) < 120:
                study_verses.add((b, c, v))

            bname = book_name_by_id[b]
            div, _, test = get_division(b)
            other_test = "New Testament" if test == "OT" else "Old Testament"
            # Craft crisp natural title from opening memorable phrase
            words_clean = [w.strip(".,;:!?\"'()[]") for w in plain.split()]
            phrase = " ".join(words_clean[:6])
            if len(phrase) > 36:
                phrase = " ".join(words_clean[:4])
            title = f"{bname} {c}:{v} — {phrase}…"
            if len(plain) < 55:
                title = f"{bname} {c}:{v} · {div}"

            subtitle = (
                f"Bridges {n_books} books including {n_cross} across the {other_test}"
                if n_cross > 0
                else f"Connected across {n_books} books of Scripture"
            )
            insight = (
                f"Tap any star to bloom Layer 2, or dive deeper to walk the Treasury of Scripture Knowledge network starting from {bname} {c}:{v}."
            )
            constellations.append(
                make_constellation_record(
                    f"const-auto-{b}-{c}-{v}",
                    b,
                    c,
                    v,
                    title,
                    subtitle,
                    insight,
                    infer_moods(plain, b),
                )
            )

        (OUT_DIR / "constellations.json").write_text(
            json.dumps(constellations, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
        )
        print(f"Wrote constellations.json ({len(constellations)} constellations)")

        # 4. Build 200 Hebrew & Greek Word Spotlights (18 flagship + up to 182 curated Strong's)
        words_out = []
        used_strongs: set[str] = set()

        # Pre-index occurrences per strongs code in one fast pass over verse_words
        print("Indexing Strong's occurrences across all 66 books...")
        code_book_counts: dict[str, list[int]] = {}
        code_sample_verses: dict[str, list[tuple[int, int, int]]] = defaultdict(list)

        for b, c, v, st_str in cur.execute(
            "SELECT book, chapter, verse, strongs FROM verse_words"
        ):
            for code in st_str.split():
                if code == "H853":
                    continue
                bc = code_book_counts.get(code)
                if bc is None:
                    bc = [0] * 66
                    code_book_counts[code] = bc
                if 1 <= b <= 66:
                    bc[b - 1] += 1
                sv = code_sample_verses[code]
                if len(sv) < 60:
                    sv.append((b, c, v))

        def build_word_card(
            wid: str,
            code: str,
            translit_override: str | None,
            gloss_override: str | None,
            moods_override: list[str] | None,
            reflection_override: str | None,
            anchors_override: list[tuple[int, int, int]] | None,
        ) -> dict | None:
            lang = code[0]
            num = int(code[1:])
            st_row = cur.execute(
                "SELECT lemma, pronunciation, definition FROM strongs WHERE lang=? AND num=?",
                (lang, num),
            ).fetchone()
            if not st_row:
                return None
            mod = "BDB" if lang == "H" else "Thayer"
            lex_row = cur.execute(
                "SELECT text FROM entries WHERE module=? AND headword=?", (mod, code)
            ).fetchone()
            lex_raw = lex_row[0] if lex_row else None
            book_counts = code_book_counts.get(code, [0] * 66)
            total_occ = sum(book_counts)
            if total_occ < 4:
                return None

            lemma, pron, strongs_def = st_row
            translit = translit_override or lemma.replace("`", "").replace("'", "").replace("@", "e").title()
            script_word = extract_script_headword(lex_raw, translit, code)
            lex_summary = extract_lexicon_summary(lex_raw, strongs_def, code)
            gloss = gloss_override or build_gloss_from_strongs(strongs_def)

            # Pick 4 iconic diverse anchor verses if not hand-specified
            chosen_anchors = anchors_override
            if not chosen_anchors:
                # Fetch top verses where this code appears, preferring Psalms/Isaiah/Gospels/Epistles & diverse books
                rows = cur.execute(
                    """SELECT DISTINCT book, chapter, verse FROM verse_words
                       WHERE strongs = ? OR (' ' || strongs || ' ') LIKE ?
                       LIMIT 120""",
                    (code, f"% {code} %"),
                ).fetchall()
                scored = []
                for ab, ac, av in rows:
                    if (ab, ac, av) not in kjv_map:
                        continue
                    plain = clean_kjv_plain(kjv_map[(ab, ac, av)])
                    if not (35 <= len(plain) <= 185):
                        continue
                    pri = 20 if ab in (1, 19, 20, 23, 40, 42, 43, 45, 46, 50, 62, 66) else 5
                    xref_bonus = min(15, len(raw_adj[v_to_idx[(ab, ac, av)]]))
                    scored.append((pri + xref_bonus, ab, ac, av))
                scored.sort(key=lambda x: -x[0])
                chosen_anchors = []
                seen_ab: set[int] = set()
                for _, ab, ac, av in scored:
                    if ab not in seen_ab:
                        chosen_anchors.append((ab, ac, av))
                        seen_ab.add(ab)
                        if len(chosen_anchors) >= 4:
                            break
                if len(chosen_anchors) < 4:
                    for _, ab, ac, av in scored:
                        if (ab, ac, av) not in chosen_anchors:
                            chosen_anchors.append((ab, ac, av))
                            if len(chosen_anchors) >= 4:
                                break

            if not chosen_anchors:
                return None

            anchors_out = []
            combined_anchor_text = []
            for ab, ac, av in chosen_anchors:
                if len(words_out) < 55:
                    study_verses.add((ab, ac, av))
                raw_txt = kjv_map[(ab, ac, av)]
                plain_txt = clean_kjv_plain(raw_txt)
                combined_anchor_text.append(plain_txt)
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
                    "text": plain_txt,
                    "highlights": highlights,
                })

            peak_idx = max(range(66), key=lambda i: book_counts[i])
            peak_book = book_name_by_id[peak_idx + 1]
            books_present = sum(1 for c in book_counts if c > 0)
            reflection = reflection_override or (
                f"Appearing {total_occ} times across {books_present} books — peaking in {peak_book} ({book_counts[peak_idx]}×) — {translit} ({code}) carries the sense of {gloss.lower()}."
            )
            moods = moods_override or infer_moods(
                gloss + " " + " ".join(combined_anchor_text), peak_idx + 1
            )

            return {
                "id": wid,
                "type": "word",
                "strongs": code,
                "language": "Hebrew" if lang == "H" else "Greek",
                "script": script_word,
                "transliteration": translit,
                "pronunciation": pron,
                "gloss": gloss,
                "strongsDef": strongs_def.strip(),
                "lexiconSource": "Brown-Driver-Briggs (Open Scriptures, CC BY 4.0)" if lang == "H" else "Thayer's Greek Lexicon (CC0)",
                "lexiconNote": lex_summary,
                "reflection": reflection,
                "moods": moods,
                "totalOccurrences": total_occ,
                "bookCounts": book_counts,
                "anchors": anchors_out,
            }

        for ws in WORD_SEEDS:
            used_strongs.add(ws["strongs"])
            card = build_word_card(
                ws["id"],
                ws["strongs"],
                ws["transliteration"],
                ws["gloss"],
                ws["moods"],
                ws["reflection"],
                ws["anchors"],
            )
            if card:
                words_out.append(card)

        for code in CURATED_EXTRA_STRONGS:
            if len(words_out) >= 200:
                break
            if code in used_strongs or code == "G3588":
                continue
            used_strongs.add(code)
            card = build_word_card(
                f"word-{code.lower()}",
                code,
                None,
                None,
                None,
                None,
                None,
            )
            if card:
                words_out.append(card)

        (OUT_DIR / "words.json").write_text(
            json.dumps(words_out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
        )
        print(f"Wrote words.json ({len(words_out)} Hebrew/Greek word spotlights)")

        # 5. Poetic & Chiastic Structures (18)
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

        # 6. Sacred Timelines (14)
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

        # 7. Pre-extracted Word Study for featured verses (xrefs now come from full-Bible xrefGraph.json!)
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

            verse_study[vkey(b, c, v)] = {"words": words_list}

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
