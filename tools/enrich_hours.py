#!/usr/bin/env python3
"""카카오 장소 패널 API에서 요일별 영업시간을 받아 둔다.

결과: tools/tmp/enrich_hours.jsonl  {id:네이버ID, kp:카카오ID, hr:[월~일 7칸]}
hr 칸 형식: "11:00-23:00|14:00-17:00|22:30" (영업|브레이크|라스트오더) / "off"(휴무) / ""(모름)
사용: python3 enrich_hours.py [초예산]
"""
import json, os, re, sys, threading, time, urllib.request, queue

BASE = os.path.dirname(os.path.abspath(__file__))
TMP = os.path.join(BASE, 'tmp')
SRC = os.path.join(TMP, 'places_list.jsonl')
KAKAO = os.path.join(TMP, 'enrich_kakao.jsonl')
OUT = os.path.join(TMP, 'enrich_hours.jsonl')

H = {'User-Agent': ('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 '
                    '(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'),
     'Referer': 'https://place.map.kakao.com/'}
DAY_IDX = {'월': 0, '화': 1, '수': 2, '목': 3, '금': 4, '토': 5, '일': 6}


def clean_time(s):
    s = (s or '').strip()
    m = re.search(r'(\d{1,2}:\d{2})', s)
    return m.group(1) if m else ''


def parse_hours(j):
    oh = j.get('open_hours') or {}
    hr = [''] * 7
    periods = ((oh.get('week_from_today') or {}).get('week_periods') or [])
    for per in periods:
        for d in per.get('days') or []:
            desc = d.get('day_of_the_week_desc') or ''
            idx = DAY_IDX.get(desc[:1])
            if idx is None:
                continue
            on = d.get('on_days') or {}
            se = on.get('start_end_time_desc') or ''
            if d.get('off_days_desc') or not se:
                if d.get('off_days_desc'):
                    hr[idx] = 'off'
                continue
            parts = [x.strip() for x in se.split('~')]
            if len(parts) != 2:
                continue
            o, c = clean_time(parts[0]), clean_time(parts[1])
            if not (o and c):
                continue
            brk = ''
            bt = on.get('break_times_desc') or []
            if bt:
                m = re.search(r'(\d{1,2}:\d{2})\s*~\s*(\d{1,2}:\d{2})', bt[0])
                if m:
                    brk = '%s-%s' % (m.group(1), m.group(2))
            lo = ''
            lt = on.get('last_order_times_desc') or []
            if lt:
                lo = clean_time(lt[0])
            cell = '%s-%s' % (o, c)
            if brk or lo:
                cell += '|%s|%s' % (brk, lo)
            if hr[idx] and hr[idx] != 'off':
                hr[idx] += ',' + cell
            else:
                hr[idx] = cell
    return hr


def fetch(kp):
    url = 'https://place-api.map.kakao.com/places/panel3/%s' % kp
    with urllib.request.urlopen(urllib.request.Request(url, headers=H), timeout=25) as r:
        return json.loads(r.read().decode('utf-8', 'replace'))


def main():
    budget = float(sys.argv[1]) if len(sys.argv) > 1 else 240.0
    workers = int(os.environ.get('WORKERS', '4'))
    gap = float(os.environ.get('GAP', '0.25'))

    kp = {}
    with open(KAKAO, encoding='utf-8') as f:
        for line in f:
            r = json.loads(line)
            if r.get('placeUrl'):
                kp[r['id']] = r['placeUrl'].rsplit('/', 1)[-1]
    done = set()
    if os.path.exists(OUT):
        with open(OUT, encoding='utf-8') as f:
            for line in f:
                try:
                    done.add(json.loads(line)['id'])
                except Exception:
                    pass
    rcmap = {}
    with open(SRC, encoding='utf-8') as f:
        for line in f:
            r = json.loads(line)
            try:
                rcmap[r['id']] = int(str(r.get('rc') or 0).replace(',', ''))
            except Exception:
                rcmap[r['id']] = 0
    # 리뷰 많은 곳(앱에서 먼저 보이는 곳)부터
    todo = sorted([(i, k) for i, k in kp.items() if i not in done], key=lambda t: -rcmap.get(t[0], 0))
    print('kakao ids %d, todo %d' % (len(kp), len(todo)), flush=True)
    q = queue.Queue()
    for pair in todo:
        q.put(pair)
    lock = threading.Lock()
    stats = {'req': 0, 'ok': 0, 'hours': 0, 'err': 0}
    started = time.time()

    def run():
        while True:
            try:
                nid, kid = q.get_nowait()
            except queue.Empty:
                return
            if time.time() - started > budget:
                return
            for attempt in range(3):
                try:
                    j = fetch(kid)
                    hr = parse_hours(j)
                    rec = {'id': nid, 'kp': kid, 'hr': hr}
                    with lock:
                        stats['req'] += 1
                        stats['ok'] += 1
                        if any(hr):
                            stats['hours'] += 1
                        with open(OUT, 'a', encoding='utf-8') as f:
                            f.write(json.dumps(rec, ensure_ascii=False) + '\n')
                    time.sleep(gap)
                    break
                except Exception as e:
                    code = getattr(e, 'code', None)
                    with lock:
                        stats['err'] += 1
                    if code == 429:
                        time.sleep(15)
                        continue
                    if attempt == 2:
                        with lock:
                            with open(OUT, 'a', encoding='utf-8') as f:
                                f.write(json.dumps({'id': nid, 'kp': kid, 'hr': [''] * 7, 'err': str(e)[:60]},
                                                   ensure_ascii=False) + '\n')
                    else:
                        time.sleep(1 + attempt)

    threads = [threading.Thread(target=run, daemon=True) for _ in range(workers)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    print('req=%d ok=%d hours=%d err=%d elapsed=%.0fs'
          % (stats['req'], stats['ok'], stats['hours'], stats['err'], time.time() - started), flush=True)


if __name__ == '__main__':
    main()
