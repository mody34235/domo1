/* ═══════════════════════════════════════════════════
   MuseAI — app.js  
   Application Logic: UI, Generation, Evaluation
   No external API required — all data is pre-built
   for demonstration purposes.
═══════════════════════════════════════════════════ */

// ── APP STATE ────────────────────────────────────
const sessionHistory = { generated: [], evaluated: [] };
const evalHistoryArr = [];

// ── INIT ─────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  setupMoodChips('moodGrid');
  setupMoodChips('recMoodGrid');
  setupInstrumentChips();
});

// ── TAB NAVIGATION ────────────────────────────────
function switchTab(name, el) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-pill').forEach(p => p.classList.remove('active'));
  const panel = document.getElementById('tab-' + name);
  if (panel) panel.classList.add('active');
  if (el)   el.classList.add('active');
}

function switchTabDirect(name) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-pill').forEach(p => {
    const active = p.getAttribute('onclick')?.includes(`'${name}'`);
    p.classList.toggle('active', !!active);
  });
  const panel = document.getElementById('tab-' + name);
  if (panel) panel.classList.add('active');
}

// ── CHIP / PILL SETUP ─────────────────────────────
function setupMoodChips(gridId) {
  const chips = document.querySelectorAll(`#${gridId} .mood-chip`);
  chips.forEach(chip => {
    chip.addEventListener('click', () => {
      chips.forEach(c => c.classList.remove('selected'));
      chip.classList.add('selected');
    });
  });
}

function setupInstrumentChips() {
  document.querySelectorAll('#instrumentGrid .inst-pill').forEach(pill => {
    pill.addEventListener('click', () => pill.classList.toggle('selected'));
  });
}

// ── DEMO DATA BANK ────────────────────────────────
// Pre-built song outputs indexed by mood

