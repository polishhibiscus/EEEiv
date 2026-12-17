"""Build IV-only rail tracks from TrainRadar's published gzip JSON snapshots.

Run python scripts/rail_data.py DIR with services.bin and alignments.bin from
https://trainradar.co.in/data/ in DIR. See public/rail-credits.html for terms.
"""
from pathlib import Path
import gzip, json, math, sys

root = Path(sys.argv[1])
services, tracks = [json.load(gzip.open(root / (key + '.bin'))) for key in ('services', 'alignments')]
legs = {
    'himsagar': ('16317', 'KTYM', 'AGC', '2027-01-22'),
    'swarn': ('12249', 'DO', 'JSM', '2027-01-25'),
    'runicha': ('14088', 'JSM', 'DLI', '2027-01-27'),
    'millennium': ('12646', 'NZM', 'ERS', '2027-02-02'),
}

def decode(line):
    coords = [0, 0]
    points = []
    value = shift = axis = 0
    for char in line:
        part = ord(char) - 63
        value |= (part & 31) << shift
        if part & 32:
            shift += 5
            continue
        coords[axis] += ~(value >> 1) if value & 1 else value >> 1
        if axis:
            points.append(tuple(coords[::-1]))
        axis ^= 1
        value = shift = 0
    assert not axis and not shift
    return points

def pin(code):
    return tuple(round(x * 1e5) for x in services['stations'][code][:2][::-1])

def segment(a, b):
    refs = tracks['routes']['-'.join(sorted([a, b]))]
    if a > b:
        refs = [-x for x in refs[::-1]]
    path = [pin(a)]
    for ref in refs:
        line = decode(tracks['lines'][abs(ref)-1])
        if ref < 0:
            line.reverse()
        path.extend(line)
    path.append(pin(b))
    return path

def encode(points):
    out = []
    prev = (0, 0)
    for point in points:
        for x, y in zip(point, prev):
            diff = x - y
            v = (diff << 1) ^ (diff >> 31)
            while v >= 32:
                out.append(chr((v & 31) + 95))
                v >>= 5
            out.append(chr(v + 63))
        prev = point
    return ''.join(out)

data = {'date': services['asof'], 'license': 'https://opendatacommons.org/licenses/odbl/1-0/',
        'source': 'TrainRadar, © OpenStreetMap contributors, pjay-in (CC BY 4.0). See /rail-credits.html',
        'routes': {}}
for key, (number, start, end, date) in legs.items():
    train = next(t for t in services['trains'] if t[0] == number)
    calls = train[4]
    codes = [s[0] for s in calls]
    first, last = codes.index(start), codes.index(end)
    points, stops = [pin(start)], []
    for i in range(first, last+1):
        code, arr, dep = calls[i][:3]
        if i > first:
            for p in segment(codes[i-1], code):
                if p != points[-1]:
                    points.append(p)
        stops.append([code, services['stations'][code][2], arr, dep, len(points)-1,
                      round(train[5][2*i]/10), round(train[5][2*i+1]/10)])
    gap = max(math.dist(a,b) for a,b in zip(points, points[1:]))
    print(key, len(points), len(stops), 'max gap units', round(gap), points[:3])
    assert gap < 15000
    data['routes'][key] = dict(number=number, date=date, stops=stops, path=encode(points))
Path('src/assets/iv-rail.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'))+'\n')
