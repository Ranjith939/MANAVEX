"""Everything the MANAVEX site says, in one place.

The landing template, the 3D scene (via json_script) and the AI guide all read
from here, so a fact changes in one file and nowhere else.

FACT RULE: only documented information. Project facts come from the team's own
project records; roles come from the MANAVEX Team Roles & Responsibilities
document. A field we do not know stays empty and the page hides it — nothing is
filled in to look complete. Contact channels come from settings (MANAVEX_* in
manavex/settings.py) for the same reason.
"""
from django.conf import settings

COMPANY = {
    "name": "MANAVEX",
    "legal_name": "MANAVEX Software Solutions",
    "headline": "We Build Technology That Matters.",
    "summary": (
        "Software, AI, IoT, cybersecurity and digital experiences — designed and "
        "built by a multidisciplinary technology team."
    ),
    "about": (
        "MANAVEX is a multidisciplinary technology team. We design, build and "
        "experiment across software, AI, IoT, cybersecurity and digital "
        "experiences, and every active member of the team contributes as a "
        "software developer within their specialist area."
    ),
    "approach": [
        "Translate the client's need into a product vision and a solution plan.",
        "Design the system — architecture, requirements and technical specifications.",
        "Build it full-stack, with AI, IoT and 3D where they add real value.",
        "Ship it securely: deployment, access control, backups and monitoring.",
    ],
}

SERVICES = [
    {"name": "Full-stack development", "detail": "Web platforms, dashboards, APIs and databases."},
    {"name": "AI / ML", "detail": "Model development, evaluation and integration into software."},
    {"name": "Agentic AI & chatbots", "detail": "Conversational flows, tool-connected agents and AI features."},
    {"name": "IoT", "detail": "Field devices connected to cloud APIs and real-time dashboards."},
    {"name": "Embedded systems", "detail": "Hardware–software integration and device prototypes."},
    {"name": "Cybersecurity", "detail": "Infrastructure security, access control and reliable releases."},
    {"name": "3D / visualization", "detail": "3D modelling, rendering and interactive 3D on the web."},
    {"name": "Custom software", "detail": "Software built around your process, from plan to deployment."},
    {"name": "R&D / prototyping", "detail": "Turning an idea into a working prototype you can test."},
]

CAPABILITIES = ["Software", "AI / ML", "IoT", "Cybersecurity", "3D / Visualization", "R&D"]

