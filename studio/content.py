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
    "positioning": "An engineering studio building full-stack software, agentic AI, and connected IoT systems.",
    "title": "MANAVEX | Full-Stack Software, AI & IoT Engineering Studio",
    "description": (
        "MANAVEX is a multidisciplinary engineering studio building full-stack web platforms, "
        "agentic AI systems, connected IoT hardware, and interactive 3D experiences."
    ),
    # Only documented clients: CropDesk, NEST and TheDotProject were built for CropNow.
    "proof": ["Production builds for CropNow", "AgTech", "EdTech", "IoT"],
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
    {
        "name": "Full-stack web & 3D platforms",
        "detail": "Web platforms, dashboards, APIs and databases, custom software built around your process, and interactive 3D on the web.",
        "tags": ["Full-stack development", "Custom software", "3D / visualization"],
        "kind": "software",
        "short": "WEB · 3D",
    },
    {
        "name": "Applied & agentic AI",
        "detail": "Model development, evaluation and integration, conversational flows and tool-connected agents.",
        "tags": ["AI / ML", "Agentic AI & chatbots"],
        "kind": "ai",
        "short": "AGENTIC AI",
    },
    {
        "name": "IoT & embedded systems",
        "detail": "Field devices connected to cloud APIs and real-time dashboards, hardware–software integration and device prototypes.",
        "tags": ["IoT", "Embedded systems", "R&D / prototyping"],
        "kind": "iot",
        "short": "IoT · EMBEDDED",
    },
    {
        "name": "Cloud & cybersecurity",
        "detail": "Cloud setup and hosting, infrastructure security, access control, backups and reliable releases.",
        "tags": ["Cybersecurity", "Cloud", "Deployment"],
        "kind": "security",
        "short": "CLOUD · SECURITY",
    },
]

CAPABILITIES = ["Software", "AI / ML", "IoT", "Cybersecurity", "3D / Visualization", "R&D"]