const DEMO_SONGS = {
  Melancholic: {
    title: "Fading Echoes",
    tempo: "76 BPM — slow ballad",
    songKey: "A Minor",
    genre: "Indie",
    mood: "Melancholic",
    arrangement: "Sparse piano opens, strings enter at the pre-chorus, full band swells in the bridge before a stripped-back final chorus.",
    producerNotes: "Use heavy reverb on the piano (plate reverb, 2.5s decay). Vocal sits slightly recessed in the mix. Strings panned wide at ±45°.",
    lyrics: {
      sections: [
        { label: "Verse 1", lines: [
          "The rain taps softly on the windowpane,",
          "An old song plays in some forgotten key,",
          "Your coffee cup still sits beside the drain,",
          "A small reminder of what used to be."
        ]},
        { label: "Chorus", lines: [
          "I keep your memory like a fading light,",
          "It glows just long enough to hold the night,",
          "And every season carries something new,",
          "But none of them have learned to look like you."
        ]},
        { label: "Verse 2", lines: [
          "The city moves through amber afternoon,",
          "I walk the streets where we used to belong,",
          "The corner café changed its tune too soon,",
          "But I still hear the echo of your song."
        ]},
        { label: "Bridge", lines: [
          "Maybe grief is just love with nowhere left to go,",
          "A river searching for a sea it'll never know,",
          "I'm not broken — just bent by the weight of time,",
          "Still finding you in every unfinished rhyme."
        ]},
        { label: "Chorus", lines: [
          "I keep your memory like a fading light,",
          "It glows just long enough to hold the night,",
          "And every season carries something new,",
          "But none of them have learned to look like you."
        ]}
      ]
    },
    chords: [
      { chord: "Am", beat: "1" }, { chord: "F", beat: "2" },
      { chord: "C", beat: "3" }, { chord: "G", beat: "4" },
      { chord: "Dm7", beat: "5" }, { chord: "E7", beat: "6" }
    ]
  },
  Euphoric: {
    title: "Golden Hour Rush",
    tempo: "128 BPM — driving dance",
    songKey: "D Major",
    genre: "Electronic",
    mood: "Euphoric",
    arrangement: "Four-on-the-floor kick from bar 1. Synth lead drops at bar 9. Full breakdown at bar 33. Second drop hits harder with added sub bass.",
    producerNotes: "Sidechain the pads to the kick at 4:1 ratio. Supersaw lead at ±12 semitone detune. Sub bass sits at 50–80 Hz.",
    lyrics: {
      sections: [
        { label: "Verse 1", lines: [
          "Lights are painting every corner gold,",
          "Every heartbeat playing in the cold,",
          "We don't stop we just keep chasing dawn,",
          "Even when the night decides to carry on."
        ]},
        { label: "Pre-Chorus", lines: [
          "Can you feel it rising in your chest?",
          "This electric current through the rest,",
          "We are woven into something true,",
          "Every colour amplified and new."
        ]},
        { label: "Chorus", lines: [
          "Golden hour rushing through our veins tonight,",
          "We're alive in every colour, every light,",
          "Let the music break the walls we thought were real,",
          "This is everything we needed, this is how we feel!"
        ]},
        { label: "Bridge", lines: [
          "Gravity has let us go,",
          "We are shining, we are flow,",
          "Drop the weight and let it show,",
          "Watch us burn and watch us glow."
        ]},
        { label: "Chorus", lines: [
          "Golden hour rushing through our veins tonight,",
          "We're alive in every colour, every light,",
          "Let the music break the walls we thought were real,",
          "This is everything we needed, this is how we feel!"
        ]}
      ]
    },
    chords: [
      { chord: "D", beat: "1" }, { chord: "A", beat: "2" },
      { chord: "Bm", beat: "3" }, { chord: "G", beat: "4" },
      { chord: "F#m", beat: "5" }, { chord: "Em7", beat: "6" }
    ]
  },
  Motivational: {
    title: "Rise Without Apology",
    tempo: "112 BPM — anthemic rock",
    songKey: "E Major",
    genre: "Rock",
    mood: "Motivational",
    arrangement: "Distorted guitars power chord intro. Clean verse. Pre-chorus builds with layered backing vocals. Massive chorus wall of sound.",
    producerNotes: "Double-track the electric guitar (left and right -0.5/+0.5 cents). Snare hits at 200 Hz boost +4 dB. Chorus vocals stacked 4 layers.",
    lyrics: {
      sections: [
        { label: "Verse 1", lines: [
          "They said your dream was just a little too tall,",
          "That the world was built with walls not meant to fall,",
          "But every time they told you what you couldn't be,",
          "You wrote it in your journal and you turned the key."
        ]},
        { label: "Chorus", lines: [
          "Rise without apology, claim the space you earned,",
          "Every scar a lesson and every fall a turn,",
          "The summit's not a gift it's what you chose to climb,",
          "Rise — this is your moment, and this is your time."
        ]},
        { label: "Verse 2", lines: [
          "The morning comes for those who choose to stay,",
          "Not the ones who let the doubt decide their day,",
          "You are the proof that pressure makes the diamond shine,",
          "So break the mould and cross the finish line."
        ]},
        { label: "Bridge", lines: [
          "You are not the voice inside your head,",
          "You are the fire where the fear is fed,",
          "Stand up, speak up, let the world be clear,",
          "The version of you that you need is here."
        ]},
        { label: "Chorus", lines: [
          "Rise without apology, claim the space you earned,",
          "Every scar a lesson and every fall a turn,",
          "The summit's not a gift it's what you chose to climb,",
          "Rise — this is your moment, and this is your time."
        ]}
      ]
    },
    chords: [
      { chord: "E", beat: "1" }, { chord: "B", beat: "2" },
      { chord: "C#m", beat: "3" }, { chord: "A", beat: "4" },
      { chord: "F#m", beat: "5" }, { chord: "B7", beat: "6" }
    ]
  },
  Peaceful: {
    title: "Still Water Morning",
    tempo: "62 BPM — ambient folk",
    songKey: "G Major",
    genre: "Folk",
    mood: "Peaceful",
    arrangement: "Solo fingerpicked acoustic guitar opens. Soft cello joins at verse 2. Flute adds colour during the bridge. No drums — only hand percussion.",
    producerNotes: "Record vocals close-mic at 6 inches (intimacy). Acoustic guitar DI + room mic blend 60/40. Add gentle tape saturation on the master bus.",
    lyrics: {
      sections: [
        { label: "Verse 1", lines: [
          "Mist is rolling off the edge of the lake,",
          "A heron stands where the willows softly shake,",
          "Morning settles like a sigh on the land,",
          "And I am finally learning to understand."
        ]},
        { label: "Chorus", lines: [
          "Still water, still mind, still morning light,",
          "The world is gentler than it was last night,",
          "I lay my worries down beside this shore,",
          "And find that I don't need to carry them anymore."
        ]},
        { label: "Verse 2", lines: [
          "The kettle sings its slow and certain note,",
          "A dragonfly stitches along the moat,",
          "My hands around the warmth of something known,",
          "This ordinary magic I call home."
        ]},
        { label: "Bridge", lines: [
          "Peace is not the absence of the storm,",
          "It's knowing you can shelter, keep you warm,",
          "It's this: the breath before the next inhale,",
          "A pause so full it doesn't need a tale."
        ]},
        { label: "Chorus", lines: [
          "Still water, still mind, still morning light,",
          "The world is gentler than it was last night,",
          "I lay my worries down beside this shore,",
          "And find that I don't need to carry them anymore."
        ]}
      ]
    },
    chords: [
      { chord: "G", beat: "1" }, { chord: "D", beat: "2" },
      { chord: "Em7", beat: "3" }, { chord: "Cadd9", beat: "4" },
      { chord: "Am7", beat: "5" }, { chord: "D7", beat: "6" }
    ]
  }
};

