#!/usr/bin/env python3
"""수집한 조각들을 모아 앱이 쓰는 JSON 타일을 굽는다.

입력: tmp/places_list.jsonl (네이버 플레이스 목록)
      tmp/enrich_kakao.jsonl (카카오 전화번호·장소URL)
      tmp/enrich_naver.jsonl (별점·리뷰수·메뉴 가격·예약 링크)
      tmp/enrich_hours.jsonl (요일별 영업시간)
      ../../downloads/소상공인시장진흥공단_전국 백년가게 ... csv (백년가게)
출력: data/t/*.json (0.05도 격자 타일), data/tiles.json, data/summary.json
"""
import csv, io, json, math, os, re, sys

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
TMP = os.path.join(BASE, 'tmp')
DATA = os.path.join(ROOT, 'data')
GRID = 0.05
DOWNLOADS_CANDS = [os.path.abspath(os.path.join(ROOT, '..', 'downloads')),
                   os.path.abspath(os.path.join(ROOT, '..', '..', 'downloads')),
                   '/workspace/downloads']


def download_dir():
    for d in DOWNLOADS_CANDS:
        if os.path.isdir(d):
            return d
    return DOWNLOADS_CANDS[0]


def norm(s):
    s = re.sub(r'\(.*?\)', '', s or '')
    s = re.sub(r'[\s\-_.·,㈜()]+', '', s)
    return s


