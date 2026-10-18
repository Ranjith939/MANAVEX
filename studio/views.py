"""Views for the MANAVEX studio site. All public — this is the company website.

Both POST endpoints are CSRF-protected (the page renders the token) and
throttled per client IP, because they are the only anonymous writes: /ask/
spends model credit and /inquiry/ stores a row and sends mail.
"""
import json
import logging

from django import forms
from django.conf import settings
from django.core.cache import cache
from django.core.mail import send_mail
from django.http import HttpResponse, JsonResponse
from django.shortcuts import redirect, render
from django.templatetags.static import static
from django.urls import reverse
from django.utils.safestring import mark_safe
from django.views.decorators.http import require_GET, require_POST

from . import assistant, content
from .models import Inquiry

logger = logging.getLogger(__name__)

MAX_QUESTION = 500
ASK_LIMIT = (15, 10 * 60)      # 15 questions per 10 minutes per IP
INQUIRY_LIMIT = (5, 60 * 60)   # 5 inquiries per hour per IP


class InquiryForm(forms.ModelForm):
    # Honeypot: hidden from people, filled in by naive bots.
    website = forms.CharField(required=False)

    class Meta:
        model = Inquiry
        fields = ["name", "email", "company", "kind", "message"]
        widgets = {"message": forms.Textarea(attrs={"rows": 5})}


def _client_ip(request):
    for header in settings.CLIENT_IP_HEADERS:
        value = request.META.get(header, "")
        if value:
            return value.split(",")[0].strip()
    return "unknown"


def _throttled(request, scope, limit_window):
    limit, window = limit_window
    key = f"studio:{scope}:{_client_ip(request)}"
    if cache.add(key, 1, window):
        return False
    try:
        return cache.incr(key) > limit
    except ValueError:  # expired between add() and incr()
        cache.set(key, 1, window)
        return False


def _structured_data():
    """schema.org Organization + ProfessionalService, safe to drop into a <script> element."""
    data = {
        "@context": "https://schema.org",
        "@type": ["Organization", "ProfessionalService"],
        "name": content.COMPANY["legal_name"],
        "alternateName": content.COMPANY["name"],
        "description": content.COMPANY["description"],
        "knowsAbout": [t for s in content.SERVICES for t in s["tags"]],
        "employee": [{"@type": "Person", "name": m["name"], "jobTitle": m["role"]} for m in content.TEAM],
    }
    if settings.SITE_URL:
        data["url"] = settings.SITE_URL + "/"
    if settings.MANAVEX_CONTACT_EMAIL:
        data["email"] = settings.MANAVEX_CONTACT_EMAIL
    same_as = [u for u in (settings.MANAVEX_LINKEDIN_URL, settings.MANAVEX_GITHUB_URL) if u]
    if same_as:
        data["sameAs"] = same_as
    raw = json.dumps(data, ensure_ascii=False)
    # Escape <, > and & as JSON unicode escapes so the payload cannot close the script tag.
    return mark_safe(raw.translate({ord(c): f"{chr(92)}u{ord(c):04x}" for c in "<>&"}))


def _team():
    """Members with their card's breadth bars: documented counts only, each
    against the team's highest, so nothing on the bars is invented."""
    keys = (("specialties", "Specialties"), ("responsibilities", "Responsibilities"), ("flow", "Pipeline stages"))
    top = {k: max(len(m[k]) for m in content.TEAM) or 1 for k, _ in keys}
    return [
        {**m, "bars": [{"label": label, "count": len(m[k]), "pct": round(100 * len(m[k]) / top[k])} for k, label in keys]}
        for m in content.TEAM
    ]


def _render_landing(request, form=None, status=200):
    projects = [
        {**p, "next": content.WALL[i + 1]["slug"] if i + 1 < len(content.WALL) else ""}
        for i, p in enumerate(content.WALL)
    ]
    return render(
        request,
        "studio/landing.html",
        {
            "company": content.COMPANY,
            "projects": projects,
            "structured_data": _structured_data(),
            "team": _team(),
            "shared": content.SHARED,
            "services": content.SERVICES,
            "capabilities": content.CAPABILITIES,
            "suggested": content.SUGGESTED_QUESTIONS,
            "contact": content.contact(),
            "partners": content.PARTNERS,
            "site_url": settings.SITE_URL,
            "vercel_analytics": settings.VERCEL_ANALYTICS,
            "form": form or InquiryForm(),
            "sent": request.GET.get("sent") == "1",
            "scene_data": {
                "projects": [
                    {
                        **{k: p[k] for k in ("slug", "name", "tagline", "category", "accent", "visual", "flow", "context")},
                        # The project's own public site, if any (the studio panel links it).
                        "url": p.get("tour", {}).get("url") or p.get("link", ""),
                        "screen": static(p["tour"]["screen"]) if "tour" in p else "",
                        "video": static(p["tour"]["video"]) if "video" in p.get("tour", {}) else "",
                    }
                    for p in content.WALL
                ],
                "team": [
                    {
                        **{k: m[k] for k in ("slug", "name", "role", "headline", "summary", "accent", "visual", "flow", "specialties")},
                        "artefact": m.get("artefact"),
                        "photo": static(m["photo"]) if m.get("photo") else "",
                        "screen": static(m["screen"]) if m.get("screen") else "",
                        "screen2": static(m["screen2"]) if m.get("screen2") else "",
                    }
                    for m in content.TEAM
                ],
                "board": content.BOARD,
                # What Jaswant's MacBook shows (Neural IK Studio).
                "laptop": static("studio/img/jaswant-laptop-desktop.webp"),
                # The mural on the project wall behind the monitors.
                "wallArt": static("studio/img/wall-art.webp"),
                # What the studio's Explore panels and guided tour say about the company.
                "company": {k: content.COMPANY[k] for k in ("name", "about", "positioning")},
                "capabilities": content.CAPABILITIES,
                "services": [s["name"] for s in content.SERVICES],
            },
        },
        status=status,
    )


