/* The site's words. Every word on the page comes from this file: tools/build.mjs writes index.html from it,
   and nothing is typed into the HTML by hand.
   Screens: tools/screens.json lists the captures each disk shows, with the caption under each. A disk with
   no captures gets a typographic screen made from its `figures`.
   tease: a few words for the card the figure on the start screen shows for the disk (a disk without one
   gets its name and picture only).
   "{redacted}" is drawn as a struck-out bar. */
window.SITE = {
  person: {
    name: "Alex Swearingen",
    line: "Austin-based product and AI systems engineer. Ex-founder; full-stack from core algorithms to brand.",
    greet: "Hi, I'm Alex. Pick a disk.",   // what the figure on the start screen says first
    links: [
      { id: "resume", label: "Résumé", href: "Alex_Swearingen_Resume.pdf" },
      { id: "email", label: "Email", href: "mailto:alexswearingen26@gmail.com" },
      { id: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/in/alexswearingen" },
      { id: "github", label: "GitHub", href: "https://github.com/alexswearingen" }
    ]
  },

  notesLabel: "Read technical notes",
  disks: [
    {
      id: "start",
      label: "Start here",
      sub: "Alex Swearingen",
      kind: "intro",
      title: "At a glance",                  // the start panel's title (the disk's own label stays "Start here")
      role: "Product & AI systems engineer",
      points: [
        "Full-stack: TypeScript, Python, Java, React, Next.js, Three.js, FastAPI, Django, PostgreSQL, AWS, GCP",
        "AI & Data: Claude Agent SDK, MCP, RAG, Multi-Agent Orchestration, Playwright, PostHog",
        "Product & Design: Brand identity, design systems, Figma, experimentation"
      ],
      highlights: [
        { id: "anticlassic", value: "2.4×", label: "faster search engine", project: "Anticlassic" },
        { id: "slopcop", value: "400+", label: "autonomous multi-agent runs", project: "Guytown" },
        { id: "revojam", value: "1,000s", label: "concurrent live viewers", project: "Revojam" }
      ]
    },
    {
      id: "anticlassic",
      label: "Anticlassic Studios",
      sub: "Contract · 2026",
      tease: "Under wraps for now",
      title: "Anticlassic Studios",
      role: "Software Engineer (contract)",
      dates: "Jun 2026 – present",
      about: "Generative artist Tyler Hobbs's studio: The Java algorithmic engine behind {redacted}, an unannounced New York institutional premiere, plus QQL.art",
      points: [
        "Core search: Re-architected to plan one part at a time with backtracking (~2.4× faster), doubling viable 64-part patterns",
        "Tooling: Pattern inspector for deep diagnostics, printable per-part scores, weekly GCP bulk video export gallery",
        "Preview: 1:1 Three.js spatial simulator of the premiere venue",
        "QQL.art: Community submission, council voting, and curation web app for three minted artworks"
      ],
      figures: [
        { value: "≈2.4×", label: "faster generation" },
        { value: "8–64", label: "parts planned per pattern" },
        { value: "2×", label: "as many 64-part patterns" }
      ],
      stack: ["Java", "Three.js", "Google Cloud", "TypeScript"],
      caption: "Under wraps for now",
      notes: [
        ["Why 64 parts changed the problem", "Each part restricts the choices left for the others. Even two choices per part would give a naïve search 2⁶⁴ combinations. A conflict discovered on the last part can invalidate an entire family of patterns that share the same early decisions."],
        ["Find conflicts early", "I rebuilt the Java search to plan one part at a time. When a partial pattern leaves no valid continuation, the engine prunes that branch and backtracks to try a different choice. That way, it can keep the valid work leading up to the conflict. Generation ran about 2.4× faster. New search heuristics and pruning strategies doubled the yield of viable 64-part patterns."],
        ["Review the engine’s decisions", "I built an inspector to step through a pattern and see how the engine resolved conflicts. Printable scores isolate each part. A weekly batch on Google Cloud renders videos into a gallery so the studio can compare many results, then inspect individual cases."],
        ["Check the result in context", "I built a 1:1 Three.js simulator of the premiere venue. It lets the studio evaluate spatial relationships that a valid pattern alone cannot show."],
        ["Curation on QQL.art", "For a separate project, I built the web app that took community submissions through council voting and curation. The process led to three minted artworks."]
      ]
    },
    {
      id: "slopcop",
      label: "Brokk / SlopCop",
      sub: "2025–26",
      tease: "AI devtools & multi-agent ops",
      title: "Brokk / SlopCop",
      role: "Software Engineer",
      dates: "Mar 2025 – Dec 2026",
      about: "AI coding startup: From Brokk, an AI-native IDE, to SlopCop, an agentic code review tool",
      points: [
        "Platform: React/FastAPI/Postgres app from commit zero—accounts, admin, docs, Stripe usage-based LLM billing, and the first TypeScript VS\u00a0Code extension",
        "Brand & pivot: Owned the SlopCop rebrand end-to-end—visual identity, Next.js frontend, onboarding, and billing rebuilt through the pivot",
        "Growth & data: Built the Power Ranking LLM leaderboard (78K visitors, ~half of traffic) and a 6-platform Playwright CDP analytics pipeline",
        "Guytown: Internal multi-agent platform with visual DAG workflow builder, 12+ agents, MCP-backed RAG, and self-healing ops"
      ],
      figures: [
        { value: "78K", label: "visitors to the Power Ranking LLM leaderboard (~half of site traffic)" },
        { value: "400+", label: "autonomous multi-agent runs completed in Guytown" },
        { value: "6", label: "platforms unified in the Playwright CDP analytics pipeline" }
      ],
      stack: ["TypeScript", "Python", "Next.js", "React", "FastAPI", "PostgreSQL", "Claude Agent SDK", "MCP", "Playwright", "Stripe"],
      notes: [
        ["From commit zero through a full pivot", "I built Brokk’s React, FastAPI and Postgres platform from the first commit, including Stripe billing for metered LLM usage. When we pivoted from an IDE to code review, I owned the SlopCop rebrand. I designed the visual identity and rebuilt the frontend, onboarding and billing in Next.js."],
        ["Following the data into the IDE", "I launched the Power Ranking LLM leaderboard, which drew 78K visitors, about half our traffic. To see where they dropped off, I built brokk-analytics in Python with Playwright and the Chrome DevTools Protocol. Connecting acquisition to signup across six platforms showed that onboarding was the bottleneck. I shipped Brokk’s first TypeScript extension for VS Code so developers could start in their own editor."],
        ["Guytown: visual multi-agent orchestration", "I built a visual agent and pipeline editor to coordinate 12+ containerized agents in a directed acyclic graph (DAG). Automated indexing kept the MCP-backed RAG system current. A live inspector showed each agent’s context and tool calls. A critic scored outputs against a 50-point rubric before passing work to the next step."],
        ["Self-healing ops in production", "When a research container exited with code 137, the IT agent traced the out-of-memory failure to concurrent Chromium processes. The Builder agent automatically patched the configuration to run browser batches sequentially. Guytown completed over 400 autonomous runs."]
      ]
    },
    {
      id: "revojam",
      label: "Revojam",
      sub: "Founder · 2020–23",
      tease: "A jukebox for livestreams",
      title: "Revojam",
      role: "Founder",
      dates: "Mar 2020 – Dec 2023",
      about: "A live, collaborative jukebox: that lets livestreamers play popular music without copyright strikes",
      summary: "Founded it, led a team of four, and pivoted it from party jukebox to streamer tool.",
      points: [
        "App: Designed and built it; each viewer's Spotify syncs over WebSockets, so no music hits the stream",
        "Extension: Twitch and YouTube Live, on a scalable AWS backend",
        "Pivot: From party jukebox to streamer tool",
        "Pitched: Cloud9 and Team Liquid"
      ],
      figures: [
        { value: "4", label: "person team" },
        { value: "1,000s", label: "of concurrent users on one stream, with Minecraft YouTuber Mogswamp (3M+ subscribers)" }
      ],
      stack: ["Django", "React", "WebSockets", "Spotify\u00a0API", "AWS"],
      notes: [
        ["Keep the audio local", "A livestreamer who mixes music into a broadcast risks a DMCA takedown and a copyright strike. I designed Revojam so the stream never carried the music. Each viewer played the track through their own Spotify client. That turned an audio distribution problem into a synchronization problem."],
        ["One room, thousands of clocks", "The Twitch and YouTube Live extensions connected a React client to a Django backend on AWS. WebSockets carried playback state to the room. To follow the host, each client needed the current track and its position, including the time that had elapsed since playback started."],
        ["Drift and reconnects", "A viewer who reconnects halfway through a song needs the current position immediately. Replaying an old play command would put them behind. I handled drift by bringing clients back to the room’s timeline and used the same state to recover when many viewers reconnected at once."],
        ["A live test at scale", "Thousands of viewers joined concurrently on a stream with Mogswamp, a creator with over three million subscribers. I led a team of four through the pivot from party jukebox to livestream tool and pitched Cloud9 and Team Liquid."]
      ]
    },
    {
      id: "loanscout",
      label: "LoanScout",
      sub: "2023",
      tease: "Search over 2M Texas loan filings",
      title: "LoanScout",
      role: "Web Developer",
      dates: "May 2023 – Sep 2023",
      about: "B2B startup: giving financial institutions search over two million Texas loan filings",
      summary: "Turned the filings search into a lead-generation workflow.",
      points: [
        "Lead generation: Lead lists, watchlists, a home dashboard and shareable profiles",
        "AI: The UI for generated company profiles and cold emails",
        "API client: Token-refreshing, for the whole app"
      ],
      figures: [],   // (the two million filings are said in `about`: no fact twice)
      stack: ["React"],
    },
    {
      id: "filestride",
      label: "FileStride",
      sub: "2019–21",
      tease: "Document tracking for commercial lending",
      title: "FileStride",
      role: "Engineering Intern",
      dates: "Apr 2019 – Jun 2021",
      about: "B2B SaaS: for collecting and tracking documents in commercial lending",
      summary: "Learned Django and Vue.js on the job to ship full-stack features and fixes across the web app.",
      points: [
        "Full-stack: Features and fixes across the web app, learning the stack on the job",
        "Customers: Joined meetings with major customers; helped turn their requests into features"
      ],
      figures: [],
      stack: ["Django", "Vue.js"],
    },
    {
      id: "side",
      label: "Side projects",
      sub: "2020–26",
      title: "Side projects",
      role: "Built outside of work",
      dates: "2020 – 2026",
      points: [
        "Guytown 3D Pipeline: Visual multi-agent workflow chaining Cube3D and Blender MCP agents to generate, decimate, texture, and rig game-ready GLB assets",
        "Twitch Plays Minecraft: A bot that lets Twitch chat steer a Minecraft character",
        "squirtle.tv: A 3D theater for watching together, with a virtual casino floor"
      ],
      figures: [],
      stack: ["TypeScript", "MCP", "Blender", "Node", "Three.js"]
    }
  ]
};
