// All portfolio content. Single source for the game, the Case File and the classic view.
// Resume (Nov 2026) is the source of truth for roles/dates; projects come from GitHub.

const GH = 'https://github.com/SwapnanilAdhikary';

export const profile = {
  name: 'Swapnanil Adhikary',
  role: 'Software Engineer @ Tellia',
  location: 'Paris, France · from Tribeni, West Bengal',
  summary:
    'I build software that does things (clicks, speaks, decides, schedules) and I like knowing how it works all the way down: from the kernel and the allocator up to the model making the call.',
  facts: ['4× hackathon winner', '148 public repos', 'B.Tech, IEM Kolkata (2026)'],
  email: 'adhikaryswapnanil@gmail.com',
  links: [
    { label: 'GitHub', url: GH },
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/swapnanil-adhikary-786375254/' },
    { label: 'X', url: 'https://x.com/SwapnanilA41903' },
  ],
  resume: '/resume.pdf',
};

export type Job = { id: string; org: string; role: string; place: string; when: string; points: string[] };

export const jobs: Job[] = [
  {
    id: 'tellia', org: 'Tellia', role: 'Software Engineer', place: 'Paris, France', when: '2025 – Present',
    points: [
      'Built LLM-powered pipelines that turn multilingual voice and text into structured agricultural data.',
      'Designed the core architecture for real-time summaries, dashboards and compliance alerts in low-connectivity environments.',
      'Streamlined field data workflows for farmers and advisors: less manual entry, faster decisions.',
    ],
  },
  {
    id: 'flr', org: 'FLR Spectron', role: 'Computer Vision Intern', place: 'UK (remote)', when: 'Jan 2025 – Jun 2025',
    points: [
      'Built an automated virtual-staging platform for real-estate imaging (SpiceHart); cut training time by 20 hours with multi-checkpoint LoRA training.',
      'Built and refined object-level segmentation models for background removal, object isolation and style transfer.',
    ],
  },
  {
    id: 'rapipay', org: 'RapiPay Agent', role: 'Backend Intern', place: 'Delhi, India', when: 'May 2024 – Aug 2024',
    points: ['Implemented real-time data communication with WebSockets and helped improve the overall UI.'],
  },
];

export const education = {
  id: 'iem', school: 'Institute of Engineering & Management', place: 'Salt Lake, Kolkata',
  degree: 'B.Tech', when: 'Expected July 2026', gpa: '7.93 (through 8th semester)',
};

export type Badge = { id: string; title: string; result: string; where: string; when: string; note: string; project?: string };

export const badges: Badge[] = [
  { id: 'sih', title: 'Smart India Hackathon 2024', result: 'Finalist · Software Team Lead', where: 'Gujarat University, Ahmedabad', when: 'Dec 11–12, 2024', note: "Led IEM's software team to the national finals.", project: 'yumikaze' },
  { id: 'hackbyte', title: 'HackByte 2.0', result: 'Godspeed Track Winner', where: 'IIIT Jabalpur', when: 'April 5, 2024', note: 'Won the Godspeed track.' },
  { id: 'diversion', title: 'Diversion 2k25 (ACM-IEM)', result: 'SOUL AI Track Winner', where: 'IEM Kolkata', when: 'February 2025', note: 'Won with AI-driven recruitment automation.', project: 'cvision' },
  { id: 'hackfest', title: 'HackFest 2024', result: 'Winner', where: 'NIT Durgapur', when: '2024', note: 'Built an AI tool marketplace for creators.', project: 'bundy' },
];

export type Kind = 'ai' | 'systems' | 'hack';
export type Evidence = { id: string; title: string; kind: Kind; stack: string; text: string; url: string; img?: string; where: string };

