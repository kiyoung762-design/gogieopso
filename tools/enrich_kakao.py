#!/usr/bin/env python3
"""카카오 로컬 키워드 검색으로 가게 전화번호·카카오 장소 URL을 채운다.

이름 + 좌표로 검색해 이름이 같고 가까운(200m 이내) 장소만 채택한다.
결과: tools/tmp/enrich_kakao.jsonl
사용: python3 enrich_kakao.py [초예산]
"""
import json, math, os, re, sys, threading, time, urllib.parse, urllib.request, queue

BASE = os.path.dirname(os.path.abspath(__file__))
TMP = os.path.join(BASE, 'tmp')
SRC = os.path.join(TMP, 'places_list.jsonl')
OUT = os.path.join(TMP, 'enrich_kakao.jsonl')
TODO = os.path.join(TMP, 'kakao_todo.json')

KEY = '560058eeac56bf51018986bbd66d431c'
H = {'Authorization': 'KakaoAK ' + KEY,
     'KA': 'sdk/1.0 os/javascript origin/https://kiyoung762-design.github.io'}


def norm(s):
    s = re.sub(r'\(.*?\)', '', s or '')
    s = re.sub(r'[\s\-_.·,]+', '', s)
    return s


def haversine(lat1, lng1, lat2, lng2):
    R = 6371000
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = p2 - p1
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(math.sqrt(a))


def search(name, lat, lng):
    p = urllib.parse.urlencode({'query': name, 'x': lng, 'y': lat,
                               'radius': 500, 'size': 5, 'sort': 'distance'})
    req = urllib.request.Request('https://dapi.kakao.com/v2/local/search/keyword.json?' + p, headers=H)
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.load(r).get('documents', [])


def main():
    budget = float(sys.argv[1]) if len(sys.argv) > 1 else 240.0
    workers = int(os.environ.get('WORKERS', '4'))
    gap = float(os.environ.get('GAP', '0.12'))

    rows = {}
    with open(SRC, encoding='utf-8') as f:
        for line in f:
            r = json.loads(line)
            rows.setdefault(r['id'], r)
    done = set()
    if os.path.exists(OUT):
        with open(OUT, encoding='utf-8') as f:
            for line in f:
                try:
                    done.add(json.loads(line)['id'])
                except Exception:
                    pass
    todo = [r for i, r in rows.items() if i not in done]
    print('places %d, todo %d' % (len(rows), len(todo)), flush=True)
    q = queue.Queue()
    for r in todo:
        q.put(r)
    lock = threading.Lock()
    stats = {'req': 0, 'hit': 0, 'phone': 0, 'err': 0}
    started = time.time()
    stop = threading.Event()

    def run():
        while not stop.is_set():
            try:
                r = q.get_nowait()
            except queue.Empty:
                return
            if time.time() - started > budget:
                return
            try:
                docs = search(r['name'], r['lat'], r['lng'])
                with lock:
                    stats['req'] += 1
                best = None
                for d in docs:
                    dlat, dlng = float(d['y']), float(d['x'])
                    dist = haversine(r['lat'], r['lng'], dlat, dlng)
                    if norm(d['place_name']) != norm(r['name']):
                        continue
                    if dist > 250:
                        continue
                    best = (d, dist)
                    break
                rec = {'id': r['id'], 'phone': '', 'placeUrl': '', 'kakaoCat': '', 'dist': None}
                if best:
                    d, dist = best
                    rec.update({'phone': d.get('phone', ''), 'placeUrl': d.get('place_url', ''),
                                'kakaoCat': d.get('category_name', ''), 'dist': round(dist)})
                    with lock:
                        stats['hit'] += 1
                        if d.get('phone'):
                            stats['phone'] += 1
                with lock:
                    with open(OUT, 'a', encoding='utf-8') as f:
                        f.write(json.dumps(rec, ensure_ascii=False) + '\n')
                time.sleep(gap)
            except Exception as e:
                with lock:
                    stats['err'] += 1
                code = getattr(e, 'code', None)
                if code == 429:
                    print('kakao 429 - sleep 20s', flush=True)
                    time.sleep(20)
                else:
                    time.sleep(1)

    threads = [threading.Thread(target=run, daemon=True) for _ in range(workers)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    print('req=%d hit=%d phone=%d err=%d elapsed=%.0fs'
          % (stats['req'], stats['hit'], stats['phone'], stats['err'], time.time() - started), flush=True)


if __name__ == '__main__':
    main()