const DEFAULT_DEMO = DEMO_SONGS.Melancholic;

// Demo evaluation results
const DEMO_EVALS = [
  {
    moodAccuracy: 8, creativity: 7, overallScore: 8,
    feedback: "The lyrics demonstrate a strong emotional through-line with vivid imagery and a consistent melancholic tone. The bridge elevates the composition with a philosophical turn that avoids cliché.",
    strengths: ["Strong central metaphor throughout", "Consistent emotional register", "Effective use of sensory detail"],
    improvements: ["Pre-chorus could develop more harmonic tension", "Consider a key change at the final chorus"],
    verdictLine: "A quietly devastating composition — the kind that improves with repeated listening.",
    suggestedChords: [
      { chord: "Am", function: "Tonic minor — emotional ground" },
      { chord: "F", function: "Subdominant — warmth and resolution" },
      { chord: "C", function: "Relative major — momentary brightness" },
      { chord: "E7", function: "Dominant seventh — pull back to sadness" }
    ]
  },
  {
    moodAccuracy: 9, creativity: 8, overallScore: 9,
    feedback: "Exceptional mood capture. The lyrical imagery consistently reinforces the stated emotional context. Word choices feel intentional and the rhyme scheme supports rather than constrains the writing.",
    strengths: ["Outstanding mood alignment", "Fresh metaphors, avoids clichés", "Strong structural arc"],
    improvements: ["Verse 2 feels slightly rushed", "More contrast between sections would help"],
    verdictLine: "One of those rare submissions where every word earns its place.",
    suggestedChords: [
      { chord: "Dm", function: "Dark tonic — sets the emotional stage" },
      { chord: "Bb", function: "Subdominant — warmth amid the dark" },
      { chord: "Gm", function: "Minor mediant — deepens the mood" },
      { chord: "A7", function: "Dominant pull — restless tension" }
    ]
  }
];

let evalDemoIdx = 0;