# Wall order = monitor order, left to right. `visual` names the animated screen
# drawn by static/studio/js/screens.js. `team` lists only documented contributors.
# `services` lists the SERVICES kinds a project draws on, read off its documented
# category and technologies.
PROJECTS = [
    {
        "slug": "cropdesk",
        "services": ["software", "ai", "iot", "security"],
        "metrics": ["14 field parameters", "4 languages", "Per-customer data scoping"],
        "kind": "software",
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
        "link": "https://cropdesk.in",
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
        "slug": "ateon-labs",
        "services": ["software"],
        "metrics": [],
        "kind": "software",
        "name": "ATEON Labs",
        "tagline": "",
        "category": "",
        "context": "",
        "accent": "#C6FD5B",
        "visual": "",
        "flow": [],
        "what": "",
        "technologies": [],
        "link": "https://p1al.vercel.app/",
        # Live tours: the site itself in a frame, its ?embed mode showing only
        # the story with no text, scrolled by ours (landing.js). `screen` is the
        # wall monitor's still (tools/capture_live.py).
        "tour": {
            "url": "https://p1al.vercel.app/",
            "live": "https://p1al.vercel.app/?embed",
            "screen": "studio/img/ateon-labs/screen.jpg",
        },
        "team": [],
    },
    {
        "slug": "the-dot-project",
        "services": ["software"],
        "metrics": ["Django 5.2 + HTMX", "Razorpay payments", "Three.js device story"],
        "kind": "software",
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
            {"layer": "Client", "items": ["Django templates", "HTMX", "Tailwind CSS", "Three.js device story"]},
            {"layer": "Backend", "items": ["Django 5.2", "Razorpay payments"]},
            {"layer": "Data", "items": ["PostgreSQL"]},
            {"layer": "Hosting", "items": ["Vercel"]},
        ],
        "technologies": ["Django", "PostgreSQL", "HTMX", "Tailwind CSS", "Three.js", "Razorpay", "Vercel"],
        "outcomes": [
            "One place to discover and join sessions with founders, CEOs, mentors and professionals.",
            "A marketing site and a user dashboard.",
        ],
        "link": "https://dotproject-django.vercel.app/",
        "team": [{"name": "Ranjith", "contribution": "The marketing site and the user dashboard."}],
        "tour": {
            "url": "https://dotproject-django.vercel.app/",
            "live": "https://dotproject-django.vercel.app/?embed",
            "screen": "studio/img/the-dot-project/screen.jpg",
        },
    },
    {
        "slug": "nest",
        "services": ["software", "ai", "iot", "security"],
        "metrics": ["14 parameters", "4 physical domains", "Around-the-clock sensing"],
        "kind": "iot",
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
        # Monitor 04's CTA asks the guide instead of repeating Monitor 01's cropdesk.in link.
        "ask": "Tell me about the NEST IoT hardware system — what it senses and how it powers CropDesk.",
        "team": [{"name": "Ranjith", "contribution": "Device registration, monitoring workflows and hardware–software integration."}],
    },
    {
        "slug": "neural-arm-trainer",
        "services": ["software", "ai"],
        "metrics": ["6-DOF xArm6 digital twin", "200,000-sample datasets", "Collision-checked poses"],
        "kind": "ai",
        "name": "Neural Arm Trainer",
        "tagline": "Teaching a neural network to move a robot arm",
        "category": "AI / Robotics / R&D",
        "context": "",
        "accent": "#4C8DF6",
        "visual": "",
        "flow": ["Target pose", "Neural network", "Joint angles", "Robot arm"],
        "what": "Neural Arm Trainer is a digital-twin studio for a 6-DOF UFactory xArm6 industrial arm. It generates datasets of arm poses, checks every pose for self-collision, and trains a neural network to solve inverse kinematics: the joint angles that put the arm's end effector at a target pose. Each training run shows the network's answer next to the ground truth in 3D, with the error in millimetres and degrees.",
        "technologies": ["Python", "Neural networks", "Inverse kinematics", "3D digital twin"],
        "link": "",
        # No public site: the tour is two screenshots of the studio (screen = the first).
        "tour": {
            "url": "",
            "screen": "studio/img/neural-arm-trainer/story-00.jpg",
            "steps": [
                {
                    "title": "What it is",
                    "text": "A digital twin of a 6-DOF industrial arm. It generates datasets of 200,000 arm poses and flags every pose where the arm would hit itself.",
                    "frames": ["studio/img/neural-arm-trainer/story-00.jpg"],
                },
                {
                    "title": "How it learns",
                    "text": "A neural network learns to turn a target pose into joint angles. Every run shows its answer beside the truth, epoch by epoch, until the two arms line up.",
                    "frames": ["studio/img/neural-arm-trainer/story-01.jpg"],
                },
            ],
        },
        "team": [],
    },
    {
        "slug": "housemax",
        "services": ["software", "ai"],
        "metrics": ["Natural-language input", "OpenAI API", "Built and deployed"],
        "kind": "ai",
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
        "slug": "aqua-nest",
        "services": ["software", "ai", "iot", "security"],
        "metrics": ["6 water & air parameters", "ESP32 + AWS IoT Core", "≈ ₹20,000 prototype"],
        "kind": "iot",
        "name": "Aqua Nest",
        "tagline": "Monitor the water. Understand the farm. Predict the future",
        "category": "IoT / AI / Cloud — R&D prototype",
        "context": "",
        "accent": "#3FA9D6",
        "visual": "",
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
        # Monitor 05: screenshots of the Aqua Nest OS dashboard (a UI preview on demo data).
        "tour": {
            "url": "",
            "screen": "studio/img/aqua-nest/story-00.jpg",
            "steps": [
                {
                    "title": "The pond dashboard",
                    "text": "Aqua Nest OS puts each pond's dissolved oxygen, pH and water temperature beside a living digital twin of the pond and a 0–100 health score. This UI preview runs on demo data.",
                    "frames": ["studio/img/aqua-nest/story-00.jpg"],
                },
                {
                    "title": "Control",
                    "text": "One switch per piece of pond equipment — aerator, motor pump, pond light — and the feeder's schedule. The aerator cannot be switched off while a pond is oxygen-critical.",
                    "frames": ["studio/img/aqua-nest/story-01.jpg"],
                },
                {
                    "title": "The whole farm",
                    "text": "A farm-wide view: every pond, its devices and overall health, and the alerts that need attention, such as low dissolved oxygen or pH out of range.",
                    "frames": ["studio/img/aqua-nest/story-02.jpg"],
                },
            ],
        },
        "team": [{"name": "Ranjith", "contribution": "Frontend, backend, integration, AI/ML, cloud and hardware."}],
    },
    {
        "slug": "sanketa",
        "services": ["iot"],
        "metrics": ["2 ESP32 units", "3-button keypads", "16×2 LCD readout"],
        "kind": "iot",
        "name": "Sanketa",
        "tagline": "One button press, one message on the other unit's screen",
        "category": "IoT / Embedded — prototype",
        "context": "",
        "accent": "#E8B33C",
        "visual": "",
        "flow": ["Button press", "ESP32", "Coded message", "ESP32", "LCD"],
        "what": "Sanketa is an embedded signalling prototype. Two ESP32 units each have a three-button keypad and a 16×2 LCD; pressing a button on one unit sends a short coded message, such as SOS, that appears on the other unit's screen.",
        "technologies": ["ESP32", "Push-button keypad", "16×2 LCD", "Embedded firmware"],
        "link": "",
        # Monitor 06: the bench test video (tools: ffmpeg, no audio) plays on the monitor.
        "tour": {
            "url": "",
            "screen": "studio/img/sanketa/story-00.jpg",
            "video": "studio/video/sanketa.mp4",
            "steps": [
                {
                    "title": "On the bench",
                    "text": "Two ESP32 units, each wired to a three-button keypad and a 16×2 LCD.",
                    "frames": ["studio/img/sanketa/story-00.jpg"],
                },
                {
                    "title": "Press, receive",
                    "text": "A press on one unit's keypad sends a short coded message; the other unit shows it on its LCD — here, \"RX: SOS\".",
                    "frames": ["studio/img/sanketa/story-01.jpg"],
                },
            ],
        },
        "team": [],
    },
]

