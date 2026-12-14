#!/usr/bin/env python3
"""네이버 플레이스 상세에서 별점·리뷰수·메뉴(소주/맥주 가격)를 뽑는다.

정적 사이트는 런타임 크롤링이 CORS로 막히므로 빌드 타임에 모아 JSON 타일로 굽는다.
결과: tools/tmp/enrich_naver.jsonl
사용: python3 enrich_naver.py [초예산]
"""
import json, os, re, sys, threading, time, urllib.request, queue

BASE = os.path.dirname(os.path.abspath(__file__))
TMP = os.path.join(BASE, 'tmp')
SRC = os.path.join(TMP, 'places_list.jsonl')
OUT = os.path.join(TMP, 'enrich_naver.jsonl')

UA = ('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
      '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36')
H = {'User-Agent': UA, 'Accept-Language': 'ko-KR,ko;q=0.9',
     'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
     'Referer': 'https://map.naver.com/'}

SOJU_PAT = re.compile(r'(소주|참이슬|처음처럼|진로|한라산|청하|이슬톡|자몽에이슬|순수|대선)')
BEER_PAT = re.compile(r'(맥주|생맥|병맥|테라|카스|클라우드|한맥|켈리|버드와이저|버드|오비|하이네켄)')
MAKGEOLLI_PAT = re.compile(r'(막걸리|탁주|동동주)')


def price_of(text):
    """'5,000원' / '5,000' / '35,000원~' → 5000"""
    if not text:
        return None
    m = re.search(r'([0-9][0-9,]{2,7})\s*원?', text)
    if not m:
        return None
    v = int(m.group(1).replace(',', ''))
    if 500 <= v <= 500000:
        return v
    return None


def fetch(pid):
    url = 'https://pcmap.place.naver.com/restaurant/%s/home' % pid
    req = urllib.request.Request(url, headers=H)
    with urllib.request.urlopen(req, timeout=30) as r:
        body = r.read().decode('utf-8', 'replace')
    m = re.search(r'window\.__APOLLO_STATE__\s*=\s*(\{.*?\});', body, re.S)
    if not m:
        raise ValueError('no apollo (%d bytes)' % len(body))
    return json.loads(m.group(1))


def parse(pid, j):
    base = j.get('PlaceDetailBase:%s' % pid) or {}
    menus = []
    for k, v in j.items():
        if k.startswith('PlaceMenuItem') and isinstance(v, dict):
            pr = (v.get('price') or {}).get('displayText') or ''
            menus.append((v.get('name') or '', pr, price_of(pr)))
    want = re.compile(r'(삼겹|오겹|대패|목살)')
    sam = sam_name = None
    for name, disp, val in menus:
        if val is None or not want.search(name):
            continue
        if '인분' in name:
            sam, sam_name = val, name
            break
        m = re.search(r'(\d{2,4})\s*g', name, re.I)
        if m:
            g = int(m.group(1))
            if 80 <= g <= 400:
                cand = int(round(val * 200.0 / g / 100.0)) * 100
                if sam is None:
                    sam, sam_name = cand, name + ' (200g 환산)'
                continue
        if sam is None:
            sam, sam_name = val, name
    soju = beer = mak = None
    soju_name = beer_name = ''
    for name, disp, val in menus:
        if val is None:
            continue
        if soju is None and SOJU_PAT.search(name) and not BEER_PAT.search(name):
            soju, soju_name = val, name
        if beer is None and BEER_PAT.search(name):
            beer, beer_name = val, name
        if mak is None and MAKGEOLLI_PAT.search(name):
            mak = val
    det = None
    for k2, v2 in j.get('ROOT_QUERY', {}).items():
        if k2.startswith('placeDetail'):
            det = v2
    bk = ''
    if det:
        nb = det.get('naverBooking') or {}
        bk = nb.get('naverBookingUrl') or nb.get('naverBookingHubUrl') or ''
    rec = {
        'id': pid,
        'bk': bk,
        'score': base.get('visitorReviewsScore'),
        'total': base.get('visitorReviewsTotal'),
        'cat': base.get('category') or '',
        'roadAddr': base.get('roadAddress') or '',
        'addr': base.get('address') or '',
        'phone': base.get('phone') or '',
        'menus': len(menus),
        'mn': [[n, p] for n, p, v in menus if v][:60],
        'sam': sam, 'samName': sam_name,
        'soju': soju, 'sojuName': soju_name,
        'beer': beer, 'beerName': beer_name,
        'mak': mak,
    }
    return rec


