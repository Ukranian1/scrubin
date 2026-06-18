import { useState, useEffect, useRef, useCallback } from "react";
import * as Tone from "tone";

/* ─────────────────────────────────────────────
   CONSTANTS
───────────────────────────────────────────── */
const SUBJECTS = [
  { id: "nclex",    name: "NCLEX Practice",  icon: "📋", blurb: "Question grind"      },
  { id: "pharm",    name: "Pharmacology",    icon: "💊", blurb: "Meds & dosages"       },
  { id: "anatomy",  name: "Anatomy",         icon: "🫀", blurb: "Systems & structures" },
  { id: "clinical", name: "Clinical Prep",   icon: "🩺", blurb: "Care plans & skills"  },
];

const DURATIONS = [15, 25, 50, 90];

const TIER1 = [
  "You just got started though.",
  "Your NCLEX isn't going to study itself.",
  "Phone down. Notes up.",
];
const TIER2 = [
  "We are really doing this again?",
  "Doom scrolling is not going to help you remember drug dosages.",
  "Your future patients are counting on the version of you that stayed focused.",
];
const QUOTES = [
  "One more chapter closer to your first patient.",
  "Nurses aren't made overnight. You are doing it.",
  "That focus? That's future-RN behavior.",
  "Clinical judgment is built one session at a time.",
  "Somewhere out there is a patient who will be glad you studied today.",
  "Med-surg can't scare someone who studies like this.",
];
const QUIT_LINES = [
  "Session ended early. The notes will be waiting.",
  "Shift cut short. Come back when you're ready.",
];

const TRACKS = [
  { id: "lofi",    name: "Lo-fi Keys",    icon: "🎹", bpm: 75, vibe: "Warm & mellow"   },
  { id: "ambient", name: "Ambient Drift", icon: "🌊", bpm: 55, vibe: "Spacious & calm" },
  { id: "night",   name: "Night Shift",   icon: "🌙", bpm: 65, vibe: "Dark & focused"  },
  { id: "flow",    name: "Study Flow",    icon: "✨", bpm: 88, vibe: "Light & moving"  },
];

const RANKS = [
  { name: "Pre-Nursing",       xp: 0    },
  { name: "Term 1 Student",    xp: 60   },
  { name: "Term 2 Student",    xp: 150  },
  { name: "Med-Surg Survivor", xp: 300  },
  { name: "Senior Student",    xp: 500  },
  { name: "NCLEX Ready",       xp: 750  },
  { name: "Graduate Nurse",    xp: 1050 },
  { name: "New Grad RN",       xp: 1400 },
  { name: "Charge Nurse",      xp: 1800 },
  { name: "Legend of the Ward",xp: 2250 },
];

const SCRUBS = [
  { id: "teal",     name: "Classic Teal", cost: 0,   main: "#2E9E94", dark: "#23857C" },
  { id: "coral",    name: "Coral",        cost: 120, main: "#FF7B6B", dark: "#E05A49" },
  { id: "navy",     name: "Navy",         cost: 120, main: "#2456A6", dark: "#1B4080" },
  { id: "lavender", name: "Lavender",     cost: 150, main: "#9B8CCB", dark: "#8273B8" },
  { id: "burgundy", name: "Burgundy",     cost: 150, main: "#A04458", dark: "#823447" },
  { id: "night",    name: "Night Shift",  cost: 200, main: "#3A464C", dark: "#283237" },
];

const ITEMS = [
  { id: "glasses", name: "Study Glasses",   cost: 80,  icon: "👓", blurb: "Instant smart aura"          },
  { id: "plant",   name: "Desk Succulent",  cost: 100, icon: "🪴", blurb: "Low maintenance roommate"     },
  { id: "steth",   name: "Stethoscope",     cost: 140, icon: "🩺", blurb: "Wear it like you earned it"   },
  { id: "cap",     name: "Scrub Cap",       cost: 160, icon: "⚕️", blurb: "OR-core fashion"              },
  { id: "phones",  name: "Headphones",      cost: 180, icon: "🎧", blurb: "Lo-fi and lab values"         },
  { id: "cat",     name: "Desk Cat",        cost: 250, icon: "🐈", blurb: "Emotional support coworker"   },
];

/* ─────────────────────────────────────────────
   HELPERS
───────────────────────────────────────────── */
const pad   = n => String(n).padStart(2, "0");
const pick  = arr => arr[Math.floor(Math.random() * arr.length)];
const scrubById = id => SCRUBS.find(s => s.id === id) || SCRUBS[0];
const rankIdx = xp => { let i = 0; RANKS.forEach((r, j) => { if (xp >= r.xp) i = j; }); return i; };

const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const monKey = (d = new Date()) => { const c=new Date(d); c.setDate(c.getDate()-((c.getDay()+6)%7)); return dayKey(c); };
const todayMon0 = () => (new Date().getDay()+6)%7;
const yesterKey = () => { const d=new Date(); d.setDate(d.getDate()-1); return dayKey(d); };
const fmtMs = ms => { const s=Math.max(0,Math.ceil(ms/1000)),h=Math.floor(s/3600),m=Math.floor((s%3600)/60),sc=s%60; return h?`${h}:${pad(m)}:${pad(sc)}`:`${m}:${pad(sc)}`; };
const dbFromLevel = lv => (lv/100)*38-38;

/* hospital build economy: 25 min = 1 room, 8 rooms = 1 unit/floor, 5 units = 1 wing */
const MIN_PER_ROOM = 25;
const ROOMS_PER_UNIT = 8;
const UNITS_PER_WING = 5;
const HOSP_MILESTONES = [
  { rooms: 1,  label: "Lobby opened",        icon: "🚪" },
  { rooms: 8,  label: "First unit complete",  icon: "🏥" },
  { rooms: 16, label: "ER bay built",         icon: "🚑" },
  { rooms: 24, label: "ICU online",           icon: "💗" },
  { rooms: 40, label: "First wing finished",  icon: "🏢" },
  { rooms: 56, label: "Helipad added",        icon: "🚁" },
  { rooms: 80, label: "Second wing finished", icon: "🌆" },
];
function buildStats(totalMins) {
  const rooms = Math.floor(totalMins / MIN_PER_ROOM);
  const units = Math.floor(rooms / ROOMS_PER_UNIT);
  const wings = Math.floor(units / UNITS_PER_WING);
  const roomsIntoUnit = rooms % ROOMS_PER_UNIT;
  const minsIntoRoom = totalMins % MIN_PER_ROOM;
  return { rooms, units, wings, roomsIntoUnit, minsIntoRoom };
}

const DEFAULT = {
  streak:0, bestStreak:0, lastDay:null,
  weekKey:null, weekMins:0, weekDays:[0,0,0,0,0,0,0], weekGoal:300,
  totalSessions:0, perfectSessions:0, totalMins:0,
  coins:0, xp:0,
  ownedScrubs:["teal"], scrub:"teal",
  ownedItems:[], equipped:[],
};

const SK = "scrubin-v2";

/* Persist to window.storage inside the Claude sandbox, else fall back to
   localStorage so coins/XP/streaks/hospital survive a refresh on real deployments. */
function hydrate(raw) {
  const parsed = raw ? JSON.parse(raw) : {};
  const d = { ...DEFAULT, ...parsed };
  // Coerce legacy weekDays (booleans from older builds) into per-day minutes.
  const src = Array.isArray(d.weekDays) ? d.weekDays : [];
  d.weekDays = Array.from({ length: 7 }, (_, i) => {
    const v = src[i];
    return typeof v === "number" ? v : v ? MIN_PER_ROOM : 0;
  });
  return d;
}
async function load() {
  try {
    if (window.storage?.get) { const r = await window.storage.get(SK); return hydrate(r?.value); }
    return hydrate(typeof localStorage !== "undefined" ? localStorage.getItem(SK) : null);
  } catch { return { ...DEFAULT }; }
}
async function save(d) {
  try {
    const s = JSON.stringify(d);
    if (window.storage?.set) { await window.storage.set(SK, s); return; }
    if (typeof localStorage !== "undefined") localStorage.setItem(SK, s);
  } catch(e) { console.error(e); }
}
function normWeek(d) { const wk=monKey(); return d.weekKey!==wk ? {...d,weekKey:wk,weekMins:0,weekDays:[0,0,0,0,0,0,0]} : d; }

/* ─────────────────────────────────────────────
   MUSIC BUILDERS
───────────────────────────────────────────── */
async function buildLofi(dest) {
  const rev = new Tone.Reverb({ decay: 3.5, wet: 0.42 });
  await rev.ready;
  rev.connect(dest);
  const dly = new Tone.FeedbackDelay("8n.", 0.18).connect(rev);
  const syn = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: "triangle" },
    envelope: { attack: 0.1, decay: 0.7, sustain: 0.35, release: 2.2 },
    volume: -3,
  }).connect(dly);
  const notes = ["C4","E4","G4","B4","G4","E4","A3","C4","E4","G4","E4","C4","F3","A3","C4","E4","C4","A3","G3","B3","D4","F4","D4","B3"];
  let i = 0;
  const ev = Tone.Transport.scheduleRepeat(t => { syn.triggerAttackRelease(notes[i],"4n",t); i=(i+1)%notes.length; }, "4n");
  return { evIds:[ev], nodes:[syn,dly,rev] };
}

async function buildAmbient(dest) {
  const rev = new Tone.Reverb({ decay: 7, wet: 0.68 });
  await rev.ready;
  rev.connect(dest);
  const pad = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: "sine" },
    envelope: { attack: 1.8, decay: 0.1, sustain: 0.9, release: 4.5 },
    volume: -6,
  }).connect(rev);
  const hi = new Tone.Synth({
    oscillator: { type: "sine" },
    envelope: { attack: 2.4, decay: 0, sustain: 1, release: 5 },
    volume: -14,
  }).connect(rev);
  const chords = [
    { p:["A3","E4","A4"], h:"E5" },
    { p:["F3","C4","F4"], h:"C5" },
    { p:["C3","G3","C4"], h:"G4" },
    { p:["G3","D4","G4"], h:"D5" },
  ];
  let ci = 0;
  const ev = Tone.Transport.scheduleRepeat(t => { const c=chords[ci%chords.length]; pad.triggerAttackRelease(c.p,"1n",t); hi.triggerAttackRelease(c.h,"1n",t); ci++; }, "1n");
  return { evIds:[ev], nodes:[pad,hi,rev] };
}

