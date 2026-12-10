// Demo mode (?demo): plays sample visitor questions on the real lab map so the
// visitor story can be reviewed without a robot. Each scenario is a timeline of
// the events the robot would publish; nothing here is sent anywhere.

const START = {x: -1.4512, y: 3.0306, theta: 2.7525};   // a pose captured from the robot
const STEP_MS = 1700, CHARS_PER_S = 38;
const camera = '../data/object-novel-views-20261031/64-95cad5c2a1217961.webp';      // Coffee Maker
const shadowHand = '../data/object-novel-views-20261031/192-e4f0924cf63fdd5f.webp'; // Shadow hand
const nice = (name) => String(name).replaceAll('_', ' ').replace(/^./, c => c.toUpperCase());

export function start(api) {
  let history = [], turn = null, pose = {...START}, speaking = false, timers = [], playing = null, auto = false;
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const push = () => api.applySnapshot({type: 'snapshot', turns: [...history, turn].filter(Boolean),
    status: {agent: 'ready', microphone: 'unmuted', speaker: speaking},
    pose: {...pose, map: api.getMap()?.name, at: performance.now(), age: 0}});
  const distance = (node) => Math.hypot(node.x - pose.x, node.y - pose.y);
  const nearest = (names) => api.resolve(names).sort((a, b) => distance(a) - distance(b))[0];
  const where = (node) => api.zoneText(api.zoneAt(node)) || nice(node.parent || node.name);
  const step = (story) => { turn.story = [...turn.story, story]; push(); };
  const amend = (patch) => { turn.story = turn.story.map((s, i) => i === turn.story.length - 1 ? {...s, ...patch} : s); push(); };
  function type(field, text, done) {
    const start = turn[field] ? turn[field] + ' ' : '', began = performance.now();
    const tick = () => {
      const n = Math.min(text.length, Math.round((performance.now() - began) / 1000 * CHARS_PER_S * (field === 'question' ? 1.6 : 1)));
      turn[field] = start + text.slice(0, n); push();
      if (n < text.length) later(50, tick); else done?.();
    };
    tick();
  }
  function say(text, done) {
    turn.state = 'answering'; speaking = true;
    type('answer', text, () => { speaking = false; push(); done?.(); });
  }
  function finish() {
    turn.state = 'done'; speaking = false; push();
    playing = null; bar.querySelectorAll('button[data-key]').forEach(b => b.setAttribute('aria-pressed', 'false'));
    if (auto) later(5000, () => play(scenarios[(scenarios.findIndex(s => s.key === lastKey) + 1) % scenarios.length].key));
  }
  function drive(names, duration, onProgress, done) {
    const points = [pose, ...names.map(n => api.resolve([n]).find(p => p.place))].filter(Boolean);
    const legs = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
    const total = legs.reduce((a, b) => a + b, 0), began = performance.now();
    const tick = () => {
      const t = Math.min(1, (performance.now() - began) / duration);
      let along = t * total, i = 0;
      while (i < legs.length - 1 && along > legs[i]) along -= legs[i++];
      const a = points[i], b = points[i + 1], f = legs[i] ? Math.min(1, along / legs[i]) : 1;
      pose = {x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, theta: Math.atan2(b.y - a.y, b.x - a.x)};
      onProgress?.(t, total * (1 - t));
      push();
      if (t < 1) later(120, tick); else done?.();
    };
    tick();
  }
  function turnTo(theta, ms, done) {
    const from = pose.theta, began = performance.now();
    const tick = () => {
      const t = Math.min(1, (performance.now() - began) / ms);
      pose = {...pose, theta: from + (theta - from) * t}; push();
      if (t < 1) later(80, tick); else done?.();
    };
    tick();
  }

  const scenarios = [
    {key: 'where', label: 'Where is…?', question: 'Where are the humanoid robots?', run() {
      const names = ['Unitree H1 robot 1', 'Unitree H1 robot 2', 'Unitree H1 robot 3'];
      step({icon: 'hear', title: 'You asked where the **humanoid robots** are'});
      later(STEP_MS, () => {
        turn.state = 'thinking'; turn.targets = names;
        step({icon: 'remember', title: 'I checked my notes on the lab', detail: 'There are **3 Unitree H1** humanoid robots here',
          source: 'Lab equipment records'});
      });
      later(STEP_MS * 2, () => {
        const near = nearest(names), metres = Math.round(distance(near));
        step({icon: 'plan', title: `The nearest is in the **${where(near)}**, about **${metres} m** away`,
          detail: 'Highlighted on the map'});
        later(STEP_MS, () => {
          step(metres > 6
            ? {icon: 'point', title: 'That’s too far to point at clearly, so **I’m pointing the way**'}
            : {icon: 'point', title: 'It’s close by, so **I’m pointing at it**'});
          later(STEP_MS * .6, () => say(`There are three Unitree H1 humanoids in the ${where(near)}. ` +
            `The nearest is about ${metres} metres from here. Look where I'm pointing, and you can see them on the map.`, finish));
        });
      });
    }},
    {key: 'what', label: 'What is…?', question: 'What is the Shadow hand?', run() {
      step({icon: 'hear', title: 'You asked about the **Shadow hand**'});
      later(STEP_MS, () => {
        turn.state = 'thinking'; turn.targets = ['Shadow hand'];
        step({icon: 'remember', title: 'I found it in the lab’s records',
          detail: 'A robot hand built to **move like a human hand**, finger by finger',
          image: shadowHand, imageAlt: 'The Shadow hand in the lab', source: 'Lab equipment records'});
      });
      later(STEP_MS * 2.2, () => {
        const hand = nearest(['Shadow hand']);
        step({icon: 'plan', title: `It’s in the **${where(hand)}**, about **${Math.round(distance(hand))} m** away`,
          detail: 'Highlighted on the map'});
        later(STEP_MS * .6, () => say('The Shadow hand is a robotic hand built to move like a human hand, finger by finger. ' +
          `It's in the ${where(hand)}. Would you like me to take you there?`, finish));
      });
    }},
    {key: 'see', label: 'What do you see?', question: 'What can you see right now?', run() {
      step({icon: 'hear', title: 'You asked what I can **see**'});
      later(STEP_MS, () => {
        turn.state = 'thinking';
        step({icon: 'see', title: 'I looked through my **head camera**', image: camera,
          imageAlt: 'Camera view: a coffee maker on the kitchen counter', source: 'Demo: sample camera image'});
      });
      later(STEP_MS * 2.4, () => {
        turn.targets = ['Coffee Maker'];
        step({icon: 'decide', title: 'I recognised a **coffee maker** on the counter',
          detail: 'It matches what my map says is in the kitchen'});
        later(STEP_MS * .6, () => say('I can see the kitchen counter with a coffee maker on it. Fancy a coffee break?', finish));
      });
    }},
    {key: 'go', label: 'Take me there', question: 'Can you take me to the dexterous manipulation area?', run() {
      const route = ['kitchen', 'junction_2', 'junction_3', 'dexterous'];
      step({icon: 'hear', title: 'You asked me to take you to the **Dexterous** area'});
      later(STEP_MS, () => {
        turn.state = 'thinking'; turn.route = route; turn.targets = ['dexterous'];
        const stops = route.map(n => api.resolve([n])[0]).filter(Boolean);
        const metres = Math.round(stops.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - stops[i].x, p.y - stops[i].y), 0));
        step({icon: 'plan', title: 'I planned a route: **Kitchen → Dexterous**', detail: `About ${metres} m, shown on the map`});
      });
      later(STEP_MS * 2, () => {
        say('Sure, follow me!', () => {
          turn.state = 'thinking';
          step({icon: 'move', title: 'On my way, **follow me**', detail: 'Starting from the kitchen'});
          let warned = false;
          drive(route.slice(1), 9000, (t, left) => {
            if (!warned && t > .45) {
              warned = true;
              step({icon: 'warn', tone: 'warn', title: 'Someone was in my way, so **I went around**'});
              step({icon: 'move', title: 'Back on track', detail: ''});
            }
            amend({detail: `Now in the **${api.zoneText(api.zoneAt(pose)) || 'lab'}** · ${Math.max(0, Math.round(left))} m to go`});
          }, () => {
            amend({detail: 'Arrived'});
            step({icon: 'done', tone: 'done', title: '**We’re here**: the Dexterous area'});
            later(700, () => say('Here we are, the dexterous manipulation area.', finish));
          });
        });
      });
    }},
    {key: 'chat', label: 'Small talk', question: 'Hi Masar, how are you?', run() {
      step({icon: 'hear', title: 'I heard someone **on my left**',
        detail: 'My microphones can tell which direction a voice comes from'});
      later(STEP_MS, () => {
        step({icon: 'turn', title: 'So I **turned to face you**'});
        turnTo(pose.theta + Math.PI / 2, 1200);
      });
      later(STEP_MS * 2.2, () => {
        step({icon: 'talk', title: 'No lookup needed: **just chatting**'});
        later(STEP_MS * .5, () => say("Hi! I'm doing great, thanks for asking. I'm Masar, the lab's guide robot. " +
          'What would you like to see?', finish));
      });
    }},
    {key: 'oops', label: 'When it goes wrong', question: 'Can you show me the kettle?', run() {
      step({icon: 'hear', title: 'You asked me to show you a **kettle**'});
      later(STEP_MS, () => {
        turn.state = 'thinking';
        step({icon: 'remember', tone: 'warn', title: 'There’s **no kettle** in my records', detail: 'So I tried my camera instead'});
      });
      later(STEP_MS * 2, () => step({icon: 'see', tone: 'warn', title: 'My camera **couldn’t find one** nearby'}));
      later(STEP_MS * 3, () => {
        turn.targets = ['Coffee Maker'];
        step({icon: 'decide', title: 'The closest thing I know is the **coffee maker**, so I suggested that',
          detail: 'Highlighted on the map'});
        later(STEP_MS * .6, () => say("Sorry, I couldn't find a kettle here. There's a coffee maker on the kitchen counter, " +
          'though. Want me to point at it?', finish));
      });
    }},
  ];

  let lastKey = null;
  function play(key) {
    const scenario = scenarios.find(s => s.key === key);
    timers.forEach(clearTimeout); timers = [];
    if (turn) history = [...history, {...turn, state: turn.state === 'done' ? 'done' : 'interrupted'}].slice(-8);
    pose = {...START}; speaking = false; lastKey = key; playing = key;
    bar.querySelectorAll('button[data-key]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.key === key)));
    turn = {id: `demo-${Date.now()}`, at: Date.now() / 1000, question: '', answer: '', state: 'listening',
      targets: [], route: [], steps: [], story: []};
    push();
    type('question', scenario.question, () => scenario.run());
  }

  const bar = document.createElement('nav');
  bar.className = 'demo-bar'; bar.setAttribute('aria-label', 'Demo questions');
  const title = document.createElement('span'); title.className = 'demo-title'; title.textContent = 'Demo';
  bar.append(title);
  for (const s of scenarios) {
    const button = document.createElement('button'); button.type = 'button';
    button.dataset.key = s.key; button.textContent = s.label; button.setAttribute('aria-pressed', 'false');
    button.onclick = () => play(s.key);
    bar.append(button);
  }
  const autoButton = document.createElement('button'); autoButton.type = 'button'; autoButton.className = 'demo-auto';
  autoButton.textContent = 'Auto-play'; autoButton.setAttribute('aria-pressed', 'false');
  autoButton.onclick = () => {
    auto = !auto; autoButton.setAttribute('aria-pressed', String(auto));
    if (auto && !playing) play(scenarios[(scenarios.findIndex(s => s.key === lastKey) + 1) % scenarios.length].key);
  };
  bar.append(autoButton);
  document.body.append(bar);
  document.documentElement.classList.add('demo');

  api.loadMap()?.then?.(() => push());
  push();
  setInterval(push, 1000);  // a robot repeats its pose; keep the demo position live
  if (new URL(location.href).searchParams.get('demo') === 'auto') autoButton.click();
}
