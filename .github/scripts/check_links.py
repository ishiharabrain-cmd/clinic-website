"""サイト内のすべての外部リンクを開いて、開けないものを一覧にする。"""
import html, pathlib, re, urllib.request, urllib.error, concurrent.futures

ROOT = pathlib.Path(__file__).resolve().parents[2]
SKIP = ("https://schema.org", "https://fonts.g")
pat = re.compile(r'(?:href|src)="(https?://[^"]+)"|"(https?://[^"]+)"')
where = {}
for f in ROOT.rglob("*.html"):
    if ".git" in f.parts:
        continue
    for m in pat.finditer(f.read_text(encoding="utf-8")):
        u = html.unescape(m.group(1) or m.group(2))
        if not u.startswith(SKIP):
            where.setdefault(u, set()).add(str(f.relative_to(ROOT)))

UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15"

def check(u):
    last = None
    for method in ("HEAD", "GET"):
        try:
            req = urllib.request.Request(u, method=method, headers={"User-Agent": UA, "Accept-Language": "ja,en"})
            with urllib.request.urlopen(req, timeout=25) as r:
                return u, r.status
        except urllib.error.HTTPError as e:
            last = e.code
        except Exception as e:
            last = f"{type(e).__name__}"
    return u, last

with concurrent.futures.ThreadPoolExecutor(6) as ex:
    results = list(ex.map(check, sorted(where)))

bad = [(u, st) for u, st in results if not (isinstance(st, int) and st < 400)]
for u, st in bad:
    print(f"開けない {st} {u}  [{', '.join(sorted(where[u]))}]")
print(f"\n合計 {len(results)} 件のうち、開けないもの {len(bad)} 件")
print("※ Amazon・Instagram・Threads などは機械からの確認を断るため、実際は開けても「開けない」と出ることがあります。")