def main():
    budget = float(sys.argv[1]) if len(sys.argv) > 1 else 240.0
    workers = int(os.environ.get('WORKERS', '1'))
    gap = float(os.environ.get('GAP', '1.5'))
    limit = int(os.environ.get('LIMIT', '100000'))

    rows = {}
    with open(SRC, encoding='utf-8') as f:
        for line in f:
            r = json.loads(line)
            rows.setdefault(r['id'], r)
    done = set()
    refetch = os.environ.get('REFETCH', '')
    old = {}
    if os.path.exists(OUT):
        with open(OUT, encoding='utf-8') as f:
            for line in f:
                try:
                    r = json.loads(line)
                    old[r['id']] = r
                except Exception:
                    pass
    if refetch:
        done = set(i for i, r in old.items() if r.get('mn'))
        # 새로 받는 기록이 기존 줄을 대신하도록 파일을 비운다
        with open(OUT, 'w', encoding='utf-8') as f:
            for i, r in old.items():
                if r.get('mn'):
                    f.write(json.dumps(r, ensure_ascii=False) + '\n')
    else:
        done = set(old.keys())
    # 리뷰 많은 곳부터 (앱에서 먼저 보일 가능성이 높다)
    def rc(r):
        try:
            return int(r.get('rc') or 0)
        except Exception:
            return 0
    todo = [r for i, r in sorted(rows.items(), key=lambda kv: -rc(kv[1])) if i not in done]
    # BBOX="lat0,lat1,lng0,lng1" — 특정 동네(예: 수완지구)를 먼저 채우고 싶을 때
    bbox = os.environ.get('BBOX', '')
    if bbox:
        try:
            la0, la1, ln0, ln1 = [float(v) for v in bbox.split(',')]
            todo = [r for r in todo if la0 <= r['lat'] <= la1 and ln0 <= r['lng'] <= ln1]
        except Exception:
            print('!! BBOX 형식 오류:', bbox, flush=True)
    todo = todo[:limit]
    print('places %d, done %d, todo %d' % (len(rows), len(done), len(todo)), flush=True)
    q = queue.Queue()
    for r in todo:
        q.put(r)
    lock = threading.Lock()
    stats = {'req': 0, 'ok': 0, 'soju': 0, 'beer': 0, 'err': 0}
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
            for attempt in range(3):
                try:
                    j = fetch(r['id'])
                    rec = parse(r['id'], j)
                    with lock:
                        stats['req'] += 1
                        stats['ok'] += 1
                        if rec['soju']:
                            stats['soju'] += 1
                        if rec['beer']:
                            stats['beer'] += 1
                        with open(OUT, 'a', encoding='utf-8') as f:
                            f.write(json.dumps(rec, ensure_ascii=False) + '\n')
                    time.sleep(gap)
                    break
                except Exception as e:
                    code = getattr(e, 'code', None)
                    with lock:
                        stats['err'] += 1
                    if code == 429:
                        print('429 at %s - sleep 90s' % r['id'], flush=True)
                        time.sleep(90)
                        continue
                    if attempt == 2:
                        print('fail %s %s %s' % (r['id'], type(e).__name__, str(e)[:60]), flush=True)
                        with lock:
                            with open(OUT, 'a', encoding='utf-8') as f:
                                f.write(json.dumps({'id': r['id'], 'error': str(e)[:80]}, ensure_ascii=False) + '\n')
                    else:
                        time.sleep(2 + attempt * 3)

    threads = [threading.Thread(target=run, daemon=True) for _ in range(workers)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    print('req=%d ok=%d soju=%d beer=%d err=%d elapsed=%.0fs'
          % (stats['req'], stats['ok'], stats['soju'], stats['beer'], stats['err'], time.time() - started), flush=True)


if __name__ == '__main__':
    main()