# Wall order = monitor order, left to right. `visual` names the animated screen
# drawn by static/studio/js/screens.js. `team` lists only documented contributors.
PROJECTS = [
    {
        "slug": "cropdesk",
        "name": "CropDesk",
        "tagline": "Precision agriculture intelligence platform",
        "category": "IoT / AI / Agriculture",
        "context": "Built for CropNow",
        "accent": "#8BC34A",
        "visual": "cropdesk",
        "problem": "Field devices send a continuous stream of readings, but a grower needs the few signals that matter — for their own devices only.",
        "why": "Raw telemetry is not a decision. Readings had to become monitoring, alerts and reports a customer can act on.",
        "opportunity": "A login-gated, multi-tenant dashboard that turns every device's data into risk gauges, trends, alerts and an assistant that answers from the customer's own data.",
        "flow": ["Sensors", "Data", "Analytics", "AI", "Decision"],
        "what": "CropDesk is the customer dashboard for CropNow's field hardware. Each customer signs in and sees only their own devices: headline KPIs, pest, irrigation and pollution risk, 48-hour trends, alerts, ML insights and reports that compare every parameter against every other.",
        "architecture": [
            {"layer": "Edge", "items": ["NEST field devices"]},
            {"layer": "Ingest", "items": ["Token-authenticated ingest API", "Scheduled cloud polling"]},
            {"layer": "Backend", "items": ["Django + DRF", "Alert rules", "Per-customer access scoping"]},
            {"layer": "Data", "items": ["PostgreSQL — flattened + JSONB readings"]},
            {"layer": "Experience", "items": ["Chart.js dashboard", "Tool-calling AI assistant", "4 languages"]},
        ],
        "technologies": ["Django", "Django REST Framework", "PostgreSQL", "Python", "Chart.js", "Leaflet", "Docker", "AWS S3", "LLM tool calling"],
        "outcomes": [
            "Real-time visibility: every customer sees only their own devices.",
            "Reports compare 14 parameters pairwise with correlation scores.",
            "Automated alerts from configurable thresholds.",
            "An AI assistant that answers from the customer's own scoped data.",
            "Available in English, Telugu, Hindi and Kannada.",
        ],
        "link": "https://crop.cropdesk.in",
        # Monitor 01 opens into cropdesk.in itself: frames of its story with the
        # site's headlines removed (tools/capture_cropdesk.py), and this copy in
        # their place. It replaces the five case-study panels for this project.
        "tour": {
            "url": "https://cropdesk.in",
            "screen": "studio/img/cropdesk/screen.jpg",
            "steps": [
                {
                    "title": "Why we built it",
                    "text": "A field reports all day in heat, moisture and dew. Nobody could read it, so farms guessed: water at the wrong time, spray on every plant.",
                    "frames": ["studio/img/cropdesk/story-00.jpg", "studio/img/cropdesk/story-01.jpg", "studio/img/cropdesk/story-02.jpg", "studio/img/cropdesk/story-03.jpg"],
                },
                {
                    "title": "How it works",
                    "text": "NEST reads 14 field conditions around the clock. CropDesk turns them into risk gauges, alerts and one clear action.",
                    "frames": ["studio/img/cropdesk/story-04.jpg"],
                },
                {
                    "title": "What changed",
                    "text": "Water only when the roots need it. Spray only the rows at risk. Every grower sees their own field, in four languages.",
                    "frames": ["studio/img/cropdesk/story-05.jpg"],
                },
            ],
        },
        "team": [{"name": "Ranjith", "contribution": "CropDesk dashboard, device registration, monitoring workflows and hardware–software integration."}],
    },
    {
        "slug": "nest",
        "name": "NEST",
        "tagline": "Turning a physical farm into a living data system",
        "category": "IoT / Agriculture",
        "context": "Built for CropNow",
        "accent": "#4FC3A1",
        "visual": "nest",
        "problem": "What happens in a field changes continuously, but most of it is invisible unless someone is there to observe it.",
        "why": "Crop decisions depend on conditions nobody can watch around the clock.",
        "opportunity": "Put a sensing device in the field, move its readings to the cloud, and let CropDesk translate the signals into monitoring and decision support.",
        "flow": ["Field", "NEST", "Signals", "Cloud", "CropDesk", "Decision"],
        "what": "NEST is a smart farm sensing system connected to the CropDesk platform. It measures 14 parameters across 4 physical domains, and its field data becomes monitoring, analytics, alerts and decision-support information.",
        "architecture": [
            {"layer": "Device", "items": ["NEST sensing node", "14 parameters, 4 domains"]},
            {"layer": "Cloud", "items": ["AWS", "API"]},
            {"layer": "Data", "items": ["Database"]},
            {"layer": "Intelligence", "items": ["AI / ML predictions"]},
            {"layer": "Experience", "items": ["CropDesk dashboard"]},
        ],
        "technologies": ["IoT", "AWS", "Django", "FastAPI", "PostgreSQL", "Docker", "AI / ML"],
        "outcomes": [
            "14 parameters across 4 physical domains, continuously.",
            "Field readings become monitoring, analytics and alerts in CropDesk.",
            "Decision support instead of manual field checks.",
        ],
        "link": "https://cropdesk.in",
        "team": [{"name": "Ranjith", "contribution": "Device registration, monitoring workflows and hardware–software integration."}],
    },
    {
        "slug": "seed",
        "name": "SEED",
        "tagline": "A machine that sees, decides, and acts",
        "category": "Robotics / AI / Agriculture",
        "context": "Built for CropNow",
        "accent": "#E0A030",
        "visual": "seed",
        "problem": "Inspecting crop rows plant by plant takes time, and treatment is most useful when it is applied only where it is needed.",
        "why": "Blanket spraying wastes inputs; manual scouting does not scale across rows.",
        "opportunity": "An autonomous rover that stops at checkpoints, captures images, analyses them, and decides whether to spray or skip.",
        "flow": ["Move", "Checkpoint", "Capture", "Analyse", "Decide", "Spray / Skip"],
        "what": "SEED is an autonomous agricultural rover that moves through crop rows, inspects plants at checkpoints, captures images, analyses pest or disease activity, and sprays where intervention is required. Its operations are reviewed inside CropDesk.",
        "architecture": [
            {"layer": "Rover", "items": ["Taught route", "Checkpoint capture"]},
            {"layer": "AI", "items": ["Image analysis", "Spray / skip decision"]},
            {"layer": "Cloud", "items": ["Cycle records ingested to PostgreSQL"]},
            {"layer": "Experience", "items": ["CropDesk SEED dashboard — cycles, checkpoints, detections, spray activity"]},
        ],
        "technologies": ["Django", "FastAPI", "PostgreSQL", "AWS", "Docker", "IoT", "AI / ML"],
        "outcomes": [
            "Targeted intervention: spray only where it is needed.",
            "Rover cycles, checkpoints, AI detections and spray activity in one platform with NEST's field data.",
            "Records people can review and trust.",
        ],
        "link": "",
        "team": [{"name": "Ranjith", "contribution": "The SEED software/dashboard and its CropDesk integration."}],
    },
    {
        "slug": "housemax",
        "name": "HOUSEMAX",
        "tagline": "AI that turns a room into a design problem",
        "category": "AI / Full-Stack / Product",
        "context": "",
        "accent": "#D98A5F",
        "visual": "housemax",
        "problem": "A preference like “calm” or “modern” is easy to say and hard to turn into an actual layout.",
        "why": "People know how they want a room to feel, not where each piece should go.",
        "opportunity": "Interpret a natural-language preference with AI and return personalized interior layout recommendations.",
        "flow": ["Empty room", "Preference", "Interpreting", "AI", "Final design"],
        "what": "HOUSEMAX is an AI-powered interior design platform: describe the room you want and get personalized interior layout recommendations.",
        "architecture": [
            {"layer": "Frontend", "items": ["Next.js interface"]},
            {"layer": "Backend", "items": ["Python backend"]},
            {"layer": "AI", "items": ["OpenAI API"]},
            {"layer": "Data", "items": ["Supabase"]},
            {"layer": "Output", "items": ["Layout recommendation"]},
        ],
        "technologies": ["Next.js", "Python", "Supabase", "OpenAI API"],
        "outcomes": [
            "Built and deployed.",
            "Room preferences become personalized layout recommendations.",
            "LLM output turned into a usable design experience.",
        ],
        "link": "https://house-max-mu.vercel.app/",
        "team": [{"name": "Ranjith", "contribution": "Frontend, backend architecture, data models, API design and AI integration."}],
    },
    {
        "slug": "the-dot-project",
        "name": "TheDotProject",
        "tagline": "Turning experience into accessible knowledge",
        "category": "EdTech / Full-Stack",
        "context": "Built for CropNow",
        "accent": "#E2553A",
        "visual": "dot",
        "problem": "Practical experience lives with founders, CEOs, mentors and professionals — it is hard for learners to reach directly.",
        "why": "Learners needed one place to meet people with real experience.",
        "opportunity": "A platform built around online sessions, so each session connects someone with experience and someone learning.",
        "flow": ["Experience", "Session", "Connection", "Knowledge"],
        "what": "The Dot is an educational platform connecting learners with founders, CEOs, mentors and professionals through online sessions focused on design, innovation and practical knowledge.",
        "architecture": [
            {"layer": "Client", "items": ["React + Vite", "Tailwind CSS", "GSAP"]},
            {"layer": "API", "items": ["Express on Node.js"]},
            {"layer": "Data", "items": ["MongoDB"]},
        ],
        "technologies": ["React", "Vite", "Tailwind CSS", "GSAP", "Node.js", "Express", "MongoDB"],
        "outcomes": [
            "One place to discover and join sessions with founders, CEOs, mentors and professionals.",
            "A marketing site and a user dashboard.",
        ],
        "link": "",
        "team": [{"name": "Ranjith", "contribution": "The marketing site and the user dashboard."}],
    },
    {
        "slug": "aqua-nest",
        "name": "Aqua Nest",
        "tagline": "Monitor the water. Understand the farm. Predict the future",
        "category": "IoT / AI / Cloud — experimental",
        "context": "Academic project",
        "accent": "#3FA9D6",
        "visual": "aquanest",
        "problem": "Pond water conditions change beneath the surface, where they are hard to see until they become a problem.",
        "why": "By the time a pond looks wrong, the fish are already at risk.",
        "opportunity": "Sense the water at the edge, move the data through AWS, and build intelligence in stages — rules first, then anomaly detection, forecasting and risk.",
        "flow": ["Rules first", "Data collection", "Anomaly detection", "Forecasting", "Risk intelligence"],
        "what": "Aqua Nest is an AI-powered smart aquaculture monitoring and predictive analytics prototype. It tracks pH, dissolved oxygen, water temperature, turbidity, TDS/EC and air temperature/humidity.",
        "architecture": [
            {"layer": "Edge", "items": ["ESP32 sensing"]},
            {"layer": "Cloud", "items": ["AWS IoT Core", "AWS Lambda", "Amazon S3", "Amazon DynamoDB"]},
            {"layer": "Intelligence", "items": ["Rules", "Anomaly detection", "Dissolved-oxygen forecasting", "Risk classification"]},
            {"layer": "Experience", "items": ["Django", "Aqua Nest OS dashboard"]},
        ],
        "technologies": ["ESP32", "AWS IoT Core", "AWS Lambda", "Amazon S3", "Amazon DynamoDB", "Django", "AI / ML"],
        "outcomes": [
            "6 water and air parameters monitored.",
            "Prototype built on a budget of about ₹20,000.",
            "A staged path from rule-based analysis to forecasting and risk classification.",
        ],
        "link": "",
        "team": [{"name": "Ranjith", "contribution": "Frontend, backend, integration, AI/ML, cloud and hardware."}],
    },
]

