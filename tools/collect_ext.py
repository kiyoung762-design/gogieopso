#!/usr/bin/env python3
"""누락 보강 수집 — 키워드 확장 + 상권 정밀 격자 + 상한 셀 4분할 + 신고 가게 직접 조회.

왜 필요한가
- collect_list.py 는 삼겹살·곱창·갈비(막창·정육식당)만 훑어서 양고기·양꼬치·한우·육회·
  숯불구이·대패·불고기 가게가 통째로 빠졌다.
- 네이버 플레이스 목록 API 는 검색어당 50~60건에서 잘린다. 번화가(수완지구 등)는
  격자 한 칸에서 상한에 닿아 뒷부분 가게가 사라진다 → 상한에 닿은 셀은 절반 크기
  4칸으로 쪼개 다시 훑는다.
- 분류가 '한식'이라 고기 필터에 걸리지 않는 가게(득량집)와 상한에 밀린 가게
  (꾸쇼·신가복돼지·백두산 양꼬치)는 이름으로 직접 조회해 반드시 넣는다.

출력: tools/tmp/places_list.jsonl (기존 파일 뒤에 덧붙임, build_data.py 가 id로 합친다)
사용: python3 collect_ext.py [초예산] [단계]
      단계: dense(광주 정밀) | nation(전국 양고기·양꼬치) | named(신고 가게) | all
"""
import json, math, os, re, sys, threading, time, queue
import collect_list as C

BASE = os.path.dirname(os.path.abspath(__file__))
TMP = os.path.join(BASE, 'tmp')
OUT = os.path.join(TMP, 'places_list.jsonl')
QUEUE_F = os.path.join(TMP, 'ext_queue.json')
DONE_F = os.path.join(TMP, 'ext_done.json')

def qfiles(stage):
    """단계마다 큐·완료 파일을 따로 둔다(진행 인덱스가 섞이지 않게)."""
    return (os.path.join(TMP, 'ext_queue_%s.json' % stage),
            os.path.join(TMP, 'ext_done_%s.json' % stage))

# 새로 훑을 키워드 — 꼬리곰탕은 국물 요리라 뺐고, 족발·보쌈은 '고깃집' 콘셉트와
# 맞지 않아 뺐다(구이·숯불 중심 앱). 판단 근거는 README·보고에 남긴다.
NEW_KWS = ['양고기', '양꼬치', '한우', '육회', '숯불구이', '정육식당', '대패', '불고기']
NATION_KWS = ['양고기', '양꼬치']
CAP = 50            # 이만큼 나오면 상한에 닿았다고 보고 쪼갠다

# (라벨, lat0, lat1, lng0, lng1, 격자_km, 키워드)
STAGE_AREAS = {
    # 사용자가 사는 동네 — 수완·신가·신창·첨단·하남. 0.8km 로 아주 촘촘하게 먼저 훑는다.
    'suwan': [('수완우선', 35.160, 35.235, 126.795, 126.875, 0.8, NEW_KWS)],
    # 광주 전체 — 1km. 수완 이후에 이어서.
    'dense': [('광주정밀', 35.10, 35.26, 126.74, 126.96, 1.0, NEW_KWS)],
}

# 광주 주요 상권 중심점 — 격자보다 먼저 빠르게 훑는 스팟 수집.
# 한 번 조회로 중심 반경 4.5km 까지 저장하므로 동네 한 바퀴가 몇 분이면 끝난다.
SPOT_CENTERS = [
    ('수완', 126.835, 35.195), ('신가', 126.840, 35.185), ('신창', 126.837, 35.197),
    ('첨단', 126.848, 35.212), ('하남', 126.802, 35.180), ('상무', 126.849, 35.152),
    ('봉선', 126.911, 35.125), ('풍암', 126.872, 35.145), ('운남', 126.823, 35.169),
    ('월곡', 126.857, 35.168), ('광주시청', 126.891, 35.152), ('송정', 126.790, 35.140),
]

# 사용자가 직접 신고한 가게 — 이름으로 그대로 조회해 실존하면 무조건 넣는다.
NAMED = ['꾸쇼', '득량집', '백두산', '신가복돼지', '일품대패 수완', '팔팔참숯구이',
         '고기굽는방앗간 광주수완', '쪽갈비대장 수완', '소문난 연탄구이', '금수산한우']
NAMED_CENTER = (126.835, 35.195)     # 수완지구 — 이 반경 30km 안의 결과만 채택
NAMED_RADIUS_KM = 30
# 분류가 '한식'이라 자동 고기 필터에 걸리지 않지만 실존 고깃집으로 확인된 이름
NAMED_KEEP = {'득량집', '득량집상무점'}


def cells_for(label, lat0, lat1, lng0, lng1, step_km, kws):
    cells = []
    dlat = step_km / 111.0
    dlng = step_km / 88.0
    lat = lat0 + dlat / 2
    while lat < lat1:
        lng = lng0 + dlng / 2
        while lng < lng1:
            for kw in kws:
                cells.append({'area': label, 'kw': kw, 'x': round(lng, 4),
                              'y': round(lat, 4), 'step': round(step_km, 2), 'depth': 0})
            lng += dlng
        lat += dlat
    return cells


