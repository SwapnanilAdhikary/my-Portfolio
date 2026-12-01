// The story layer: who the detective really is, what the people say each time you talk to them, and how it ends.
// Lines starting "SPEAKER: " are voiced (art/voice/gen.py); [bracketed] cues steer the voice and are hidden on screen.
// Style: plain, specific, a bit messy, the way people actually talk. Nobody explains the theme out loud.
// The detective is the part of Swapnanil's mind that went looking for where his potential went; the game only hints it.

export const INTRO = [
  "DETECTIVE: [tired] 11:58. Last local from Bandel. I'm the only one who got off.",
  'DETECTIVE: Tribeni. Three rivers are supposed to meet here. I can see one river and a lot of fog.',
  "DETECTIVE: The job's a missing person. Swapnanil Adhikary, software engineer. No photo in the file, just a list of things he built.",
  "DETECTIVE: [quietly] Client's name is smudged. I don't remember taking the case, either. Must've been a long week.",
  'DETECTIVE: Tea stall first. Somebody at a tea stall always knows something.',
];

/** Four rounds per person; then `after` forever. `gives` hands over an item at the end of that round (1-based). */
export const TALK: Record<string, { rounds: string[][]; after: string[]; gives?: Record<number, string> }> = {
  chai: {
    rounds: [
      [
        "CHAI SELLER: Cha? Sit, sit. Everyone calls me Haru-da. This rain isn't stopping tonight.",
        "CHAI SELLER: Swapnanil? You're not police, no? Police don't say please.",
        'CHAI SELLER: Good boy. Came every night around two. Lemon tea, no sugar, laptop open on the bench.',
        'CHAI SELLER: Once he showed me something he made. You talk, it decides. I asked, can it decide my electricity bill? He laughed for five minutes.',
        "CHAI SELLER: [lowers voice] Two weeks he hasn't come. And that radio tower keeps playing at night. Nobody's up there.",
      ],
      [
        'CHAI SELLER: You know, you look a bit like him. Older. Tired. Same way of standing, hands in the pockets.',
        "CHAI SELLER: [chuckles] Don't make that face. He made that exact face.",
      ],
      [
        'CHAI SELLER: His mother used to come and complain to me. Not eating, not sleeping, only computer.',
        'CHAI SELLER: I told her, boudi, let him be. Some boys go to the gym. This one builds things.',
        "CHAI SELLER: [softly] But these last few months he wasn't building much. Just sat there looking at the screen.",
      ],
      [
        'CHAI SELLER: Here, take this. Lemon tea, no sugar.',
        "CHAI SELLER: If you find him, give it to him. He'll say he doesn't want it, then finish it in one go.",
        'Received: LEMON TEA. Still warm, somehow.',
      ],
    ],
    after: ["CHAI SELLER: Go, go. And don't go in that tunnel without a torch, beta. I'm serious."],
    gives: { 4: 'chai' },
  },
  watchman: {
    rounds: [
      [
        'WATCHMAN: Name? Sign the register. Time also.',
        "WATCHMAN: The engineer boy? He's worked every floor of this building. Delhi company, England company, Paris company. Don't ask me how. I only open the gate.",
        'WATCHMAN: He left a key with me. Said somebody in a long coat would come for it. [pause] Long coat. Okay. Take.',
        'Received: COLLEGE KEY.',
      ],
      [
        'WATCHMAN: He never took the lift. Always the stairs, two at a time.',
        "WATCHMAN: I asked him once, why the hurry? He said, Kaku, if I slow down I'll start thinking.",
      ],
      [
        'WATCHMAN: Night shift, you see things. Last month the third floor lights were on, nobody inside. Printer printing by itself.',
        "WATCHMAN: [quietly] Everything ends up in that tunnel. Rats, rainwater, his old projects. Don't ask me.",
      ],
      [
        "WATCHMAN: Twenty-six years on this gate. He's the only one who ever brought me tea.",
        'WATCHMAN: [sighs] Go. Stairs are at the back. Lift is not working.',
      ],
    ],
    after: ['WATCHMAN: Lift is not working. Lift has never been working.'],
    gives: { 1: 'collegeKey' },
  },
  // Easter egg: the Mystery Girl, an old college friend, down at the ghat. Only reachable after reading her notebook in the college lockers.
  'mystery-girl': {
    rounds: [
      [
        'A girl is sitting on the bench with a glass of tea, watching the river. She does not look up.',
        "MYSTERY GIRL: If you're here to ask about him, I don't know where he is.",
        'MYSTERY GIRL: [sighs] Sorry. Long day. Who sent you?',
        "MYSTERY GIRL: ...That's his handwriting. On your folder. I'd know it anywhere, it's terrible.",
      ],
      [
        'MYSTERY GIRL: We used to sit here on Sundays in college. Placement season. He was teaching me DSA.',
        "MYSTERY GIRL: He did it with chai glasses. This one's the root, these two are its children. Then he'd drink the root and say, okay, now rebalance it.",
        'MYSTERY GIRL: [laughs] I got placed. Not because of the glasses.',
      ],
      [
        "MYSTERY GIRL: Then the internships started. Delhi, then some UK company on a laptop, then Paris. Every week it was, I'll call you this weekend.",
        "MYSTERY GIRL: I'm not angry. People get busy. I just stopped keeping the weekend free.",
      ],
      [
        "MYSTERY GIRL: Don't tell him I said anything.",
        "MYSTERY GIRL: [pause] Actually, give him this. Tell him the ghat's still here. Same step. He'll know.",
        'Received: OLD PHOTO.',
      ],
    ],
    after: ["MYSTERY GIRL: Go on, you'll miss the sunrise. He never missed one. Never slept, that's why."],
    gives: { 4: 'photo' },
  },
};

