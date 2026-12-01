// Pure data: every room of Tribeni. No three.js imports, so src/check.ts can load it in Node.
// Coordinates: x = metres along the room, player walks the z = 0 line, back wall/facades at z ≈ -2.5.

export type Prop = {
  t: string; x?: number; x1?: number; y?: number; z?: number; w?: number; h?: number; s?: number;
  text?: string; color?: string; id?: string; flicker?: boolean; lit?: boolean; dir?: 'up' | 'down'; n?: number;
};
export type Link = { to: string; x: number; requires?: string; locked?: string[] };
type Base = { x: number; label: string; silent?: boolean };   // silent: works, but no prompt, marker or toast (easter eggs)
export type Thing = Base & (
  | { kind: 'door'; to: string; tx: number; requires?: string; locked?: string[]; stairs?: boolean; hidden?: boolean }   // hidden: no prompt at all until `requires` is met
  | { kind: 'note'; lines: string[]; id?: string; paper?: boolean }   // id = a lore scrap for the Case File
  | { kind: 'evidence'; id: string; lines: string[] }
  | { kind: 'record'; id: string; lines: string[] }
  | { kind: 'item'; id: string; lines: string[]; wave?: string[] }
  | { kind: 'npc'; npc: string }   // what they say lives in story.ts TALK (four rounds each)
  | { kind: 'trophy'; id: string }
  | { kind: 'ending'; npc: string; lines: string[] }
);
export type Room = {
  id: string; name: string; time: string; width: number;
  mood: 'night' | 'indoor' | 'dark' | 'dawn';
  ambience: 'rain' | 'hum' | 'cave' | 'wind' | 'dawn';
  floor: string; wall?: string; rain?: boolean; flashlight?: boolean;
  left?: Link; right?: Link;
  props: Prop[]; things: Thing[];
  glitches?: { x: number; name: string }[];
  triggers?: { x: number; id: string; requires?: string }[];
};

const lamps = (xs: number[], flicker: number[] = []): Prop[] => xs.map((x) => ({ t: 'lamp', x, flicker: flicker.includes(x) }));
const bulbs = (xs: number[], flicker: number[] = []): Prop[] => xs.map((x) => ({ t: 'bulb', x, flicker: flicker.includes(x) }));

export const GLITCH_NAMES = ['NullPointer', 'SegFault', 'RaceCondition', 'MemoryLeak', 'Deadlock', 'MergeConflict', 'OffByOne', 'FlakyTest', 'Heisenbug', 'UndefinedBehavior', 'Broadcaster'];
/** What each trophy summons when you touch it. */
export const TROPHY_WAVES: Record<string, string[]> = { sih: ['MergeConflict', 'OffByOne'], hackbyte: ['RaceCondition', 'FlakyTest'], diversion: ['NullPointer', 'SegFault'], hackfest: ['Deadlock', 'MemoryLeak', 'OffByOne'] };

export { INTRO } from './story.ts';
import { PHONE, TAPE, ROOFTOP } from './story.ts';

