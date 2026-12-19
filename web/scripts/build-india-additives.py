"""Builds public/data/additives-india.json from FSSAI's own documents and the packs in label-test/.

Usage: python3 -I scripts/build-india-additives.py <Appendix A pdf>     (needs pdftotext, from poppler)

Only mechanical work happens here: nothing is guessed, and anything that does not read cleanly is left
out. The one hand-written part is scripts/india-additives-notes.json: mandatory label wording, the names
that Appendix A prints only inside its tables, and one line on what each additive is. Each of those lines
has an "evidence" field with the exact words of the source it relies on.
"""
import collections, hashlib, html, json, pathlib, re, subprocess, sys

WEB = pathlib.Path(__file__).resolve().parent.parent
pdf = pathlib.Path(sys.argv[1]).resolve()
notes = json.loads((WEB / 'scripts/india-additives-notes.json').read_text())
if hashlib.sha256(pdf.read_bytes()).hexdigest() != notes['sources']['additives']['sha256']:
    sys.exit('This is a different version of Appendix A: check the tables, then update the notes file.')


def pdftotext(mode):
    return subprocess.run(['pdftotext', mode, str(pdf), '-'], capture_output=True, text=True, check=True).stdout


key = lambda ins: re.match(r'\d{3,4}[a-z]?', ins).group(0)
letters = lambda s: re.sub(r'[^A-Z]', '', s)

# --- Names: the "Annexure-1" groups and the list for all foods ---
text = pdftotext('-layout')
text = re.sub(r'(?m)^.*V e r s i o n.*$', '', text)
start, end = text.index('\nAnnexure-1'), text.index('Note No. Notes to the Food')
annex = text[start:end].replace('3 07c', '307c')
names = collections.defaultdict(dict)  # code -> {ins: official name}
for line in annex.split('\n'):
    m = re.match(r'^(.{0,18}?)\s{0,}(\S.*?)\s{2,}(\d{3,4}[a-z]?(?:\([ivx]+\)?)?)\s*$', line[0:])
    if not m:
        m2 = re.match(r'^(.*?\S)\s(\d{3,4}[a-z]?\([ivx]+\))\s*$', line)
        if not m2:
            continue
        name, ins = m2.group(1), m2.group(2)
    else:
        name, ins = (m.group(1) + m.group(2)), m.group(3)
    if '(' in ins and not ins.endswith(')'):
        ins += ')'
    name = re.sub(r'^(?:[A-Z][A-Z,\-]{2,}\s+)+(?:E\s+STEARATES\s+)?', '', name.strip())
    names[key(ins)][ins] = re.sub(r'\s+', ' ', name)

gmp = text[text.index('GMP Table Provisions For all Food'):text.index('ANNEX TO GMP Table')]
general = set()
last = None
for line in gmp.split('\n'):
    m = re.match(r'^\s{0,4}(\d{3,4}[a-z]?(?:\([ivx]+\))?)\s{2,}(\S.*?)\s*$', line)
    if m:
        last = m.group(1)
        general.add(key(last))
        names[key(last)][last] = re.sub(r'\s+', ' ', m.group(2))
    elif last and re.match(r'^\s{10,}\S', line):
        names[key(last)][last] += ' ' + re.sub(r'\s+', ' ', line.strip())
    elif line.strip():
        last = None

