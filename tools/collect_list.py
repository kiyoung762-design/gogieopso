#!/usr/bin/env python3
"""네이버 플레이스 지도 목록(pcmap restaurant/list)에서 고깃집을 수집한다.

- 지역 격자 x 키워드로 검색하면 서버 렌더 HTML의 __APOLLO_STATE__ 에
  가게 목록(이름·주소·좌표·방문자 평점·리뷰수·카테고리)이 들어 있다.
- 진행 상황을 tools/tmp/ 에 저장해 여러 번에 나눠 실행할 수 있다.
사용: python3 collect_list.py [초예산]
"""
import json, math, os, re, sys, threading, time, urllib.parse, urllib.request, queue

BASE = os.path.dirname(os.path.abspath(__file__))
TMP = os.path.join(BASE, 'tmp')
os.makedirs(TMP, exist_ok=True)
OUT = os.path.join(TMP, 'places_list.jsonl')
DONE = os.path.join(TMP, 'list_done.json')
QUEUE_F = os.path.join(TMP, 'list_queue_v2.json')

UA = ('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
      '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36')
H = {'User-Agent': UA, 'Accept-Language': 'ko-KR,ko;q=0.9',
     'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
     'Referer': 'https://map.naver.com/'}

# (라벨, lat0, lat1, lng0, lng1, 격자_km, 키워드목록)
AREAS = [
    ('광주', 35.02, 35.28, 126.70, 127.00, 3.0, ['삼겹살', '곱창', '갈비']),
    ('서울', 37.43, 37.69, 126.77, 127.19, 4.0, ['삼겹살', '곱창']),
    ('부산', 35.04, 35.28, 128.96, 129.24, 4.0, ['삼겹살', '곱창']),
    ('대구', 35.76, 35.94, 128.52, 128.70, 4.0, ['삼겹살', '곱창']),
    ('인천', 37.38, 37.57, 126.60, 126.78, 4.0, ['삼겹살', '곱창']),
    ('대전', 36.28, 36.45, 127.33, 127.48, 4.0, ['삼겹살', '곱창']),
    ('울산', 35.46, 35.61, 129.23, 129.42, 4.0, ['삼겹살', '곱창']),
    ('수원', 37.23, 37.33, 126.97, 127.07, 4.0, ['삼겹살', '곱창']),
    ('성남', 37.39, 37.46, 127.09, 127.17, 4.0, ['삼겹살', '곱창']),
    ('청주', 36.59, 36.68, 127.42, 127.52, 4.0, ['삼겹살', '곱창']),
    ('전주', 35.78, 35.88, 127.09, 127.19, 4.0, ['삼겹살', '곱창']),
    ('창원', 35.18, 35.28, 128.60, 128.72, 4.0, ['삼겹살', '곱창']),
    ('제주', 33.44, 33.53, 126.44, 126.62, 4.0, ['삼겹살', '곱창']),
]

GOGI_CATS = ['육류,고기', '소고기', '돼지고기', '삼겹살', '갈비', '곱창', '막창',
             '정육식당', '한우', '숯불', '오리', '양고기', '양꼬치', '양갈비', '육회',
             '불고기', '대패', '스테이크', '돼지갈비', '소갈비', '고기요리', '등갈비',
             '돼지고기구이', '소고기구이', '갈매기', '한돈', '화로구이']
GOGI_NAME = re.compile(r'(고기|갈비|곱창|막창|삼겹|목살|항정|차돌|한우|정육|숯불|양고기|오겹|대패|돈까스'
                       r'|양꼬치|양갈비|육회|불고기|등갈비|갈매기|한돈|스테이크|화로)')
# 고깃집 앱에 넣지 않는 분류 — 이름에 고기말이 있으면 예외로 살린다.
# 족발·보쌈은 구이·숯불 중심인 앱 콘셉트와 맞지 않아 뺐고, 꼬리곰탕·국밥은 국물 요리라 뺐다.
EXCLUDE_CAT = ['국밥', '분식', '카페', '디저트', '베이커리', '주점', '호프', '치킨',
               '닭', '횟집', '조개', '장어', '족발', '보쌈', '피자', '중식', '일식',
               '양식', '뷔페', '패스트푸드', '술집', '포차', '생선', '해물']


def is_gogi(item):
    cat = item.get('category') or ''
    name = item.get('name') or ''
    if item.get('businessCategory') not in ('restaurant', 'cafe', None):
        return False
    name_hit = bool(GOGI_NAME.search(name))
    if any(x in cat for x in EXCLUDE_CAT) and not name_hit:
        return False
    if any(x in cat for x in GOGI_CATS):
        return True
    if name_hit:
        return True
    return False


def build_cells():
    cells = []
    for label, lat0, lat1, lng0, lng1, step_km, kws in AREAS:
        dlat = step_km / 111.0
        dlng = step_km / 88.0
        lat = lat0 + dlat / 2
        while lat < lat1:
            lng = lng0 + dlng / 2
            while lng < lng1:
                for kw in kws:
                    cells.append({'area': label, 'kw': kw,
                                  'x': round(lng, 4), 'y': round(lat, 4)})
                lng += dlng
            lat += dlat
    return cells