export const rooms: Room[] = [
  // ───────────────────────── STATION
  {
    id: 'station', name: 'TRIBENI STATION', time: '11:58 PM', width: 36, mood: 'night', ambience: 'rain', floor: 'concrete', rain: true,
    right: { to: 'street', x: 1.2 },
    props: [
      { t: 'tracks' }, { t: 'train', x: 14, id: 'train' }, { t: 'booth', x: 3.5, text: 'TICKETS' },
      { t: 'fence', x: 0, x1: 1 }, ...lamps([8, 20, 30], [20]), { t: 'clock', x: 11, id: 'clock' },
      { t: 'bench', x: 17 }, { t: 'figure', x: 18.3, id: 'benchFigure' },
      { t: 'boardSign', x: 25, text: 'ত্রিবেণী  TRIBENI' }, { t: 'sign', x: 33, y: 1.6, z: -1.2, w: 1.6, h: 0.6, text: 'EXIT →', color: '#e8d27a' },
    ],
    things: [
      { kind: 'note', x: 9.5, id: 'missing', paper: true, label: 'Read the poster on the lamp post', lines: ['A wet poster, half peeled off: MISSING · SWAPNANIL ADHIKARY. The photo has been torn out.', 'The phone number at the bottom has run in the rain. Someone has written under it in pen: "ask at the tea stall".'] },
      { kind: 'door', x: 3.5, label: 'Enter the ticket booth', to: 'ticket', tx: 2 },
      { kind: 'note', x: 17, label: 'Look at the bench', lines: ['Someone left a newspaper on the bench, folded to page four.', 'LOCAL ENGINEER MISSING. Two short paragraphs. His mother says he "never switches his phone off".'] },
      { kind: 'note', x: 25, label: 'Read the station board', lines: ['TRIBENI · Bandel–Katwa line.', 'A paper sign is taped over it: COUNTER CLOSED. ENQUIRIES AT THE BOOTH.'] },
    ],
    triggers: [{ x: 2, id: 'trainLeaves' }, { x: 9, id: 'clockSpin' }, { x: 13.5, id: 'benchFigure' }],
  },
  {
    id: 'ticket', name: 'TICKET BOOTH', time: '11:59 PM', width: 9, mood: 'indoor', ambience: 'hum', floor: 'tile', wall: 'plaster',
    props: [{ t: 'door', x: 2 }, { t: 'counter', x: 5.5, w: 3 }, { t: 'poster', x: 7.6, y: 1.8, text: 'LAST TRAIN 23:58\nNEXT TRAIN  --:--' }, { t: 'poster', x: 4, y: 2.1, text: 'LOST &\nFOUND' }, ...bulbs([5], [5])],
    things: [
      { kind: 'note', x: 3.2, id: 'lostfound', paper: true, label: 'Read the lost & found log', lines: ["LOST & FOUND register, in the clerk's handwriting:", 'Umbrella, black. One chappal, left foot. Steel tiffin box, still full. Laptop charger, 65W.', 'The charger has a name next to it: ADHIKARY. Nobody has come for it.'] },
      { kind: 'door', x: 2, label: 'Back to the platform', to: 'station', tx: 3.5 },
      { kind: 'item', x: 5.5, id: 'brief', label: 'Open the folder on the counter', lines: [
        'A brown case folder on the counter, with your name on it. More or less.',
        'SUBJECT: Swapnanil Adhikary. Software engineer. Missing two weeks.',
        'CLIENT: smudged. The handwriting looks a lot like yours.',
        'NOTES: Talk to people. Follow what he built.',
        'Every clue you find goes into the CASE FILE. Open it anytime (MENU / Tab).',
      ] },
      { kind: 'note', x: 6.6, label: 'Answer the phone', id: 'phonecall', lines: PHONE },
      { kind: 'note', x: 7.61, label: 'Read the timetable', lines: ['LAST TRAIN 23:58. NEXT TRAIN: --:--', "Someone has scratched under it with a key: 'tunnel, then all the way down'."] },
    ],
    triggers: [{ x: 0, id: 'phoneRing', requires: 'flashlight' }],
  },
  // ───────────────────────── MAIN STREET (hub)
  {
    id: 'street', name: 'G.T. ROAD', time: '12:14 AM', width: 72, mood: 'night', ambience: 'rain', floor: 'asphalt', rain: true,
    left: { to: 'station', x: 34.8 },
    right: { to: 'tunnel', x: 1.2, requires: 'flashlight', locked: ['The tunnel is pitch black.', 'Your flashlight died on the train, and you are not walking in there blind.', '(The cyber café is open all night. They might have batteries.)'] },
    props: [
      { t: 'facade', x: 0.5, w: 5, h: 4, text: 'MOMO', color: '#6a3b2e' }, { t: 'stall', x: 7.5 }, { t: 'flags', x: 2, x1: 15, y: 4.2 },
      { t: 'facade', x: 17, w: 8, h: 4.5, color: '#2e3d4f', id: 'cafe' }, { t: 'neon', x: 21, y: 3.6, text: 'CYBER CAFÉ 24h', color: '#3fe0ff' }, { t: 'door', x: 21 },
      { t: 'facade', x: 27, w: 10, h: 8, color: '#4b4136', text: 'OLD OFFICES · EST. 1998' }, { t: 'door', x: 29.5 },
      { t: 'flags', x: 36, x1: 52, y: 4.4 },
      { t: 'gate', x: 42, text: 'IEM COLLEGE' }, { t: 'postbox', x: 48 },
      { t: 'facade', x: 50, w: 4, h: 3.6, text: 'PHOTO', color: '#3c4a3a' },
      { t: 'tgate', x: 56, text: 'RADIO TRIBENI ↑' }, { t: 'mast', x: 60, z: -28 },
      { t: 'facade', x: 59, w: 5, h: 3.8, text: 'TAILOR', color: '#4a3a4f' }, { t: 'tunnelMouth', x: 68 },
      { t: 'lift', x: 65.5 },
      ...lamps([4, 14, 24, 37, 46, 55, 63], [37]),
    ],
    things: [
      { kind: 'note', x: 61.5, id: 'chalk', paper: true, label: 'Look at the chalk drawing', lines: ["A kid's chalk drawing on the wall: a boy in a hoodie, and a lamp with a smiley face.", 'Underneath, in big wobbly letters: SWAPNANIL DADA MADE THE LAMP TALK.'] },
      { kind: 'note', x: 18.5, id: 'radio98', paper: true, label: 'Read the flyer', lines: ['An old flyer: RADIO TRIBENI 98.4 FM. Request show, Sundays 7 to 9 PM.', 'Someone has circled the station number and written next to it: "he fixed our transmitter for free".'] },
      { kind: 'npc', x: 8.8, npc: 'chai', label: 'Talk to the chai seller' },
      { kind: 'door', x: 5.2, label: 'Take the lane down to the ghat', to: 'ghat', tx: 2, requires: 'lore:tuition', hidden: true },
      { kind: 'door', x: 21, label: 'Enter the Cyber Café', to: 'cafe', tx: 1.5 },
      { kind: 'door', x: 29.5, label: 'Enter the Old Offices', to: 'lobby', tx: 1.5 },
      { kind: 'door', x: 42, label: 'Open the college gate', to: 'hall', tx: 1.5, requires: 'collegeKey', locked: ['The college gate is locked with a heavy brass padlock.', 'The watchman at the Old Offices keeps the keys.'] },
      { kind: 'note', x: 48, label: 'Check the post box', lines: ['A letter is stuck in the slot, addressed to "whoever comes looking for me":', 'adhikaryswapnanil@gmail.com · github.com/SwapnanilAdhikary', '(Copied into the Case File.)'] },
      { kind: 'door', x: 56, label: 'Try the tower gate', to: 'towerBase', tx: 1.5, requires: 'fuse', locked: ['A fenced path up to the radio tower.', 'The gate panel blinks: NO POWER · INSERT FUSE.', 'There should be a spare fuse somewhere down the tunnel.'] },
      { kind: 'door', x: 65.5, label: 'Service lift', to: 'silicon', tx: 18, requires: 'fuse', locked: ['A rusted service lift. The call button does nothing.', 'From the shaft, a long way down, you can hear a fan running.'] },
    ],
    triggers: [{ x: 26, id: 'lightsOut' }, { x: 50, id: 'stalkerGlimpse', requires: 'flashlight' }],
  },
  // ───────────────────────── CYBER CAFÉ (AI projects)
  {
    id: 'cafe', name: 'CYBER CAFÉ', time: '12:31 AM', width: 25, mood: 'indoor', ambience: 'hum', floor: 'tile', wall: 'plaster',
    props: [
      { t: 'door', x: 1.5 }, { t: 'poster', x: 3, y: 2, text: '₹20/HR\nNO GAMES\nAFTER 2AM' },
      { t: 'deskLamp', x: 4 }, { t: 'phone', x: 6.5, n: 1 },
      { t: 'crt', x: 9, text: 'BEFORE  AFTER\n 0.61 → 0.93\n 0.55 → 0.90', id: 'dmtune' },
      { t: 'crt', x: 11.5, text: '618 RUNS\nBRIER vs CE\n -0.071 *', id: 'shortcut' },
      { t: 'crt', x: 14, text: 'GMAIL ─┐\nWA ──AGENT\nDISCORD ┘', id: 'hivemind' },
      { t: 'crt', x: 16.5, text: 'PATIENT\nDOCTOR\nASHA ▸ MAP', id: 'medassist' },
      { t: 'crt', x: 19, text: '$ room task\n> running...\n> handoff ✓', id: 'commsgate' },
      { t: 'arcade', x: 21.5 }, { t: 'counter', x: 23.6, w: 1.6 },
      ...bulbs([6, 14, 22], [14]),
    ],
    things: [
      { kind: 'note', x: 2.6, id: 'ledger', paper: true, label: "Read the owner's ledger", lines: ['The café ledger. Same name every night, 2 AM to 5 AM.', 'Payment column: "will pay Friday". "Friday". "next Friday, promise".', 'Then, in the owner\'s handwriting: "paid in full. also fixed the printer."'] },
      { kind: 'door', x: 1.5, label: 'Back to the street', to: 'street', tx: 21 },
      { kind: 'evidence', x: 4, id: 'heed', label: 'Examine the desk lamp', lines: ['A desk lamp with a tiny microphone taped to its neck.', 'You clear your throat. The lamp switches on.'] },
      { kind: 'evidence', x: 6.5, id: 'samjha', label: 'Pick up the phone', lines: ['A calm voice on the line is explaining a loan agreement in Bengali, one clause at a time.', 'It stops and asks if you understood before it moves on.'] },
      { kind: 'evidence', x: 9, id: 'dmtune', label: 'Look at the screen', lines: ['Two columns of numbers, BEFORE and AFTER. AFTER is better on every row.'] },
      { kind: 'evidence', x: 11.5, id: 'shortcut', label: 'Look at the screen', lines: ['A scatter plot with 618 dots. The ones the model got wrong while sounding sure are circled in red pen.'] },
      { kind: 'evidence', x: 14, id: 'hivemind', label: 'Look at the screen', lines: ['Gmail, WhatsApp and Discord open side by side, all being answered by the same assistant.'] },
      { kind: 'evidence', x: 16.5, id: 'medassist', label: 'Look at the screen', lines: ['A triage screen with three logins: patient, doctor, ASHA worker. A map full of village health reports.'] },
      { kind: 'evidence', x: 19, id: 'commsgate', label: 'Look at the screen', lines: ['A terminal window titled ROOM. A task is running. Nobody is at the keyboard.'] },
      { kind: 'evidence', x: 21.5, id: 'laya', label: 'Watch the arcade cabinet', lines: ['The arcade machine is playing itself. Three games at once, no mistakes.'] },
      { kind: 'item', x: 23.6, id: 'flashlight', label: "Search the owner's drawer", lines: ['Under the counter: a pack of batteries. Your flashlight comes back on.', 'Every screen in the café flickers to static at the same time.', 'Something is crawling out of them. Point the light at it and press FLASH (F / ⚡). Jump (Space / ⤒) over the low ones.'], wave: ['SegFault', 'FlakyTest'] },
    ],
    triggers: [{ x: 5, id: 'crtStatic' }],
  },
  // ───────────────────────── OLD OFFICES (experience)
  {
    id: 'lobby', name: 'OLD OFFICES · LOBBY', time: '12:48 AM', width: 16, mood: 'indoor', ambience: 'hum', floor: 'tile', wall: 'wood',
    props: [{ t: 'door', x: 1.5 }, { t: 'liftDoor', x: 4 }, { t: 'counter', x: 7, w: 2.4 }, { t: 'poster', x: 10.5, y: 1.9, text: 'DIRECTORY\n1F RAPIPAY · DELHI\n2F FLR SPECTRON · UK\n3F TELLIA · PARIS' }, { t: 'stairs', x: 14.2, dir: 'up' }, { t: 'plant', x: 12.5 }, ...bulbs([4, 11], [11])],
    things: [
      { kind: 'note', x: 12.8, id: 'liftlog', paper: true, label: 'Read the lift logbook', lines: ['LIFT LOG · DO NOT REMOVE', 'Out of order. Out of order. Mechanic called. Mechanic did not come.', 'Last entry, in pencil: "took the stairs. again."'] },
      { kind: 'door', x: 1.5, label: 'Back to the street', to: 'street', tx: 29.5 },
      { kind: 'npc', x: 7.6, npc: 'watchman', label: 'Talk to the watchman' },
      { kind: 'note', x: 10.5, label: 'Read the directory', lines: ['1F RapiPay Agent (Delhi) · 2F FLR Spectron (UK) · 3F Tellia (Paris)', 'Three cities, one staircase. Nobody here seems to think that is strange.'] },
      { kind: 'door', x: 14.2, label: 'Climb the stairs', to: 'office1', tx: 1.6, stairs: true },
    ],
  },
  {
    id: 'office1', name: '1F · RAPIPAY AGENT · DELHI', time: '12:52 AM', width: 14, mood: 'indoor', ambience: 'hum', floor: 'planks', wall: 'plaster',
    props: [{ t: 'stairs', x: 1.6, dir: 'down' }, { t: 'desk', x: 5 }, { t: 'crt', x: 7, text: 'WS CONNECTED\n> {"txn":..}\n> {"txn":..}' }, { t: 'rack', x: 9.5 }, { t: 'stairs', x: 12.4, dir: 'up' }, ...bulbs([6])],
    things: [
      { kind: 'door', x: 1.6, label: 'Go downstairs', to: 'lobby', tx: 14.2, stairs: true },
      { kind: 'record', x: 7, id: 'rapipay', label: 'Read the terminal', lines: ['A terminal streaming transaction messages faster than you can read.', 'RAPIPAY AGENT · DELHI · BACKEND INTERN · MAY – AUG 2024', 'Real-time data over WebSockets, plus some of the UI. A sticky note on the monitor: "stop polling".'] },
      { kind: 'door', x: 12.4, label: 'Climb the stairs', to: 'office2', tx: 1.6, stairs: true },
    ],
  },
  {
    id: 'office2', name: '2F · FLR SPECTRON · UK', time: '12:57 AM', width: 14, mood: 'indoor', ambience: 'hum', floor: 'planks', wall: 'wood',
    props: [{ t: 'stairs', x: 1.6, dir: 'down' }, { t: 'frame', x: 5, y: 1.8, id: 'stage' }, { t: 'sofa', x: 7, id: 'sofa' }, { t: 'frame', x: 9, y: 1.8, id: 'stage' }, { t: 'stairs', x: 12.4, dir: 'up' }, ...bulbs([7], [7])],
    things: [
      { kind: 'note', x: 10.6, id: 'sofa', paper: true, label: 'Read the sticky note', lines: ['A sticky note on the frame: "client wants the sofa grey. again."', 'The sofa is grey. You are fairly sure it was green a second ago.'] },
      { kind: 'door', x: 1.6, label: 'Go downstairs', to: 'office1', tx: 12.4, stairs: true },
      { kind: 'record', x: 7, id: 'flr', label: 'Look at the photos', lines: ['Framed photos of the same empty room, each one furnished differently.', 'FLR SPECTRON · UK (REMOTE) · COMPUTER VISION INTERN · JAN – JUN 2025', 'Automated virtual staging for real estate listings. Multi-checkpoint LoRA training, 20 hours faster.', 'Segmentation good enough to take a chair out of a photo without leaving a hole in the floor.'] },
      { kind: 'door', x: 12.4, label: 'Climb the stairs', to: 'office3', tx: 1.6, stairs: true },
    ],
  },
  {
    id: 'office3', name: '3F · TELLIA · PARIS', time: '7:02 AM (?)', width: 16, mood: 'indoor', ambience: 'hum', floor: 'planks', wall: 'plaster',
    props: [{ t: 'stairs', x: 1.6, dir: 'down' }, { t: 'window', x: 4.5, lit: true }, { t: 'phone', x: 6.4 }, { t: 'phone', x: 7.9 }, { t: 'mapBoard', x: 10.5 }, { t: 'window', x: 13.5, lit: true }, ...bulbs([8])],
    things: [
      { kind: 'door', x: 1.6, label: 'Go downstairs', to: 'office2', tx: 12.4, stairs: true },
      { kind: 'record', x: 7.2, id: 'tellia', label: 'Answer the phones', lines: [
        'Every phone on this floor is ringing. There is daylight in the windows, which makes no sense at one in the morning.',
        "You pick one up. A farmer is talking in a language you don't know, and a second, calmer voice turns it into a table: crop, field, problem, urgency.",
        'TELLIA · PARIS · SOFTWARE ENGINEER · 2025 – PRESENT',
        'LLM pipelines from multilingual voice and text to structured agricultural data. Real-time summaries, dashboards and compliance alerts that work on one bar of signal.',
        'The phones go quiet. There is half a croissant on the desk.',
      ] },
      { kind: 'note', x: 10.5, label: 'Read the field map', lines: ['A map of farms with pins in it. Each pin is a phone call that ended up as a row in a spreadsheet.', 'Nobody typed any of it.'] },
    ],
  },
  // ───────────────────────── IEM COLLEGE (education + hackathons)
  {
    id: 'hall', name: 'IEM COLLEGE · HALLWAY', time: '1:20 AM', width: 26, mood: 'indoor', ambience: 'hum', floor: 'tile', wall: 'plaster',
    props: [{ t: 'door', x: 1.5 }, { t: 'board', x: 6, text: 'INSTITUTE OF ENGG. & MGMT.\nB.TECH · 2022 – 2026\nGPA 7.93' }, { t: 'lockers', x: 10, n: 6, id: 'locker' }, { t: 'desk', x: 15.5 }, { t: 'webcam', x: 15.5 }, { t: 'poster', x: 19.5, y: 1.9, text: 'HACKATHON CLUB\n4 TROPHIES\nAUDITORIUM →' }, { t: 'door', x: 24 }, ...bulbs([5, 13, 21], [13])],
    things: [
      { kind: 'note', x: 21.8, id: 'register', paper: true, label: 'Read the attendance register', lines: ['ATTENDANCE · B.TECH · ADHIKARY, S.', 'Present, present, present. Then absent for a whole week in March.', 'Next to it, in the professor\'s pen: "hackathon. again."'] },
      { kind: 'door', x: 1.5, label: 'Back to the street', to: 'street', tx: 42 },
      { kind: 'record', x: 6, id: 'iem', label: 'Read the chalkboard', lines: ['Chalk, in a careful hand:', 'INSTITUTE OF ENGINEERING & MANAGEMENT · SALT LAKE, KOLKATA', 'B.TECH · EXPECTED JULY 2026 · GPA 7.93', "Smaller, in the corner: 'ask me about allocators.'"] },
      { kind: 'note', x: 11.2, id: 'tuition', silent: true, label: 'Open the locker that banged', lines: ['Locker 14 is not locked. Inside: a DSA notebook. No name on the cover, just a doodle of a glass of tea.', "Inside the back cover, in his handwriting: 'Sunday, ghat, 5 PM. Trees and graphs. Lane next to Haru-da's stall, past the momo shop.'", "Under that, in a different pen: 'and give my notebook back.'"] },
      { kind: 'evidence', x: 15.5, id: 'lookalike', label: 'Look at the webcam', lines: ['A webcam on a classroom desk turns to look at you.', 'The screen says 98% MATCH, and puts his student ID photo next to your face.'] },
      { kind: 'note', x: 19.5, label: 'Read the poster', lines: ['HACKATHON CLUB · FOUR TROPHIES · AUDITORIUM', 'Someone has added in marker: "do NOT touch them after dark." Underneath, another pen: "if you do, bring a torch."'] },
      { kind: 'door', x: 24, label: 'Enter the auditorium', to: 'auditorium', tx: 1.5 },
    ],
    triggers: [{ x: 9, id: 'lockerBang' }],
  },
  {
    id: 'auditorium', name: 'AUDITORIUM', time: '1:33 AM', width: 26, mood: 'dark', ambience: 'hum', floor: 'planks', wall: 'curtain',
    props: [{ t: 'door', x: 1.5 }, { t: 'stage', x: 6, x1: 25 }, { t: 'pedestal', x: 9, id: 'sih' }, { t: 'pedestal', x: 13, id: 'hackbyte' }, { t: 'pedestal', x: 17, id: 'diversion' }, { t: 'pedestal', x: 21, id: 'hackfest' }, { t: 'seats', x: 3, x1: 24 }, ...bulbs([9, 13, 17, 21])],
    things: [
      { kind: 'note', x: 4.2, id: 'programme', paper: true, label: 'Read the programme', lines: ['A photocopied programme: ANNUAL TECH FEST · PRIZE DISTRIBUTION.', 'Most of the names are smudged. His is on it four times.'] },
      { kind: 'door', x: 1.5, label: 'Back to the hallway', to: 'hall', tx: 24 },
      { kind: 'trophy', x: 9, id: 'sih', label: 'Take the SIH 2024 trophy' },
      { kind: 'trophy', x: 13, id: 'hackbyte', label: 'Take the HackByte 2.0 trophy' },
      { kind: 'trophy', x: 17, id: 'diversion', label: 'Take the Diversion 2k25 trophy' },
      { kind: 'trophy', x: 21, id: 'hackfest', label: 'Take the HackFest 2024 trophy' },
    ],
  },
  // ───────────────────────── THE DEEP STACK (systems)
  {
    id: 'tunnel', name: 'THE OLD RAIL TUNNEL', time: '1:50 AM', width: 30, mood: 'dark', ambience: 'cave', floor: 'rock', wall: 'rock',
    left: { to: 'street', x: 70.5 },
    props: [{ t: 'arches', x: 0, x1: 30 }, { t: 'tracks' }, { t: 'graffiti', x: 7, text: 'MIND THE STACK' }, { t: 'shaft', x: 27 }],
    things: [
      { kind: 'note', x: 16.5, id: 'lineman', paper: true, label: "Read the lineman's diary", lines: ["A railway lineman's diary, swollen with damp.", '"Day 9. Rails humming again. Reported it. Nobody came."', '"Day 11. Still humming. Brought earplugs."'] },
      { kind: 'note', x: 7, label: 'Read the graffiti', lines: ['Spray paint: MIND THE STACK, and an arrow pointing down the shaft.', "Smaller, underneath: 'gets more low-level the further you go.'"] },
      { kind: 'door', x: 27, label: 'Climb down the shaft', to: 'python', tx: 1.6, stairs: true },
    ],
    glitches: [{ x: 13, name: 'SegFault' }, { x: 21, name: 'RaceCondition' }],
  },
  {
    id: 'python', name: 'THE DEEP STACK · PYTHON', time: '2:04 AM', width: 22, mood: 'dark', ambience: 'cave', floor: 'rock', wall: 'rock',
    props: [{ t: 'stairs', x: 1.6, dir: 'up' }, { t: 'strata', x: 6, text: 'PYTHON', color: '#e8c547' }, { t: 'cage', x: 11 }, { t: 'stairs', x: 20.4, dir: 'down' }, { t: 'glowstick', x: 5 }, { t: 'glowstick', x: 16 }],
    things: [
      { kind: 'note', x: 6.8, id: 'pyscrawl', paper: true, label: 'Read the scratches', lines: ['Scratched into the rock at knee height, like someone sat here a while:', '"python: quick to write, slow to run."', '"rust: slow to write, quick to run, argues with you the whole time."'] },
      { kind: 'door', x: 1.6, label: 'Climb up', to: 'tunnel', tx: 27, stairs: true },
      { kind: 'evidence', x: 11, id: 'sandbox', label: 'Examine the glass cage', lines: ['A glass cage. Inside, a robot arm is typing code. Nothing it runs can get out of the glass.', 'A label on the glass: ALLOWLIST ONLY · EVERY STEP LOGGED.'] },
      { kind: 'door', x: 20.4, label: 'Go deeper', to: 'rust', tx: 1.6, stairs: true },
    ],
    glitches: [{ x: 16, name: 'NullPointer' }],
  },
  {
    id: 'rust', name: 'THE DEEP STACK · RUST', time: '2:17 AM', width: 30, mood: 'dark', ambience: 'cave', floor: 'rock', wall: 'rust',
    props: [{ t: 'stairs', x: 1.6, dir: 'up' }, { t: 'strata', x: 4, text: 'RUST', color: '#e07a3f' }, { t: 'conveyor', x: 7 }, { t: 'catalog', x: 13 }, { t: 'gpu', x: 19 }, { t: 'tape', x: 24 }, { t: 'stairs', x: 28.4, dir: 'down' }, { t: 'glowstick', x: 10 }, { t: 'glowstick', x: 22 }],
    things: [
      { kind: 'note', x: 16.2, id: 'grave', paper: true, label: 'Read the little grave', lines: ['A little stone, carved by hand: HERE LIES A MEMORY LEAK.', '"Could not be freed. Dropped, eventually."'] },
      { kind: 'door', x: 1.6, label: 'Climb up', to: 'python', tx: 20.4, stairs: true },
      { kind: 'evidence', x: 7, id: 'backyard', label: 'Watch the conveyor', lines: ['Crates on a conveyor. One falls off, waits a second, gets put back. Falls again, waits longer.', 'Exponential backoff.'] },
      { kind: 'evidence', x: 13, id: 'soma', label: 'Open the card catalog', lines: ['A card catalog. You think "the function that retries jobs" and a drawer slides open by itself.'] },
      { kind: 'evidence', x: 19, id: 'tensor', label: 'Examine the glowing block', lines: ['A block of glass full of glowing numbers, all multiplying at once.'] },
      { kind: 'evidence', x: 24, id: 'memparser', label: 'Examine the tape reader', lines: ['A paper tape reader. It reads the whole log without making a single copy.'] },
      { kind: 'door', x: 28.4, label: 'Go deeper', to: 'go', tx: 1.6, stairs: true },
    ],
    glitches: [{ x: 10, name: 'MemoryLeak' }, { x: 21.5, name: 'FlakyTest' }],
  },
  {
    id: 'go', name: 'THE DEEP STACK · GO', time: '2:29 AM', width: 18, mood: 'dark', ambience: 'cave', floor: 'rock', wall: 'rock',
    props: [{ t: 'stairs', x: 1.6, dir: 'up' }, { t: 'strata', x: 4.5, text: 'GO', color: '#5fd0e0' }, { t: 'servers', x: 9 }, { t: 'stairs', x: 16.4, dir: 'down' }, { t: 'glowstick', x: 12.5 }],
    things: [
      { kind: 'note', x: 6.8, id: 'vote', paper: true, label: 'Read the ballot box', lines: ['A ballot box. Every slip says the same thing: TERM 7.', '"Three servers voted. The quiet one won. The other two have been sulking since."'] },
      { kind: 'door', x: 1.6, label: 'Climb up', to: 'rust', tx: 28.4, stairs: true },
      { kind: 'evidence', x: 9, id: 'raft', label: 'Examine the three servers', lines: ['Three old servers. One has a light that says LEADER.', 'You pull its plug. A second later, another one takes over.'] },
      { kind: 'door', x: 16.4, label: 'Go deeper', to: 'c', tx: 1.6, stairs: true },
    ],
    glitches: [{ x: 13.5, name: 'Deadlock' }, { x: 5.5, name: 'OffByOne' }],
  },
  {
    id: 'c', name: 'THE DEEP STACK · C', time: '2:41 AM', width: 20, mood: 'dark', ambience: 'cave', floor: 'rock', wall: 'rock',
    props: [{ t: 'stairs', x: 1.6, dir: 'up' }, { t: 'strata', x: 5, text: 'C', color: '#8fa8ff' }, { t: 'desk', x: 10 }, { t: 'crt', x: 10, text: '▓▒░ RAINBOW\nSigilFS  30+\nhaiku$ _', id: 'os' }, { t: 'stairs', x: 18.4, dir: 'down' }, { t: 'glowstick', x: 14 }],
    things: [
      { kind: 'door', x: 1.6, label: 'Climb up', to: 'go', tx: 16.4, stairs: true },
      { kind: 'evidence', x: 10, id: 'x86os', label: 'Look at the CRT', lines: ['A CRT running a homemade desktop at 1080p. Rainbow cursor, windows you can drag, thirty-odd apps.', 'You try the shell. It only takes haiku.'] },
      { kind: 'door', x: 18.4, label: 'Go deeper', to: 'asm', tx: 1.6, stairs: true },
    ],
    glitches: [{ x: 15, name: 'UndefinedBehavior' }],
    triggers: [{ x: 4, id: 'footsteps' }],
  },
  {
    id: 'asm', name: 'THE DEEP STACK · ASM', time: '2:53 AM', width: 16, mood: 'dark', ambience: 'cave', floor: 'rock', wall: 'rock',
    props: [{ t: 'stairs', x: 1.6, dir: 'up' }, { t: 'strata', x: 7, text: '0x7C00', color: '#9cff9c' }, { t: 'figure', x: 9.6, id: 'silhouette' }, { t: 'stairs', x: 14.4, dir: 'down' }],
    things: [
      { kind: 'door', x: 1.6, label: 'Climb up', to: 'c', tx: 18.4, stairs: true },
      { kind: 'note', x: 7, label: 'Read the wall', lines: ['Painted on the rock: 0x7C00. Under it, a long row of tally marks.', 'You count them. 510, and then two that are not tallies: 55 AA.'] },
      { kind: 'door', x: 14.4, label: 'Go to the bottom', to: 'silicon', tx: 1.6, stairs: true },
    ],
    triggers: [{ x: 5, id: 'silhouette' }],
  },
  {
    id: 'silicon', name: 'THE DEEP STACK · SILICON', time: '3:06 AM', width: 20, mood: 'dark', ambience: 'cave', floor: 'metal', wall: 'die',
    props: [{ t: 'stairs', x: 1.6, dir: 'up' }, { t: 'strata', x: 4, text: 'SILICON', color: '#c8a2ff' }, { t: 'chip', x: 8 }, { t: 'fusebox', x: 13 }, { t: 'liftDoor', x: 18 }],
    things: [
      { kind: 'note', x: 4.9, id: 'diary', paper: true, label: 'Read the diary page', lines: ['A page torn out of a notebook, his handwriting:', '"Night 1: inference engine runs. Slowly. Night 2: a bit less slowly. Night 3: forgot to eat."', '"Note to self: eat."'] },
      { kind: 'door', x: 1.6, label: 'Climb up', to: 'asm', tx: 14.4, stairs: true },
      { kind: 'evidence', x: 8, id: 'inference', label: 'Touch the silicon', lines: ['A silicon die the size of a door, warm to the touch.', 'Text is scrolling across it one token at a time, faster than you can read.'] },
      { kind: 'item', x: 13, id: 'fuse', label: 'Take the fuse', lines: ['A heavy fuse, still humming. Stamped: RADIO TRIBENI.', 'The moment you pull it out, everything down here wakes up.'], wave: ['MergeConflict', 'Heisenbug', 'Broadcaster'] },
      { kind: 'door', x: 18, label: 'Take the service lift up', to: 'street', tx: 65.5, requires: 'fuse', locked: ['A service lift. No power.'] },
    ],
  },
  // ───────────────────────── RADIO TOWER → DAWN
  {
    id: 'towerBase', name: 'RADIO TRIBENI · GATE', time: '3:30 AM', width: 14, mood: 'night', ambience: 'wind', floor: 'dirt', rain: true,
    props: [{ t: 'tgate', x: 1.5, text: 'RADIO TRIBENI' }, { t: 'generator', x: 6 }, { t: 'mast', x: 11, z: -3 }, { t: 'ladder', x: 12 }, ...lamps([4], [4])],
    things: [
      { kind: 'note', x: 9.0, id: 'radiolog', paper: true, label: 'Read the radio log', lines: ['RADIO TRIBENI · OPERATOR LOG', '02:00 · Strong signal from Paris on our frequency. Sounds like the Adhikary boy.', '02:01 · Checked upstairs. Nobody there. Going home.'] },
      { kind: 'door', x: 1.5, label: 'Back to the street', to: 'street', tx: 56 },
      { kind: 'note', x: 6, label: 'Check the generator', lines: ['The fuse clicks into place. The generator coughs twice, then starts.', 'Up at the top of the mast, a red light starts blinking.'] },
      { kind: 'door', x: 12, label: 'Climb the mast ladder', to: 'towerTop', tx: 1.6, stairs: true },
    ],
  },
  {
    id: 'towerTop', name: 'RADIO TRIBENI · BROADCAST DECK', time: '4:44 AM', width: 16, mood: 'night', ambience: 'wind', floor: 'metal', rain: true,
    props: [{ t: 'railing', x: 0, x1: 16 }, { t: 'ladder', x: 1.6 }, { t: 'console', x: 7 }, { t: 'fogDoor', x: 14, id: 'fogDoor' }, ...lamps([10], [10])],
    things: [
      { kind: 'door', x: 1.6, label: 'Climb down', to: 'towerBase', tx: 12, stairs: true },
      { kind: 'record', x: 7, id: 'skills', label: 'Play the tape', lines: TAPE },
      { kind: 'door', x: 14, label: 'Open the door in the fog', to: 'rooftop', tx: 2, requires: 'skills', locked: ['Nothing out there but fog. The console behind you is still warm. Maybe start there.'] },
    ],
  },
  {
    id: 'rooftop', name: 'PARIS · A ROOFTOP', time: '6:02 AM', width: 24, mood: 'dawn', ambience: 'dawn', floor: 'zinc', flashlight: false,
    props: [{ t: 'roofs' }, { t: 'door', x: 2 }, { t: 'chimney', x: 6 }, { t: 'chimney', x: 11 }, { t: 'chimney', x: 21 }, { t: 'laptop', x: 17.8 }],
    things: [
      { kind: 'note', x: 8.5, id: 'postcard', paper: true, label: 'Read the postcard', lines: ['A postcard tucked under a chimney pot. On the front, Tribeni ghat at sunrise.', 'On the back: "Ma, it\'s nice here. I\'m eating properly. Don\'t worry."', 'Addressed and stamped. Never posted.'] },
      { kind: 'door', x: 2, label: 'Go back through the door', to: 'towerTop', tx: 14 },
      { kind: 'ending', x: 17, npc: 'swapnanil', label: 'Talk to him', lines: ROOFTOP },
    ],
  },
  // ───────────────────────── SECRET: the ghat (only after reading the Mystery Girl's notebook in the college lockers)
  {
    id: 'ghat', name: 'TRIBENI GHAT', time: '2:40 AM', width: 16, mood: 'night', ambience: 'rain', floor: 'concrete', rain: true,
    props: [{ t: 'stairs', x: 2, dir: 'up' }, ...lamps([5.5, 11.6]), { t: 'bench', x: 11.25 }],
    things: [
      { kind: 'door', x: 2, label: 'Back up the lane', to: 'street', tx: 5.2, stairs: true },
      { kind: 'note', x: 7.5, label: 'Look at the steps',   // no id: not lore, so the Notes tab never hints this room exists
        lines: ['Old stone steps going down into the river. The water is high and very quiet.', "On one step, in faded chalk: a little binary tree. Every node is a price from Haru-da's menu."] },
      { kind: 'npc', x: 10.5, npc: 'mystery-girl', label: 'Sit down next to her' },
    ],
  },
];

export const roomById: Record<string, Room> = Object.fromEntries(rooms.map((r) => [r.id, r]));