def load_jsonl(path, key='id'):
    out = {}
    if not os.path.exists(path):
        return out
    with open(path, encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                r = json.loads(line)
            except Exception:
                continue
            if key in r:
                out[r[key]] = r
    return out



SOJU_PAT = re.compile(r'(소주|참이슬|처음처럼|진로|한라산|청하|이슬톡|순수|대선|자몽)')
BEER_PAT = re.compile(r'(맥주|생맥|병맥|테라|카스|클라우드|한맥|켈리|버드|오비|하이네켄)')
SAM_PAT = re.compile(r'(삼겹|오겹|대패|목살)')


def price_of(text):
    m = re.search(r'([0-9][0-9,]{2,7})\s*원?', text or '')
    if not m:
        return None
    v = int(m.group(1).replace(',', ''))
    return v if 500 <= v <= 500000 else None


def derive_prices(n):
    """저장해 둔 메뉴 목록에서 소주·맥주·삼겹 1인분 가격을 뽑는다(다시 긁지 않는다)."""
    soju = beer = sam = None
    menus = n.get('mn') or []
    for name, disp in menus:
        val = price_of(disp)
        if val is None:
            continue
        if soju is None and SOJU_PAT.search(name):
            soju = val
        if beer is None and BEER_PAT.search(name):
            beer = val
    for name, disp in menus:
        val = price_of(disp)
        if val is None or not SAM_PAT.search(name):
            continue
        if re.search(r'세트|모둠|모듬|한판|한마리|코스|kg|\d+인', name):
            if '1인' not in name:
                continue
        if '인분' in name or '1인' in name:
            if 4000 <= val <= 45000:
                sam = val
                break
            continue
        m = re.search(r'(\d{2,4})\s*g', name, re.I)
        if m:
            g = int(m.group(1))
            if 80 <= g <= 400:
                cand = int(round(val * 200.0 / g / 100.0)) * 100
                if 4000 <= cand <= 45000 and sam is None:
                    sam = cand
            continue
        if sam is None and 5000 <= val <= 30000:
            sam = val
    return (n.get('soju') or soju), (n.get('beer') or beer), sam


def badge(cat, name):
    s = (cat or '') + ' ' + (name or '')
    if re.search(r'곱창|막창|대창', s):
        return '곱창'
    if re.search(r'양고기|양꼬치|양갈비', s):
        return '양고기'
    if re.search(r'오리', s):
        return '오리'
    if re.search(r'갈비', s):
        return '갈비'
    if re.search(r'소고기|한우|등심|안심|채끝|차돌|투뿔|와규|스테이크', s):
        return '소고기'
    if re.search(r'삼겹|목살|항정|오겹|대패|돼지|정육', s):
        return '삼겹살'
    if re.search(r'갈비', s):
        return '갈비'
    return '고기'


def load_baeknyeon():
    dl = download_dir()
    cands = [p for p in os.listdir(dl) if p.endswith('.csv') and '백년가게' in p] if os.path.isdir(dl) else []
    if not cands:
        print('!! 백년가게 CSV 없음 (%s)' % dl)
        return []
    path = os.path.join(dl, sorted(cands)[-1])
    raw = open(path, 'rb').read()
    for enc in ('utf-8-sig', 'cp949'):
        try:
            text = raw.decode(enc)
            break
        except Exception:
            continue
    rows = list(csv.DictReader(io.StringIO(text)))
    out = []
    for r in rows:
        name = (r.get('업체명') or '').strip()
        addr = (r.get('업체주소') or '').strip()
        if name and addr:
            out.append({'name': name, 'addr': addr, 'norm': norm(name)})
    print('백년가게 %d곳 로드 (%s)' % (len(out), os.path.basename(path)))
    return out


ADDR_NOISE = re.compile(r'(특별시|광역시|특별자치시|특별자치도|도|시|군|구)')


def addr_tokens(addr):
    """주소에서 (구/시 단위, 도로명, 건물번호)를 뽑는다."""
    a = re.sub(r'\(.*?\)', ' ', addr or '')
    toks = a.split()
    gu = ''
    for t in toks:
        if re.fullmatch(r'[\w가-힣]+(구|군)', t):
            gu = t
            break
    road = ''
    num = ''
    m = re.search(r'([가-힣A-Za-z0-9]+(?:대로|로|길))', a)
    if m:
        road = m.group(1)
    m2 = re.search(r'(?:대로|로|길)\s*(\d+(?:-\d+)?)', a)
    if m2:
        num = m2.group(1)
    return gu, road, num


def match_baeknyeon(places, baek):
    byname = {}
    for b in baek:
        byname.setdefault(b['norm'], []).append(b)
    hits = {}
    for pid, p in places.items():
        key = norm(p['name'])
        cands = byname.get(key)
        if not cands:
            continue
        gu, road, num = addr_tokens(p.get('road') or p.get('full') or '')
        if not road:
            continue
        for b in cands:
            bgu, broad, bnum = addr_tokens(b['addr'])
            if gu and bgu and gu != bgu:
                continue
            if broad != road:
                continue
            # 도로명이 같고 번지까지 같거나, 번지가 비었을 때만 인정 (엄격)
            if num and bnum and num != bnum:
                continue
            hits[pid] = b
            break
    return hits


def main():
    places = load_jsonl(os.path.join(TMP, 'places_list.jsonl'))
    hr = load_jsonl(os.path.join(TMP, 'enrich_hours.jsonl'))

    def hrs_any(rec):
        return bool(rec and rec.get('hr') and any(rec['hr']))

    # 카카오 로컬 보조 수집(2026-12-19 — 네이버 목록 429 차단 중) — 이미 수록한 가게와 겹치지 않는 새 고깃집만 더한다
    kakao_f = os.path.join(TMP, 'places_kakao.jsonl')
    dup_kakao = {}   # 네이버 쪽을 남기고 뺀 카카오 보조분: naver id → kakao id (영업시간·전화를 넘겨받는다)
    if os.path.exists(kakao_f):
        extras = load_jsonl(kakao_f)

        def hav(lat1, lng1, lat2, lng2):
            R = 6371000
            p1, p2 = math.radians(lat1), math.radians(lat2)
            dp = p2 - p1
            dl = math.radians(lng2 - lng1)
            a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
            return 2 * R * math.asin(math.sqrt(a))

        def dg(s):
            return re.sub(r'\D', '', s or '')
        naver = list(places.values())
        added = 0
        for pid, p in extras.items():
            if pid in places:
                continue
            nm = norm(p.get('name'))
            ph = dg(p.get('phone'))
            hit = None
            for q in naver:
                if abs(q['lat'] - p['lat']) > 0.006 or abs(q['lng'] - p['lng']) > 0.006:
                    continue
                if norm(q.get('name')) == nm and hav(p['lat'], p['lng'], q['lat'], q['lng']) <= 150:
                    hit = q
                    break
                qph = dg(q.get('phone'))
                if len(ph) >= 8 and qph == ph and hav(p['lat'], p['lng'], q['lat'], q['lng']) <= 400:
                    hit = q
                    break
            if hit is not None:
                # 네이버 id 로 다시 들어온 같은 가게 — 카카오 분의 영업시간을 네이버 쪽이 물려받는다
                prev = dup_kakao.get(hit['id'])
                if prev is None or (not hrs_any(hr.get(prev)) and hrs_any(hr.get(pid))):
                    dup_kakao[hit['id']] = pid
                continue
            places[pid] = p
            added += 1
        print('카카오 보조 수집 %d곳 중 중복 제외 후 %d곳 추가 (겹친 %d곳 영업시간 이어받음)'
              % (len(extras), added, len(dup_kakao)))
    # 같은 가게가 다른 id로 두 번 들어오는 경우가 있다(수집 경로가 달라서).
    # 이름 + 좌표(약 100m)로 하나만 남기고, 정보가 많은 쪽을 쓴다.
    merged = {}
    hour_alias = {}
    for pid, p in places.items():
        k = (norm(p['name']), round(p['lat'], 3), round(p['lng'], 3))
        cur = merged.get(k)
        if cur is None:
            merged[k] = p
            continue
        a = (bool(cur.get('score')), bool(cur.get('rc')), bool(cur.get('phone')))
        b = (bool(p.get('score')), bool(p.get('rc')), bool(p.get('phone')))
        if sum(b) > sum(a):
            if not hrs_any(hr.get(pid)) and hrs_any(hr.get(cur['id'])):
                hour_alias.setdefault(pid, cur['id'])
            merged[k] = p
        else:
            if not hrs_any(hr.get(cur['id'])) and hrs_any(hr.get(pid)):
                hour_alias.setdefault(cur['id'], pid)
    if len(merged) != len(places):
        print('중복 정리 %d → %d곳' % (len(places), len(merged)))
    places = {p['id']: p for p in merged.values()}
    kk = load_jsonl(os.path.join(TMP, 'enrich_kakao.jsonl'))
    nv = load_jsonl(os.path.join(TMP, 'enrich_naver.jsonl'))
    baek = load_baeknyeon()
    hits = match_baeknyeon(places, baek)
    print('백년가게 매칭 %d곳' % len(hits))

    tiles = {}
    stats = {'total': 0, 'score': 0, 'soju': 0, 'beer': 0, 'hours': 0, 'phone': 0, 'booking': 0,
             'baek': len(hits), 'cat': {}}
    for pid, p in places.items():
        n = nv.get(pid) or {}
        k = kk.get(pid) or {}
        h = hr.get(pid) or {}
        kdup = dup_kakao.get(pid)
        kd = (kk.get(kdup) or {}) if kdup else {}
        if not hrs_any(h) and kdup and hrs_any(hr.get(kdup)):
            h = hr.get(kdup)
        if not hrs_any(h) and pid in hour_alias:
            h = hr.get(hour_alias[pid]) or h
        score = n.get('score') if n.get('score') is not None else p.get('score')
        try:
            score = round(float(score), 2) if score is not None else None
        except Exception:
            score = None
        rc = n.get('total') if n.get('total') is not None else p.get('rc')
        try:
            rc = int(str(rc).replace(',', '')) if rc not in (None, '') else 0
        except Exception:
            rc = 0
        pr = derive_prices(n)
        cat = badge(n.get('cat') or p.get('cat'), p['name'])
        rec = [
            p['name'],
            round(p['lat'], 5),
            round(p['lng'], 5),
            cat,
            score,
            rc,
            pr[0],
            pr[1],
            (n.get('roadAddr') or p.get('full') or p.get('road') or ''),
            (p.get('phone') or k.get('phone') or n.get('phone') or kd.get('phone') or ''),
            pid,
            n.get('bk') or '',
            h.get('hr') if any(h.get('hr') or []) else None,
            1 if pid in hits else 0,
            pr[2],
        ]
        i = int(math.floor(p['lat'] / GRID))
        j = int(math.floor(p['lng'] / GRID))
        tiles.setdefault('%d_%d' % (i, j), []).append(rec)
        stats['total'] += 1
        stats['score'] += 1 if score else 0
        stats['soju'] += 1 if pr[0] else 0
        stats['beer'] += 1 if pr[1] else 0
        stats['sam'] = stats.get('sam', 0) + (1 if pr[2] else 0)
        stats['hours'] += 1 if h.get('hr') and any(h['hr']) else 0
        stats['phone'] += 1 if rec[9] else 0
        stats['booking'] += 1 if rec[11] else 0
        stats['cat'][cat] = stats['cat'].get(cat, 0) + 1

    os.makedirs(os.path.join(DATA, 't'), exist_ok=True)
    for old in os.listdir(os.path.join(DATA, 't')):
        if old.endswith('.json'):
            os.remove(os.path.join(DATA, 't', old))
    for key, rows in tiles.items():
        rows.sort(key=lambda r: (-(r[5] or 0)))
        with open(os.path.join(DATA, 't', key + '.json'), 'w', encoding='utf-8') as f:
            json.dump(rows, f, ensure_ascii=False, separators=(',', ':'))
    with open(os.path.join(DATA, 'tiles.json'), 'w', encoding='utf-8') as f:
        json.dump({'v': 1, 'grid': GRID, 'keys': sorted(tiles)}, f, separators=(',', ':'))
    with open(os.path.join(DATA, 'summary.json'), 'w', encoding='utf-8') as f:
        json.dump(stats, f, ensure_ascii=False, indent=1)
    # 이름 검색용 인덱스 — 앱이 전국 가게를 이름으로 바로 찾을 수 있게 [이름, lat, lng, id]만 담는다
    idx = [[p['name'], round(p['lat'], 4), round(p['lng'], 4), p['id']] for p in places.values()]
    idx.sort(key=lambda r: r[0])
    with open(os.path.join(DATA, 'search.json'), 'w', encoding='utf-8') as f:
        json.dump(idx, f, ensure_ascii=False, separators=(',', ':'))
    print('검색 인덱스 %d곳, %.0fKB' % (len(idx), os.path.getsize(os.path.join(DATA, 'search.json')) / 1024))
    print('tiles %d, places %d' % (len(tiles), stats['total']))
    print(json.dumps(stats, ensure_ascii=False))


if __name__ == '__main__':
    main()