def load_queue():
    if os.path.exists(QUEUE_F):
        with open(QUEUE_F, encoding='utf-8') as f:
            return json.load(f)
    q = build_cells()
    with open(QUEUE_F, 'w', encoding='utf-8') as f:
        json.dump(q, f)
    return q


def fetch(query, x, y):
    url = ('https://pcmap.place.naver.com/restaurant/list?'
           + urllib.parse.urlencode({'query': query, 'x': x, 'y': y}))
    req = urllib.request.Request(url, headers=H)
    with urllib.request.urlopen(req, timeout=30) as r:
        body = r.read().decode('utf-8', 'replace')
    m = re.search(r'window\.__APOLLO_STATE__\s*=\s*(\{.*?\});', body, re.S)
    if not m:
        raise ValueError('no apollo state (%d bytes)' % len(body))
    j = json.loads(m.group(1))
    items = [v for k, v in j.items() if k.startswith('PlaceListBusinessesItem')]
    return items


def main():
    budget = float(sys.argv[1]) if len(sys.argv) > 1 else 240.0
    workers = int(os.environ.get('WORKERS', '3'))
    gap = float(os.environ.get('GAP', '0.45'))
    cooldown_s = float(os.environ.get('COOLDOWN', '90'))
    cells = load_queue()
    done = set()
    if os.path.exists(DONE):
        with open(DONE, encoding='utf-8') as f:
            done = set(json.load(f))
    only = os.environ.get('AREA_ONLY', '')
    todo = [i for i, c in enumerate(cells) if i not in done and (not only or cells[i]['area'] == only)]
    print('cells total %d, done %d, todo %d' % (len(cells), len(done), len(todo)), flush=True)
    q = queue.Queue()
    for i in todo:
        q.put(i)
    lock = threading.Lock()
    stats = {'req': 0, 'items': 0, 'gogi': 0, 'err': 0, 'cells': 0}
    started = time.time()
    stop = threading.Event()
    cool = {'until': 0.0}

    def save_done():
        tmp = DONE + '.tmp'
        with open(tmp, 'w', encoding='utf-8') as f:
            json.dump(sorted(done), f)
        os.replace(tmp, DONE)

    def run():
        while not stop.is_set():
            try:
                idx = q.get_nowait()
            except queue.Empty:
                return
            cell = cells[idx]
            ok = False
            for attempt in range(4):
                if time.time() - started > budget:
                    q.put(idx)
                    return
                # 429 뒤에는 모든 워커가 같이 쉰다(한 번만 벌고 모두 기다림)
                while True:
                    with lock:
                        wait = cool['until'] - time.time()
                    if wait <= 0:
                        break
                    time.sleep(min(wait, 5))
                try:
                    with lock:
                        stats['req'] += 1
                    items = fetch(cell['kw'], cell['x'], cell['y'])
                    gogi = [it for it in items if is_gogi(it)]
                    with lock:
                        with open(OUT, 'a', encoding='utf-8') as f:
                            for it in gogi:
                                f.write(json.dumps({
                                    'id': it['id'], 'name': it['name'],
                                    'cat': it.get('category', ''),
                                    'lat': float(it['y']), 'lng': float(it['x']),
                                    'road': it.get('roadAddress', ''),
                                    'addr': it.get('address', ''),
                                    'full': it.get('fullAddress', ''),
                                    'score': it.get('visitorReviewScore'),
                                    'rc': it.get('visitorReviewCount'),
                                    'phone': it.get('phone') or it.get('virtualPhone') or '',
                                    'area': cell['area'],
                                }, ensure_ascii=False) + '\n')
                        stats['items'] += len(items)
                        stats['gogi'] += len(gogi)
                        stats['cells'] += 1
                        done.add(idx)
                        if stats['cells'] % 10 == 0:
                            save_done()
                    ok = True
                    break
                except Exception as e:
                    with lock:
                        stats['err'] += 1
                    code = getattr(e, 'code', None)
                    if code == 429:
                        # 네이버가 버스트를 막는다. 모든 워커가 넉넉히 쉬고 다시 시도한다.
                        with lock:
                            cool['until'] = max(cool['until'], time.time() + cooldown_s)
                        print('429 at cell %d - all workers pause %ds' % (idx, cooldown_s), flush=True)
                        continue
                    if attempt == 3:
                        print('fail cell', idx, cell, type(e).__name__, str(e)[:80], flush=True)
                    time.sleep(2 + attempt * 3)
            if ok:
                time.sleep(gap)
            q.task_done()

    threads = [threading.Thread(target=run, daemon=True) for _ in range(workers)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    save_done()
    print('done=%d req=%d items=%d gogi=%d err=%d elapsed=%.0fs'
          % (len(done), stats['req'], stats['items'], stats['gogi'], stats['err'], time.time() - started), flush=True)


if __name__ == '__main__':
    main()
