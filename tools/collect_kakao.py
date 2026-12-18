#!/usr/bin/env python3
"""고기없소 보조 수집 — 카카오 로컬 키워드 검색으로 2차 정밀 격자(list_queue_v2)의 남은 칸을 훑는다.

2026-12-19 새벽 네이버 플레이스 목록(pcmap)이 429로 막혀 멈춘 동안의 보조 경로다.
- 이미 수록한 가게(네이버 목록)와 이름·전화·좌표로 겹치지 않는 '새 고깃집'만 places_kakao.jsonl 에 남긴다.
- 카카오가 주는 전화번호·place_url 도 함께 저장하고, enrich_kakao.jsonl 에도 넣어
  enrich_hours.py 가 영업시간을 이어서 받을 수 있게 한다.
- id 는 'k' + 카카오 장소 id (네이버 id 와 구분 — 앱의 네이버 링크는 숫자 id 일 때만 연다).

사용: python3 collect_kakao.py [초예산]
"""
import collections, json, math, os, re, sys, threading, time, queue, urllib.parse, urllib.request
import collect_list as C

BASE = os.path.dirname(os.path.abspath(__file__))
TMP = os.path.join(BASE, 'tmp')
QUEUE_F = os.path.join(TMP, 'list_queue_v2.json')
DONE_F = os.path.join(TMP, 'list_done.json')
SRC = os.path.join(TMP, 'places_list.jsonl')
OUT = os.path.join(TMP, 'places_kakao.jsonl')
OUT_DONE = os.path.join(TMP, 'kakao_done.json')
ENRICH_KAKAO = os.path.join(TMP, 'enrich_kakao.jsonl')

KEY = '560058eeac56bf51018986bbd66d431c'
H = {'Authorization': 'KakaoAK ' + KEY,
     'KA': 'sdk/1.0 os/javascript origin/https://kiyoung762-design.github.io'}

GOGI_CAT = re.compile(r'육류|고기|곱창|막창|갈비|삼겹|한우|정육|양꼬치|양고기|양갈비|오리|육회|불고기|대패|화로|숯불|돼지|소고기|스테이크|곱창|대창')
EXCLUDE_CAT = re.compile(r'국밥|분식|카페|디저트|베이커리|주점|호프|치킨|닭|횟집|조개|장어|족발|보쌈|피자|중식|일식|양식|뷔페|패스트푸드|술집|포차|생선|해물')
GOGI_NAME = re.compile(r'(고기|갈비|곱창|막창|삼겹|목살|항정|차돌|한우|정육|숯불|양고기|오겹|대패|양꼬치|양갈비|육회|불고기|등갈비|갈매기|한돈|스테이크|화로)')
NON_FOOD = re.compile(r'마트|백화점|편의점|정육점|축산물|식자재|급식|식당용품|휴게소|호텔|모텔')


def norm(s):
    s = re.sub(r'\(.*?\)', '', s or '')
    s = re.sub(r'[\s\-_.·,]+', '', s)
    return s


def digits(s):
    return re.sub(r'\D', '', s or '')


def haversine(lat1, lng1, lat2, lng2):
    R = 6371000
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = p2 - p1
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(math.sqrt(a))


def is_gogi_kakao(doc):
    cat = doc.get('category_name') or ''
    nm = doc.get('place_name') or ''
    if not cat.startswith('음식점'):
        return False
    if NON_FOOD.search(cat) or NON_FOOD.search(nm):
        return False
    name_hit = bool(GOGI_NAME.search(nm))
    if EXCLUDE_CAT.search(cat) and not name_hit:
        return False
    return bool(GOGI_CAT.search(cat) or name_hit)


def kw_page(kw, x, y, radius, page):
    p = urllib.parse.urlencode({'query': kw, 'x': x, 'y': y, 'radius': radius,
                                'sort': 'distance', 'size': 15, 'page': page})
    req = urllib.request.Request('https://dapi.kakao.com/v2/local/search/keyword.json?' + p, headers=H)
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.load(r)