# Desk order = workstation order in the studio, left to right.
TEAM = [
    {
        "slug": "jaswant",
        "name": "Jaswant",
        "role": "CEO; Lead, Product and Engineering; Co-Lead, Technology",
        "headline": "CEO • Product • Engineering • Technology",
        "accent": "#F2C94C",
        "visual": "jaswant",
        "flow": ["Client need", "Product vision", "System design", "API / Database", "Product"],
        "summary": "Sets product vision and turns client needs into solution plans, then leads the system and product design that delivers them.",
        "responsibilities": [
            "Product vision and solution plans from client needs",
            "System and product design: architecture, requirements, specifications",
            "Backend services, APIs and database structures",
            "Frontend, backend and external-service integrations",
            "Code review, engineering standards and technical prioritization",
            "Business operations, client engagement and new opportunities",
            "Co-leads technology direction with Ranjith",
        ],
        "specialties": ["Product Vision", "Product Engineering", "Backend", "APIs", "Databases", "Client Solutions"],
        "desk": "A roadmap board, a gold MacBook Air, a notebook of client plans, an IoT prototyping kit and a BMW M4 GT3 model.",
        "photo": "studio/img/team/jaswant.jpg",  # desk photo frame; without one the frame shows a monogram
    },
    {
        "slug": "ranjith",
        "name": "Ranjith",
        "role": "Co-Founder; CTO; Lead, Technology; Co-Lead, Product and Engineering",
        "headline": "CTO • Full-Stack • Technology • 3D",
        "accent": "#6FD3FF",
        "visual": "ranjith",
        "flow": ["Code", "Architecture", "Full-stack", "3D", "Product"],
        "summary": "Sets MANAVEX's technical direction and leads full-stack development, from application architecture to 3D modelling and rendering inside products.",
        "responsibilities": [
            "Technical direction: languages, frameworks, platforms and tools",
            "Leads full-stack development and turns requirements into implementations",
            "Application architecture, integrations and reusable components",
            "3D modelling, 3D rendering and 3D experiences in products",
            "Code quality, performance, security and maintainability",
            "Deployment readiness and infrastructure coordination with sumant",
            "Technical budgeting and infrastructure/software cost planning",
        ],
        "specialties": ["Technology", "Full-Stack Development", "Architecture", "3D Modelling", "3D Rendering"],
        "desk": "An ultrawide monitor, an RGB mechanical keyboard, a Newton's cradle, an adventure-motorcycle figurine, a Diet Coke in a clamp-on cup holder, sketches and a desktop 3D printer.",
        "photo": "studio/img/team/ranjith.jpg",
    },
    {
        "slug": "sumant",
        "name": "sumant",
        "role": "Chief of Systems Reliability & Security",
        "headline": "Security • Infrastructure • Reliability • Deployment",
        "accent": "#4CFF9A",
        "visual": "sumant",
        "flow": ["Application", "Security", "Infrastructure", "Deployment", "Monitoring", "Recovery"],
        "summary": "Keeps every system secure, available and recoverable — from cloud setup and hosting to access control and reliable releases.",
        "responsibilities": [
            "Cybersecurity practices and infrastructure security",
            "Cloud setup, server deployment and hosting",
            "System availability, backups and recovery readiness",
            "Deployment and access-control practices",
            "Reliable releases and infrastructure issue investigation",
        ],
        "specialties": ["Cybersecurity", "Infrastructure", "Cloud", "Deployment", "Reliability"],
        "desk": "A server rack, a laptop with a hardware security key and a network switch.",
    },
    {
        "slug": "charith",
        "name": "Charith",
        "role": "AI & Machine Learning Lead",
        "headline": "AI/ML • Model Development • Evaluation • AI Integration",
        "accent": "#9B7BFF",
        "visual": "charith",
        "flow": ["Problem", "Data", "Model selection", "Training", "Evaluation", "Integration"],
        "summary": "Finds where AI/ML adds value to a client solution, selects the approach, and leads model development through evaluation and integration.",
        "responsibilities": [
            "Identifies where AI/ML can add value to client solutions",
            "Selects suitable AI/ML approaches",
            "Leads model development and evaluates model performance",
            "Documents model limitations",
            "Integrates models into software",
            "Coordinates AI/ML work with Vignesh",
        ],
        "specialties": ["AI", "Machine Learning", "Model Development", "Model Evaluation"],
        "desk": "Dual screens with training curves, a GPU workstation and stacks of research notes.",
    },
    {
        "slug": "vignesh",
        "name": "Anumula Vignesh",
        "role": "Agentic AI & Chatbot Developer",
        "headline": "Agentic AI • Chatbots • AI Applications • Integrations",
        "accent": "#7CF0FF",
        "visual": "vignesh",
        "flow": ["User", "Agent", "Reasoning", "Tools", "Data", "Action", "Response"],
        "summary": "Builds agentic AI bots and chatbot features — the conversational flows and tool connections that make AI useful inside a product.",
        "responsibilities": [
            "Builds agentic AI bots and chatbot features",
            "Designs conversational flows and tool connections",
            "Supports integrations",
            "Tests and improves AI-powered user experiences",
            "Supports Charith with AI/ML implementation and integration",
        ],
        "specialties": ["Agentic AI", "Chatbots", "Conversational Flows", "Tool Integrations"],
        "desk": "A monitor and tablet running a live chat, and a voice-assistant puck.",
    },
]