// Demo recommendations
const DEMO_RECS = {
  Focused: {
    playlistTheme: "Deep Work Frequencies",
    moodProfile: "Your context suggests a need for sustained cognitive engagement with minimal distraction. The ideal sonic environment balances rhythmic consistency with harmonic subtlety.",
    curatorNote: "Music that thinks alongside you — not for you.",
    recommendations: [
      { title: "Experience", artist: "Ludovico Einaudi", album: "In a Time Lapse", year: "2013", genre: "Neo-Classical", mood: "Focused", matchReason: "Gentle repetitive piano motifs that aid focus without demanding attention", matchScore: 97, emoji: "🎹" },
      { title: "Comptine d'un autre été", artist: "Yann Tiersen", album: "Amélie OST", year: "2001", genre: "Classical/Film", mood: "Focused", matchReason: "Hypnotic rhythmic patterns create ideal concentration flow", matchScore: 94, emoji: "🎵" },
      { title: "Intro", artist: "The xx", album: "xx", year: "2009", genre: "Indie", mood: "Calm/Focused", matchReason: "Sparse arrangement leaves cognitive space for deep work", matchScore: 91, emoji: "🎸" },
      { title: "Holocene", artist: "Bon Iver", album: "Bon Iver, Bon Iver", year: "2011", genre: "Indie Folk", mood: "Contemplative", matchReason: "Complex layering rewards passive listening while sustaining focus", matchScore: 89, emoji: "🌲" },
      { title: "Svefn-g-englar", artist: "Sigur Rós", album: "Ágætis byrjun", year: "1999", genre: "Post-Rock", mood: "Ethereal", matchReason: "Ambient soundscape eliminates distraction through sonic immersion", matchScore: 87, emoji: "❄️" },
      { title: "Nuvole Bianche", artist: "Ludovico Einaudi", album: "Una Mattina", year: "2004", genre: "Neo-Classical", mood: "Peaceful/Focused", matchReason: "Flowing piano meditation supports sustained attention states", matchScore: 85, emoji: "☁️" },
      { title: "Re: Stacks", artist: "Bon Iver", album: "For Emma, Forever Ago", year: "2007", genre: "Folk", mood: "Introspective", matchReason: "Repetitive guitar figure and hushed vocals create meditative focus environment", matchScore: 82, emoji: "🍂" },
      { title: "Motion Picture Soundtrack", artist: "Radiohead", album: "Kid A", year: "2000", genre: "Electronic/Art Rock", mood: "Contemplative", matchReason: "Unconventional harmony and space-rich production aids divergent thinking", matchScore: 79, emoji: "🌌" }
    ]
  },
  Calm: {
    playlistTheme: "Still Water Sessions",
    moodProfile: "Your listening profile favours gentle sonic textures that support rest and decompression. Acoustic warmth and minimal percussion create the ideal environment.",
    curatorNote: "Let the music breathe — and breathe with it.",
    recommendations: [
      { title: "The Night We Met", artist: "Lord Huron", album: "Strange Trails", year: "2015", genre: "Indie Folk", mood: "Nostalgic/Calm", matchReason: "Gentle reverb and slow tempo create a warm, reflective atmosphere", matchScore: 96, emoji: "🌙" },
      { title: "Skinny Love", artist: "Bon Iver", album: "For Emma, Forever Ago", year: "2007", genre: "Folk", mood: "Bittersweet", matchReason: "Raw acoustic intimacy paired with emotional restraint", matchScore: 92, emoji: "🍃" },
      { title: "Bloom", artist: "The Paper Kites", album: "Twelvefour", year: "2013", genre: "Indie Folk", mood: "Warm/Calm", matchReason: "Minimalist guitar and vocal pairing perfect for unwinding", matchScore: 90, emoji: "🌸" },
      { title: "First Day of My Life", artist: "Bright Eyes", album: "I'm Wide Awake, It's Morning", year: "2005", genre: "Folk", mood: "Hopeful", matchReason: "Simple chord progression and earnest delivery feel genuinely soothing", matchScore: 87, emoji: "🌅" },
      { title: "Slow Motion", artist: "Trey Songz", album: "Ready", year: "2009", genre: "R&B", mood: "Smooth", matchReason: "Melodic warmth and controlled energy match calm listening states", matchScore: 82, emoji: "🎶" },
      { title: "Vienna", artist: "Billy Joel", album: "The Stranger", year: "1977", genre: "Piano Pop", mood: "Reflective", matchReason: "Philosophical lyrical content and mellow piano suit reflective calm", matchScore: 80, emoji: "🎹" },
      { title: "Lover You Should've Come Over", artist: "Jeff Buckley", album: "Grace", year: "1994", genre: "Art Rock", mood: "Melancholic/Calm", matchReason: "Timeless emotional depth without overwhelming sonic density", matchScore: 78, emoji: "🕯️" },
      { title: "Bravado", artist: "Lorde", album: "Pure Heroine", year: "2013", genre: "Electropop", mood: "Calm/Reflective", matchReason: "Minimal production and introspective lyrics ease the listener into stillness", matchScore: 75, emoji: "🌫️" }
    ]
  }
};