# Desk order = workstation order in the studio, left to right.
TEAM = [
    {
        "slug": "jaswant",
        "links": {"github": "", "linkedin": "", "portfolio": ""},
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
        "desk": "A portrait code monitor and a main screen on a riser, a gold MacBook Air, an IoT prototyping kit, a white RGB keyboard, a superhero figurine, toy cars and a KYRDA motorcycle helmet.",
        "photo": "studio/img/team/jaswant.jpg",  # on the desk tablet; without one the tablet shows a monogram
    },
    {
        "slug": "ranjith",
        "links": {"github": "", "linkedin": "", "portfolio": ""},
        "name": "Ranjith",
        "role": "Co-Founder; CTO; Lead, Technology; Co-Lead, Product and Engineering",
        "headline": "CTO • Full-Stack • Technology • 3D",
        "accent": "#6FD3FF",
        "visual": "ranjith",
        # A real capture for his ultrawide, in place of the drawn "ranjith" screen.
        "screen": "studio/img/team/ranjith-screen.webp",
        "screen2": "studio/img/team/ranjith-screen2.webp",  # the monitor above it
        "flow": ["Code", "Architecture", "Full-stack", "3D", "Product"],
        "summary": "Sets MANAVEX's technical direction and leads full-stack development, from application architecture to 3D modelling and rendering inside products.",
        "responsibilities": [
            "Technical direction: languages, frameworks, platforms and tools",
            "Leads full-stack development and turns requirements into implementations",
            "Application architecture, integrations and reusable components",
            "3D modelling, 3D rendering and 3D experiences in products",
            "Code quality, performance, security and maintainability",
            "Deployment readiness and infrastructure coordination with Sumant",
            "Technical budgeting and infrastructure/software cost planning",
        ],
        "specialties": ["Technology", "Full-Stack Development", "Architecture", "3D Modelling", "3D Rendering"],
        "desk": "An ultrawide with a second monitor above it, an RGB mechanical keyboard, a Newton's cradle, an adventure-motorcycle figurine, a model battle tank, a supercharged black muscle-car model, a Diet Coke in a clamp-on cup holder, 3D-design sketches and a desktop 3D printer.",
        "photo": "studio/img/team/ranjith.jpg",
    },
    {
        "slug": "sumant",
        "links": {"github": "", "linkedin": "", "portfolio": ""},
        "name": "Sumant",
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
        "desk": "Two curved monitors, a silver laptop with a hardware security key, a black mechanical keyboard and wireless mouse, a server rack with a network switch, a two-bay NAS and a multi-antenna Wi-Fi security-testing kit; a “ROOT PRIVILEGES” hoodie hangs over his chair.",
        # `artefact`: the sculpture on this desk in the 3D studio (static/studio/js/artefacts.js).
        # It describes the object only — no claim about the person or their work.
        "artefact": {"name": "Security core", "about": "Three nested shields around one glowing network node, with the outer nodes wired to it: defence in depth, as a desk sculpture."},
    },
    {
        "slug": "charith",
        "links": {"github": "", "linkedin": "", "portfolio": ""},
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
        "desk": "Dual screens with training curves, a grey laptop with a two-tone 75% mechanical keyboard and mouse, a pair of headphones, a GPU workstation, a graphics card on a display stand and stacks of research notes.",
        "artefact": {"name": "Neural network sculpture", "about": "A 3–4–2 network in metal and ceramic — input, hidden and output layers, linked layer to layer. The hidden layer lights up as a signal passes through."},
        "photo": "studio/img/team/charith.jpg",
    },
    {
        "slug": "vignesh",
        "links": {"github": "", "linkedin": "", "portfolio": ""},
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
        "desk": "A monitor running a live chat, a dark 75% mechanical keyboard with cyan accents and a wireless mouse, a voice-assistant puck, a little desk robot and the team's roadmap board.",
        "artefact": {"name": "Modular agent robot", "about": "A robot on a tool dock: a scanning sensor head, one arm holding a gripper, an empty tool port on the other and spare modules beside it — an agent that picks the right tool and acts."},
    },
]