async function buildNight(dest) {
  const rev = new Tone.Reverb({ decay: 4.5, wet: 0.52 });
  await rev.ready;
  rev.connect(dest);
  const trem = new Tone.Tremolo({ frequency: 2.8, depth: 0.25 }).start().connect(rev);
  const syn = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: "triangle" },
    envelope: { attack: 0.18, decay: 0.9, sustain: 0.4, release: 2.8 },
    volume: -4,
  }).connect(trem);
  const notes = ["A3","C4","E4","A4","G4","E4","D3","F3","A3","D4","C4","A3","G3","B3","D4","G4","D4","B3","A3","E4","A4","C5","A4","E4"];
  let i = 0;
  const ev = Tone.Transport.scheduleRepeat(t => { syn.triggerAttackRelease(notes[i],"4n",t); i=(i+1)%notes.length; }, "4n");
  return { evIds:[ev], nodes:[syn,trem,rev] };
}

async function buildFlow(dest) {
  const rev = new Tone.Reverb({ decay: 2.2, wet: 0.3 });
  await rev.ready;
  rev.connect(dest);
  const png = new Tone.PingPongDelay({ delayTime:"8n", feedback:0.12, wet:0.15 }).connect(rev);
  const mel = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: "triangle8" },
    envelope: { attack: 0.06, decay: 0.4, sustain: 0.28, release: 1.4 },
    volume: -5,
  }).connect(png);
  const bas = new Tone.Synth({
    oscillator: { type: "triangle" },
    envelope: { attack: 0.05, decay: 0.35, sustain: 0.2, release: 0.9 },
    volume: -10,
  }).connect(rev);
  const melody = ["C4","E4","G4","A4","G4","E4","F3","A3","C4","F4","E4","C4","A3","C4","E4","A4","G4","E4","G3","B3","D4","G4","F4","D4"];
  const bass   = ["C3","C3","F3","F3","A3","A3","G3","G3"];
  let mi=0, bi=0;
  const mev = Tone.Transport.scheduleRepeat(t => { mel.triggerAttackRelease(melody[mi],"8n",t); mi=(mi+1)%melody.length; }, "4n");
  const bev = Tone.Transport.scheduleRepeat(t => { bas.triggerAttackRelease(bass[bi],"4n",t); bi=(bi+1)%bass.length; }, "2n");
  return { evIds:[mev,bev], nodes:[mel,bas,png,rev] };
}

async function launchTrack(id, level) {
  const volNode = new Tone.Volume(dbFromLevel(level)).toDestination();
  const bpm = TRACKS.find(t=>t.id===id)?.bpm || 75;
  Tone.Transport.bpm.value = bpm;
  let result;
  if (id==="ambient") result = await buildAmbient(volNode);
  else if (id==="night") result = await buildNight(volNode);
  else if (id==="flow")  result = await buildFlow(volNode);
  else                   result = await buildLofi(volNode);
  if (Tone.Transport.state !== "started") Tone.Transport.start();
  return {
    stop: () => { result.evIds.forEach(ev => { try { Tone.Transport.clear(ev); } catch {} }); result.nodes.forEach(n => { try { n.dispose(); } catch {} }); try { volNode.dispose(); } catch {} },
    setVol: lv => { volNode.volume.value = dbFromLevel(lv); },
  };
}

/* ─────────────────────────────────────────────
   SMALL COMPONENTS
───────────────────────────────────────────── */
function Coin({ size=16 }) {
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} aria-hidden style={{flexShrink:0}}>
      <circle cx="10" cy="10" r="9" fill="#F5B82E" stroke="#D99A17" strokeWidth="1.6"/>
      <rect x="8.6" y="5" width="2.8" height="10" rx="1.2" fill="#FFF4D6"/>
      <rect x="5" y="8.6" width="10" height="2.8" rx="1.2" fill="#FFF4D6"/>
    </svg>
  );
}

function EqBars({ mini }) {
  return (
    <span className={mini ? "eq mini" : "eq"} aria-hidden>
      <span className="eq-b"/><span className="eq-b"/><span className="eq-b"/>
    </span>
  );
}

function SubjectProp({ id }) {
  if (id==="pharm") return <g>
    <rect x="66" y="146" width="18" height="24" rx="3" fill="#FAFAF7" stroke="#D8D3C8"/>
    <rect x="64" y="141" width="22" height="7"  rx="2" fill="#FF7B6B"/>
    <rect x="69" y="153" width="12" height="9"  rx="1.5" fill="#BFE3DC"/>
    <rect x="92" y="156" width="26" height="14" rx="2" fill="#2456A6"/>
    <rect x="92" y="156" width="26" height="4"  rx="2" fill="#16384A"/>
  </g>;
  if (id==="anatomy") return <g>
    <rect x="64" y="152" width="30" height="20" rx="2" fill="#FFE08A" transform="rotate(-6 79 162)"/>
    <rect x="70" y="150" width="30" height="20" rx="2" fill="#FAFAF7" stroke="#E2DCCB" transform="rotate(3 85 160)"/>
    <path d="M84 157c-2.2-2.6-6.6-1-6.6 2c0 2.4 3.6 4.6 6.6 6.6c3-2 6.6-4.2 6.6-6.6c0-3-4.4-4.6-6.6-2z" fill="#FF7B6B"/>
  </g>;
  if (id==="clinical") return <g>
    <rect x="64" y="148" width="24" height="22" rx="2.5" fill="#D9A86C"/>
    <rect x="67" y="151" width="18" height="16" rx="1.5" fill="#FAFAF7"/>
    <rect x="71" y="145" width="10" height="6"  rx="2" fill="#7A8B99"/>
    <path d="M98 168q4-14 14-10q9 4 4 12" fill="none" stroke="#16384A" strokeWidth="2.6" strokeLinecap="round"/>
    <circle cx="117" cy="169" r="4" fill="#2E9E94"/>
  </g>;
  return <g>
    <rect x="62" y="162" width="34" height="9" rx="2" fill="#2456A6"/>
    <rect x="66" y="153" width="30" height="9" rx="2" fill="#FF7B6B"/>
    <rect x="70" y="147" width="24" height="6" rx="2" fill="#2E9E94"/>
    <rect x="76" y="164" width="6"  height="5" rx="1" fill="#FAFAF7" opacity=".85"/>
  </g>;
}