// ── GENERATE SONG (Demo Mode) ─────────────────────
async function generateSong() {
  const ctx       = document.getElementById('songContext').value.trim();
  const mood      = document.querySelector('#moodGrid .mood-chip.selected')?.dataset.mood || 'Melancholic';
  const genre     = document.getElementById('genre').value;
  const key       = document.getElementById('musicalKey').value;
  const structure = document.getElementById('structure').value;
  const instruments = Array.from(document.querySelectorAll('#instrumentGrid .inst-pill.selected'))
                        .map(p => p.dataset.inst).join(', ') || 'Piano, Drums';

  setLoading('genLoading', 'generateBtn', true);
  document.getElementById('lyricsOutput').innerHTML =
    '<span class="output-placeholder"><span class="spinner"></span> Composing your song…</span>';
  document.getElementById('chordsOutput').innerHTML =
    '<span style="color:var(--text3);font-size:0.85rem;font-family:var(--font-mono)">Generating chord progression…</span>';

  // Simulate processing delay
  await delay(1600);

  // Pick best matching demo data
  const data = { ...(DEMO_SONGS[mood] || DEFAULT_DEMO) };
  data.genre   = genre;
  data.songKey = key;
  data.mood    = mood;

  // ── Render Lyrics ──
  let lyricsHtml = '<div class="lyrics-block">';
  (data.lyrics?.sections || []).forEach(sec => {
    lyricsHtml += `<div class="lyrics-section">
      <div class="lyrics-section-label">[${sec.label}]</div>
      ${(sec.lines || []).map(l => `<div>${escHtml(l)}</div>`).join('')}
    </div>`;
  });
  lyricsHtml += '</div>';
  const lo = document.getElementById('lyricsOutput');
  lo.innerHTML = lyricsHtml;
  lo.classList.add('has-content');

  // ── Render Chords ──
  let chordsHtml = '<div class="chord-progression">';
  (data.chords || []).forEach(c => {
    chordsHtml += `<div class="chord-pill">${escHtml(c.chord)}<span class="chord-beat">beat ${c.beat}</span></div>`;
  });
  chordsHtml += '</div>';
  chordsHtml += `<div class="tooltip-text" style="margin-top:0.7rem">
    🎹 Key: ${data.songKey} &nbsp;|&nbsp; ⏱ ${data.tempo} &nbsp;|&nbsp; 🎸 ${instruments}
  </div>`;
  document.getElementById('chordsOutput').innerHTML = chordsHtml;

  // ── Song Info ──
  const infoCard = document.getElementById('songInfoCard');
  if (infoCard) {
    infoCard.style.display = 'block';
    document.getElementById('songInfoOutput').innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.75rem">
        <span class="badge badge-blue">🎵 ${escHtml(data.title)}</span>
        <span class="badge badge-purple">🎹 ${data.songKey}</span>
        <span class="badge badge-green">⏱ ${escHtml(data.tempo)}</span>
        <span class="badge badge-amber">🎸 ${genre}</span>
        <span class="badge badge-blue">😊 ${mood}</span>
      </div>
      <div style="margin-bottom:0.4rem;font-size:0.85rem">
        <strong style="color:var(--text)">Arrangement:</strong>
        <span style="color:var(--text2)"> ${escHtml(data.arrangement || '')}</span>
      </div>
      <div style="font-size:0.85rem">
        <strong style="color:var(--text)">Producer Notes:</strong>
        <span style="color:var(--text2)"> ${escHtml(data.producerNotes || '')}</span>
      </div>`;
  }

  // ── Boot Audio Player ──
  buildMusicPlayer(data);

  // ── History ──
  sessionHistory.generated.unshift({
    title: data.title, mood, genre,
    time: new Date().toLocaleTimeString(),
    context: ctx || `${mood} ${genre} song in ${key}`
  });
  updateHistory();

  // ── Cache for evaluate tab ──
  window._lastLyrics = (data.lyrics?.sections || []).map(s => (s.lines || []).join('\n')).join('\n\n');
  window._lastMood   = mood;

  setLoading('genLoading', 'generateBtn', false);
}

function evaluateFromGenerate() {
  if (!window._lastLyrics) { alert('Generate a song first.'); return; }
  document.getElementById('evalLyrics').value = window._lastLyrics;
  document.getElementById('evalMood').value   = window._lastMood || '';
  switchTabDirect('evaluate');
}

// ── EVALUATE SONG (Demo Mode) ─────────────────────
async function evaluateSong() {
  const lyrics = document.getElementById('evalLyrics').value.trim();
  const mood   = document.getElementById('evalMood').value.trim() || 'General';
  const genre  = document.getElementById('evalGenre').value;

  if (!lyrics) { alert('Please enter lyrics to evaluate.'); return; }

  setLoading('evalLoading', 'evalBtn', true);
  const ph = document.getElementById('evalPlaceholder');
  const ss = document.getElementById('scoreSection');
  if (ph) { ph.style.display = 'block'; ph.textContent = 'Analysing composition…'; ph.style.color = ''; }
  if (ss) ss.style.display = 'none';

  await delay(1800);

  const d = DEMO_EVALS[evalDemoIdx % DEMO_EVALS.length];
  evalDemoIdx++;

  if (ph) ph.style.display = 'none';
  if (ss) ss.style.display = 'block';

  const setScore = (id, fillId, val) => {
    const el = document.getElementById(id);
    if (el) {
      el.textContent = `${val}/10`;
      el.className   = 'score-value ' + (val >= 8 ? 'good' : val >= 6 ? 'mid' : 'low');
    }
    setTimeout(() => {
      const f = document.getElementById(fillId);
      if (f) f.style.width = (val * 10) + '%';
    }, 80);
  };

  setScore('scoreMood',       'fillMood',       d.moodAccuracy);
  setScore('scoreCreativity', 'fillCreativity', d.creativity);
  setScore('scoreOverall',    'fillOverall',    d.overallScore);

  document.getElementById('evalFeedback').innerHTML = `
    <div style="font-style:italic;color:var(--text);margin-bottom:0.7rem;font-family:var(--font-display)">"${escHtml(d.verdictLine)}"</div>
    <div style="margin-bottom:0.75rem;color:var(--text2);font-size:0.86rem">${escHtml(d.feedback)}</div>
    <div style="display:flex;gap:1.5rem;flex-wrap:wrap;font-size:0.8rem">
      <div>
        <div style="font-family:var(--font-mono);font-size:0.62rem;color:var(--accent3);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:0.3rem">✓ Strengths</div>
        ${(d.strengths || []).map(s => `<div style="color:var(--text2);margin-bottom:3px">• ${escHtml(s)}</div>`).join('')}
      </div>
      <div>
        <div style="font-family:var(--font-mono);font-size:0.62rem;color:var(--gold);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:0.3rem">→ Improve</div>
        ${(d.improvements || []).map(s => `<div style="color:var(--text2);margin-bottom:3px">• ${escHtml(s)}</div>`).join('')}
      </div>
    </div>`;

  const ec = document.getElementById('evalChords');
  const eo = document.getElementById('evalChordsOutput');
  if (ec && eo && d.suggestedChords?.length) {
    ec.style.display = 'block';
    eo.innerHTML = d.suggestedChords.map(c =>
      `<div class="chord-pill">${escHtml(c.chord)}<span class="chord-beat">${escHtml(c.function)}</span></div>`
    ).join('');
  }

  const snippet = lyrics.substring(0, 58);
  evalHistoryArr.unshift({ mood, score: d.overallScore, time: new Date().toLocaleTimeString(), snippet });
  sessionHistory.evaluated.unshift({ mood, score: d.overallScore, time: new Date().toLocaleTimeString() });
  updateEvalHistory();
  updateHistory();

  setLoading('evalLoading', 'evalBtn', false);
}

function updateEvalHistory() {
  if (!evalHistoryArr.length) return;
  const container = document.getElementById('evalHistory');
  if (!container) return;
  container.innerHTML = evalHistoryArr.slice(0, 6).map(e => `
    <div style="display:flex;justify-content:space-between;align-items:center;padding:0.5rem 0;border-bottom:1px solid var(--border);font-size:0.78rem">
      <div style="color:var(--text2);flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--font-mono)">${escHtml(e.snippet)}…</div>
      <div style="display:flex;gap:0.4rem;align-items:center;flex-shrink:0;margin-left:0.75rem">
        <span class="badge ${e.score >= 8 ? 'badge-green' : e.score >= 6 ? 'badge-amber' : 'badge-purple'}">${e.score}/10</span>
        <span style="color:var(--text3);font-family:var(--font-mono);font-size:0.65rem">${e.time}</span>
      </div>
    </div>`).join('');
}

// ── RECOMMEND (Demo Mode) ─────────────────────────
async function getRecommendations() {
  const mood    = document.querySelector('#recMoodGrid .mood-chip.selected')?.dataset.mood || 'Focused';

  setLoading('recLoading', 'recBtn', true);
  document.getElementById('recOutput').innerHTML =
    '<div style="color:var(--text3);font-size:0.85rem;font-family:var(--font-mono)"><span class="spinner"></span> Curating your playlist…</div>';

  await delay(1400);

  const d    = DEMO_RECS[mood] || DEMO_RECS.Focused;
  const recs = d.recommendations || [];

  const cnt = document.getElementById('recCount');
  if (cnt) cnt.textContent = `${recs.length} songs`;

  const colors = ['#0ea5e9', '#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#3b82f6', '#ec4899'];
  document.getElementById('recOutput').innerHTML = recs.map((r, i) => `
    <div class="rec-card">
      <div class="rec-art" style="background:${colors[i % colors.length]}22;color:${colors[i % colors.length]}">${r.emoji || '🎵'}</div>
      <div class="rec-info">
        <div class="rec-title">${escHtml(r.title)}</div>
        <div class="rec-meta">${escHtml(r.artist)} · ${escHtml(r.album)} · ${r.year}</div>
        <div class="rec-tags">
          <span class="rec-tag">${escHtml(r.genre)}</span>
          <span class="rec-tag">${escHtml(r.mood)}</span>
        </div>
        <div style="font-size:0.74rem;color:var(--text2);margin-top:3px">${escHtml(r.matchReason)}</div>
      </div>
      <div class="rec-match">${r.matchScore}%</div>
    </div>`).join('');

  const ma = document.getElementById('moodAnalysis');
  if (ma) ma.innerHTML = `
    <div style="margin-bottom:0.65rem;color:var(--text);font-size:0.86rem"><strong>Playlist:</strong> "${escHtml(d.playlistTheme)}"</div>
    <div style="font-size:0.85rem;line-height:1.75;color:var(--text2)">${escHtml(d.moodProfile)}</div>
    <div style="margin-top:0.7rem;font-size:0.78rem;color:var(--text3);font-style:italic;font-family:var(--font-mono)">"${escHtml(d.curatorNote)}"</div>`;

  setLoading('recLoading', 'recBtn', false);
}

// ── CI/CD PIPELINE SIMULATION ─────────────────────
function runPipeline() {
  const stages    = ['ps1','ps2','ps3','ps4','ps5'];
  const lines     = ['pl1','pl2','pl3','pl4'];
  const statuses  = ['✓ Triggered', '✓ 12s', '✓ 38s · 47 tests', '✓ 1m 04s', '✓ Live'];

  // Reset all to idle
  stages.forEach((id, i) => {
    const el = document.getElementById(id);
    if (el) {
      el.className = 'pipeline-stage';
      const st = el.querySelector('.ps-status');
      if (st) st.textContent = '…';
    }
  });
  lines.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.className = 'pipeline-line';
  });

  // Animate each stage sequentially
  stages.forEach((id, i) => {
    setTimeout(() => {
      const el = document.getElementById(id);
      if (el) {
        el.className = 'pipeline-stage running';
        const st = el.querySelector('.ps-status');
        if (st) st.textContent = '● Running…';
      }

      setTimeout(() => {
        const el = document.getElementById(id);
        if (el) {
          el.className = 'pipeline-stage done';
          const st = el.querySelector('.ps-status');
          if (st) st.textContent = statuses[i];
        }
        if (lines[i]) {
          const ln = document.getElementById(lines[i]);
          if (ln) ln.className = 'pipeline-line done';
        }

        // Add new run to history
        if (i === stages.length - 1) {
          addRunToHistory();
        }
      }, 1000);

    }, i * 1500);
  });
}

function addRunToHistory() {
  const list = document.getElementById('runList');
  if (!list) return;
  const num = Math.floor(Math.random() * 5) + 48;
  const now = new Date().toLocaleTimeString();
  const newRun = document.createElement('div');
  newRun.className = 'run-item success';
  newRun.style.animation = 'fadeIn 0.4s ease';
  newRun.innerHTML = `
    <div class="run-icon" style="color:var(--accent3)">✓</div>
    <div class="run-info">
      <div class="run-id">#${num} · main · demo: pipeline simulation</div>
      <div class="run-meta">Just now · ${Math.floor(Math.random()*50+90)}s · @demo-user</div>
    </div>
    <div class="run-badge success-badge">passed</div>`;
  list.insertBefore(newRun, list.firstChild);
  if (list.children.length > 6) list.removeChild(list.lastChild);
}

// ── HELPERS ──────────────────────────────────────
function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

function setLoading(loadId, btnId, active) {
  const bar = document.getElementById(loadId);
  const btn = document.getElementById(btnId);
  if (bar) bar.classList.toggle('active', active);
  if (btn) {
    btn.disabled = active;
    const labels = {
      generateBtn: '<span>⚡</span> Generate Song',
      evalBtn:     '<span>📊</span> Evaluate Song',
      recBtn:      '<span>🔍</span> Get Recommendations'
    };
    btn.innerHTML = active
      ? '<span class="spinner"></span> Processing…'
      : (labels[btnId] || 'Submit');
  }
}

function copyOutput(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const text = el.innerText || el.textContent;
  navigator.clipboard.writeText(text).catch(() => {
    const tmp = document.createElement('textarea');
    tmp.value = text; document.body.appendChild(tmp);
    tmp.select(); document.execCommand('copy');
    document.body.removeChild(tmp);
  });
  const btn = event.currentTarget;
  const orig = btn.innerHTML;
  btn.innerHTML = '✓ Copied!';
  setTimeout(() => btn.innerHTML = orig, 1800);
}

function escHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

function updateHistory() {
  const gen = document.getElementById('historyGenerated');
  const ev  = document.getElementById('historyEvaluated');

  if (gen && sessionHistory.generated.length) {
    gen.innerHTML = sessionHistory.generated.map(g => `
      <div class="history-item">
        <div class="history-time">${g.time} · ${g.genre} · ${g.mood}</div>
        <div class="history-title">${escHtml(g.title || 'Untitled Song')}</div>
        <div class="history-preview">${escHtml(g.context)}</div>
      </div>`).join('');
  }

  if (ev && sessionHistory.evaluated.length) {
    ev.innerHTML = sessionHistory.evaluated.map(e => `
      <div class="history-item">
        <div class="history-time">${e.time}</div>
        <div class="history-title">Score: ${e.score}/10
          <span class="badge ${e.score >= 8 ? 'badge-green' : e.score >= 6 ? 'badge-amber' : 'badge-purple'}">${e.mood}</span>
        </div>
      </div>`).join('');
  }
}
