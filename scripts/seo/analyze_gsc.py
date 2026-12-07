#!/usr/bin/env python3
"""
Clean, cluster and bucket a Google Search Console "Queries" export.

Usage (from the repo root):
    python3 scripts/seo/analyze_gsc.py [seo/gsc-queries-90d.csv]

Writes:
    seo/gsc-analysis.md   cluster table + bucket lists + junk list
    seo/gsc-clusters.csv  one row per kept query with cluster, page, bucket

Steps
  1. Parse with the csv module (quoted queries span several lines in the export).
  2. Drop junk: foreign-language noise, chat fragments, off-topic queries.
  3. Cluster by ordered regex rules (first match wins). Each cluster names the
     page that should own it; the script checks the repo to see whether that
     page exists. A missing page => GAP.
  4. Bucket each query:
       A  position <= 10 and CTR < 3%   -> rewrite title / meta / H1
       B  10 < position <= 30           -> expand content, FAQ, internal links
       C  position > 30, or GAP cluster -> new page or major rewrite
       -  position <= 10 and CTR >= 3%  -> already winning, leave alone
Stdlib only.
"""

from __future__ import annotations

import csv
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "seo" / "gsc-queries-90d.csv"
OUT_MD = ROOT / "seo" / "gsc-analysis.md"
OUT_CSV = ROOT / "seo" / "gsc-clusters.csv"

# ---------------------------------------------------------------- junk rules

FOREIGN = re.compile(
    r"penalitati|petugas|p3k|panitia|keselamatan|[一-鿿]|\bcwt\b", re.I
)
OFF_TOPIC = re.compile(
    r"supabase|wire fraud|car dealership fees|security dealer lead|\bwps\b|"
    r"did search in 2015|nhrc|limitation calculator",
    re.I,
)
# Chat fragments: follow-up prompts from AI answers / chat UIs, no topic of their own.
FRAGMENTS = {
    "yes", "yes pls.", "explain this", "give all 3", "elaborate", "a", "india",
    "in india", "in india?", "in hindi", "hindi", "private company", "private hai",
    "answers", "what guidelines?", "what is the ratio ?", "i thought it was 8",
    "pls check and confirm", "kya hoti h", "as per new code", "as per office record",
    "as per the company norms", "employer", "salary", "salary?", "how much they earn",
    "in insurance", "in motor insurance", "epf", "more", "list", "guideline", "office",
    "noc", "outsider", "minimum employee", "for ngo", "for staffing", "with images",
    "how to get", "how to open", "in delhi?", "legally in india", "is it legal",
    "payment", "fixed", "two wheel", "50+150", "120kv", "40000", "5cr", "1.5cr",
    "20years", "garment", "lingasugur", "ranshi", "jaipur", "rajasthan", "tamilnadu",
    "karnataka", "telangana", "in jamshedpur", "1.5cr in number", "mandatory checks",
    "legal requirments", "retail reselling", "extended workforce",
}