# The project wall: one monitor per project. NEST and HOUSEMAX have no monitor of
# their own; the AI guide still knows both, and NEST still counts as shipped for CropNow.
WALL = [p for p in PROJECTS if p["slug"] not in ("nest", "housemax")]

# Who we have shipped production systems for, read off the projects' own records.
PARTNERS = [
    {"name": "CropNow", "projects": [p["name"] for p in PROJECTS if p["context"] == "Built for CropNow"]},
    {"name": "ATEON Labs", "projects": ["ATEON Labs"]},
]

SHARED = [
    {"pair": "Jaswant + Ranjith", "area": "Product", "detail": "Product planning and engineering decisions"},
    {"pair": "Ranjith + Sumant", "area": "Technology", "detail": "Technical deployment readiness and infrastructure coordination"},
    {"pair": "Charith + Vignesh", "area": "AI / ML", "detail": "AI/ML and agentic AI features"},
    {"pair": "Everyone", "area": "Delivery", "detail": "Estimate work, communicate progress, review quality, raise risks early"},
]

FAQS = [
    {"q": "How can I start a project with you?", "a": "Use the project inquiry form at the end of this page (or the Start a Project button). Tell us what you want to build; the team replies to your email."},
    {"q": "Can you build a custom AI application?", "a": "Yes. Charith leads AI and machine-learning model development and evaluation; Vignesh builds agentic AI, chatbots, conversational flows and tool integrations; the rest of the team builds the software around them."},
    {"q": "Who handles cybersecurity?", "a": "Sumant, Chief of Systems Reliability & Security: cybersecurity, infrastructure security, cloud setup, deployment, hosting, backups, recovery and access control."},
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
        "github": settings.MANAVEX_GITHUB_URL,
        "call": settings.MANAVEX_CALL_URL,
        "location": "India (IST)",
        "response": "",  # e.g. "< 24h" — shown only once the team commits to it
    }


def knowledge():
    """The approved facts the AI guide may use — and nothing else."""
    return {
        "company": COMPANY,
        "services": SERVICES,
        "capabilities": CAPABILITIES,
        "projects": PROJECTS,
        "team": TEAM,
        "shared_responsibilities": SHARED,
        "faqs": FAQS,
        "contact": {**contact(), "inquiry_form": "The project inquiry form in the Contact section of this page."},
    }
