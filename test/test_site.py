#!/usr/bin/env python3
"""일당계산소 허브(rodns0011.github.io 루트 저장소) 정적 검사.

- FAQ 화면(자주 묻는 질문 <details>)과 FAQPage JSON-LD 문장 1:1 일치
- JSON-LD 파싱, 필수 섹션·표 존재
- 사이트맵 URL과 파일 대응, 골목페이지(샘플) 색인 제외 확인
실행: python3 test/test_site.py
"""
import html as html_mod
import json
import pathlib
import re
import sys

BASE = pathlib.Path(__file__).resolve().parent.parent
problems = []


def fail(msg):
    problems.append(msg)
    print("  FAIL ", msg)


def strip_faq(x):
    x = re.sub(r"<br\s*/?>", " ", x)
    x = re.sub(r"</p>\s*<p[^>]*>", " ", x)
    x = re.sub(r"<[^>]+>", "", x)
    return " ".join(html_mod.unescape(x).split())


def visible_text(html):
    html = re.sub(r"<script.*?</script>", " ", html, flags=re.S)
    html = re.sub(r"<style.*?</style>", " ", html, flags=re.S)
    return " ".join(html_mod.unescape(re.sub(r"<[^>]+>", " ", html)).split())


def faq_pairs(html, block_pat):
    m = re.search(block_pat, html, re.S)
    blk = m.group(1) if m else ""
    pairs = re.findall(r"<details[^>]*>\s*<summary[^>]*>(.*?)</summary>(.*?)</details>", blk, re.S)
    return [strip_faq(q) for q, _ in pairs], [strip_faq(a) for _, a in pairs]


def ld_blocks(html):
    out = []
    for b in re.findall(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', html, re.S):
        try:
            out.append(json.loads(b))
        except Exception as e:  # noqa: BLE001
            fail(f"JSON-LD 파싱 실패: {e}")
    return out


def main():
    print("== FAQ 화면·구조화 데이터 정합성 ==")
    pages = {
        "index.html": r'<section[^>]*id="faq"[^>]*>(.*?)</section>',
        "juhyu-calc/index.html": r'<div class="faq">(.*?)<!-- ── 계산 기준',
    }
    for name, pat in pages.items():
        html = (BASE / name).read_text(encoding="utf-8")
        blocks = [d for d in ld_blocks(html) if d.get("@type") == "FAQPage"]
        if not blocks:
            fail(f"{name}: FAQPage JSON-LD 없음")
            continue
        sq, sa = faq_pairs(html, pat)
        ld_q = [" ".join(q["name"].split()) for q in blocks[0]["mainEntity"]]
        ld_a = [" ".join(q["acceptedAnswer"]["text"].split()) for q in blocks[0]["mainEntity"]]
        if not sq:
            fail(f"{name}: 화면 FAQ 없음")
        elif ld_q != sq:
            fail(f"{name}: FAQ 질문 불일치 — JSON-LD {len(ld_q)}개 / 화면 {len(sq)}개")
            for i, (a, b) in enumerate(zip(sq, ld_q)):
                if a != b:
                    fail(f"   질문 {i}: 화면 '{a}' != JSON-LD '{b}'")
        elif ld_a != sa:
            fail(f"{name}: FAQ 답변 불일치 — JSON-LD / 화면")
            for i, (a, b) in enumerate(zip(sa, ld_a)):
                if a != b:
                    fail(f"   답변 {i}: 화면 '{a[:70]}...' != JSON-LD '{b[:70]}...'")
        else:
            print(f"  PASS  {name} — FAQ {len(ld_q)}문항 질문·답변 일치")

    print("== 허브 핵심 콘텐츠 ==")
    hub = (BASE / "index.html").read_text(encoding="utf-8")
    text = visible_text(hub)
    for label, needle in [
        ("핵심 숫자 표", 'id="numbers"'),
        ("운영 원칙", 'id="how"'),
        ("업데이트 이력", 'id="updates"'),
        ("소액부징수 187,037원", "187,037원"),
        ("퇴직공제 일액 8,700원", "8,700원"),
    ]:
        if needle not in hub:
            fail(f"index.html: {label} 없음")
        else:
            print(f"  PASS  index.html — {label}")
    n = len(text)
    print(f"  INFO  index.html 본문 텍스트 {n:,}자")
    if n < 4000:
        fail(f"index.html: 본문 4,000자 미만 ({n}자)")
    else:
        print("  PASS  index.html 본문 4,000자 이상")

    print("== 골목페이지 색인 제외 ==")
    sm = (BASE / "sitemap.xml").read_text(encoding="utf-8")
    if "golmokpage" in sm:
        fail("sitemap.xml에 golmokpage URL이 남아 있음")
    else:
        print("  PASS  sitemap.xml — golmokpage URL 없음")
    for g in sorted((BASE / "golmokpage").glob("*.html")):
        h = g.read_text(encoding="utf-8")
        if not re.search(r'<meta name="robots" content="noindex[^"]*">', h):
            fail(f"golmokpage/{g.name}: noindex 아님")
        else:
            print(f"  PASS  golmokpage/{g.name} — noindex")

    print("== 사이트맵 ==")
    locs = re.findall(r"<loc>([^<]+)</loc>", sm)
    print(f"  INFO  sitemap.xml URL {len(locs)}개")
    for loc in locs:
        path = re.sub(r"^https://rodns0011\.github\.io/", "", loc)
        if path.startswith("ildang-calc/"):
            continue  # 별도 저장소(ildang)에서 배포
        slug = "index.html" if path in ("",) else (path.rstrip("/") + "/index.html" if path.endswith("/") else path)
        if not (BASE / slug).exists():
            fail(f"sitemap URL 대상 파일 없음: {loc} -> {slug}")
    lastmods = re.findall(r"<lastmod>([^<]+)</lastmod>", sm)
    if min(lastmods) < "2026-12-16":
        fail(f"sitemap lastmod 오래됨: {min(lastmods)}")
    else:
        print("  PASS  sitemap lastmod 확인")

    print("== 마무리 ==")
    if problems:
        print(f"실패 {len(problems)}건")
        sys.exit(1)
    print("전체 통과")


if __name__ == "__main__":
    main()
