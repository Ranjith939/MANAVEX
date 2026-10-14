"""The studio's AI guide: answers questions about MANAVEX from approved facts only.

Two layers, same facts (studio/content.py):

1. Claude, through the official `anthropic` SDK. The whole knowledge base fits
   in the system prompt (and is prompt-cached), so there are no tools and one
   round trip per question.
2. A local, deterministic answerer used when no key is configured, the call
   fails, or the model declines. It only ever quotes content.py, so the public
   page never shows "unavailable" and never invents anything.
"""
import json
import logging
import re
from functools import lru_cache

import anthropic
from django.conf import settings

from . import content

logger = logging.getLogger(__name__)

HISTORY_TURNS = 6

UNKNOWN = (
    "I don't have enough information to answer that accurately. "
    "You can contact the team and we'll help you directly — the project "
    "inquiry form is at the end of this page."
)

SYSTEM_PROMPT = """You are the MANAVEX studio guide on the company's website. Visitors \
are potential clients exploring the team's projects and capabilities.

Answer only from the KNOWLEDGE below — it is the complete, approved source of \
facts about MANAVEX, its projects, team, services and contact options. Visitors \
will make decisions based on what you say, so a confident wrong answer is worse \
than admitting a gap: if the knowledge does not contain the answer, reply \
exactly: "{unknown}"

- Never add team members, roles, responsibilities, technologies, clients, \
metrics, prices, timelines or project outcomes that are not in the knowledge.
- When asked who worked on a project, name only the people in that project's \
"team" list and say the records do not list other contributors.
- Use the official roles exactly as written in the team data.
- If the visitor wants to start a project, hire the team or get a quote, point \
them to the project inquiry form in the Contact section and any contact channel \
present in the knowledge.
- Reply in plain text (the chat window does not render markdown), in at most \
about 120 words. Latency-sensitive; begin your visible answer immediately.

KNOWLEDGE (JSON):
{knowledge}"""


def _system_prompt():
    return SYSTEM_PROMPT.format(
        unknown=UNKNOWN,
        knowledge=json.dumps(content.knowledge(), ensure_ascii=False),
    )


@lru_cache(maxsize=1)
def _client():
    return anthropic.Anthropic(
        api_key=settings.ANTHROPIC_API_KEY,
        timeout=settings.AI_TIMEOUT_SECONDS,
        max_retries=1,
    )


def _ask_claude(question, history):
    """Return Claude's answer, or None when it can't give one (caller falls back)."""
    messages = [*history, {"role": "user", "content": question}]
    response = _client().beta.messages.create(
        model=settings.AI_MODEL,
        max_tokens=16000,
        system=_system_prompt(),
        messages=messages,
        # The knowledge prompt is identical on every request: cache it.
        cache_control={"type": "ephemeral"},
        # A short FAQ answer: low effort keeps it fast and cheap.
        output_config={"effort": "low"},
        # If a safety classifier declines, the API retries on its recommended
        # fallback model inside the same call.
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
    )
    if response.stop_reason == "refusal":
        logger.info("Studio guide: model declined (%s)", getattr(response.stop_details, "category", None))
        return None
    text = "".join(block.text for block in response.content if block.type == "text").strip()
    return text or None


def answer(question, history=()):
    """Return {"answer": str, "source": "ai" | "local"}."""
    question = (question or "").strip()
    if not question:
        return {"answer": "Ask me about our projects, team, services or how to start a project.", "source": "local"}

    if settings.AI_ENABLED and settings.ANTHROPIC_API_KEY:
        try:
            text = _ask_claude(question, list(history)[-HISTORY_TURNS * 2:])
            if text:
                return {"answer": text, "source": "ai"}
        except anthropic.RateLimitError:
            logger.warning("Studio guide rate-limited by the API; answering locally")
        except anthropic.APIStatusError as exc:
            logger.warning("Studio guide API error %s: %s", exc.status_code, exc.message)
        except anthropic.APIConnectionError:
            logger.warning("Studio guide could not reach the API; answering locally")
    return {"answer": local_answer(question), "source": "local"}


# --------------------------------------------------------------------------
# Local answerer — keyword routing over content.py, quoting it verbatim.
# ponytail: keyword routing, not retrieval. It covers the suggested questions
# and direct name/role lookups; anything else gets UNKNOWN + the contact CTA.
# If the site has to run without a model for long, swap this for search.