# --- Which food groups list each additive: tables 1 to 15, read by position on the page ---
GROUPS = notes['groups']
WORD = re.compile(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</word>')
pages = [
    [(float(a), float(b), float(c), html.unescape(t)) for a, b, c, _, t in WORD.findall(p)]
    for p in pdftotext('-bbox').split('<page ')[1:]
]
CODE = re.compile(r'(?<![\d(])(\d{3,4})([a-z])?(?![\d])')


def column(xs, width=6):
    """Left edge of the most common column position."""
    if not xs:
        return None
    count = collections.Counter(round(x / width) for x in xs)
    k = max(count, key=lambda k: count[k] + 0.9 * (count.get(k - 1, 0) + count.get(k + 1, 0)))
    return min(x for x in xs if abs(x - k * width) <= width * 1.6)


listed = collections.defaultdict(set)  # code -> food groups
category, unread = None, []
first = next(i for i, p in enumerate(pages) if {'Recommen', 'INS'} <= {w[3] for w in p} and i > 60)
last_page = next(i for i, p in enumerate(pages) if 'Annexure-1' in {w[3] for w in p})
for number, page in enumerate(pages[first:last_page], first + 1):
    page = [w for w in page if 55 < w[1] < 775]
    levels = []
    for w in page:
        if w[3].startswith('GMP'):
            levels.append(w[0])
        elif re.match(r'(?:mg|g)/k?[gl]', w[3], re.I):
            before = [v for v in page if abs(v[1] - w[1]) < 3 and 0 <= w[0] - v[2] + 1 < 16 and re.match(r'^[\d.,]+$', v[3])]
            levels.append(max(before)[0] if before else w[0])
    level_x = column(levels)
    ins_x = column([w[0] for w in page if level_x and 200 < w[0] < level_x - 8 and CODE.match(w[3].lstrip('[('))])
    rows = []
    for w in sorted(page, key=lambda w: (w[1], w[0])):
        if rows and abs(rows[-1][0][1] - w[1]) <= 4:
            rows[-1].append(w)
        else:
            rows.append([w])
    capitals = []  # (category, capital letters) of each row in the name column
    for row in rows:
        row.sort()
        if row[0][0] < 115 and re.match(r'^\[?\d{1,2}(?:\.\d+)+\.?$', row[0][3]):
            category = row[0][3].strip('[.').split('.')[0]
        if not level_x or not category:
            continue
        left = ins_x or level_x - 50
        ins = ' '.join(w[3] for w in row if left - 9 <= w[0] < level_x - 4)
        for m in CODE.finditer(ins):
            listed[m.group(0)].add(category)
        name = ''.join(letters(w[3]) for w in row if left - 175 <= w[0] < left - 9 and re.fullmatch(r'[\[A-Z,\-]+', w[3]))
        if name:
            capitals.append((category, name))
    # Groups such as "CAROTENOI" + "DS" are printed in capitals, often over several rows.
    i = 0
    while i < len(capitals):
        joined = ''.join(n for _, n in capitals[i:i + 6])
        full = next((g for g in sorted(GROUPS, key=len, reverse=True) if joined.startswith(g)), None)
        if not full:
            i += 1
            continue
        for c in GROUPS[full]:
            listed[c].add(capitals[i][0])
        used = 0
        while used < len(full):
            used += len(capitals[i][1])
            i += 1
    if level_x is None and len(page) > 20:
        unread.append(number)

# --- What Indian packs print: the job named just before the code, and the kind of food ---
CLASSES = notes['classes']
CLASS_RE = re.compile('|'.join(f'(?:{c["pattern"]})' for c in CLASSES.values()), re.I)
foods = notes['packFoods']
seen = collections.defaultdict(lambda: {'packs': 0, 'foods': set(), 'jobs': collections.Counter()})
pack_count = 0
for path in sorted((WEB / 'label-test/answers').glob('*.json')):
    answer = json.loads(path.read_text())
    if answer['additiveCodes'] is None:
        continue
    pack_count += 1
    ingredients = answer['ingredientsText'] or ''
    for e in answer['additiveCodes']:
        code = e[1:]
        seen[code]['packs'] += 1
        seen[code]['foods'].add(foods[answer['code']])
        digits, letter = re.match(r'(\d+)([a-z]?)', code).groups()
        for m in re.finditer(rf'(?<!\d){digits}\s?{letter}(?![\da-z])', ingredients):
            before = ingredients[max(0, m.start() - 120):m.start()]
            found = list(CLASS_RE.finditer(before))
            # Only codes, brackets and joining words may stand between the job and the code.
            if found and re.fullmatch(
                r'(?:\s|[\d()\[\]{},;:&?-]|INS|E(?=\d)|and|of vegetable origin|\b[a-f]\b|\d+[a-f]|[ivx]+(?=\)))*', before[found[-1].end():], re.I
            ):
                word = found[-1].group(0)
                seen[code]['jobs'][next(k for k, c in CLASSES.items() if re.fullmatch(c['pattern'], word, re.I))] += 1

# --- Output ---
# Words of a wrapped group name ("THIODIPROPIONAT" / "ES") and footnote marks that stick to a name.
for variants in names.values():
    for ins, name in variants.items():
        variants[ins] = re.sub(r'^(?:ES|E STEARATES|OF FATTY)\s+|\s*\(Note FS\d+\)$', '', name)
without = [c for members in GROUPS.values() for c in members if c not in names and c not in notes['names']]
if without:
    sys.exit(f'No official name for {without}')
additives = []
hand = notes['names']
for code in sorted(set(names) | set(hand) | set(seen), key=lambda c: (int(re.match(r'\d+', c).group(0)), c)):
    variants = [{'ins': i, 'name': n} for i, n in sorted(names[code].items())] if code in names else []
    name = hand.get(code) or (variants[0]['name'] if len(variants) == 1 else None)
    s = seen.get(code)
    additives.append({
        'code': f'E{code}',
        'ins': code,
        'name': name,
        'variants': [v for v in variants if v['ins'] != code],
        'about': {k: v for k, v in notes['about'][code].items() if k != 'evidence'} if code in notes['about'] else None,
        'jobs': [j for j, _ in s['jobs'].most_common()] if s else [],
        'fssai': {'generalUse': code in general, 'foodGroups': sorted(listed.get(code, ()), key=int)},
        'labelWarnings': notes['warnings'].get(code, []),
        'seenOnPacks': {'count': s['packs'], 'foods': sorted(s['foods'])} if s else None,
    })
out = {
    'schemaVersion': 1,
    'dataVersion': notes['dataVersion'],
    'sources': notes['sources'],
    'packsChecked': pack_count,
    'foodGroups': notes['foodGroups'],
    'jobs': {k: c['plain'] for k, c in CLASSES.items()},
    'madeFrom': notes['madeFrom'],
    'vegMark': notes['vegMark'],
    'additives': additives,
}
(WEB / 'public/data/additives-india.json').write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n')
print(len(additives), 'additives;', len(seen), 'seen on packs;', 'pages not read:', unread)
for a in additives:
    if a['seenOnPacks']:
        print(a['ins'], '|', a['name'], '|', len(a['variants']), '|', a['jobs'], '|', 'ALL' if a['fssai']['generalUse'] else '-', ','.join(a['fssai']['foodGroups']), '|', a['seenOnPacks']['foods'])