@require_GET
def landing(request):
    return _render_landing(request)


# One page, so robots.txt and sitemap.xml are a few lines each. The sitemap
# needs an absolute origin; without SITE_URL there is nothing honest to list.
@require_GET
def robots_txt(request):
    lines = ["User-agent: *", "Disallow: /admin/", "Disallow: /ask/", "Disallow: /inquiry/"]
    if settings.SITE_URL:
        lines.append(f"Sitemap: {settings.SITE_URL}/sitemap.xml")
    return HttpResponse("\n".join(lines) + "\n", content_type="text/plain")


@require_GET
def sitemap_xml(request):
    url = f"<url><loc>{settings.SITE_URL}/</loc></url>" if settings.SITE_URL else ""
    body = f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{url}</urlset>\n'
    return HttpResponse(body, content_type="application/xml")


@require_POST
def ask(request):
    """POST {"question": str, "history": [{"role", "content"}, ...]} -> {"answer", "source"}."""
    if _throttled(request, "ask", ASK_LIMIT):
        return JsonResponse({"error": "You're asking quickly — please wait a few minutes and try again."}, status=429)
    try:
        payload = json.loads(request.body or "{}")
    except json.JSONDecodeError:
        return JsonResponse({"error": "Invalid JSON body."}, status=400)
    if not isinstance(payload, dict):
        return JsonResponse({"error": "Invalid JSON body."}, status=400)

    question = payload.get("question")
    if not isinstance(question, str) or not question.strip():
        return JsonResponse({"error": "Ask a question."}, status=400)
    if len(question) > MAX_QUESTION:
        return JsonResponse({"error": f"Please keep questions under {MAX_QUESTION} characters."}, status=400)

    # History comes from the browser, so it is untrusted: keep only well-formed
    # user/assistant text turns that alternate correctly, each capped.
    history = []
    raw = payload.get("history")
    if isinstance(raw, list):
        for turn in raw[-assistant.HISTORY_TURNS * 2:]:
            if (
                isinstance(turn, dict)
                and turn.get("role") in ("user", "assistant")
                and isinstance(turn.get("content"), str)
                and turn["content"].strip()
                and (history[-1]["role"] if history else "assistant") != turn["role"]
            ):
                history.append({"role": turn["role"], "content": turn["content"][:2000]})
    if history and history[0]["role"] != "user":
        history = history[1:]
    if history and history[-1]["role"] != "assistant":
        history = history[:-1]

    return JsonResponse(assistant.answer(question, history))


@require_POST
def inquiry(request):
    form = InquiryForm(request.POST)
    if not form.is_valid():
        return _render_landing(request, form=form, status=400)
    sent_url = reverse("studio:landing") + "?sent=1#contact"
    if form.cleaned_data.get("website"):
        return redirect(sent_url)  # bot: pretend success, store nothing
    if _throttled(request, "inquiry", INQUIRY_LIMIT):
        form.add_error(None, "Too many inquiries from this connection. Please try again later.")
        return _render_landing(request, form=form, status=429)

    item = form.save()
    if settings.MANAVEX_CONTACT_EMAIL:
        try:
            send_mail(
                f"New project inquiry — {item.name} ({item.get_kind_display()})",
                f"From: {item.name} <{item.email}>\nCompany: {item.company or '—'}\n"
                f"Type: {item.get_kind_display()}\n\n{item.message}\n",
                None,
                [settings.MANAVEX_CONTACT_EMAIL],
            )
        except Exception:  # noqa: BLE001 — the inquiry is already saved
            logger.exception("Inquiry %s saved but the notification email failed", item.pk)
    return redirect(sent_url)