# ---------------------------------------------------------------- clusters
# (cluster, regex, target page, assessment CTA). Order matters: first match wins.
CLUSTERS: list[tuple[str, str, str, str]] = [
    ("Gratuity calculator", r"gratuity|grechuty|ग्रेच्युटी|da in gratuity", "/calculator/gratuity", "labour_code"),
    ("MISP in insurance", r"\bmisps?\b|point of sale guidelines|extended warranty", "/blog/misp-rules-what-dealers-can-and-cannot-do-when-selling-insurance", "auto_dealer"),
    ("Employee transport / Labour Code checklist", r"employee transport", "/blog/labour-codes-2025-employer-checklist", "labour_code"),
    ("POSH quiz questions (IC timelines, LC, false complaint)",
     r"\bic\b.*(final inquiry|inquiry report|recommendation)|internal committee.*(finds|days|decision|timeline)|"
     r"how long must she wait|less than 10 employees|local committee|\blcc?\b|maliciously|posh training|"
     r"icc (must|complete|should)|within how many days|maximum (number of days|time frame)|"
     r"who is covered under posh|anonymous notes|cannot be an external member|"
     r"required to act on it|posh (complaint|inquiry) timeline|posh timelines|time limit to file posh|"
     r"more than 10 employees|presiding officer|icc should have",
     "/blog/posh-faq-internal-committee-questions-answered", "posh"),
    ("POSH external member", r"external member|posh fees|\bic external", "/blog/the-external-member-who-qualifies-what-to-pay", "posh"),
    ("POSH compliance / audit", r"\bposh\b|\bicc\b", "/assessments/landing/posh-act-compliance", "posh"),
    ("Leave types EL/CL/SL (Hindi)", r"\b(el|cl|sl)\b.*(kya|leave|hindi|antar|full form)|ईएल|remain cl|(kya|sath).*\b(el|cl)\b",
     "/blog/leave-rules-under-the-labour-codes-el-cl-sl-and-encashment", "labour_code"),
    ("Working hours / weekly cap", r"weekly cap|working hours", "/blog/working-hours-the-4-day-week-and-the-48-hour-cap", "labour_code"),
    ("DG set safety / NOC", r"\bdg\b|generator permit", "/blog/dg-sets-electrical-safety-and-building-nocs", "statutory_health"),
    ("Canteen / creche / restroom", r"canteen|creche|rest ?room|break room", "/blog/canteen-creche-and-restroom-thresholds-explained", "labour_code"),
    ("Professional tax by state", r"professional tax|profession tax|p ?tax|\bpt\b|commercial tax|wbcomtax", "/professional-tax", "state_wise_compliance"),
    ("Penalty calculators (PF/ESIC/FSSAI)", r"penalty|fine calculator|penalty checker|7a", "/calculators/compliance-penalty-calculator", "statutory_health"),
    ("DPDP gap assessment / maturity", r"dpdp|privacy (gap|regulation)|spdi|cookie consent|website consent", "/blog/dpdp-gap-assessment-vs-maturity-model", "dpdp"),
    ("Employee record retention",
     r"record|payslips|retention|pf documents|wage records|books of accounts",
     "/blog/employee-records-what-to-keep-and-for-how-long", "statutory_health"),
    ("CTC calculator", r"\bctc\b|cost to company|salary and pf|salary structure|take home pay|current pf and esi", "/calculator/ctc", "statutory_health"),
    ("Consultant vs employee (worker classification)", r"consultant|contractor|worker (definition|classification)|contra compare|fixed-term employee",
     "/blog/employee-vs-consultant-vs-contractor-how-india-draws-the-line", "labour_code"),
    ("Factory / OSH licence", r"factory|osh|licen[cs]e maintain|safety committee", "/blog/factory-licence-under-the-osh-code-thresholds-and-process", "statutory_health"),
    ("Industry checklists (hotel / hospital / clinic / retail / coworking)",
     r"hotel|hospital|clinic|doctor|health compliance|hospitality|retail compliance|shop compliance|co ?work|cowork|rera|code compliance certificate|manpower",
     "/blog/the-complete-compliance-checklist-for-hotels-and-hospitality-in-india", "statutory_health"),
    ("GST / turnover thresholds", r"\bgst|gstr|turnover|1\.5 crore|small business gst", "/blog/gst-registration-thresholds-for-small-businesses", "statutory_health"),
    ("Labour Code state rules / layoffs", r"labour code|labour codes|lay-off|retrenchment|esi coverage|wage code", "/blog/labour-codes-state-tracker-which-states-have-notified-rules", "labour_code"),
    ("Directors: DIN KYC / D&O / liability", r"\bdin\b|dir[- ]3|d&o|directors and officers|personal responsibility", "/blog/director-kyc-and-din-compliance", "statutory_health"),
    ("CSR applicability", r"\bcsr\b", "/blog/csr-applicability-the-three-thresholds", "statutory_health"),
    ("Auto dealer licence", r"dealer", "/blog/dealer-trade-certificate-and-cmvr-obligations", "auto_dealer"),
    ("PF / ESIC / bonus basics", r"\besic?\b|epfo|\bpf\b|bonus|full and final|garden leave|settlement", "/blog/pf-esi-applicability-employer-guide", "labour_code"),
    ("FSSAI / FoSTaC", r"fssai|fostac|food safety", "/blog/fostac-training-who-needs-a-certified-food-safety-supervisor", "food_business"),
    ("Insurance (public liability)", r"public liability", "/blog/public-liability-insurance-act-mandatory-cover-for-hazardous-units", "statutory_health"),
    ("BOCW", r"bocw", "/blog/bocw-cess-and-construction-worker-registration", "statutory_health"),
    ("Employee consent form", r"employee consent", "/documents/employee-consent", "dpdp"),
    ("Compliance calendar / ROC", r"roc filing|due date for fy", "/blog/the-2027-master-compliance-calendar-all-laws-one-page", "statutory_health"),
    ("Generic compliance checker", r"compliance|compliancecheck|statutory|business law|legal for", "/assessments/landing/statutory-health-check", "statutory_health"),
]
CLUSTER_RE = [(n, re.compile(rx, re.I), p, a) for n, rx, p, a in CLUSTERS]