export const PHONE = [
  'The phone on the counter is ringing. It has been ringing since you walked in.',
  "You pick up. Rain on the line, then a voice you know. It's yours.",
  "PHONE: [whispers] Hey. It's me. When you get to the bottom of the tunnel, don't hang around. Take the fuse and come back up. Okay. Bye.",
  'Dial tone. You check behind the counter. The cable has been cut.',
];

export const TAPE = [
  'A dictaphone on the console, still running. You rewind a little and press play.',
  "RADIO: [tired] Okay, it's recording. Uh... three twelve AM. Can't sleep again.",
  "RADIO: I keep thinking the best thing I'll ever do already happened. Some hackathon in second year. Which is stupid, I know.",
  "RADIO: Maybe I should just pick one language and stop. Python for the agents, Rust for the low-level stuff, Go for the queue... okay, that's three. Great.",
  "RADIO: [softly] Anyway. If someone actually hears this, I'm on the roof. Come up around sunrise.",
  'The tape clicks off. At the end of the railing, in the fog, there is a door that was not there a minute ago.',
];

export const ROOFTOP = [
  'He is sitting on the ledge with a laptop, hood up, typing. He does not look up.',
  'SWAPNANIL: One sec. Let me just push this.',
  "SWAPNANIL: Okay. Hi. [laughs] Sorry. You've been walking around all night, huh? Your shoes are soaked.",
  "SWAPNANIL: I saw you on the café cameras. Then the offices. You went all the way down the tunnel too? I don't even go down there.",
  'SWAPNANIL: You came to find out what happened to me, right? Whether I peaked in second year. [pause] I know. I wrote the file.',
  "SWAPNANIL: I'm fine. I'm at Tellia now, in Paris. Voice agents, and all the boring stuff underneath them that nobody sees. It's going okay. Mostly.",
  'SWAPNANIL: So... you want to sit, or?',
];

export const MISSING = [
  'Nobody on the ledge. A laptop, lid half shut, still warm.',
  "On the screen, a message he never sent: 'sorry, can't make it, something came up'.",
  "DETECTIVE: [quietly] He was here. I just didn't look properly.",
  "DETECTIVE: I skipped too much. He was in the rooms I didn't bother with.",
];
/** Fewer pieces of evidence than this when you reach the roof, and he is not there. */
export const MISSING_BELOW = 8;