function NurseScene({ expr="focused", progress=0, subjectId="nclex", celebrate=false, scrubId="teal", equipped=[] }) {
  const sc    = scrubById(scrubId);
  const has   = id => equipped.includes(id);
  const notes = Math.min(5, Math.floor(progress*5.0001));
  const coffee= Math.max(0,1-progress);
  const sc5   = ["#FFE08A","#B5EAD7","#FFB3AB","#A8D8EA","#F3C6E2"];
  const happy   = expr==="happy"   || celebrate;
  const crossed = expr==="annoyed";
  const def     = expr==="defeated";
  const tired   = expr==="tired";

  return (
    <div className="scene-wrap">
      {celebrate && <div className="confetti-layer" aria-hidden>
        {Array.from({length:16}).map((_,i)=>(
          <span key={i} className="conf" style={{left:`${6+i*6}%`,background:sc5[i%5],animationDelay:`${(i%8)*0.18}s`,animationDuration:`${2.4+(i%4)*0.4}s`}}/>
        ))}
      </div>}
      <svg viewBox="0 0 360 230" className="scene" aria-label="Nursing student studying">
        <rect x="0" y="0" width="360" height="230" fill="#EAF4F1"/>
        <rect x="0" y="196" width="360" height="34" fill="#DCEBE6"/>
        {/* corkboard */}
        <rect x="16" y="16" width="126" height="74" rx="7" fill="#B9854B"/>
        <rect x="22" y="22" width="114" height="62" rx="4" fill="#D9A86C"/>
        {Array.from({length:notes}).map((_,i)=>(
          <g key={i} transform={`rotate(${i%2===0?-5:5} ${36+i*21} ${44+(i%2)*18})`}>
            <rect x={28+i*21} y={32+(i%2)*18} width="19" height="19" rx="1.5" fill={sc5[i]} className="pop-in"/>
          </g>
        ))}
        {/* clock */}
        <circle cx="318" cy="38" r="17" fill="#FAFAF7" stroke="#16384A" strokeWidth="2.5"/>
        <line x1="318" y1="38" x2="318" y2="27" stroke="#16384A" strokeWidth="2" strokeLinecap="round"/>
        <line x1="318" y1="38" x2="326" y2="42" stroke="#FF7B6B" strokeWidth="2" strokeLinecap="round"/>
        {/* ECG poster */}
        <rect x="250" y="72" width="64" height="44" rx="4" fill="#FAFAF7" stroke="#D8D3C8"/>
        <path d="M256 96h12l5-12 6 22 5-10h24" fill="none" stroke="#FF7B6B" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>

        {/* nurse body */}
        <g transform={def?"translate(0 4)":""}>
          <rect x="148" y="118" width="64" height="58" rx="18" fill={sc.main}/>
          <path d="M168 120l12 14 12-14z" fill={sc.dark}/>
          <rect x="156" y="138" width="13" height="16" rx="2" fill="#FAFAF7"/>
          <rect x="156" y="138" width="13" height="5"  rx="2" fill="#FF7B6B"/>
          {has("steth") && <g>
            <path d="M165 124q-4 16 6 28" fill="none" stroke="#16384A" strokeWidth="3" strokeLinecap="round"/>
            <path d="M195 124q4 14-2 24" fill="none" stroke="#16384A" strokeWidth="3" strokeLinecap="round"/>
            <circle cx="172" cy="154" r="5" fill="#9FB6C2" stroke="#16384A" strokeWidth="1.6"/>
          </g>}

          {/* head */}
          <g transform={def?"rotate(4 180 96)":""}>
            <circle cx="180" cy="94" r="26" fill="#F2C49B"/>
            <path d="M154 94a26 26 0 0 1 52 0l0-8a26 22 0 0 0-52 0z" fill="#5B3B2E"/>
            <path d="M154 92q-2-22 26-24q28 2 26 24q-6-14-26-14q-20 0-26 14z" fill="#5B3B2E"/>
            {!has("cap") && <>
              <circle cx="180" cy="62" r="11" fill="#5B3B2E"/>
              <rect x="171" y="69" width="18" height="5" rx="2.5" fill="#FF7B6B"/>
            </>}
            {has("cap") && <g>
              <path d="M153 84q2-26 27-26q25 0 27 26q-13-10-27-10q-14 0-27 10z" fill={sc.dark}/>
              <rect x="155" y="78" width="50" height="7" rx="3.5" fill={sc.main}/>
              <circle cx="206" cy="70" r="5" fill={sc.dark}/>
            </g>}
            {has("phones") && <g>
              <path d="M156 86q0-28 24-28q24 0 24 28" fill="none" stroke="#16384A" strokeWidth="4" strokeLinecap="round"/>
              <rect x="150" y="86" width="9" height="15" rx="4" fill="#FF7B6B" stroke="#16384A" strokeWidth="1.6"/>
              <rect x="201" y="86" width="9" height="15" rx="4" fill="#FF7B6B" stroke="#16384A" strokeWidth="1.6"/>
            </g>}
            {/* eyes */}
            {happy   && <g stroke="#16384A" strokeWidth="2.4" fill="none" strokeLinecap="round"><path d="M165 92q4-5 8 0"/><path d="M187 92q4-5 8 0"/></g>}
            {tired   && !happy && <g stroke="#16384A" strokeWidth="2.4" fill="none" strokeLinecap="round"><path d="M166 92q3.5 3 7 0"/><path d="M187 92q3.5 3 7 0"/></g>}
            {def     && !happy && <g stroke="#16384A" strokeWidth="2.4" fill="none" strokeLinecap="round"><path d="M166 94q3.5-3 7 0" transform="rotate(180 169.5 92.5)"/><path d="M187 94q3.5-3 7 0" transform="rotate(180 190.5 92.5)"/><path d="M204 84q4 5 0 8" stroke="#7FC8D8" strokeWidth="3"/></g>}
            {!happy && !tired && !def && <g>
              <circle cx="169.5" cy="91.5" r="2.7" fill="#16384A"/>
              <circle cx="190.5" cy="91.5" r="2.7" fill="#16384A"/>
              <g className="blink" style={{transformBox:"fill-box",transformOrigin:"center top"}}>
                <rect x="165" y="87" width="9" height="9" rx="4" fill="#F2C49B"/>
                <rect x="186" y="87" width="9" height="9" rx="4" fill="#F2C49B"/>
              </g>
            </g>}
            {has("glasses") && <g fill="none" stroke="#16384A" strokeWidth="2">
              <circle cx="169.5" cy="92" r="8"/><circle cx="190.5" cy="92" r="8"/>
              <line x1="177.5" y1="92" x2="182.5" y2="92"/>
              <line x1="161.5" y1="90" x2="156" y2="88"/>
              <line x1="198.5" y1="90" x2="204" y2="88"/>
            </g>}
            {crossed && <g stroke="#5B3B2E" strokeWidth="2.4" strokeLinecap="round"><line x1="164" y1="82" x2="174" y2="85"/><line x1="196" y1="82" x2="186" y2="85"/></g>}
            <circle cx="161" cy="100" r="3.4" fill="#F7A98F" opacity=".6"/>
            <circle cx="199" cy="100" r="3.4" fill="#F7A98F" opacity=".6"/>
            {happy   && <path d="M173 104q7 7 14 0"  fill="none" stroke="#16384A" strokeWidth="2.4" strokeLinecap="round"/>}
            {crossed && <line x1="174" y1="106" x2="186" y2="106" stroke="#16384A" strokeWidth="2.4" strokeLinecap="round"/>}
            {def     && <path d="M175 108q5-4 10 0"  fill="none" stroke="#16384A" strokeWidth="2.4" strokeLinecap="round"/>}
            {!happy && !crossed && !def && <path d="M175 105q5 4 10 0" fill="none" stroke="#16384A" strokeWidth="2.4" strokeLinecap="round"/>}
          </g>

          {/* arms */}
          {crossed && <g>
            <rect x="150" y="138" width="52" height="13" rx="6.5" fill={sc.dark} transform="rotate(8 176 144)"/>
            <rect x="158" y="138" width="52" height="13" rx="6.5" fill={sc.main} transform="rotate(-8 184 144)"/>
            <circle cx="158" cy="149" r="6" fill="#F2C49B"/>
            <circle cx="202" cy="149" r="6" fill="#F2C49B"/>
          </g>}
          {def && <g>
            <rect x="142" y="130" width="13" height="38" rx="6.5" fill={sc.dark}/>
            <rect x="205" y="130" width="13" height="38" rx="6.5" fill={sc.dark}/>
            <circle cx="148.5" cy="168" r="6" fill="#F2C49B"/>
            <circle cx="211.5" cy="168" r="6" fill="#F2C49B"/>
          </g>}
          {happy && <g>
            <rect x="204" y="100" width="13" height="42" rx="6.5" fill={sc.dark} transform="rotate(28 210 142)"/>
            <circle cx="228" cy="104" r="7" fill="#F2C49B"/>
            <line x1="225" y1="99" x2="222" y2="90" stroke="#F2C49B" strokeWidth="4" strokeLinecap="round"/>
            <line x1="231" y1="99" x2="234" y2="90" stroke="#F2C49B" strokeWidth="4" strokeLinecap="round"/>
            <rect x="142" y="132" width="13" height="36" rx="6.5" fill={sc.dark}/>
            <circle cx="148.5" cy="166" r="6" fill="#F2C49B"/>
          </g>}
          {!crossed && !def && !happy && <g>
            <rect x="143" y="134" width="13" height="36" rx="6.5" fill={sc.dark} transform="rotate(12 149 152)"/>
            <circle cx="142" cy="167" r="6" fill="#F2C49B"/>
            <g className="sway">
              <rect x="203" y="134" width="13" height="38" rx="6.5" fill={sc.dark} transform="rotate(-18 209 153)"/>
              <circle cx="219" cy="166" r="6.5" fill="#F2C49B"/>
              <rect x="221" y="156" width="6" height="16" rx="2" fill="#FFD24A" transform="rotate(24 224 164)"/>
            </g>
          </g>}
        </g>

        {/* desk */}
        <rect x="38" y="170" width="284" height="14" rx="5" fill="#C58A55"/>
        <rect x="52" y="184" width="11" height="40" rx="3" fill="#A86F40"/>
        <rect x="297" y="184" width="11" height="40" rx="3" fill="#A86F40"/>

        {has("cat") && <g>
          <ellipse cx="48" cy="164" rx="13" ry="8" fill="#8A8D91"/>
          <circle cx="58" cy="160" r="6" fill="#8A8D91"/>
          <path d="M54 156l2-5 3 4z" fill="#8A8D91"/>
          <path d="M60 155l3-4 2 5z" fill="#8A8D91"/>
          <path d="M36 166q-6-2-4-8" fill="none" stroke="#8A8D91" strokeWidth="4" strokeLinecap="round"/>
          <path d="M56 161q2 2 4 0" fill="none" stroke="#16384A" strokeWidth="1.4" strokeLinecap="round"/>
        </g>}

        {/* notebook */}
        <path d="M178 168l34 0 6-12-34 0z" fill="#FAFAF7" stroke="#D8D3C8"/>
        <path d="M212 168l34 0-6-12-34 0z" fill="#FFFDF5" stroke="#D8D3C8"/>
        <line x1="188" y1="160" x2="206" y2="160" stroke="#C9D6D2" strokeWidth="1.6"/>
        <line x1="186" y1="164" x2="204" y2="164" stroke="#C9D6D2" strokeWidth="1.6"/>
        <line x1="220" y1="160" x2="238" y2="160" stroke="#FFE08A" strokeWidth="3"/>
        <line x1="222" y1="164" x2="236" y2="164" stroke="#C9D6D2" strokeWidth="1.6"/>

        {/* coffee */}
        <rect x="268" y="146" width="22" height="24" rx="3" fill="#FAFAF7" opacity=".55" stroke="#C9D6D2"/>
        <rect x="270.5" y={148+19*(1-coffee)} width="17" height={Math.max(.5,19*coffee)} rx="2" fill="#6B4226"/>
        <path d="M290 151q9 1 8 8q-1 7-8 7" fill="none" stroke="#C9D6D2" strokeWidth="3"/>
        {coffee>.05 && <g className="steam" stroke="#B7CFC9" strokeWidth="2" fill="none" strokeLinecap="round">
          <path d="M275 140q-3-5 0-9"/><path d="M283 140q3-5 0-9"/>
        </g>}

        {has("plant") && <g>
          <path d="M300 170l16 0-2.5-11-11 0z" fill="#D2715E"/>
          <path d="M308 160q-1-10-6-12q4-1 7 5q1-9 6-10q-2 7-4 11q5-5 8-3q-4 5-9 7z" fill="#3E9B6E"/>
        </g>}

        <SubjectProp id={subjectId}/>
      </svg>
    </div>
  );
}

function Monitor({ remaining, total, subjectName, interruptions }) {
  const ecg = "M0 24h28l7-15 8 26 7-13 5 2h35l7-15 8 26 7-13 5 2h33";
  return (
    <div className="monitor">
      <div className="mon-top">
        <span className="mon-lbl">FOCUS MONITOR</span>
        <span className="mon-stat"><span className="sdot"/> ON SHIFT</span>
      </div>
      <div className="ecg-strip" aria-hidden>
        <div className="ecg-track">
          {[0,1].map(k=>(
            <svg key={k} viewBox="0 0 160 40" preserveAspectRatio="none" className="ecg-svg">
              <path d={ecg} fill="none" stroke="#4DE3C0" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          ))}
        </div>
      </div>
      <div className="mon-time">{fmtMs(remaining)}</div>
      <div className="mon-bot">
        <span className="mon-subj">{subjectName}</span>
        <span className="mon-ints">
          {interruptions===0 ? "No interruptions" : Array.from({length:Math.min(interruptions,6)}).map((_,i)=><span key={i} className="idot"/>)}
          {interruptions>6 && <span className="iplus">+{interruptions-6}</span>}
        </span>
      </div>
      <div className="mon-prog"><div className="mon-pfill" style={{width:`${Math.min(100,(1-remaining/total)*100)}%`}}/></div>
    </div>
  );
}

function WardBoard({ days }) {
  const lbl = ["M","T","W","T","F","S","S"];
  const today = todayMon0();
  return (
    <div className="board">
      <div className="board-hdr">WARD 4B · STUDY BOARD</div>
      <div className="board-grid">
        {lbl.map((l,i)=>(
          <div key={i} className={`bcell ${i===today?"btoday":""}`}>
            <span className="bday">{l}</span>
            <span className={`bmark ${days[i]?"filled":""}`}>{days[i]?"✓":""}</span>
          </div>
        ))}
      </div>
      <div className="board-ftr">fill the board, finish the week strong</div>
    </div>
  );
}