def page_exists(path: str) -> bool:
    if path.startswith("/blog/"):
        return (ROOT / "content" / "blog" / f"{path[6:]}.mdx").exists()
    if path.startswith("/professional-tax/"):
        data = json.loads((ROOT / "content/data/professional-tax.json").read_text())
        return any(s["slug"] == path.split("/")[-1] for s in data["states"])
    route = ROOT / "src" / "app" / path.strip("/")
    return (route / "page.tsx").exists()


PT_STATES = {
    "andhra": "andhra-pradesh", "assam": "assam", "telangana": "telangana", "telengana": "telangana",
    "hyderabad": "telangana", "west bengal": "west-bengal", "wb": "west-bengal", "kolkata": "west-bengal",
    "gujarat": "gujarat", "gujrat": "gujarat", "madhya pradesh": "madhya-pradesh", "karnataka": "karnataka",
    "jharkhand": "jharkhand", "manipur": "manipur", "odisha": "odisha", "haryana": "haryana",
}


def target_for(cluster: str, default: str, q: str) -> str:
    """Per-query page refinements inside a cluster."""
    ql = q.lower()
    if cluster == "Professional tax by state":
        for key, slug in PT_STATES.items():
            if re.search(rf"\b{key}\b", ql):
                return f"/professional-tax/{slug}"
    if cluster == "Industry checklists (hotel / hospital / clinic / retail / coworking)":
        for rx, slug in [
            (r"hospital|clinic|doctor|health", "the-complete-compliance-checklist-for-hospitals-and-clinics-in-india"),
            (r"retail|shop", "the-complete-compliance-checklist-for-retail-chains-in-india"),
            (r"co ?work", "the-complete-compliance-checklist-for-coworking-operators-in-india"),
            (r"rera|code compliance", "the-complete-compliance-checklist-for-real-estate-and-rera-in-india"),
            (r"manpower", "the-complete-compliance-checklist-for-staffing-and-manpower-agencies"),
        ]:
            if re.search(rx, ql):
                return f"/blog/{slug}"
    if cluster == "Penalty calculators (PF/ESIC/FSSAI)" and "7a" in ql:
        return "/blog/surviving-an-epfo-7a-inquiry"
    if cluster == "Directors: DIN KYC / D&O / liability" and re.search(r"d&o|directors and officers", ql):
        return "/blog/d-o-insurance-for-indian-founders-and-directors"
    if cluster == "PF / ESIC / bonus basics":
        if "bonus" in ql:
            return "/blog/payment-of-bonus-act-who-qualifies-and-how-much"
        if re.search(r"full and final|settlement", ql):
            return "/blog/full-and-final-settlement-the-two-day-rule-nobody-follows"
        if "garden" in ql:
            return "/blog/notice-pay-garden-leave-and-enforceable-notice-periods"
        if "vs" in ql:
            return "/blog/epf-vs-esic-what-each-one-actually-covers"
    if cluster == "GST / turnover thresholds" and re.search(r"turnover upto|annual turnover", ql):
        return "/blog/the-new-rs-1-5-cr-rs-50-cr-thresholds-which-fssai-licence-do-you-need-now"
    if cluster == "Employee record retention" and re.search(r"gst records|books of accounts|books of account", ql):
        return "/blog/books-of-account-what-to-keep-and-for-how-many-years"
    if cluster == "Labour Code state rules / layoffs":
        if re.search(r"lay-off|retrenchment", ql):
            return "/blog/crossing-300-employees-retrenchment-approval-and-more"
        if "esi" in ql:
            return "/blog/esic-2026-coverage-now-extends-to-it-bpo-and-commercial-offices"
        if "wage code" in ql:
            return "/blog/how-the-labour-codes-change-your-employees-take-home-pay"
        if re.search(r"calculator|checklist", ql):
            return "/assessments/landing/labour-code-readiness"
    if cluster == "Factory / OSH licence" and "safety committee" in ql:
        return "/blog/the-osh-code-what-changed-for-factories-and-sites"
    if cluster == "DPDP gap assessment / maturity":
        if "cookie" in ql or "website consent" in ql:
            return "/blog/cookie-consent-and-website-compliance-in-india"
        if "spdi" in ql:
            return "/blog/do-you-still-need-to-comply-with-the-spdi-rules"
        if "vendor" in ql:
            return "/blog/vendor-and-processor-contracts-under-dpdp"
        if "d2c" in ql:
            return "/blog/dpdp-for-d2c-and-e-commerce"
    return default