def nation_boxes():
    """기존 전국 지역 정의(collect_list.AREAS + areas_ext.AREAS_EXT)의 범위를
    5km 격자로 다시 훑는다. 양고기·양꼬치는 드물게 있어 5km로도 대부분 잡힌다."""
    import areas_ext
    boxes = [(a[0], a[1], a[2], a[3], a[4]) for a in C.AREAS] + \
            [(a[0], a[1], a[2], a[3], a[4]) for a in areas_ext.AREAS_EXT]
    seen, out = set(), []
    for b in boxes:
        k = (round(b[1], 2), round(b[3], 2))
        if k in seen:
            continue
        seen.add(k)
        out.append(b)
    cells = []
    for label, lat0, lat1, lng0, lng1 in out:
        cells.extend(cells_for(label, lat0, lat1, lng0, lng1, 5.0, NATION_KWS))
    return cells


def build_queue(stage):
    cells = []
    if stage in STAGE_AREAS:
        for a in STAGE_AREAS[stage]:
            cells.extend(cells_for(*a))
    if stage == 'spot':
        for label, x, y in SPOT_CENTERS:
            for kw in NEW_KWS:
                cells.append({'area': '광주스팟-' + label, 'kw': kw, 'x': round(x, 4),
                              'y': round(y, 4), 'step': 1.5, 'depth': 1})
    if stage == 'nation':
        cells.extend(nation_boxes())
    return cells


def haversine(lat1, lng1, lat2, lng2):
    R = 6371000
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = p2 - p1
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(math.sqrt(a))


def record(it, area):
    return {
        'id': it['id'], 'name': it['name'], 'cat': it.get('category', ''),
        'lat': float(it['y']), 'lng': float(it['x']),
        'road': it.get('roadAddress', ''), 'addr': it.get('address', ''),
        'full': it.get('fullAddress', ''),
        'score': it.get('visitorReviewScore'), 'rc': it.get('visitorReviewCount'),
        'phone': it.get('phone') or it.get('virtualPhone') or '',
        'area': area,
    }


class Sink:
    def __init__(self):
        self.lock = threading.Lock()
        self.ids = set()
        if os.path.exists(OUT):
            with open(OUT, encoding='utf-8') as f:
                for line in f:
                    try:
                        self.ids.add(json.loads(line)['id'])
                    except Exception:
                        pass

    def write(self, recs):
        new = 0
        with self.lock:
            with open(OUT, 'a', encoding='utf-8') as f:
                for r in recs:
                    if r['id'] in self.ids:
                        continue
                    self.ids.add(r['id'])
                    f.write(json.dumps(r, ensure_ascii=False) + '\n')
                    new += 1
        return new


def collect_named(sink, budget):
    """신고된 가게 이름을 그대로 조회한다. 분류가 '한식'이어도 이름이 맞으면 채택."""
    stats = {'q': 0, 'new': 0}
    started = time.time()
    for name in NAMED:
        if time.time() - started > budget:
            break
        try:
            items = C.fetch(name, NAMED_CENTER[0], NAMED_CENTER[1])
        except Exception as e:
            print('named fail', name, type(e).__name__, str(e)[:60], flush=True)
            time.sleep(2)
            continue
        stats['q'] += 1
        key = re.sub(r'\s+', '', name)
        keep = []
        for it in items:
            nm = re.sub(r'\s+', '', it.get('name') or '')
            if key not in nm:
                continue
            d = haversine(float(it['y']), float(it['x']), NAMED_CENTER[1], NAMED_CENTER[0])
            if d > NAMED_RADIUS_KM * 1000:
                continue
            # 이름이 맞아도 고깃집이 아닌 것(중식당·렌터카·헬스장)은 버린다.
            # 분류가 '한식'이라 필터에 안 걸리는 실존 고깃집만 이름으로 예외 처리.
            if not C.is_gogi(it) and nm not in NAMED_KEEP:
                continue
            keep.append(record(it, '신고가게'))
        n = sink.write(keep)
        stats['new'] += n
        print('named %-20s results=%d picked=%d new=%d' % (name, len(items), len(keep), n), flush=True)
        time.sleep(0.6)
    return stats


