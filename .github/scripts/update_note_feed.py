"""note の新着記事を読み、index.html の <!-- NOTE:START --> と <!-- NOTE:END --> の間を書き換える。

GitHub Actions（.github/workflows/note-feed.yml）から毎日動く。手元でも
    python .github/scripts/update_note_feed.py
で動かせる。Python の標準ライブラリだけを使う。

読めなかったとき・記事が0件のときは、index.html を変えずにエラーで終わる
（前の一覧がそのまま残る）。
"""

import html
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from datetime import timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

FEED_URL = "https://note.com/t_tetty/rss"
MAX_ITEMS = 10
# 題名の末尾にある番組名は、一覧では省く（欄の見出しで分かるため）
TITLE_SUFFIXES = ("｜テツ先生の認知症ラジオ", "|テツ先生の認知症ラジオ", "｜読むラジオ", "|読むラジオ")
JST = timezone(timedelta(hours=9))

INDEX = Path(__file__).resolve().parents[2] / "index.html"
START = "<!-- NOTE:START -->"
END = "<!-- NOTE:END -->"


def fetch_feed() -> bytes:
    req = urllib.request.Request(FEED_URL, headers={"User-Agent": "clinic-website-note-feed/1.0"})
    with urllib.request.urlopen(req, timeout=30) as res:
        return res.read()


def parse_items(data: bytes) -> list[dict]:
    root = ET.fromstring(data)
    items = []
    for item in root.iter("item"):
        title = (item.findtext("title") or "").strip()
        link = (item.findtext("link") or "").strip()
        pub = (item.findtext("pubDate") or "").strip()
        if not title or not link.startswith("https://note.com/"):
            continue
        for suffix in TITLE_SUFFIXES:
            if title.endswith(suffix) and len(title) > len(suffix):
                title = title[: -len(suffix)].rstrip()
        try:
            dt = parsedate_to_datetime(pub).astimezone(JST)
        except (TypeError, ValueError):
            continue
        items.append({"title": title, "link": link, "date": dt})
    items.sort(key=lambda x: x["date"], reverse=True)
    return items[:MAX_ITEMS]


def render(items: list[dict]) -> str:
    lines = ['<ul class="news-list">']
    for it in items:
        d = it["date"]
        lines += [
            "      <li>",
            f'        <time datetime="{d:%Y-%m-%d}">{d.year}年{d.month}月{d.day}日</time>',
            f'        <a href="{html.escape(it["link"], quote=True)}" target="_blank" rel="noopener">'
            f'{html.escape(it["title"], quote=False)}</a>',
            "      </li>",
        ]
    lines.append("    </ul>")
    return "\n".join(lines)


def main() -> int:
    try:
        items = parse_items(fetch_feed())
    except Exception as e:  # 読めないときは何も変えない
        print(f"note の RSS を読めませんでした: {e}", file=sys.stderr)
        return 1
    if not items:
        print("note の記事が0件でした。index.html は変えません。", file=sys.stderr)
        return 1

    text = INDEX.read_text(encoding="utf-8")
    pattern = re.compile(re.escape(START) + r".*?" + re.escape(END), re.S)
    if len(pattern.findall(text)) != 1:
        print("index.html に NOTE:START / NOTE:END の組が1つだけ見つかりませんでした。", file=sys.stderr)
        return 1
    block = f"{START}\n    {render(items)}\n    {END}"
    new_text = pattern.sub(lambda _m: block, text)
    if new_text == text:
        print("変更なし")
        return 0
    INDEX.write_text(new_text, encoding="utf-8", newline="\n")
    print(f"{len(items)}件を書き込みました（最新：{items[0]['date']:%Y-%m-%d} {items[0]['title']}）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
