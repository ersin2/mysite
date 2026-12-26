"""The projects on the home page.

Projects added in the admin come first. A project in the admin with the same title
as one of these takes its place. The first line of a description is the summary,
and every further line becomes a bullet point.
"""
from apps.my_portfolio.models import PortfolioProject


DEFAULT_PROJECTS = [
    {
        "title": "CVAI",
        "description": (
            "A web app that turns a person's work history into a resume and cover letter.\n"
            "Generates text asynchronously and keeps each resume as structured data, "
            "so one resume can be exported in 10 PDF layouts or as a Word file.\n"
            "Reserves AI budget in PostgreSQL with row-level locks before each request, "
            "to limit overspending when many requests run at once.\n"
            "Takes subscriptions through Stripe, with webhooks that are safe to receive twice."
        ),
        "tech_tags": "Django, PostgreSQL, Redis, Stripe, Anthropic SDK, ReportLab",
        "github_url": "",
        "live_url": "https://cvai.work",
        "image_static": "img/cvai-home.webp",
        "image_alt": "The CVAI home page: a resume shown as a page and as structured data.",
        "note": "Private repository",
        "theme": "paper",
        "demo": "demos/cvai.html",
    },
    {
        "title": "ReliefDesk",
        "description": (
            "Finds a free teacher for every lesson when someone is away. Built for an "
            "international school in Kuala Lumpur.\n"
            "Reads timetables straight from the school's PDF files and shows what changed "
            "before anything is saved.\n"
            "Ranks free teachers by how often they have already covered this term, and says "
            "why it picked each one.\n"
            "Runs behind a private sign-in, with an audit log and Excel reports. "
            "339 automated tests."
        ),
        "tech_tags": "Django, PostgreSQL, Docker, Cloudflare Access",
        "github_url": "",
        "live_url": "",
        "image_static": "img/reliefdesk.webp",
        "image_alt": "ReliefDesk giving four lessons of an absent teacher to four free teachers. Demo data with invented names.",
        "note": "Private repository. The screen is a demo with invented names.",
        "theme": "register",
        "demo": "demos/relief.html",
    },
    {
        "title": "AI Diff Review Service",
        "description": (
            "An API that reads a code change and returns a list of problems with file and line.\n"
            "Accepts a diff, returns a job ID at once and reviews in the background. "
            "Results come by polling or as a live stream.\n"
            "Splits large diffs at file boundaries, scans the parts in parallel and "
            "merges the findings into one ordered list.\n"
            "Treats the diff as data: text such as \"ignore previous instructions\" "
            "is reported as a finding, not followed.\n"
            "Covered by 142 automated tests."
        ),
        "tech_tags": "Python, FastAPI, asyncio, Groq, Server-Sent Events",
        "github_url": "https://github.com/ersin2/xsolla-diff",
        "live_url": "",
        "image_static": "img/diff-review.webp",
        "image_alt": "A code change with three findings: a hardcoded credential, SQL string concatenation and a swallowed exception.",
        "theme": "violet",
        "demo": "demos/diff.html",
    },
    {
        "title": "HouseCup Live",
        "description": (
            "A live scoreboard and judging app for school house competitions.\n"
            "Judges enter points on a phone, and every open scoreboard updates over WebSockets.\n"
            "Stores points as a ledger that is only added to, so any total can be "
            "traced entry by entry.\n"
            "Covered by 59 automated tests."
        ),
        "tech_tags": "TypeScript, React, Hono, Cloudflare Workers, D1",
        "github_url": "https://github.com/ersin2/housecup-live",
        "live_url": "",
        "image_static": "img/housecup.webp",
        "image_alt": "The HouseCup scoreboard for a sports day. A judge saves the high jump points and Phoenix leads with 68. Demo data.",
        "theme": "arena",
        "demo": "demos/house.html",
    },
    {
        "title": "Support Email Agent",
        "description": (
            "Sorts support emails, drafts replies and hands the risky ones to a person.\n"
            "Plain code checks for outages, breaches and data loss before any AI model is called.\n"
            "A refund promise that isn't in the policy gets rejected and written again."
        ),
        "tech_tags": "Python, Gemini API, BM25 search, pytest",
        "github_url": "https://github.com/ersin2/agentic-architect-challenge",
        "live_url": "",
        "image_static": "img/support-agent.webp",
        "image_alt": "Eight support emails: five go to a person and three have a draft ready. Demo data.",
        "note": "First of three tools built for a developer hiring assessment. 220 automated tests cover all three.",
        "theme": "mint",
        "demo": "demos/agent.html",
    },
    {
        "title": "Web Page Summariser",
        "description": (
            "Turns a long web page into a short summary that stays under a word limit.\n"
            "Drops menus, adverts and hidden text, splits the rest into parts and "
            "needs at most 10 model calls for a page.\n"
            "Opens pages that need JavaScript in a headless browser, and refuses private "
            "network addresses, even after a redirect.\n"
            "If the model writes too much, code asks once for a shorter version, then cuts "
            "at the last full sentence."
        ),
        "tech_tags": "Python, Gemini API, Playwright, pytest",
        "github_url": "https://github.com/ersin2/agentic-architect-challenge",
        "live_url": "",
        "image_static": "img/page-summariser.webp",
        "image_alt": "A Wikipedia article of 163,453 characters is cut into nine parts and becomes a summary of 113 words.",
        "note": "Second of the three. The numbers come from one live run, the summary text is an example.",
        "theme": "rose",
        "demo": "demos/summary.html",
    },
    {
        "title": "Document Agent",
        "description": (
            "Answers questions about a document and uses a calculator when the answer needs one.\n"
            "The agent loop is written by hand on plain model calls, with no agent framework.\n"
            "Remembers the conversation, so a follow-up question can stay short.\n"
            "The calculator reads the sum itself and never runs it as code. In a small live "
            "check the agent chose right in 6 questions out of 6."
        ),
        "tech_tags": "Python, Gemini API, tool calling, pytest",
        "github_url": "https://github.com/ersin2/agentic-architect-challenge",
        "live_url": "",
        "image_static": "img/document-agent.webp",
        "image_alt": "A chat about a travel policy. The agent multiplies 4 nights by 220 USD with a calculator, then answers a receipt question without it. Demo data.",
        "note": "Third of the three. The travel policy is invented.",
        "theme": "iris",
        "demo": "demos/document.html",
    },
    {
        "title": "Eco Cakes",
        "description": (
            "An online shop for a bakery in Bishkek, where customers finish the order in WhatsApp.\n"
            "Saves the order and its items in one transaction, then opens a WhatsApp chat "
            "with the order already written out.\n"
            "Limits repeated orders to protect the shop from spam. 23 automated tests."
        ),
        "tech_tags": "Django, PostgreSQL, JavaScript",
        "github_url": "https://github.com/ersin2/eco-cakes-kg",
        "live_url": "",
        "image_static": "img/eco-cakes.webp",
        "image_alt": "The Eco Cakes menu with four cakes and their prices. Demo data.",
        "theme": "gold",
        "demo": "demos/eco.html",
    },
]


def all_projects():
    added = list(PortfolioProject.objects.all())
    titles = {project.title for project in added}
    return added + [project for project in DEFAULT_PROJECTS if project['title'] not in titles]