_PROJECT_ALIASES = {
    "cropdesk": ["cropdesk", "crop desk"],
    "ateon-labs": ["ateon", "ateon labs"],
    "nest": ["nest"],
    "neural-arm-trainer": ["neural arm", "arm trainer", "robot arm", "robotic arm", "inverse kinematics", "xarm"],
    "housemax": ["housemax", "house max", "interior"],
    "the-dot-project": ["dot project", "thedotproject", "the dot", "dot"],
    "aqua-nest": ["aqua nest", "aquanest", "aquaculture", "aqua"],
}
_ROLE_WORDS = [
    (r"\bcto\b|\b3d\b|full[- ]?stack|technical direction", "ranjith"),
    (r"\bceo\b|product|client|business", "jaswant"),
    (r"secur|cyber|infrastructure|deploy|hosting|backup|reliab|cloud", "sumant"),
    (r"agent|chatbot|conversation", "vignesh"),
    (r"machine learning|\bml\b|model", "charith"),
]
_CONTACT = r"start a project|contact|hire|get in touch|reach you|email|whatsapp|quote|work with you|inquir|enquir"


def _has(text, phrase):
    return re.search(rf"\b{re.escape(phrase)}\b", text) is not None


def _project_text(p, who=False):
    if who:
        names = "; ".join(f"{m['name']} — {m['contribution']}" for m in p["team"])
        return f"{p['name']}: {names} The project records do not list other contributors."
    link = f" Explore it: {p['link']}" if p["link"] else ""
    if not p["what"]:  # name-only entries
        return f"{p['name']}.{link}"
    return f"{p['name']} — {p['tagline']}. {p['what']} Built with {', '.join(p['technologies'])}.{link}"


def _member_text(m):
    return f"{m['name']} — {m['role']}. {m['summary']} Focus: {', '.join(m['specialties'])}."


def _contact_text():
    c = content.contact()
    channels = []
    if c["email"]:
        channels.append(f"email {c['email']}")
    if c["whatsapp"]:
        channels.append(f"WhatsApp +{c['whatsapp']}")
    extra = f" You can also reach us by {' or '.join(channels)}." if channels else ""
    return (
        "Tell us what you want to build in the project inquiry form at the end of "
        f"this page (or press Start a Project) and the team will reply.{extra}"
    )


def local_answer(question):
    q = question.lower()
    team = {m["slug"]: m for m in content.TEAM}

    if re.search(_CONTACT, q):
        return _contact_text()
    if _has(q, "founder") or _has(q, "neeraja"):
        f = content.FOUNDER
        return f"{f['name']} is the {f['role']} of MANAVEX."

    named = [m for m in content.TEAM if any(_has(q, part.lower()) for part in m["name"].split())]
    # "aqua nest" must not also match NEST.
    without_aqua = q.replace("aqua nest", "")
    projects = [
        p for p in content.PROJECTS
        if any(_has(without_aqua if p["slug"] == "nest" else q, alias) for alias in _PROJECT_ALIASES[p["slug"]])
    ]

    if named:
        return " ".join(_member_text(m) for m in named)
    if projects:
        who = bool(re.search(r"\bwho\b|team|worked|built by", q))
        return " ".join(_project_text(p, who) for p in projects)
    if re.search(r"custom ai|build .*\bai\b|ai application", q):
        return content.FAQS[1]["a"]
    if re.search(r"\bai\b|artificial intelligence", q):
        return f"{_member_text(team['charith'])} {_member_text(team['vignesh'])}"
    if re.search(r"\biot\b|embedded|sensor|hardware|device", q):
        iot = [p["name"] for p in content.PROJECTS if "IoT" in p["category"]]
        return (
            "IoT and embedded systems are core to our work: field devices connected to cloud APIs "
            f"and real-time dashboards, plus hardware–software integration. Projects: {', '.join(iot)}."
        )
    if re.search(r"technolog|stack|speciali[sz]|skills", q):
        techs = []
        for p in content.PROJECTS:
            techs += [t for t in p["technologies"] if t not in techs]
        return f"Across our projects we use {', '.join(techs)}. Capabilities: {', '.join(content.CAPABILITIES)}."
    for pattern, slug in _ROLE_WORDS:
        if re.search(pattern, q):
            return _member_text(team[slug])
    if re.search(r"what .*(build|do)|services|offer|about|who are you|company", q):
        services = ", ".join(s["name"] for s in content.SERVICES)
        return f"{content.COMPANY['about']} Services: {services}."
    if re.search(r"project|portfolio|work", q):
        return "Our project wall: " + "; ".join(f"{p['name']} — {p['tagline']}" if p["tagline"] else p["name"] for p in content.WALL) + "."
    return UNKNOWN
