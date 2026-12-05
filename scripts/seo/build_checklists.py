#!/usr/bin/env python3
"""
Build the free, downloadable checklist PDFs linked from blog posts.

    python3 scripts/seo/build_checklists.py

Writes to public/checklists/. Requires reportlab (pip install reportlab).
Edit the CHECKLISTS content below and re-run; commit the regenerated PDFs.
Keep the text ASCII: the built-in Helvetica font cannot render the rupee sign.
"""

from pathlib import Path

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

OUT = Path(__file__).resolve().parents[2] / "public" / "checklists"
SITE = "https://compliancecheck.co.in"

CHECKLISTS = {
    "labour-code-compliance-checklist-2025.pdf": {
        "title": "Labour Code Compliance Checklist 2025 (India)",
        "intro": "The four Labour Codes came into force on 21 November 2025. Tick each item you have done. "
                 "Anything left unticked is a gap to fix before an inspection.",
        "sections": [
            ("Wages (Code on Wages, 2019)", [
                "Excluded allowances (HRA, special allowance, etc.) are within 50% of total pay, or the excess is treated as wages",
                "PF, gratuity and bonus are recalculated on the new wage base",
                "Wages are paid at or above the state minimum wage / national floor wage",
                "Wages are paid on time, by bank transfer or other digital mode, with a wage slip",
                "Equal pay for the same work, regardless of gender",
            ]),
            ("Working hours, overtime and leave (OSH Code, 2020)", [
                "Daily and weekly hour limits are written into policy (48 hours a week)",
                "Overtime is paid at twice the ordinary rate and stays within the quarterly cap",
                "Annual leave accrues after 180 days of work (1 day per 20 days worked)",
                "Leave encashment and carry-forward rules are updated",
                "Weekly rest day and rest intervals are recorded",
            ]),
            ("Employee transport and night shifts", [
                "Written consent from every woman employee working before 6 am or after 7 pm",
                "Safe transport to and from work for night-shift women, as your state requires",
                "Cab vendor contract covers driver verification, GPS tracking and escorts where required",
                "Cab vendor's PF, ESI and wage compliance is checked (you may be the principal employer)",
                "Trip logs, consent forms and vendor proofs are kept for inspection",
            ]),
            ("Social security (Code on Social Security, 2020)", [
                "EPF registration at 20+ employees; contributions paid by the 15th",
                "ESI registration at 10+ employees in notified areas; contributions paid by the 15th",
                "Gratuity provision covers fixed-term employees (eligible after 1 year)",
                "Gig and platform worker contributions assessed, if you are an aggregator",
            ]),
            ("HR documents and registers", [
                "Appointment letter issued to every employee",
                "Standing orders certified, if you have 300+ workers",
                "Grievance redressal committee, if you have 20+ workers",
                "Electronic registers and annual return kept up to date",
            ]),
        ],
        "cta": f"Get a scored gap report in minutes: {SITE}/assessments/landing/labour-code-readiness",
    },
    "dpdp-gap-assessment-checklist.pdf": {
        "title": "DPDP Act Gap Assessment Checklist (India)",
        "intro": "Use this to run a first-pass gap assessment against the Digital Personal Data Protection Act, 2023 "
                 "and DPDP Rules, 2025. Most obligations apply from 13 May 2027.",
        "sections": [
            ("Data inventory", [
                "List every system, form and vendor that collects or stores personal data",
                "Record the purpose, legal basis (consent or legitimate use) and retention period for each",
                "Identify children's data and data of persons with disabilities",
            ]),
            ("Notice and consent", [
                "Plain-language notice, itemised by purpose, before or at collection",
                "Consent is free, specific, informed, unconditional and unambiguous",
                "Withdrawing consent is as easy as giving it",
                "Verifiable parental consent before processing a child's data",
            ]),
            ("Data principal rights", [
                "Published way to request access, correction and erasure",
                "Grievance officer named, with a response timeline",
                "Requests are logged and answered within the prescribed time",
            ]),
            ("Security and breaches", [
                "Reasonable security safeguards: encryption, access control, logging",
                "Breach response plan: notify the Data Protection Board and affected people",
                "Logs kept for at least one year",
            ]),
            ("Vendors and retention", [
                "Written contracts with every data processor",
                "Data erased when the purpose is served, with notice before erasure where required",
                "Cross-border transfers checked against any restricted-country list",
            ]),
            ("Governance", [
                "Someone accountable for DPDP compliance",
                "Significant Data Fiduciary test done (DPO, DPIA and audits if notified)",
                "Staff trained on handling personal data",
            ]),
        ],
        "cta": f"Get a scored DPDP gap report: {SITE}/assessments/landing/dpdp-gap-assessment",
    },
}


def build(filename: str, spec: dict) -> None:
    styles = getSampleStyleSheet()
    green = HexColor("#15803d")
    h1 = ParagraphStyle("h1", parent=styles["Title"], fontSize=18, alignment=0, spaceAfter=6)
    h2 = ParagraphStyle("h2", parent=styles["Heading2"], textColor=green, spaceBefore=10, spaceAfter=4)
    body = ParagraphStyle("body", parent=styles["BodyText"], fontSize=10, leading=14)
    item = ParagraphStyle("item", parent=body, leftIndent=14, firstLineIndent=-14, spaceAfter=3)

    story = [Paragraph(spec["title"], h1), Paragraph(spec["intro"], body), Spacer(1, 4)]
    for heading, items in spec["sections"]:
        story.append(Paragraph(heading, h2))
        story.extend(Paragraph(f"[&nbsp;&nbsp;]&nbsp;&nbsp;{text}", item) for text in items)
    story += [
        Spacer(1, 10),
        Paragraph(f"<b>{spec['cta']}</b>", body),
        Spacer(1, 6),
        Paragraph("General information, not legal advice. Requirements vary by state, sector and headcount. "
                  f"(c) ComplianceCheck - {SITE}", ParagraphStyle("foot", parent=body, fontSize=8, textColor=HexColor("#6b7280"))),
    ]
    OUT.mkdir(parents=True, exist_ok=True)
    doc = SimpleDocTemplate(str(OUT / filename), pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm,
                            topMargin=16 * mm, bottomMargin=16 * mm, title=spec["title"], author="ComplianceCheck")
    doc.build(story)
    print("wrote", OUT / filename)


if __name__ == "__main__":
    for name, spec in CHECKLISTS.items():
        build(name, spec)