export const evidence: Evidence[] = [
  // ── AI: things that act (Cyber Café)
  { id: 'heed', kind: 'ai', title: 'Heed', stack: 'Python · MLX · macOS', where: 'Cyber Café',
    text: 'Hold ⌥Space, say what you want, and your Mac does it. Parakeet transcribes on-device, the Laya decision model picks one action from a fixed list, and rules fill in the details. No LLM in the loop.',
    url: `${GH}/Heed` },
  { id: 'laya', kind: 'ai', title: 'Laya Automations', stack: 'Python · ViZDoom · Atari', where: 'Cyber Café',
    text: "One 421M-parameter decision model plays Doom, Doom II and Montezuma's Revenge in lockstep. Ask it typed questions (shoot? which way?) and it answers them all in one forward pass, with calibrated confidence your code can veto.",
    url: `${GH}/Laya-Automations` },
  { id: 'samjha', kind: 'ai', title: 'SAMJHA', stack: 'Python · Pathway · Rime TTS', where: 'Cyber Café',
    text: 'Voice-first informed consent for Indian retail loans. A voice agent walks borrowers through the RBI Key Facts Statement in their own language. Pre-registered eval harness, 434 passing tests.',
    url: `${GH}/SAMJHA` },
  { id: 'dmtune', kind: 'ai', title: 'DmTune', stack: 'Python · LoRA · Apple Silicon / RTX', where: 'Cyber Café',
    text: 'Teach a small, fast decision model to make your decisions, then see exactly how much better it got. Fine-tunes on your labelled text, images, video or speech and writes a before/after report. Runs on a laptop.',
    url: `${GH}/DmTune` },
  { id: 'shortcut', kind: 'ai', title: 'Rule or Shortcut?', stack: 'Pre-registered study · 618 runs', where: 'Cyber Café',
    text: 'Does the loss function decide whether a model learns the rule or the shortcut? Brier loss starves the counterexamples a model is confidently wrong about; cross-entropy feeds them. Paired by seed, bootstrap CIs.',
    url: `${GH}/dmtune-shortcut-objective` },
  { id: 'hivemind', kind: 'ai', title: 'Hivemind Desktop', stack: 'Electron · FastAPI · LangGraph · Ollama', where: 'Cyber Café',
    text: 'One desktop app for Gmail, WhatsApp, Instagram and Discord that auto-replies with AI, shows live agent traces as a graph, and writes new tools for itself.',
    url: `${GH}/hivemind-desktop` },
  { id: 'medassist', kind: 'ai', title: 'MedAssist', stack: 'NestJS · React · MongoDB', where: 'Cyber Café',
    text: 'Agentic telemedicine for patients, doctors and ASHA/ANM field health workers: AI chat with image understanding, prescription drafts from a council of agents, voice calls and a map of field reports.',
    url: `${GH}/Med_Tell` },
  { id: 'commsgate', kind: 'ai', title: 'Comms Gate', stack: 'TypeScript · Node · SQLite', where: 'Cyber Café',
    text: 'A room on your machine where a task starts a headless coding-agent run. The room keeps the brief, the thread and the handoff after the process exits; every task gets its own git worktree.',
    url: `${GH}/Comms_Gate` },
  // ── Systems, from first principles (The Deep Stack)
  { id: 'sandbox', kind: 'systems', title: 'Agent Sandbox', stack: 'Rust · Python · Docker/gVisor · gRPC', where: 'Deep Stack · PYTHON',
    text: 'A sandboxed platform for running untrusted AI-agent code: a Rust runtime (warm pools, resource governor) under a FastAPI control plane with a policy engine. seccomp, dropped capabilities, cgroup limits, an allowlist proxy, NATS/ClickHouse audit logs and session replay.',
    url: `${GH}/Agent-SandBox-from-scratch` },
  { id: 'backyard', kind: 'systems', title: 'Backyard', stack: 'Rust · Tokio · Redis · SQLite', where: 'Deep Stack · RUST',
    text: 'A Sidekiq-inspired async job queue for Rust: Tokio worker pool, pluggable SQLite/Redis backends, #[derive(Job)], exponential-backoff retries, cron jobs and an Axum web UI.',
    url: `${GH}/BackYard-` },
  { id: 'soma', kind: 'systems', title: 'SOMA', stack: 'Rust · tree-sitter · MCP', where: 'Deep Stack · RUST',
    text: 'Local-first semantic code search: describe what the code does and SOMA finds it. Incremental tree-sitter indexing, fully offline, also runs as an MCP tool. pip install soma-search.',
    url: `${GH}/SOMA_Engine` },
  { id: 'tensor', kind: 'systems', title: 'Tensor Library', stack: 'Rust · wgpu · WGSL', where: 'Deep Stack · RUST',
    text: 'GPU tensors from scratch, with hand-written WGSL compute shaders running on wgpu.',
    url: `${GH}/Tensor_Library-Rust-` },
  { id: 'memparser', kind: 'systems', title: 'memory-safe-parser', stack: 'Rust · mmap · bumpalo', where: 'Deep Stack · RUST',
    text: 'Zero-copy parsing of log-like text over memory-mapped files. Fields are &str views into the original bytes, with optional per-line arenas.',
    url: `${GH}/Mem_Parser` },
  { id: 'raft', kind: 'systems', title: 'Raft KV', stack: 'Go', where: 'Deep Stack · GO',
    text: 'A three-node Raft cluster: leader election, log replication, linearizable GET/PUT/DELETE and a write-ahead log for persistence.',
    url: `${GH}/-3-node-Raft-backed-key-value-store` },
  { id: 'x86os', kind: 'systems', title: 'Pldjkfgew@345 OS', stack: 'C · x86 Assembly · QEMU', where: 'Deep Stack · C',
    text: 'A 32-bit x86 OS: custom bootloader, protected-mode kernel with GDT/IDT, physical memory manager, heap allocator, PS/2 drivers, and a 1080p double-buffered desktop with a window manager, SigilFS and 30+ apps.',
    url: `${GH}/Pldjkfgew-345-OS` },
  { id: 'inference', kind: 'systems', title: 'Mac Inference Engine', stack: 'Python · Metal', where: 'Deep Stack · SILICON',
    text: 'An LLM inference engine from scratch on Apple M5: paged KV cache, continuous batching and its own Metal kernels.',
    url: `${GH}/Mac_inference_engine` },
  // ── Hackathon builds (IEM College)
  { id: 'yumikaze', kind: 'hack', title: 'YumiKaze', stack: 'FILM interpolation · WMS · Cloudinary', where: 'Auditorium · SIH trophy',
    text: 'AI video generation from weather-satellite map frames: frame interpolation for WMS map services. Smart India Hackathon 2024 finalist.',
    url: `${GH}/YumiKaze`, img: '/yumikaze.jpg' },
  { id: 'cvision', kind: 'hack', title: 'CVision', stack: 'Gemini API · Streamlit', where: 'Auditorium · Diversion trophy',
    text: 'AI-powered interview prep and recruitment assistant. Won the SOUL AI track at Diversion 2k25.',
    url: `${GH}/CVision`, img: '/cvision.jpg' },
  { id: 'bundy', kind: 'hack', title: 'Bundy', stack: 'Next.js · Stripe · Gemini Pro', where: 'Auditorium · HackFest trophy',
    text: 'An AI tools platform for content creators: 100+ tools in one SaaS.',
    url: `${GH}/Bundy-the-creator`, img: '/bundy.jpg' },
  { id: 'lookalike', kind: 'hack', title: 'Celebrity Look-alike', stack: 'VGG-Face · Deep learning', where: 'College hallway',
    text: 'Find your celebrity twin and hear their dialogues. Built for Hack-AI.',
    url: `${GH}/Celebrity_Look_alike`, img: '/lookalike.jpg' },
];

export const skills = {
  languages: ['Python', 'TypeScript', 'Rust', 'Go', 'C', 'C++'],
  tech: ['Next.js', 'Express', 'NestJS', 'Prisma', 'PostgreSQL', 'Firebase', 'Svelte', 'FastAPI', 'Pandas', 'TensorFlow', 'LangChain', 'LangGraph', 'LangSmith', 'OpenCV', 'MLX', 'Docker', 'gRPC', 'Tokio', 'wgpu'],
  // Real primary-language counts across public source repos (gh repo list, Nov 2026).
  repos: [
    { lang: 'Python', n: 49 }, { lang: 'Jupyter', n: 46 }, { lang: 'TypeScript', n: 13 },
    { lang: 'Rust', n: 13 }, { lang: 'JavaScript', n: 9 }, { lang: 'Go', n: 3 }, { lang: 'C', n: 2 }, { lang: 'C++', n: 1 },
  ],
};

export const items: Record<string, string> = {
  brief: 'Case brief',
  flashlight: 'Flashlight',
  collegeKey: 'College key',
  fuse: 'Tower fuse',
  chai: 'Lemon tea (no sugar)',
  photo: 'Old photo',
};

export const byId = Object.fromEntries(evidence.map((e) => [e.id, e]));