export type EndingId = 'home' | 'merge' | 'missing' | 'chai' | 'step';
/** beats: what is said at each stop of the ending cutscene (world.ts stages them). epilogue: the scene after, somewhere else. */
type Ending = { n: number; title: string; tag: string; secret?: boolean; beats: string[][]; epilogue: { place: string; time: string; lines: string[] } };
export const ENDINGS: Record<EndingId, Ending> = {
  home: {
    n: 1, title: 'WAS IT ALL…?', tag: 'The detective went home.',
    beats: [
      ["DETECTIVE: Nah. You're fine. You don't need me up here."],
      ['The 5:10 local back towards Bandel. Empty compartment. The fan above you does not work.', 'Somewhere after Bansberia, you fall asleep.'],
    ],
    epilogue: {
      place: 'TELLIA · PARIS', time: '7:40 AM',
      lines: [
        'He wakes up on the office sofa with a crick in his neck. Laptop open. Lemon tea, gone cold.',
        'One notification: build passed.',
        'SWAPNANIL: [whispers] Was it all...?',
        'He drinks the cold tea anyway and opens his editor.',
      ],
    },
  },
  merge: {
    n: 2, title: 'MERGE COMPLETE', tag: 'Fast-forward. No conflicts.',
    beats: [
      [
        'You lean on the ledge next to him. He tilts the laptop so you can see.',
        "SWAPNANIL: This is the inference engine. It's slow. I'll fix it tomorrow.",
        'DETECTIVE: You said that yesterday.',
        'SWAPNANIL: [laughs] Yeah. I did.',
      ],
      ['By the time the sun is all the way up, there is only one person on the roof. He is still typing.'],
    ],
    epilogue: {
      place: 'CYBER CAFÉ · TRIBENI', time: '2:10 AM · PUJA HOLIDAYS',
      lines: [
        'He is home for the Pujas. The café still charges twenty rupees an hour.',
        'The owner does not bring up the old tab. He just switches the fan on.',
        'SWAPNANIL: Okay. One more project. A small one.',
        'The desk lamp switches on by itself.',
      ],
    },
  },
  missing: {
    n: 3, title: 'SUBJECT MISSING', tag: 'He was in the rooms you skipped.',
    beats: [],
    epilogue: {
      place: 'G.T. ROAD', time: 'THE NEXT MORNING',
      lines: [
        'Haru-da puts a glass of lemon tea on the bench. No sugar.',
        "CHAI SELLER: [softly] He'll come.",
        'Nobody comes for it. By noon it has gone cold.',
      ],
    },
  },
  chai: {
    n: 4, title: 'npm install chai', tag: 'The missing dependency.',
    beats: [
      [
        'You hand him the glass. Somehow it is still warm.',
        "SWAPNANIL: Wait. Is this from Haru-da's stall?",
        'SWAPNANIL: [laughs] Lemon, no sugar. He remembered.',
        "SWAPNANIL: Okay. Okay, that's it. That's what was missing. Not sleep. Not a plan. Chai.",
      ],
      ['DETECTIVE: [deadpan] I fought a ghost in a tunnel for this.'],
    ],
    epilogue: {
      place: 'G.T. ROAD', time: 'SATURDAY MORNING',
      lines: [
        'The rain has stopped. Haru-da is wiping down the bench.',
        "CHAI SELLER: Lemon, no sugar. Second one's free.",
        'SWAPNANIL: You said that last time.',
        'CHAI SELLER: [chuckles] And last time you paid anyway. Drink.',
        'The menu board has a new line at the bottom, in chalk: NPM INSTALL CHAI · ₹10.',
      ],
    },
  },
  // Secret, and stashed: only reachable with the developer cheat (type `git stash pop`, or tap the title credits 7 times).
  step: {
    n: 5, title: 'SAME STEP', tag: 'Some things are best left unfinished. You finished it anyway.', secret: true,
    beats: [
      [
        'You hand him the photo.',
        'SWAPNANIL: [quietly] Where did you get this?',
        'SWAPNANIL: ...She still goes there? Every Sunday?',
        'SWAPNANIL: [laughs softly] I still have her notebook.',
      ],
      ['He closes the laptop. For once, he does not push anything. You leave him to it.'],
    ],
    epilogue: {
      place: 'TRIBENI GHAT', time: 'SUNDAY',
      lines: [
        "MYSTERY GIRL: You're late.",
        'SWAPNANIL: Train was late.',
        'MYSTERY GIRL: [laughs] The train is always late. Sit.',
        'He sits down on the same step and hands her the notebook.',
        'Two glasses of lemon tea between them. Nobody explains anything with them this time.',
      ],
    },
  },
};

/** The four endings everyone can find; the stashed one only counts as a star. */
export const MAIN_ENDINGS = (Object.keys(ENDINGS) as EndingId[]).filter((k) => !ENDINGS[k].secret);

// The developer cheat. ponytail: localStorage only; a cleared browser forgets it, which suits a cheat.
const STASH_KEY = 'kuasha.stash';
export const stashed = () => { try { return localStorage.getItem(STASH_KEY) === '1'; } catch { return false; } };
export const popStash = () => { try { localStorage.setItem(STASH_KEY, '1'); } catch { /* blocked storage: no cheats */ } };