FOUNDER = {
    "name": "Neeraja",
    "role": "Founder",
    "summary": "Neeraja holds the founder recognition for MANAVEX.",
}

SHARED = [
    {"pair": "Jaswant + Ranjith", "area": "Product", "detail": "Product planning and engineering decisions"},
    {"pair": "Ranjith + sumant", "area": "Technology", "detail": "Technical deployment readiness and infrastructure coordination"},
    {"pair": "Charith + Vignesh", "area": "AI / ML", "detail": "AI/ML and agentic AI features"},
    {"pair": "Everyone", "area": "Delivery", "detail": "Estimate work, communicate progress, review quality, raise risks early"},
]

FAQS = [
    {"q": "How can I start a project with you?", "a": "Use the project inquiry form at the end of this page (or the Start a Project button). Tell us what you want to build; the team replies to your email."},
    {"q": "Can you build a custom AI application?", "a": "Yes. Charith leads AI and machine-learning model development and evaluation; Vignesh builds agentic AI, chatbots, conversational flows and tool integrations; the rest of the team builds the software around them."},
    {"q": "Who handles cybersecurity?", "a": "sumant, Chief of Systems Reliability & Security: cybersecurity, infrastructure security, cloud setup, deployment, hosting, backups, recovery and access control."},
]

SUGGESTED_QUESTIONS = [
    "What does your company build?",
    "Tell me about CropDesk.",
    "Who worked on HOUSEMAX?",
    "What technologies does your team specialize in?",
    "Tell me about your IoT capabilities.",
    "Can you build a custom AI application?",
    "Who handles cybersecurity?",
    "How can I start a project with you?",
]


def contact():
    """Contact channels from settings; an empty value hides that channel."""
    whatsapp = "".join(ch for ch in settings.MANAVEX_WHATSAPP if ch.isdigit())
    return {
        "email": settings.MANAVEX_CONTACT_EMAIL,
        "whatsapp": whatsapp,
        "whatsapp_url": f"https://wa.me/{whatsapp}" if whatsapp else "",
        "linkedin": settings.MANAVEX_LINKEDIN_URL,
    }


def knowledge():
    """The approved facts the AI guide may use — and nothing else."""
    return {
        "company": COMPANY,
        "services": SERVICES,
        "capabilities": CAPABILITIES,
        "projects": PROJECTS,
        "founder": FOUNDER,
        "team": TEAM,
        "shared_responsibilities": SHARED,
        "faqs": FAQS,
        "contact": {**contact(), "inquiry_form": "The project inquiry form in the Contact section of this page."},
    }