def bucket(pos: float, ctr: float, gap: bool) -> str:
    if gap or pos > 30:
        return "C"
    if pos <= 10:
        return "A" if ctr < 3 else "-"
    return "B"


def main() -> None:
    rows = []
    with SRC.open(encoding="utf-8-sig", newline="") as f:
        reader = csv.reader(f)
        next(reader)
        for r in reader:
            if len(r) < 5:
                continue
            q = " ".join(r[0].split())  # collapse the export's line breaks
            rows.append({
                "query": q,
                "clicks": int(r[1]),
                "impressions": int(r[2]),
                "ctr": float(r[3].rstrip("%")),
                "position": float(r[4]),
            })

    junk, kept = [], []
    for r in rows:
        ql = r["query"].lower().strip()
        if FOREIGN.search(ql):
            junk.append((r, "foreign-language"))
        elif OFF_TOPIC.search(ql):
            junk.append((r, "off-topic"))
        elif ql in FRAGMENTS:
            junk.append((r, "chat fragment"))
        else:
            kept.append(r)

    for r in kept:
        for name, rx, page, assess in CLUSTER_RE:
            if rx.search(r["query"]):
                r["cluster"], r["assessment"] = name, assess
                r["page"] = target_for(name, page, r["query"])
                break
        else:
            r["cluster"], r["page"], r["assessment"] = "Unclustered", "", ""
        r["page_exists"] = bool(r["page"]) and page_exists(r["page"])
        r["bucket"] = bucket(r["position"], r["ctr"], not r["page_exists"])

    clusters: dict[str, dict] = defaultdict(lambda: {"imp": 0, "clicks": 0, "wpos": 0.0, "n": 0, "pages": set(), "gap": False})
    for r in kept:
        c = clusters[r["cluster"]]
        c["imp"] += r["impressions"]
        c["clicks"] += r["clicks"]
        c["wpos"] += r["position"] * r["impressions"]
        c["n"] += 1
        if r["page"]:
            c["pages"].add(r["page"])
        if not r["page_exists"]:
            c["gap"] = True

    ordered = sorted(clusters.items(), key=lambda kv: -kv[1]["imp"])

    with OUT_CSV.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["query", "clicks", "impressions", "ctr_pct", "position", "cluster", "page", "page_exists", "bucket", "assessment"])
        for r in sorted(kept, key=lambda r: (r["cluster"], -r["impressions"])):
            w.writerow([r["query"], r["clicks"], r["impressions"], r["ctr"], r["position"], r["cluster"],
                        r["page"], "yes" if r["page_exists"] else "GAP", r["bucket"], r["assessment"]])

    tot_imp = sum(r["impressions"] for r in rows)
    tot_clicks = sum(r["clicks"] for r in rows)
    junk_imp = sum(r["impressions"] for r, _ in junk)
    out = []
    out.append("# Search Console analysis: last 90 days\n")
    out.append(f"Source: `{SRC.relative_to(ROOT)}`. Generated by `scripts/seo/analyze_gsc.py`; re-run it after a new export.\n")
    out.append(f"- Queries: **{len(rows)}** ({tot_imp:,} impressions, {tot_clicks} clicks)")
    out.append(f"- Removed as junk: **{len(junk)}** queries ({junk_imp:,} impressions)")
    out.append(f"- Kept: **{len(kept)}** queries in **{len(clusters)}** clusters\n")
    out.append("`GAP` means the page that should own the cluster did not exist in the repo when the script ran. "
               "Positions are impression-weighted. The page shown is the cluster's main page; "
               "per-query pages are in `gsc-clusters.csv`.\n")
    out.append("## Clusters\n")
    out.append("| Cluster | Queries | Impr. | Clicks | Wtd pos | Page | Status |")
    out.append("|---|---:|---:|---:|---:|---|---|")
    for name, c in ordered:
        wpos = c["wpos"] / c["imp"] if c["imp"] else 0
        main_page = next((p for n, _, p, _ in CLUSTERS if n == name), "")
        status = "GAP" if c["gap"] and not page_exists(main_page or "/nonexistent") else ("partial GAP" if c["gap"] else "mapped")
        out.append(f"| {name} | {c['n']} | {c['imp']:,} | {c['clicks']} | {wpos:.1f} | `{main_page or '-'}` | {status} |")

    labels = {
        "A": "A: quick wins (position ≤10, CTR <3%): rewrite title / meta / H1",
        "B": "B: page 2 (position 10–30): expand content, FAQ, internal links",
        "C": "C: position >30 or GAP: new page or major rewrite",
    }
    for b in ("A", "B", "C"):
        items = sorted((r for r in kept if r["bucket"] == b), key=lambda r: -r["impressions"])
        out.append(f"\n## Bucket {labels[b]}\n")
        out.append(f"{len(items)} queries, {sum(r['impressions'] for r in items):,} impressions.\n")
        out.append("| Query | Impr. | Clicks | Pos | Cluster | Page |")
        out.append("|---|---:|---:|---:|---|---|")
        for r in items:
            page = r["page"] + ("" if r["page_exists"] else " (GAP)")
            q = r["query"].replace("|", "\\|")
            if len(q) > 110:
                q = q[:107] + "…"
            out.append(f"| {q} | {r['impressions']} | {r['clicks']} | {r['position']:g} | {r['cluster']} | `{page}` |")

    winners = [r for r in kept if r["bucket"] == "-"]
    out.append("\n## Already winning (position ≤10, CTR ≥3%)\n")
    for r in sorted(winners, key=lambda r: -r["impressions"]):
        out.append(f"- {r['query']}: {r['clicks']}/{r['impressions']} at {r['position']:g} (`{r['page']}`)")

    out.append("\n## Removed as junk\n")
    out.append("| Query | Impr. | Reason |")
    out.append("|---|---:|---|")
    for r, why in sorted(junk, key=lambda x: -x[0]["impressions"]):
        q = r["query"].replace("|", "\\|")
        out.append(f"| {q[:100]} | {r['impressions']} | {why} |")

    OUT_MD.write_text("\n".join(out) + "\n", encoding="utf-8")
    print(f"{len(rows)} rows, {len(junk)} junk, {len(kept)} kept, {len(clusters)} clusters")
    for name, c in ordered:
        print(f"{c['imp']:6} {c['wpos']/max(c['imp'],1):6.1f} {'GAP' if c['gap'] else '   '} {name}")
    unc = [r["query"] for r in kept if r["cluster"] == "Unclustered"]
    if unc:
        print("UNCLUSTERED:", unc)


if __name__ == "__main__":
    main()