function MusicPlayer({ playing, tid, vol, loading, onPlay, onPause, onTrack, onVol }) {
  const cur = TRACKS.find(t=>t.id===tid);
  return (
    <section className="card">
      <div className="mhdr">
        <h2 className="card-title" style={{margin:0}}>Background Music</h2>
        <button className={`pp-btn ${playing?"active":""}`} onClick={playing?onPause:onPlay} disabled={loading} aria-label={playing?"Pause":"Play"}>
          {loading ? <span className="pp-spin"/> : playing ? "⏸" : "▶"}
        </button>
      </div>
      <div className="tlist">
        {TRACKS.map(t=>(
          <button key={t.id} className={`trow ${t.id===tid?"on":""}`} onClick={()=>onTrack(t.id)}>
            <span className="ticon">{t.icon}</span>
            <span className="tinfo"><span className="tname">{t.name}</span><span className="tvibe">{t.vibe}</span></span>
            {playing && t.id===tid && <EqBars/>}
          </button>
        ))}
      </div>
      <div className="vol-row">
        <span className="vol-ic">🔈</span>
        <input type="range" min={0} max={100} value={vol} onChange={e=>onVol(Number(e.target.value))} className="vol-sl" aria-label="Volume"/>
        <span className="vol-ic">🔊</span>
      </div>
    </section>
  );
}

function MiniPlayer({ playing, tid, onPlay, onPause }) {
  const t = TRACKS.find(x=>x.id===tid);
  return (
    <div className="mini-player">
      <span className="mini-icon">{t?.icon}</span>
      <span className="mini-name">{t?.name}</span>
      {playing && <EqBars mini/>}
      <button className="mini-btn" onClick={playing?onPause:onPlay} aria-label={playing?"Pause":"Play music"}>
        {playing?"⏸":"▶"}
      </button>
    </div>
  );
}