def main():
    budget = float(sys.argv[1]) if len(sys.argv) > 1 else 240.0
    workers = int(os.environ.get('WORKERS', '5'))
    gap = float(os.environ.get('GAP', '0.03'))

    queue_cells = json.load(open(QUEUE_F, encoding='utf-8'))
    done_cells = set(json.load(open(DONE_F, encoding='utf-8')))

    # ── 이미 수록한 가게(네이버 목록) 색인 — 이름 150m / 전화 400m 겹침이면 같은 가게로 본다
    grid = collections.defaultdict(list)
    phone_idx = collections.defaultdict(list)
    have_ids = set()
    for line in open(SRC, encoding='utf-8'):
        r = json.loads(line)
        have_ids.add(r['id'])
        grid[(round(r['lat'] / 0.002), round(r['lng'] / 0.002))].append((r['lat'], r['lng'], norm(r['name']), digits(r.get('phone'))))
        ph = digits(r.get('phone'))
        if len(ph) >= 8:
            phone_idx[ph].append((r['lat'], r['lng']))

    done_k = set()
    if os.path.exists(OUT_DONE):
        done_k = set(json.load(open(OUT_DONE, encoding='utf-8')))
    # kakao_done 은 큐 인덱스 기준 (네이버 list_done 과 따로 센다)
    todo = [(i, c) for i, c in enumerate(queue_cells) if i not in done_cells and str(i) not in done_k]

    lock = threading.Lock()
    new_rows = []
    if os.path.exists(OUT):
        with open(OUT, encoding='utf-8') as f:
            for line in f:
                try: new_rows.append(json.loads(line))
                except Exception: pass
    exist_new_ids = set(r['id'] for r in new_rows)

    def is_dup(lat, lng, nmn, phone):
        ph = digits(phone)
        if len(ph) >= 8:
            for a, b in phone_idx.get(ph, []):
                if haversine(lat, lng, a, b) <= 400:
                    return True
        gi, gj = round(lat / 0.002), round(lng / 0.002)
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                for a, b, n0, p0 in grid.get((gi + di, gj + dj), []):
                    if n0 == nmn and haversine(lat, lng, a, b) <= 150:
                        return True
                    if p0 and ph and len(ph) >= 8 and p0 == ph and haversine(lat, lng, a, b) <= 400:
                        return True
        return False

    def remember(lat, lng, nmn, phone):
        grid[(round(lat / 0.002), round(lng / 0.002))].append((lat, lng, nmn, digits(phone)))
        ph = digits(phone)
        if len(ph) >= 8:
            phone_idx[ph].append((lat, lng))

    print('v2 todo cells %d' % len(todo), flush=True)
    q = queue.Queue()
    for pair in todo:
        q.put(pair)
    stats = {'req': 0, 'docs': 0, 'gogi': 0, 'new': 0, 'err': 0, 'cells': 0}
    started = time.time()
    ek_lock = threading.Lock()

    def save():
        with open(OUT, 'w', encoding='utf-8') as f:
            for r in new_rows:
                f.write(json.dumps(r, ensure_ascii=False) + '\n')
        with open(OUT_DONE, 'w', encoding='utf-8') as f:
            json.dump(sorted(done_k), f)

    def run():
        while True:
            try:
                idx, cell = q.get_nowait()
            except queue.Empty:
                return
            if time.time() - started > budget:
                return
            try:
                radius = 2500
                j = kw_page(cell['kw'], cell['x'], cell['y'], radius, 1)
                docs = list(j.get('documents') or [])
                if int(j.get('meta', {}).get('total_count') or 0) > 15 and not j.get('meta', {}).get('is_end'):
                    for page in (2, 3):
                        jj = kw_page(cell['kw'], cell['x'], cell['y'], radius, page)
                        docs.extend(jj.get('documents') or [])
                        if jj.get('meta', {}).get('is_end'):
                            break
                with lock:
                    stats['req'] += 1
                    stats['docs'] += len(docs)
                for d in docs:
                    if not is_gogi_kakao(d):
                        continue
                    try:
                        lat, lng = float(d['y']), float(d['x'])
                    except Exception:
                        continue
                    kid = 'k' + str(d['id'])
                    nmn = norm(d.get('place_name'))
                    with lock:
                        stats['gogi'] += 1
                        if kid in exist_new_ids or is_dup(lat, lng, nmn, d.get('phone')):
                            continue
                        rec = {
                            'id': kid, 'name': d.get('place_name'), 'cat': d.get('category_name') or '',
                            'lat': lat, 'lng': lng,
                            'road': d.get('road_address_name') or '', 'addr': d.get('address_name') or '',
                            'full': d.get('road_address_name') or d.get('address_name') or '',
                            'score': None, 'rc': None, 'phone': d.get('phone') or '',
                            'area': cell['area'] + '-카카오', 'src': 'kakao',
                        }
                        new_rows.append(rec)
                        exist_new_ids.add(kid)
                        remember(lat, lng, nmn, d.get('phone'))
                        stats['new'] += 1
                    # enrich_kakao.jsonl 에도 넣어 enrich_hours 가 영업시간을 받게 한다
                    with ek_lock:
                        with open(ENRICH_KAKAO, 'a', encoding='utf-8') as f:
                            f.write(json.dumps({'id': kid, 'phone': d.get('phone') or '',
                                                'placeUrl': d.get('place_url') or '', 'kakaoCat': d.get('category_name') or '',
                                                'dist': 0, 'src': 'kakao'}, ensure_ascii=False) + '\n')
                with lock:
                    done_k.add(str(idx))
                    stats['cells'] += 1
                    if stats['cells'] % 20 == 0:
                        save()
                if gap:
                    time.sleep(gap)
            except Exception as e:
                with lock:
                    stats['err'] += 1
                time.sleep(1.5)

    threads = [threading.Thread(target=run, daemon=True) for _ in range(workers)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    save()
    print('cells=%d req=%d docs=%d gogi=%d new=%d err=%d elapsed=%.0fs'
          % (stats['cells'], stats['req'], stats['docs'], stats['gogi'], stats['new'], stats['err'], time.time() - started), flush=True)


if __name__ == '__main__':
    main()