def main():
    budget = float(sys.argv[1]) if len(sys.argv) > 1 else 240.0
    stage = sys.argv[2] if len(sys.argv) > 2 else 'all'
    sink = Sink()
    started = time.time()

    if stage in ('named', 'all'):
        s = collect_named(sink, min(budget, 90))
        print('named done: q=%d new=%d' % (s['q'], s['new']), flush=True)
        if stage == 'named':
            return

    cells = build_queue(stage)
    queue_f, done_f = qfiles(stage)
    if os.path.exists(queue_f):
        with open(queue_f, encoding='utf-8') as f:
            old = json.load(f)
        have = {(c['area'], c['kw'], c['x'], c['y']) for c in old}
        added = [c for c in cells if (c['area'], c['kw'], c['x'], c['y']) not in have]
        cells = old + added
    with open(queue_f, 'w', encoding='utf-8') as f:
        json.dump(cells, f)
    done = set()
    if os.path.exists(done_f):
        with open(done_f, encoding='utf-8') as f:
            done = set(json.load(f))

    workers = int(os.environ.get('WORKERS', '3'))
    gap = float(os.environ.get('GAP', '0.5'))
    cooldown_s = float(os.environ.get('COOLDOWN', '60'))

    print('cells %d, done %d' % (len(cells), len(done)), flush=True)
    q = queue.Queue()
    for i in range(len(cells)):
        if i not in done:
            q.put(i)
    stats = {'req': 0, 'gogi': 0, 'new': 0, 'err': 0, 'split': 0, 'cap': 0}
    lock = threading.Lock()
    cool = {'until': 0.0}
    dyn = []          # 새로 쪼갠 셀

    def save_done():
        tmp = done_f + '.tmp'
        with open(tmp, 'w', encoding='utf-8') as f:
            json.dump(sorted(done), f)
        os.replace(tmp, done_f)

    def save_queue():
        tmp = queue_f + '.tmp'
        with open(tmp, 'w', encoding='utf-8') as f:
            json.dump(cells + dyn, f)
        os.replace(tmp, queue_f)

    def add_split(cell):
        # 상한에 닿은 칸은 절반 크기 4칸으로 쪼갠다 (한 단계만 — 무한 분할 방지)
        step = cell.get('step') or 1.0
        half = step / 2.0
        off = step / 4.0 / 111.0
        offl = step / 4.0 / 88.0
        out = []
        for dy in (-1, 1):
            for dx in (-1, 1):
                out.append({'area': cell['area'] + '-쪼갬', 'kw': cell['kw'],
                            'x': round(cell['x'] + dx * offl, 4),
                            'y': round(cell['y'] + dy * off, 4),
                            'step': round(half, 2), 'depth': cell.get('depth', 0) + 1})
        return out

    def run():
        while True:
            try:
                idx = q.get_nowait()
            except queue.Empty:
                return
            if time.time() - started > budget:
                return
            cell = cells[idx] if idx < len(cells) else dyn[idx - len(cells)]
            while True:
                with lock:
                    wait = cool['until'] - time.time()
                if wait <= 0:
                    break
                time.sleep(min(wait, 5))
            ok = False
            for attempt in range(3):
                try:
                    with lock:
                        stats['req'] += 1
                    items = C.fetch(cell['kw'], cell['x'], cell['y'])
                    # 네이버 목록은 '가까운 순'이 아니라 관련도 순이라 전국 결과가 섞여 온다.
                    # 그래서 저장·상한 판정은 이 칸 주변 것만 본다.
                    step = cell.get('step') or 1.0
                    keep_km = max(step * 3, 2.0)
                    local = [it for it in items if haversine(float(it['y']), float(it['x']),
                                                            cell['y'], cell['x']) <= keep_km * 1000]
                    gogi = [it for it in local if C.is_gogi(it)]
                    n = sink.write([record(it, cell['area']) for it in gogi])
                    near = [it for it in local if haversine(float(it['y']), float(it['x']),
                                                           cell['y'], cell['x']) <= max(step * 1.5, 1.2) * 1000]
                    with lock:
                        stats['gogi'] += len(gogi)
                        stats['new'] += n
                        if len(near) >= CAP:
                            stats['cap'] += 1
                            if cell.get('depth', 0) < 1:
                                sp = add_split(cell)
                                base = len(cells) + len(dyn)
                                dyn.extend(sp)
                                for k in range(len(sp)):
                                    qi = base + k
                                    if qi not in done:
                                        q.put(qi)
                                stats['split'] += 1
                        done.add(idx)
                        if stats['req'] % 25 == 0:
                            save_done()
                    ok = True
                    break
                except Exception as e:
                    with lock:
                        stats['err'] += 1
                    code = getattr(e, 'code', None)
                    if code == 429:
                        with lock:
                            cool['until'] = max(cool['until'], time.time() + cooldown_s)
                        print('429 — pause %ds' % cooldown_s, flush=True)
                        continue
                    if attempt == 2:
                        print('fail', cell, type(e).__name__, str(e)[:70], flush=True)
                    time.sleep(2 + attempt * 2)
            if ok:
                time.sleep(gap)

    threads = [threading.Thread(target=run, daemon=True) for _ in range(workers)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    save_done()
    save_queue()
    print('done=%d req=%d gogi=%d new=%d cap=%d split=%d err=%d elapsed=%.0fs'
          % (len(done), stats['req'], stats['gogi'], stats['new'], stats['cap'],
             stats['split'], stats['err'], time.time() - started), flush=True)


if __name__ == '__main__':
    main()