function Locker({ data, onBuyScrub, onWearScrub, onBuyItem, onToggleItem }) {
  return (
    <div className="lkr">
      <section className="card">
        <h2 className="card-title">Scrubs</h2>
        <p className="card-sub">Earned coin by coin, shift by shift.</p>
        <div className="scrub-grid">
          {SCRUBS.map(s=>{
            const owned=data.ownedScrubs.includes(s.id), wearing=data.scrub===s.id, afford=data.coins>=s.cost;
            return (
              <div key={s.id} className={`sc-card ${wearing?"wearing":""}`}>
                <div className="sc-swatch" style={{background:s.main}}><div className="sc-dark" style={{background:s.dark}}/></div>
                <div className="sc-name">{s.name}</div>
                {wearing ? <div className="sc-on">Wearing</div>
                  : owned ? <button className="buybtn owned" onClick={()=>onWearScrub(s.id)}>Wear</button>
                  : <button className={`buybtn ${afford?"":"locked"}`} disabled={!afford} onClick={()=>afford&&onBuyScrub(s.id)}><Coin size={12}/> {s.cost}</button>}
              </div>
            );
          })}
        </div>
      </section>
      <section className="card">
        <h2 className="card-title">Add-ons</h2>
        <p className="card-sub">Everything shows up in the study scene.</p>
        <div className="item-list">
          {ITEMS.map(it=>{
            const owned=data.ownedItems.includes(it.id), eq=data.equipped.includes(it.id), afford=data.coins>=it.cost;
            return (
              <div key={it.id} className="item-row">
                <span className="item-icon">{it.icon}</span>
                <span className="item-info"><span className="item-name">{it.name}</span><span className="item-blurb">{it.blurb}</span></span>
                {owned ? <button className={`buybtn owned ${eq?"on":""}`} onClick={()=>onToggleItem(it.id)}>{eq?"Equipped":"Equip"}</button>
                  : <button className={`buybtn ${afford?"":"locked"}`} disabled={!afford} onClick={()=>afford&&onBuyItem(it.id)}><Coin size={12}/> {it.cost}</button>}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function Hospital({ totalMins }) {
  const { rooms, units, wings, roomsIntoUnit, minsIntoRoom } = buildStats(totalMins);

  const floorsComplete = units;
  const showInProgress = roomsIntoUnit > 0 || floorsComplete === 0;
  const floorCount = Math.max(1, floorsComplete + (showInProgress ? 1 : 0));

  const baseY = 196, W = 300, bW = 150, bX = (W - bW) / 2;
  // Floors shrink to fit so the tower keeps visibly growing instead of capping.
  const maxBuildH = 168;
  const floorH = Math.min(24, maxBuildH / floorCount);
  const showWindows = floorH >= 15;
  const winInset = floorH * 0.29, winH = floorH * 0.46;
  const litCount = (fi) => fi < floorsComplete ? ROOMS_PER_UNIT : fi === floorsComplete ? roomsIntoUnit : 0;

  const nextMile = HOSP_MILESTONES.find(m => m.rooms > rooms);
  const lastMile = [...HOSP_MILESTONES].reverse().find(m => m.rooms <= rooms);
  const roomPct = Math.round((minsIntoRoom / MIN_PER_ROOM) * 100);
  const topY = baseY - floorH * floorCount;

  const hasHelipad = rooms >= 56;
  const hasAmbulance = rooms >= 16;

  return (
    <section className="card">
      <h2 className="card-title">Your hospital</h2>
      <p className="card-sub">Every 25 focused minutes builds a patient room. Eight rooms make a floor. It only ever grows.</p>

      <div className="hosp-frame">
        <svg viewBox="0 0 300 210" className="hosp-svg" aria-label={`Hospital with ${rooms} rooms built`}>
          <defs>
            <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E4F1FB"/>
              <stop offset="100%" stopColor="#F3F9F7"/>
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="300" height="210" fill="url(#sky)"/>
          <rect x="0" y={baseY} width="300" height="14" fill="#CFE3DC"/>
          <rect x="0" y={baseY} width="300" height="3" fill="#BAD6CE"/>

          {hasAmbulance && (
            <g className="pop-in">
              <rect x="20" y={baseY-18} width="40" height="16" rx="3" fill="#FAFAF7" stroke="#D8D3C8"/>
              <rect x="20" y={baseY-18} width="14" height="16" rx="3" fill="#FF7B6B"/>
              <rect x="44" y={baseY-14} width="3" height="8" fill="#FF7B6B"/>
              <rect x="41" y={baseY-11} width="9" height="2" fill="#FF7B6B"/>
              <circle cx="30" cy={baseY-1} r="4" fill="#2D3A40"/>
              <circle cx="52" cy={baseY-1} r="4" fill="#2D3A40"/>
            </g>
          )}

          {Array.from({ length: floorCount }).map((_, i) => {
            const y = baseY - floorH * (i + 1);
            const lit = litCount(i);
            const isTop = i === floorCount - 1;
            return (
              <g key={i} className={i === floorsComplete ? "floor-rise" : ""}>
                <rect x={bX} y={y} width={bW} height={floorH} fill="#EBF1F0" stroke="#CBD8D4" strokeWidth="1"/>
                {showWindows
                  ? Array.from({ length: ROOMS_PER_UNIT }).map((__, w) => {
                      const wx = bX + 8 + w * ((bW - 16) / ROOMS_PER_UNIT);
                      const isLit = w < lit;
                      return (
                        <rect key={w} x={wx} y={y + winInset} width="11" height={winH} rx="1.5"
                          fill={isLit ? "#FFD45E" : "#D5E2DE"}
                          stroke={isLit ? "#E8B53C" : "#C4D2CE"} strokeWidth="1"
                          className={isLit ? "win-lit" : ""}/>
                      );
                    })
                  : lit > 0 && (
                      <rect x={bX + 4} y={y + floorH * 0.2} width={(bW - 8) * (lit / ROOMS_PER_UNIT)}
                        height={floorH * 0.6} rx="1.5" fill="#FFD45E"/>
                    )}
                {isTop && <rect x={bX-6} y={y-5} width={bW+12} height="6" rx="2" fill="#2E9E94"/>}
              </g>
            );
          })}

          <rect x={W/2-12} y={baseY-20} width="24" height="20" rx="2" fill="#2E9E94"/>
          <rect x={W/2-8} y={baseY-16} width="16" height="16" fill="#BFE3DC"/>

          <g>
            <rect x={W/2-7} y={topY-3} width="14" height="14" rx="2" fill="#fff" stroke="#FF7B6B"/>
            <rect x={W/2-1.5} y={topY+0.5} width="3" height="9" fill="#FF7B6B"/>
            <rect x={W/2-5} y={topY+4} width="10" height="3" fill="#FF7B6B"/>
          </g>

          {hasHelipad && (
            <g className="pop-in" transform={`translate(${bX+bW-30} ${topY-14})`}>
              <ellipse cx="14" cy="8" rx="15" ry="6" fill="#3A464C"/>
              <text x="14" y="11" textAnchor="middle" fontSize="7" fontWeight="800" fill="#FFD45E" fontFamily="sans-serif">H</text>
            </g>
          )}

          {rooms === 0 && (
            <text x="150" y="120" textAnchor="middle" fontSize="9" fill="#7A94A0" fontWeight="700" fontFamily="sans-serif">
              Finish a session to lay the foundation
            </text>
          )}
        </svg>
      </div>

      <div className="hosp-prog-row">
        <span className="hosp-prog-lbl">Next room</span>
        <span className="hosp-prog-val">{minsIntoRoom} / {MIN_PER_ROOM} min</span>
      </div>
      <div className="goal-bar"><div className="goal-fill" style={{width:`${roomPct}%`}}/></div>

      <div className="hosp-tally">
        <div className="ht-cell"><span className="ht-n">{rooms}</span><span className="ht-l">rooms</span></div>
        <div className="ht-cell"><span className="ht-n">{units}</span><span className="ht-l">units</span></div>
        <div className="ht-cell"><span className="ht-n">{wings}</span><span className="ht-l">wings</span></div>
      </div>

      <div className="hosp-mile">
        {lastMile
          ? <span className="hm-done">{lastMile.icon} {lastMile.label}</span>
          : <span className="hm-done" style={{color:"var(--soft)"}}>🚧 Construction starting</span>}
        {nextMile && (
          <span className="hm-next">{nextMile.icon} {nextMile.label} at {nextMile.rooms} rooms · {nextMile.rooms - rooms} to go</span>
        )}
      </div>
    </section>
  );
}

function MyChart({ data }) {
  const ri = rankIdx(data.xp), rank=RANKS[ri], next=RANKS[ri+1];
  const pct = next ? Math.min(100,Math.round(((data.xp-rank.xp)/(next.xp-rank.xp))*100)) : 100;
  const labels = ["M","T","W","T","F","S","S"];
  // Bars scale to the busiest day, with one hour as the baseline reference.
  const refMins = Math.max(60, ...data.weekDays);
  return (
    <div className="lkr">
      <section className="card">
        <div className="rank-hd">
          <div><div className="rank-lv">LEVEL {ri+1}</div><div className="rank-nm">{rank.name}</div></div>
          <div className="rank-xp">{data.xp} XP{next?` / ${next.xp}`:""}</div>
        </div>
        <div className="goal-bar"><div className="goal-fill" style={{width:`${pct}%`}}/></div>
        <div className="goal-cap">{next?`${next.xp-data.xp} XP until ${next.name}`:"Top of the ladder. Absolute legend."}</div>
      </section>
      <Hospital totalMins={data.totalMins}/>
      <section className="card">
        <h2 className="card-title">This week</h2>
        <div className="bars">
          {data.weekDays.map((m,i)=>{
            const studied = m>0;
            const h = studied ? Math.max(8,Math.round((m/refMins)*100)) : 4;
            return (
              <div key={i} className="bar-col">
                <div className="bar-track" title={studied?`${m} min`:"No study"}><div className={`bar-fill ${i===todayMon0()?"bar-today":""}`} style={{height:`${h}%`,opacity:studied?1:0.15}}/></div>
                <span className="bar-lbl">{labels[i]}</span>
              </div>
            );
          })}
        </div>
      </section>
      <section className="card">
        <h2 className="card-title">Lifetime vitals</h2>
        <div className="stat-grid">
          <div className="stat"><span className="stat-n">{Math.round(data.totalMins/6)/10}</span><span className="stat-l">hours studied</span></div>
          <div className="stat"><span className="stat-n">{data.totalSessions}</span><span className="stat-l">sessions</span></div>
          <div className="stat"><span className="stat-n">{data.perfectSessions}</span><span className="stat-l">perfect shifts</span></div>
          <div className="stat"><span className="stat-n">{data.bestStreak}</span><span className="stat-l">best streak</span></div>
        </div>
      </section>
      <section className="card">
        <h2 className="card-title">Career ladder</h2>
        <div className="ladder">
          {RANKS.map((r,i)=>(
            <div key={r.name} className={`lrow ${i<ri?"done":""} ${i===ri?"cur":""}`}>
              <span className="ldot">{i<ri?"✓":i===ri?"●":""}</span>
              <span className="lname">{r.name}</span>
              <span className="lxp">{r.xp} XP</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/* ─────────────────────────────────────────────
   MAIN COMPONENT
───────────────────────────────────────────── */
export default function ScrubIn() {
  const [data,    setData]    = useState(DEFAULT);
  const [phase,   setPhase]   = useState("home");     // home|session|summary|break
  const [tab,     setTab]     = useState("station");  // station|locker|chart
  const [subId,   setSubId]   = useState("nclex");
  const [mins,    setMins]    = useState(25);
  const [endAt,   setEndAt]   = useState(null);
  const [totalMs, setTotalMs] = useState(0);
  const [rem,     setRem]     = useState(0);
  const [ints,    setInts]    = useState(0);
  const [retMsg,  setRetMsg]  = useState(null);
  const [quitDlg, setQuitDlg]= useState(false);
  const [summary, setSummary] = useState(null);
  const [toast,   setToast]   = useState(null);
  const [brkEnd,  setBrkEnd]  = useState(null);
  const [brkRem,  setBrkRem]  = useState(0);
  // music
  const [mtid,    setMtid]    = useState("lofi");
  const [mplay,   setMplay]   = useState(false);
  const [mvol,    setMvol]    = useState(65);
  const [mload,   setMload]   = useState(false);

  const blurAt  = useRef(null);
  const lastInt = useRef(0);
  const done    = useRef(false);
  const intsRef = useRef(0); intsRef.current = ints;
  const musicRef= useRef(null);

  const sub = SUBJECTS.find(s=>s.id===subId)||SUBJECTS[0];

  useEffect(()=>{ load().then(d=>setData(normWeek(d))); }, []);

  // session tick
  useEffect(()=>{
    if (phase!=="session"||!endAt) return;
    done.current=false;
    const tick=()=>{ const r=endAt-Date.now(); setRem(Math.max(0,r)); if(r<=0&&!done.current){done.current=true;completeSession();} };
    tick(); const id=setInterval(tick,300); return ()=>clearInterval(id);
  // eslint-disable-next-line
  },[phase,endAt]);

  // break tick
  useEffect(()=>{
    if (phase!=="break"||!brkEnd) return;
    const tick=()=>{ const r=brkEnd-Date.now(); setBrkRem(Math.max(0,r)); if(r<=0){setPhase("home");showToast("Break's over. Ready for your next round.");} };
    tick(); const id=setInterval(tick,500); return ()=>clearInterval(id);
  // eslint-disable-next-line
  },[phase,brkEnd]);

  // toast
  useEffect(()=>{ if(!toast) return; const id=setTimeout(()=>setToast(null),4200); return()=>clearTimeout(id); },[toast]);

  // music cleanup on unmount
  useEffect(()=>()=>{ if(musicRef.current){musicRef.current.stop();} Tone.Transport.stop(); Tone.Transport.cancel(); },[]);

  const showToast = msg => setToast(msg);

  const logInt = useCallback(()=>{
    const now=Date.now(); if(now-lastInt.current<5000) return; lastInt.current=now;
    const n=intsRef.current+1; setInts(n);
    if(n>=4)      setRetMsg({tier:3,text:"..."});
    else if(n>=2) setRetMsg({tier:2,text:pick(TIER2)});
    else          setRetMsg({tier:1,text:pick(TIER1)});
  },[]);

  useEffect(()=>{
    if(phase!=="session") return;
    const onVis=()=>{ if(document.hidden) logInt(); };
    const onBlur=()=>{ blurAt.current=Date.now(); };
    const onFocus=()=>{ if(blurAt.current&&Date.now()-blurAt.current>3000&&!document.hidden) logInt(); blurAt.current=null; };
    document.addEventListener("visibilitychange",onVis);
    window.addEventListener("blur",onBlur);
    window.addEventListener("focus",onFocus);
    return ()=>{ document.removeEventListener("visibilitychange",onVis); window.removeEventListener("blur",onBlur); window.removeEventListener("focus",onFocus); };
  },[phase,logInt]);

  /* ── session actions ── */
  function startSession(m) {
    const ms=(m??mins)*60000;
    setTotalMs(ms); setEndAt(Date.now()+ms); setRem(ms);
    setInts(0); setRetMsg(null); setQuitDlg(false); lastInt.current=0;
    setPhase("session");
  }

  function completeSession() {
    const i=intsRef.current, m=Math.round(totalMs/60000), perf=i===0;
    const coinEarned=m+(perf?15:0), xpEarned=m+(perf?10:0);
    const today=dayKey(), yest=yesterKey();
    let rankUp=null;
    setData(prev=>{
      let d=normWeek({...prev});
      if(d.lastDay!==today){ d.streak=d.lastDay===yest?d.streak+1:1; d.lastDay=today; }
      d.bestStreak=Math.max(d.bestStreak,d.streak);
      d.weekMins+=m; d.totalMins+=m; d.totalSessions+=1;
      if(perf) d.perfectSessions+=1;
      const wd=[...d.weekDays]; const di=todayMon0(); wd[di]=(wd[di]||0)+m; d.weekDays=wd;
      const br=rankIdx(d.xp); d.coins+=coinEarned; d.xp+=xpEarned;
      if(rankIdx(d.xp)>br) rankUp=RANKS[rankIdx(d.xp)].name;
      save(d); return d;
    });
    setSummary({ mins:m, ints:i, score:perf?100:Math.max(40,100-i*15), quote:pick(QUOTES), subName:sub.name, perf, coinEarned, xpEarned, rankUp });
    setRetMsg(null); setPhase("summary");
  }

  function giveUp() { setQuitDlg(false); setPhase("home"); showToast(pick(QUIT_LINES)); }

  function startBreak() { setBrkEnd(Date.now()+10*60000); setBrkRem(10*60000); setPhase("break"); }

  function adjustGoal(d) { setData(prev=>{ const nd={...prev,weekGoal:Math.max(60,Math.min(1800,prev.weekGoal+d))}; save(nd); return nd; }); }

  /* ── shop ── */
  function buyScrub(id) {
    const s=scrubById(id);
    setData(prev=>{ if(prev.coins<s.cost||prev.ownedScrubs.includes(id)) return prev; const d={...prev,coins:prev.coins-s.cost,ownedScrubs:[...prev.ownedScrubs,id],scrub:id}; save(d); return d; });
    showToast(`${s.name} scrubs unlocked. Looking sharp.`);
  }
  function wearScrub(id) { setData(prev=>{ if(!prev.ownedScrubs.includes(id)) return prev; const d={...prev,scrub:id}; save(d); return d; }); }
  function buyItem(id) {
    const it=ITEMS.find(x=>x.id===id);
    setData(prev=>{ if(!it||prev.coins<it.cost||prev.ownedItems.includes(id)) return prev; const d={...prev,coins:prev.coins-it.cost,ownedItems:[...prev.ownedItems,id],equipped:[...prev.equipped,id]}; save(d); return d; });
    if(it) showToast(`${it.name} added to your station.`);
  }
  function toggleItem(id) { setData(prev=>{ if(!prev.ownedItems.includes(id)) return prev; const eq=prev.equipped.includes(id)?prev.equipped.filter(x=>x!==id):[...prev.equipped,id]; const d={...prev,equipped:eq}; save(d); return d; }); }

  /* ── music ── */
  async function playMusic(id) {
    setMload(true);
    try {
      await Tone.start();
      if(musicRef.current){ musicRef.current.stop(); musicRef.current=null; }
      Tone.Transport.cancel();
      const player=await launchTrack(id||mtid, mvol);
      musicRef.current=player; setMplay(true);
    } catch(e){ console.error(e); }
    setMload(false);
  }
  // Resume the existing (paused) track if we still have one; otherwise build it fresh.
  function startMusic() { if(musicRef.current) resumeMusic(); else playMusic(); }
  function pauseMusic() { Tone.Transport.pause(); setMplay(false); }
  function resumeMusic() { Tone.Transport.start(); setMplay(true); }
  async function switchTrack(id) {
    if(id===mtid) return;
    setMtid(id);
    if(mplay){ await playMusic(id); return; }
    // Paused on a different track: discard it so the next play builds the new one.
    if(musicRef.current){ musicRef.current.stop(); musicRef.current=null; Tone.Transport.cancel(); }
  }
  function changeVol(lv) {
    setMvol(lv);
    if(musicRef.current) musicRef.current.setVol(lv);
  }

  /* ── derived ── */
  const expr = ints>=4?"defeated":ints>=2?"annoyed":ints===1?"tired":"focused";
  const progress = totalMs>0?1-rem/totalMs:0;
  const goalPct  = Math.min(100,Math.round((data.weekMins/data.weekGoal)*100));
  const ri       = rankIdx(data.xp);

  /* ── render ── */
  return (
    <div className="app">
      <style>{CSS}</style>

      {/* ══ HOME ══ */}
      {phase==="home" && (
        <div className="screen">
          <header className="hdr">
            <div className="logo">Scrub<span className="la">In</span></div>
            <div className="tag">Scrub in. Lock in.</div>
          </header>

          <div className="wallet-row">
            <div className="rank-pill"><span className="rlv">LV {ri+1}</span>{RANKS[ri].name}</div>
            <div className="coin-pill"><Coin size={17}/><span>{data.coins}</span></div>
          </div>

          <nav className="tabbar">
            {["station","locker","chart"].map(t=>(
              <button key={t} className={`tabbtn ${tab===t?"on":""}`} onClick={()=>setTab(t)}>
                {t==="station"?"Station":t==="locker"?"The Locker":"My Chart"}
              </button>
            ))}
          </nav>

          {tab==="station" && <>
            <div className="streak-row">
              <div className="streak-pill">
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden><path d="M12 21C7 16.5 3 13.5 3 9.5C3 6.5 5.4 4.5 8 4.5C9.6 4.5 11.1 5.3 12 6.6C12.9 5.3 14.4 4.5 16 4.5C18.6 4.5 21 6.5 21 9.5C21 13.5 17 16.5 12 21Z" fill="#FF7B6B"/></svg>
                <span className="snm">{data.streak}</span><span className="slb">day streak</span>
              </div>
              <div className="sbest">Best: {data.bestStreak}</div>
            </div>

            <NurseScene expr="focused" progress={0} subjectId={subId} scrubId={data.scrub} equipped={data.equipped}/>

            <section className="card">
              <h2 className="card-title">What's on the schedule?</h2>
              <div className="subj-grid">
                {SUBJECTS.map(s=>(
                  <button key={s.id} className={`subj-card ${s.id===subId?"sel":""}`} onClick={()=>setSubId(s.id)}>
                    <span className="si">{s.icon}</span><span className="sn">{s.name}</span><span className="sb">{s.blurb}</span>
                  </button>
                ))}
              </div>
              <h2 className="card-title" style={{marginTop:18}}>Shift length</h2>
              <div className="chip-row">
                {DURATIONS.map(d=>(
                  <button key={d} className={`chip ${mins===d?"on":""}`} onClick={()=>setMins(d)}>{d} min</button>
                ))}
              </div>
              <button className="btn-primary" onClick={()=>startSession()}>Scrub in</button>
              <button className="demo-lnk" onClick={()=>startSession(1)}>Try a 1-minute demo session</button>
            </section>

            <section className="card">
              <div className="goal-row">
                <h2 className="card-title" style={{margin:0}}>Weekly goal</h2>
                <div className="goal-ctrl">
                  <button className="goal-btn" onClick={()=>adjustGoal(-60)}>−</button>
                  <span className="goal-amt">{Math.round(data.weekGoal/60)} hrs</span>
                  <button className="goal-btn" onClick={()=>adjustGoal(60)}>+</button>
                </div>
              </div>
              <div className="goal-bar"><div className="goal-fill" style={{width:`${goalPct}%`}}/></div>
              <div className="goal-cap">{Math.round(data.weekMins/6)/10} of {Math.round(data.weekGoal/60)} hours this week{goalPct>=100?" — goal hit 🎉":""}</div>
              <WardBoard days={data.weekDays}/>
            </section>

            <MusicPlayer playing={mplay} tid={mtid} vol={mvol} loading={mload}
              onPlay={startMusic} onPause={pauseMusic}
              onTrack={switchTrack} onVol={changeVol}/>

            <footer className="foot">{data.totalSessions} sessions · {data.perfectSessions} perfect shifts</footer>
          </>}

          {tab==="locker" && <Locker data={data} onBuyScrub={buyScrub} onWearScrub={wearScrub} onBuyItem={buyItem} onToggleItem={toggleItem}/>}
          {tab==="chart"  && <MyChart data={data}/>}
        </div>
      )}

      {/* ══ SESSION ══ */}
      {phase==="session" && (
        <div className="screen">
          <header className="hdr hdr-sm">
            <div className="logo logo-sm">Scrub<span className="la">In</span></div>
          </header>
          <NurseScene expr={expr} progress={progress} subjectId={subId} scrubId={data.scrub} equipped={data.equipped}/>
          <Monitor remaining={rem} total={totalMs} subjectName={sub.name} interruptions={ints}/>
          <MiniPlayer playing={mplay} tid={mtid} onPlay={startMusic} onPause={pauseMusic}/>
          <button className="quit-lnk" onClick={()=>setQuitDlg(true)}>End shift early</button>

          {retMsg && (
            <div className="overlay" role="dialog" aria-modal="true" aria-label="Focus check">
              <div className="ov-card">
                <div className="ov-face">{retMsg.tier===3?"😮‍💨":retMsg.tier===2?"🤨":"🙂"}</div>
                <div className="ov-title">{retMsg.tier===3?"She has nothing left to say.":"Caught you."}</div>
                <div className="ov-text">{retMsg.text}</div>
                <button className="btn-primary" autoFocus onClick={()=>setRetMsg(null)}>Back to it</button>
              </div>
            </div>
          )}
          {quitDlg && (
            <div className="overlay" role="dialog" aria-modal="true" aria-label="End shift early?">
              <div className="ov-card">
                <div className="ov-title">Walk out mid-shift?</div>
                <div className="ov-text">The timer is running, your streak is watching, and there's no shift pay for walking out.</div>
                <button className="btn-primary" autoFocus onClick={()=>setQuitDlg(false)}>Stay focused</button>
                <button className="btn-ghost" onClick={giveUp}>End session</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ══ SUMMARY ══ */}
      {phase==="summary" && summary && (
        <div className="screen">
          {summary.rankUp && (
            <div className="rankup-banner">
              <span className="ru-lbl">RANK UP</span>
              <span className="ru-name">{summary.rankUp}</span>
            </div>
          )}
          <NurseScene expr={summary.perf?"happy":summary.ints>=4?"tired":"focused"} progress={1}
            subjectId={subId} celebrate={summary.perf} scrubId={data.scrub} equipped={data.equipped}/>
          <div className="chart-card">
            <div className="chart-hdr">STUDY VITALS {summary.perf && <span className="stamp">PERFECT SHIFT</span>}</div>
            {[
              ["Patient","Future RN"],
              ["Subject", summary.subName],
              ["Time on task", `${summary.mins} min`],
              ["Interruptions", summary.ints],
            ].map(([k,v])=>(
              <div key={k} className="crow"><span>{k}</span><strong>{v}</strong></div>
            ))}
            <div className="crow earn"><span>Shift pay</span><strong className="earn-val"><Coin size={14}/> +{summary.coinEarned}{summary.perf && <span className="earn-bonus">perfect bonus</span>}</strong></div>
            <div className="crow earn"><span>Experience</span><strong className="earn-xp">+{summary.xpEarned} XP</strong></div>
            <div className="score-wrap">
              <span className="score-num">{summary.score}</span>
              <span className="score-lbl">focus score</span>
            </div>
            <div className="chart-quote">"{summary.quote}"</div>
          </div>
          <button className="btn-primary" onClick={()=>setPhase("home")}>Back to the station</button>
          <div className="sum-acts">
            <button className="btn-ghost" onClick={()=>startSession()}>Run it back</button>
            {summary.mins>=50 && <button className="btn-ghost" onClick={startBreak}>Take a 10-min break</button>}
          </div>
        </div>
      )}

      {/* ══ BREAK ══ */}
      {phase==="break" && (
        <div className="screen brk-screen">
          <div className="brk-emoji">☕</div>
          <div className="brk-title">Shift break</div>
          <div className="brk-time">{fmtMs(brkRem)}</div>
          <div className="brk-text">Stretch, hydrate, rest your eyes. Your next round starts when this hits zero.</div>
          <button className="btn-ghost" style={{maxWidth:200}} onClick={()=>setPhase("home")}>Skip break</button>
        </div>
      )}

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

/* ─────────────────────────────────────────────
   STYLES
───────────────────────────────────────────── */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&family=Nunito:wght@400;600;700;800&family=Gochi+Hand&display=swap');
.app{--teal:#2E9E94;--tld:#23857C;--coral:#FF7B6B;--ink:#16384A;--soft:#5E7886;--wall:#E9F3F0;--card:#fff;--mon:#122B33;--tr:#4DE3C0;--gold:#F5B82E;
  min-height:100vh;background:var(--wall);font-family:'Nunito',system-ui,sans-serif;color:var(--ink);
  display:flex;justify-content:center;padding:18px 14px 40px;box-sizing:border-box;}
.app *,.app *::before,.app *::after{box-sizing:border-box;}
.screen{width:100%;max-width:430px;display:flex;flex-direction:column;gap:14px;position:relative;}
.hdr{text-align:center;padding-top:6px;} .hdr-sm{padding-top:0;}
.logo{font-family:'Baloo 2',sans-serif;font-weight:800;font-size:2.1rem;letter-spacing:-0.5px;line-height:1;}
.logo-sm{font-size:1.4rem;} .la{color:var(--teal);}
.tag{color:var(--soft);font-weight:700;font-size:.9rem;margin-top:2px;}
.wallet-row{display:flex;align-items:center;justify-content:space-between;gap:10px;}
.rank-pill{display:inline-flex;align-items:center;gap:8px;background:var(--ink);color:#fff;border-radius:999px;padding:7px 14px 7px 7px;font-weight:800;font-size:.82rem;}
.rlv{background:var(--tr);color:var(--ink);border-radius:999px;padding:3px 9px;font-size:.72rem;font-weight:800;}
.coin-pill{display:inline-flex;align-items:center;gap:6px;background:var(--card);border-radius:999px;padding:8px 15px;box-shadow:0 2px 10px rgba(22,56,74,.08);font-family:'Baloo 2',sans-serif;font-weight:800;font-size:1.05rem;}
.tabbar{display:flex;background:var(--card);border-radius:14px;padding:5px;box-shadow:0 2px 10px rgba(22,56,74,.07);gap:4px;}
.tabbtn{flex:1;border:none;background:transparent;cursor:pointer;font-family:'Baloo 2',sans-serif;font-weight:700;font-size:.92rem;color:var(--soft);padding:9px 4px;border-radius:10px;transition:all .15s;}
.tabbtn.on{background:var(--teal);color:#fff;}
.tabbtn:focus-visible{outline:3px solid var(--coral);outline-offset:2px;}
.streak-row{display:flex;align-items:center;justify-content:space-between;padding:0 4px;}
.streak-pill{display:inline-flex;align-items:center;gap:7px;background:var(--card);border-radius:999px;padding:8px 16px;box-shadow:0 2px 10px rgba(22,56,74,.08);}
.snm{font-family:'Baloo 2',sans-serif;font-weight:800;font-size:1.25rem;} .slb{color:var(--soft);font-weight:700;font-size:.85rem;} .sbest{color:var(--soft);font-weight:700;font-size:.85rem;}
.card{background:var(--card);border-radius:20px;padding:18px;box-shadow:0 4px 18px rgba(22,56,74,.07);}
.card-title{font-family:'Baloo 2',sans-serif;font-size:1.05rem;font-weight:700;margin:0 0 10px;}
.card-sub{margin:-6px 0 12px;color:var(--soft);font-weight:600;font-size:.82rem;}
.subj-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
.subj-card{border:2px solid #E3EDEA;border-radius:16px;background:#FAFCFB;padding:12px 10px;display:flex;flex-direction:column;align-items:flex-start;gap:2px;cursor:pointer;font-family:inherit;text-align:left;transition:border-color .15s,transform .1s;}
.subj-card:hover{transform:translateY(-1px);} .subj-card.sel{border-color:var(--teal);background:#EDF8F6;}
.subj-card:focus-visible{outline:3px solid var(--coral);outline-offset:2px;}
.si{font-size:1.4rem;} .sn{font-weight:800;font-size:.92rem;} .sb{font-size:.76rem;color:var(--soft);font-weight:600;}
.chip-row{display:flex;gap:8px;flex-wrap:wrap;}
.chip{border:2px solid #E3EDEA;background:#FAFCFB;color:var(--ink);border-radius:999px;padding:8px 16px;font-weight:800;font-size:.9rem;cursor:pointer;font-family:inherit;transition:all .15s;}
.chip.on{background:var(--teal);border-color:var(--teal);color:#fff;} .chip:focus-visible{outline:3px solid var(--coral);outline-offset:2px;}
.btn-primary{width:100%;margin-top:16px;border:none;cursor:pointer;background:var(--teal);color:#fff;font-family:'Baloo 2',sans-serif;font-size:1.15rem;font-weight:700;padding:14px;border-radius:16px;box-shadow:0 4px 0 var(--tld);transition:transform .08s,box-shadow .08s;}
.btn-primary:active{transform:translateY(3px);box-shadow:0 1px 0 var(--tld);}
.btn-primary:focus-visible{outline:3px solid var(--coral);outline-offset:2px;}
.btn-ghost{width:100%;margin-top:10px;cursor:pointer;background:transparent;border:2px solid #D5E4E0;color:var(--soft);font-family:'Nunito',sans-serif;font-weight:800;font-size:.95rem;padding:11px;border-radius:14px;}
.btn-ghost:focus-visible{outline:3px solid var(--coral);outline-offset:2px;}
.demo-lnk{display:block;margin:10px auto 0;background:none;border:none;cursor:pointer;color:var(--soft);font-weight:700;font-size:.82rem;text-decoration:underline;font-family:inherit;}
.goal-row{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;}
.goal-ctrl{display:flex;align-items:center;gap:8px;}
.goal-btn{width:28px;height:28px;border-radius:50%;border:2px solid #D5E4E0;background:#FAFCFB;color:var(--ink);font-weight:800;font-size:1rem;cursor:pointer;line-height:1;font-family:inherit;}
.goal-amt{font-weight:800;font-size:.9rem;min-width:44px;text-align:center;}
.goal-bar{height:12px;background:#E3EDEA;border-radius:999px;overflow:hidden;}
.goal-fill{height:100%;background:linear-gradient(90deg,var(--teal),var(--tr));border-radius:999px;transition:width .4s ease;}
.goal-cap{margin-top:6px;font-size:.8rem;color:var(--soft);font-weight:700;}
.board{margin-top:16px;background:#FDFDFB;border:2px solid #E3EDEA;border-radius:14px;padding:12px;}
.board-hdr{font-family:'Gochi Hand',cursive;color:#2456A6;font-size:1.05rem;margin-bottom:8px;}
.board-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;}
.bcell{background:#fff;border:1.5px solid #E8EEEC;border-radius:8px;display:flex;flex-direction:column;align-items:center;padding:6px 0 4px;gap:2px;}
.btoday{border-color:var(--coral);}
.bday{font-size:.68rem;font-weight:800;color:var(--soft);}
.bmark{font-family:'Gochi Hand',cursive;font-size:1.2rem;height:22px;color:transparent;}
.bmark.filled{color:#2456A6;} .bcell:nth-child(even) .bmark.filled{color:#D2473F;}
.board-ftr{font-family:'Gochi Hand',cursive;color:var(--soft);font-size:.85rem;margin-top:8px;text-align:right;}
/* music */
.mhdr{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;}
.pp-btn{width:40px;height:40px;border-radius:50%;border:none;background:var(--teal);color:#fff;font-size:1rem;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 0 var(--tld);transition:transform .08s;}
.pp-btn:active{transform:translateY(2px);} .pp-btn.active{background:var(--coral);}
.pp-spin{width:14px;height:14px;border:2px solid rgba(255,255,255,.4);border-top-color:#fff;border-radius:50%;animation:spin .7s linear infinite;display:block;}
.tlist{display:flex;flex-direction:column;gap:7px;margin-bottom:14px;}
.trow{display:flex;align-items:center;gap:10px;padding:10px 12px;border:2px solid #E3EDEA;border-radius:12px;background:#FAFCFB;cursor:pointer;font-family:inherit;text-align:left;transition:all .15s;}
.trow.on{border-color:var(--teal);background:#EDF8F6;}
.trow:focus-visible{outline:3px solid var(--coral);outline-offset:2px;}
.ticon{font-size:1.2rem;}
.tinfo{flex:1;display:flex;flex-direction:column;}
.tname{font-weight:800;font-size:.9rem;} .tvibe{font-size:.74rem;color:var(--soft);font-weight:600;}
.eq{display:inline-flex;align-items:flex-end;gap:2px;height:16px;}
.eq.mini{height:13px;}
.eq-b{width:3px;border-radius:2px;background:var(--teal);animation:eqD .7s ease-in-out infinite;}
.eq-b:nth-child(1){height:8px;} .eq-b:nth-child(2){height:16px;animation-delay:.2s;} .eq-b:nth-child(3){height:6px;animation-delay:.4s;}
.eq.mini .eq-b:nth-child(1){height:6px;} .eq.mini .eq-b:nth-child(2){height:13px;} .eq.mini .eq-b:nth-child(3){height:5px;}
.vol-row{display:flex;align-items:center;gap:10px;}
.vol-ic{font-size:1rem;} .vol-sl{flex:1;accent-color:var(--teal);}
/* mini player */
.mini-player{display:flex;align-items:center;gap:10px;background:var(--mon);color:#fff;border-radius:14px;padding:10px 14px;}
.mini-icon{font-size:1rem;} .mini-name{flex:1;font-weight:800;font-size:.85rem;color:#BFE9DF;}
.mini-btn{background:rgba(255,255,255,.15);border:none;color:#fff;width:32px;height:32px;border-radius:50%;cursor:pointer;font-size:.9rem;display:flex;align-items:center;justify-content:center;}
/* scene */
.scene-wrap{position:relative;border-radius:20px;overflow:hidden;box-shadow:0 4px 18px rgba(22,56,74,.07);}
.scene{display:block;width:100%;height:auto;}
/* monitor */
.monitor{background:var(--mon);border-radius:20px;padding:14px 16px 16px;color:#BFE9DF;box-shadow:0 4px 18px rgba(18,43,51,.3);}
.mon-top{display:flex;justify-content:space-between;align-items:center;font-size:.7rem;font-weight:800;letter-spacing:1.5px;}
.mon-stat{display:inline-flex;align-items:center;gap:5px;color:var(--tr);}
.sdot{width:7px;height:7px;border-radius:50%;background:var(--tr);animation:pulse 1.6s ease-in-out infinite;}
.ecg-strip{overflow:hidden;height:40px;margin:10px 0 4px;border-radius:8px;background:rgba(77,227,192,.06);}
.ecg-track{display:flex;width:200%;height:100%;animation:ecgM 3.2s linear infinite;}
.ecg-svg{width:50%;height:100%;flex-shrink:0;}
.mon-time{font-family:ui-monospace,'SF Mono',Menlo,monospace;font-size:3.2rem;font-weight:700;text-align:center;color:#fff;letter-spacing:2px;line-height:1.1;font-variant-numeric:tabular-nums;}
.mon-bot{display:flex;justify-content:space-between;align-items:center;margin-top:6px;font-size:.8rem;font-weight:700;}
.mon-ints{display:inline-flex;align-items:center;gap:4px;}
.idot{width:9px;height:9px;border-radius:50%;background:var(--coral);display:inline-block;}
.iplus{color:var(--coral);font-weight:800;}
.mon-prog{height:6px;background:rgba(255,255,255,.12);border-radius:999px;margin-top:12px;overflow:hidden;}
.mon-pfill{height:100%;background:var(--tr);border-radius:999px;transition:width .5s linear;}
/* overlays */
.overlay{position:fixed;inset:0;background:rgba(22,56,74,.45);display:flex;align-items:center;justify-content:center;padding:24px;z-index:50;animation:fadeIn .2s ease;}
.ov-card{background:#fff;border-radius:22px;padding:24px;max-width:340px;width:100%;text-align:center;animation:popUp .25s cubic-bezier(.34,1.4,.64,1);}
.ov-face{font-size:2.6rem;} .ov-title{font-family:'Baloo 2',sans-serif;font-weight:800;font-size:1.25rem;margin-top:6px;}
.ov-text{color:var(--soft);font-weight:700;margin-top:6px;line-height:1.45;}
/* summary chart */
.chart-card{background:#fff;border-radius:20px;overflow:hidden;box-shadow:0 4px 18px rgba(22,56,74,.07);}
.chart-hdr{background:var(--ink);color:#fff;font-family:'Baloo 2',sans-serif;font-weight:700;letter-spacing:2px;font-size:.85rem;padding:12px 18px;display:flex;justify-content:space-between;align-items:center;}
.stamp{border:2.5px solid var(--coral);color:var(--coral);border-radius:6px;padding:2px 8px;font-size:.7rem;letter-spacing:1px;transform:rotate(-6deg);font-weight:800;background:#fff;}
.crow{display:flex;justify-content:space-between;padding:11px 18px;border-bottom:1.5px dashed #E8EEEC;font-size:.92rem;align-items:center;}
.crow span{color:var(--soft);font-weight:700;}
.crow.earn{background:#FDF9EE;}
.earn-val{display:inline-flex;align-items:center;gap:5px;color:#B27E0E;}
.earn-bonus{font-size:.68rem;color:var(--soft);font-weight:700;margin-left:4px;}
.earn-xp{color:var(--teal);}
.score-wrap{text-align:center;padding:16px 0 4px;}
.score-num{font-family:'Baloo 2',sans-serif;font-size:3rem;font-weight:800;color:var(--teal);line-height:1;}
.score-lbl{display:block;color:var(--soft);font-weight:800;font-size:.78rem;letter-spacing:1px;text-transform:uppercase;margin-top:2px;}
.chart-quote{font-family:'Gochi Hand',cursive;font-size:1.15rem;color:#2456A6;text-align:center;padding:12px 22px 20px;line-height:1.4;}
/* rankup */
.rankup-banner{background:linear-gradient(100deg,var(--ink),#1E4A60);border-radius:18px;padding:14px 18px;color:#fff;text-align:center;animation:popUp .4s cubic-bezier(.34,1.4,.64,1);box-shadow:0 6px 18px rgba(22,56,74,.25);}
.ru-lbl{display:block;color:var(--tr);font-weight:800;letter-spacing:3px;font-size:.72rem;}
.ru-name{font-family:'Baloo 2',sans-serif;font-weight:800;font-size:1.5rem;}
.sum-acts{display:flex;gap:10px;} .sum-acts .btn-ghost{margin-top:0;}
/* locker */
.lkr{display:flex;flex-direction:column;gap:14px;}
.scrub-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;}
.sc-card{border:2px solid #E3EDEA;border-radius:14px;padding:10px 8px;display:flex;flex-direction:column;align-items:center;gap:7px;background:#FAFCFB;}
.sc-card.wearing{border-color:var(--teal);background:#EDF8F6;}
.sc-swatch{width:44px;height:44px;border-radius:12px;position:relative;overflow:hidden;box-shadow:inset 0 -3px 0 rgba(0,0,0,.08);}
.sc-dark{position:absolute;bottom:0;left:0;right:0;height:13px;}
.sc-name{font-weight:800;font-size:.74rem;text-align:center;}
.sc-on{font-size:.72rem;font-weight:800;color:var(--teal);padding:5px 0;}
.buybtn{display:inline-flex;align-items:center;gap:4px;border:none;cursor:pointer;background:var(--gold);color:#6B4A05;font-weight:800;font-size:.76rem;border-radius:999px;padding:5px 11px;font-family:inherit;box-shadow:0 2px 0 #D99A17;}
.buybtn.locked{opacity:.45;cursor:not-allowed;box-shadow:none;}
.buybtn.owned{background:#E3EDEA;color:var(--ink);box-shadow:0 2px 0 #C9D9D4;}
.buybtn.owned.on{background:var(--teal);color:#fff;box-shadow:0 2px 0 var(--tld);}
.buybtn:focus-visible{outline:3px solid var(--coral);outline-offset:2px;}
.item-list{display:flex;flex-direction:column;gap:9px;}
.item-row{display:flex;align-items:center;gap:11px;border:2px solid #E3EDEA;border-radius:14px;padding:10px 12px;background:#FAFCFB;}
.item-icon{font-size:1.5rem;}
.item-info{flex:1;display:flex;flex-direction:column;}
.item-name{font-weight:800;font-size:.9rem;} .item-blurb{font-size:.74rem;color:var(--soft);font-weight:600;}
/* my chart */
.rank-hd{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:10px;}
.rank-lv{font-size:.7rem;font-weight:800;letter-spacing:2px;color:var(--soft);}
.rank-nm{font-family:'Baloo 2',sans-serif;font-weight:800;font-size:1.4rem;line-height:1.15;}
.rank-xp{font-weight:800;font-size:.82rem;color:var(--soft);}
.bars{display:flex;gap:8px;align-items:flex-end;height:120px;padding-top:6px;}
.bar-col{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;}
.bar-track{flex:1;width:100%;display:flex;align-items:flex-end;}
.bar-fill{width:100%;background:#BFE3DC;border-radius:6px 6px 3px 3px;transition:height .4s ease;}
.bar-fill.bar-today{background:var(--teal);}
.bar-lbl{font-size:.7rem;font-weight:800;color:var(--soft);}
.stat-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
.stat{background:#FAFCFB;border:2px solid #E3EDEA;border-radius:14px;padding:12px;display:flex;flex-direction:column;align-items:center;gap:2px;}
.stat-n{font-family:'Baloo 2',sans-serif;font-weight:800;font-size:1.5rem;color:var(--teal);}
.stat-l{font-size:.72rem;font-weight:800;color:var(--soft);text-transform:uppercase;letter-spacing:.5px;}
.ladder{display:flex;flex-direction:column;}
.lrow{display:flex;align-items:center;gap:10px;padding:8px 4px;border-bottom:1.5px dashed #E8EEEC;color:var(--soft);font-weight:700;font-size:.88rem;}
.lrow:last-child{border-bottom:none;} .lrow.done{color:var(--ink);} .lrow.cur{color:var(--teal);font-weight:800;}
.ldot{width:20px;text-align:center;font-family:'Gochi Hand',cursive;font-size:1rem;}
.lrow.done .ldot{color:#2456A6;}
.lname{flex:1;} .lxp{font-size:.74rem;}
/* break */
.brk-screen{align-items:center;text-align:center;padding-top:60px;gap:8px;}
.brk-emoji{font-size:3.4rem;} .brk-title{font-family:'Baloo 2',sans-serif;font-weight:800;font-size:1.6rem;}
.brk-time{font-family:ui-monospace,Menlo,monospace;font-size:3rem;font-weight:700;color:var(--teal);font-variant-numeric:tabular-nums;}
.brk-text{color:var(--soft);font-weight:700;max-width:280px;line-height:1.5;}
/* misc */
.quit-lnk{background:none;border:none;cursor:pointer;color:var(--soft);font-weight:700;font-size:.85rem;text-decoration:underline;font-family:inherit;margin:0 auto;}
.foot{text-align:center;color:var(--soft);font-weight:700;font-size:.8rem;}
.toast{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);background:var(--ink);color:#fff;font-weight:700;font-size:.88rem;padding:11px 20px;border-radius:999px;box-shadow:0 6px 20px rgba(22,56,74,.3);animation:popUp .25s ease;z-index:60;max-width:90%;text-align:center;}
.confetti-layer{position:absolute;inset:0;pointer-events:none;z-index:5;overflow:hidden;}
.conf{position:absolute;top:-12px;width:9px;height:13px;border-radius:2px;animation-name:confFall;animation-timing-function:linear;animation-iteration-count:infinite;}
/* hospital */
.hosp-frame{border-radius:14px;overflow:hidden;border:2px solid #E3EDEA;margin-bottom:12px;}
.hosp-svg{display:block;width:100%;height:auto;}
.hosp-prog-row{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;}
.hosp-prog-lbl{font-weight:800;font-size:.85rem;}
.hosp-prog-val{font-weight:700;font-size:.82rem;color:var(--soft);}
.hosp-tally{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:14px;}
.ht-cell{background:#FAFCFB;border:2px solid #E3EDEA;border-radius:14px;padding:12px 6px;display:flex;flex-direction:column;align-items:center;gap:2px;}
.ht-n{font-family:'Baloo 2',sans-serif;font-weight:800;font-size:1.6rem;color:var(--teal);line-height:1;}
.ht-l{font-size:.72rem;font-weight:800;color:var(--soft);text-transform:uppercase;letter-spacing:.5px;}
.hosp-mile{margin-top:14px;display:flex;flex-direction:column;gap:5px;}
.hm-done{font-weight:800;font-size:.9rem;color:var(--ink);}
.hm-next{font-weight:700;font-size:.82rem;color:var(--soft);}
.floor-rise{animation:floorRise .5s cubic-bezier(.34,1.4,.64,1);transform-origin:center bottom;}
.win-lit{animation:winOn .6s ease;}
@keyframes floorRise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
@keyframes winOn{0%{fill:#D5E2DE}100%{fill:#FFD45E}}
/* animations */
.pop-in{animation:popUp .4s cubic-bezier(.34,1.4,.64,1);transform-origin:center;}
.sway{animation:sway 1.6s ease-in-out infinite;}
.steam path{animation:steamR 2.4s ease-in-out infinite;}
.blink{animation:blink 4.2s infinite;transform:scaleY(0);}
@keyframes sway{0%,100%{transform:translateX(0)}50%{transform:translateX(-7px)}}
@keyframes blink{0%,94%,100%{transform:scaleY(0)}96%,98%{transform:scaleY(1)}}
@keyframes steamR{0%,100%{opacity:.3;transform:translateY(0)}50%{opacity:.9;transform:translateY(-3px)}}
@keyframes ecgM{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.35}}
@keyframes fadeIn{from{opacity:0}to{opacity:1}}
@keyframes popUp{from{opacity:0;transform:scale(.92) translateY(8px)}to{opacity:1;transform:scale(1) translateY(0)}}
@keyframes confFall{0%{transform:translateY(-10px) rotate(0deg);opacity:1}100%{transform:translateY(260px) rotate(360deg);opacity:.7}}
@keyframes eqD{0%,100%{transform:scaleY(.4)}50%{transform:scaleY(1)}}
@keyframes spin{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){.app *{animation:none!important;transition:none!important}}
`;
