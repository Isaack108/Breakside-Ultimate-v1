// The Breakside app: everything outside the page's markup and styles.

const COLORS = {
  orange: { label:'Orange', hex:'#E08A34', dim:'rgba(224,138,52,0.16)', desc:'Strength & Power' },
  skill:  { label:'Skill',  hex:'#8A6FD1', dim:'rgba(138,111,209,0.16)', desc:'Throwing, Footwork & Contested Disc' },
  blue:   { label:'Blue',   hex:'#3E7CB8', dim:'rgba(62,124,184,0.16)', desc:'Aerobic & Anaerobic Capacity' },
  red:    { label:'Red',    hex:'#C6413E', dim:'rgba(198,65,62,0.16)', desc:'Max CNS / Plyo / Speed' },
  green:  { label:'Green',  hex:'#4C9A6A', dim:'rgba(76,154,106,0.16)', desc:'Recovery / Mobility' }
};
// Intra-day sequencing: max-CNS work first, then skill quality while fresh,
// then strength, then conditioning, then recovery.
const COLOR_ORDER = ['red','skill','orange','blue','green'];
const TRAINABLE = ['orange','red','blue','skill'];

// `tier:'advanced'` on a category or an exercise hides it until the Foundation
// gate in the Athlete tab is passed. Everything untagged is Foundation-tier.
const EXERCISES = {
  orange: [
    { key:'squat_hinge', label:'Squat / Hinge', units:2, list:[
      {id:'o1', name:'Trap Bar Deadlift', vol:'4x5', ben:'Posterior chain power out of cuts'},
      {id:'o2', name:'Front Squat', vol:'4x5', ben:'Quad/core strength, jump-ball takeoff power'},
      {id:'o3', name:'Back Squat', vol:'4x5', ben:'Foundational lower-body strength base'}
    ]},
    { key:'unilateral', label:'Unilateral Leg', units:2, list:[
      {id:'o4', name:'Bulgarian Split Squat', vol:'4x6/side, 3010', ben:'Unilateral cutting-leg strength, ACL-protective'},
      {id:'o5', name:'Single-Leg RDL', vol:'3x8/side', ben:'Hip hinge stability, decel control'},
      {id:'o6', name:'Weighted Step-Up', vol:'3x8/side', ben:'Single-leg power for cutting & layouts'},
      {id:'o7', name:'Loaded Walking Lunge', vol:'3x10/side', ben:'Unilateral strength-endurance for repeated cuts'}
    ]},
    { key:'upper_pull', label:'Upper Pull', units:1, list:[
      {id:'o8', name:'Pull-Ups / Rows', vol:'4x6-8', ben:'Upper back strength, disc control'},
      {id:'o9', name:'Single-Arm DB Row', vol:'3x10/side', ben:'Unilateral pull, throwing-arm stability'}
    ]},
    { key:'upper_push', label:'Upper Push', units:1, list:[
      {id:'o10', name:'Incline DB Bench Press', vol:'4x8', ben:'Upper-body pushing strength, contact resilience'},
      {id:'o11', name:'Landmine Press', vol:'3x8/side', ben:'Unilateral push, shoulder stability reaching for layouts'}
    ]},
    { key:'core_power', label:'Core / Rotational Power', units:1, list:[
      {id:'o12', name:'Pallof Press (heavy)', vol:'3x10/side', ben:'Anti-rotation strength for disc release'},
      {id:'o13', name:'Cable Chop & Lift', vol:'3x8/side', ben:'Rotational power for hucks & layout throws'},
      {id:'o16', name:'Med-Ball Rotational Throw', vol:'4x5/side', ben:'Rate-of-force rotation — the throwing-power transfer lift'}
    ]},
    { key:'carry_finisher', label:'Loaded Carry', units:1, list:[
      {id:'o14', name:'Farmer Carry', vol:'3x40m', ben:'Grip, trunk stability, bracing under load'},
      {id:'o15', name:'Suitcase Carry', vol:'3x30m/side', ben:'Anti-lateral-flexion core strength'}
    ]},
    { key:'contrast_complex', label:'Strength-Power Contrast', units:2, tier:'advanced', supersedes:'squat_hinge', list:[
      {id:'o20', name:'Heavy Squat to Broad Jump Contrast', vol:'4x(3 squat @85% + 3 jumps)', ben:'Post-activation potentiation — strength expressed as speed'},
      {id:'o21', name:'Trap Bar Pull to Vertical Jump Contrast', vol:'4x(3 pull + 4 jumps)', ben:'Converts max pulling strength into jump-ball height'},
      {id:'o22', name:'Split Squat to Split Jump Contrast', vol:'3x(5/side + 5/side)', ben:'Unilateral contrast — the actual cutting expression'}
    ]}
  ],
  red: [
    // Acceleration leads: most cuts in ultimate are 5-20 m, and a full speed
    // day used to repeat the top-speed block instead of training the start.
    { key:'acceleration', label:'Acceleration', units:1, list:[
      {id:'r15', name:'Acceleration Sprints (10-20m)', vol:'6x15m, walk-back rest', ben:'First-step quickness — most cuts in ultimate are short'},
      {id:'r16', name:'Falling Starts to 10m', vol:'5x10m, full rest', ben:'Forward lean and first-step drive out of a stance'}
    ]},
    { key:'top_speed', label:'Top-End Speed', units:2, list:[
      {id:'r1', name:'Max Velocity Sprints', vol:'4-6x, 3-5min rest', ben:'Top-end speed — separating deep for hucks'},
      {id:'r2', name:'Flying 30s', vol:'4x30m fly, full rest', ben:'Maximal velocity exposure with a run-in'},
      {id:'r11', name:'Resisted Sled Sprints (10% BW)', vol:'5x20m, full rest', tier:'advanced', ben:'Horizontal force production for the first three steps'},
      {id:'r12', name:'Band-Assisted Overspeed Sprints', vol:'4x30m, full rest', tier:'advanced', ben:'Supramaximal stride rate — raises the speed ceiling'}
    ]},
    { key:'reactive_plyo', label:'Reactive Plyometrics', units:2, list:[
      {id:'r3', name:'Depth Jumps', vol:'3x5, <0.2s contact', ben:'Reactive strength — explosive first-step cuts'},
      {id:'r4', name:'Drop Catch / Reactive Bound', vol:'3x5', ben:'Elastic tendon stiffness, quick re-accel'},
      {id:'r5', name:'Single-Leg Bound', vol:'3x4/side', ben:'Explosive power, layout push-off strength'}
    ]},
    { key:'deceleration', label:'Deceleration', units:1, list:[
      {id:'r6', name:'Broad Jump to Stick', vol:'4x3', ben:'Deceleration & layout-landing safety'},
      {id:'r7', name:'Deceleration Sprints', vol:'6x15m + hard stop', ben:'Trains eccentric braking'},
      {id:'r8', name:'Lateral Bound to Stick', vol:'3x4/side', ben:'Single-leg absorption, ankle/knee resilience'}
    ]},
    { key:'multidirectional_cod', label:'Multi-Directional COD', units:1, list:[
      {id:'r9', name:'5-10-5 Pro Agility', vol:'4-6 reps', ben:'Multi-directional COD under game angles'},
      {id:'r10', name:'Cutting Drill vs. Cone', vol:'6-8 reps', ben:'Game-speed COD with disc-reading'}
    ]},
    // Replaces the foundation plyo block at the advanced tier. The two advanced
    // plyos live here: in the block this supersedes, they could never appear.
    { key:'contrast_reactive', label:'Advanced Reactive Work', units:2, tier:'advanced', supersedes:'reactive_plyo', list:[
      {id:'r20', name:'Depth Jump to Sprint Complex', vol:'4x(3 depth jumps + 20m sprint)', ben:'Potentiated acceleration — the deep-cut launch'},
      {id:'r21', name:'Heavy Sled Push to Free Sprint', vol:'4x(15m sled + 20m free)', ben:'Contrast accel — force then velocity'},
      {id:'r22', name:'Trap Bar Jump to Flying 20', vol:'4x(3 jumps + 20m fly)', ben:'Loaded jump potentiation into max velocity'},
      {id:'r13', name:'Depth Jump to Hurdle Hop', vol:'4x4, full rest', tier:'advanced', ben:'Chains absorption straight into re-projection'},
      {id:'r14', name:'Single-Leg Depth Drop to Bound', vol:'3x3/side', tier:'advanced', ben:'Highest-demand reactive work — needs a real landing base'}
    ]}
  ],
  blue: [
    { key:'rsa', label:'Repeat Sprint Ability', units:2, list:[
      {id:'b1', name:'RSA Sets', vol:'10x20m, 20s rest', ben:'Trains PCr resynthesis — mirrors point demand'},
      {id:'b8', name:'Suicide Sprints (10-20-30m)', vol:'6 reps, 30s rest', ben:'RSA with progressive distance — mirrors variable cut lengths'}
    ]},
    { key:'shuttle_conditioning', label:'Shuttle Conditioning', units:2, list:[
      {id:'b2', name:'Shuttle Run Ladders', vol:'4-6 reps, 90s rest', ben:'Repeated COD under fatigue'},
      {id:'b9', name:'300-Yard Shuttle Repeats', vol:'4 reps, 3 min rest', ben:'Longer-duration RSA, builds late-point fatigue resistance'}
    ]},
    { key:'aerobic_base', label:'Aerobic Base', units:1, list:[
      {id:'b4', name:'Long Aerobic Run/Bike', vol:'30-40 min Z2', ben:'Capillary density, faster between-point recovery'},
      {id:'b10', name:'Easy Bike or Swim (Z2)', vol:'30-40 min Z2', ben:'Aerobic base with no impact, easy on legs sore from practice'}
    ]},
    { key:'tempo', label:'Tempo Runs', units:1, list:[
      {id:'b3', name:'Tempo Runs (70%)', vol:'10x100m, 30s rest', ben:'Aerobic base without excess CNS cost'}
    ]},
    { key:'alt_modality', label:'Low-Impact Alternative', units:1, list:[
      {id:'b5', name:'Bike Sprint Intervals', vol:'8x15s, 45s rest', ben:'RSA stimulus, zero eccentric loading'},
      {id:'b6', name:'Assault Bike / Row Tabata', vol:'8x20s/10s', ben:'Anaerobic glycolytic capacity'}
    ]},
    { key:'game_specific', label:'Game-Specific', units:1, list:[
      {id:'b7', name:'Small-Sided Games (3v3)', vol:'4x4 min, 2 min rest', ben:'Sport-specific conditioning + decisions under fatigue'}
    ]},
    { key:'game_sim_rsa', label:'Game-Simulated RSA', units:2, tier:'advanced', supersedes:'rsa', list:[
      {id:'b20', name:'Point-Length Repeats (your logged points)', dyn:'point_repeat', vol:'', ben:'Work:rest built from your real logged point lengths, not a generic interval'},
      {id:'b21', name:'Point-Length Shuttle Sim', dyn:'point_shuttle', vol:'', ben:'Same duration as your actual points, with COD inside every rep'},
      {id:'b22', name:'Back-to-Back Point Sim (no sub)', dyn:'point_b2b', vol:'', ben:'Two points with no line change — the worst-case tournament demand'}
    ]}
  ],
  skill: [
    { key:'throwing_power', label:'Throwing Power & Mechanics', units:2, list:[
      {id:'s1', name:'Backhand Distance Ladder', vol:'5x6 throws, 20 to 45yd', ben:'Builds huck distance while mechanics stay clean'},
      {id:'s2', name:'Forehand Distance Ladder', vol:'5x6 throws, 15 to 40yd', ben:'Flick power — the limiting throw for most players'},
      {id:'s3', name:'Break-Mark Throws vs. Mark', vol:'4x10/side', ben:'Inside-out and around releases under a real mark'},
      {id:'s4', name:'Off-Hand Throw Reps', vol:'3x15 each shape', ben:'Contralateral control and shoulder balance'},
      {id:'s5', name:'Pulls / Long-Field Throws', vol:'12-15 pulls, full rest', ben:'Field-flipping pulls; loads the trunk rotationally'},
      {id:'s16', name:'Huck Reads to a Moving Cutter', vol:'20 throws, 2 shapes', tier:'advanced', ben:'Leading a live cutter, not a cone'}
    ]},
    { key:'footwork_cutting', label:'Footwork & Cutting Technique', units:1, list:[
      {id:'s6', name:'Cut-Timing Cone Reads', vol:'8-10 reps, walk-back rest', ben:'Times the cut to the thrower, not to the drill'},
      {id:'s7', name:'Fake-and-Go Combos', vol:'6x2/side', ben:'Sells the first move so the second one wins'},
      {id:'s8', name:'Ladder Footwork to Cut Exit', vol:'4x through + 10yd exit', ben:'Tidy feet into a real acceleration'},
      {id:'s9', name:'Mirror Defense Shuffle (partner)', vol:'6x15s', ben:'Reactive defensive footwork, hips square to the cutter'},
      {id:'s17', name:'Live 1v1 Cut Reads', vol:'8x2 reps', tier:'advanced', ben:'Full-speed cutting against a real defender'}
    ]},
    { key:'contested_disc', label:'Catching & Contested Disc', units:1, list:[
      {id:'s10', name:'Layout Practice (soft surface)', vol:'10-12 reps/side', ben:'Layout mechanics and safe landing, learned off hard ground'},
      {id:'s11', name:'Sky / Jump-Timing Reps', vol:'8-10 jump catches', ben:'Reads the disc at height and times the takeoff'},
      {id:'s12', name:'Box-Out & Body Position', vol:'6x2/side', ben:'Wins the space before the disc arrives'},
      {id:'s13', name:'One-Hand / Off-Balance Catches', vol:'3x15', ben:'Catch reliability when two hands are not an option'},
      {id:'s18', name:'Layout D Timing (live thrower)', vol:'10-12 reps', tier:'advanced', ben:'Bid timing at full speed — high-impact, needs a landing base'}
    ]},
    { key:'disc_conditioning', label:'Disc-in-Hand Conditioning', units:1, list:[
      {id:'s14', name:'Throw-and-Chase Continuous', vol:'6x60s, 60s rest', ben:'Holds skill quality under aerobic fatigue'},
      {id:'s15', name:'2-Person Marking Ladder', vol:'5x45s', ben:'Marking footwork while breathing hard'}
    ]}
  ],
  green: [
    { key:'posterior_chain_prehab', label:'Posterior Chain Prehab', units:2, list:[
      {id:'g1', name:'Nordic Curl (eccentric only)', vol:'3x3-5 slow', ben:'#1 evidence-backed hamstring-strain preventer'},
      {id:'g2', name:'Copenhagen Plank (bent-knee)', vol:'3x20-30s/side', ben:'Adductor resilience, prevents groin strains'}
    ]},
    { key:'ankle_calf', label:'Ankle & Calf Resilience', units:1, list:[
      {id:'g13', name:'Single-Leg Balance Reach', vol:'2x6 reaches/side', ben:'Ankle and knee control; balance training cuts ankle sprains'},
      {id:'g14', name:'Single-Leg Calf Raise (straight + bent knee)', vol:'2x12/side each', ben:'Calf and soleus strength for cutting, jumping and the Achilles'}
    ]},
    { key:'mobility_joint', label:'Joint Mobility', units:1, list:[
      {id:'g3', name:'90/90 Hip Switches', vol:'3x8/side', ben:'Restores hip rotation for low, wide cuts'},
      {id:'g4', name:'Ankle CARs + Banded Mob', vol:'2x10/side', ben:'Ankle mobility for cutting angles & landing'},
      {id:'g5', name:'Thoracic Spine Rotation', vol:'2x8/side', ben:'Rotational range for throwing mechanics'},
      {id:'g6', name:'World Greatest Stretch', vol:'2x5/side', ben:'Full-body dynamic mobility, warm-up staple'}
    ]},
    { key:'tissue_prep', label:'Tissue Quality', units:1, list:[
      {id:'g7', name:'Foam Roll / Fascia Release', vol:'5-10 min', ben:'Tissue quality, reduces DOMS compensation'},
      {id:'g11', name:'Lacrosse Ball Trigger Point (calves/glutes)', vol:'5-8 min', ben:'Targets deep tissue spots foam rolling misses'}
    ]},
    { key:'core_stability_iso', label:'Core Stability', units:1, list:[
      {id:'g9', name:'Pallof Press (iso hold)', vol:'3x10s x8', ben:'Low-level anti-rotation core priming'},
      {id:'g10', name:'Bird Dog / Dead Bug', vol:'2x8/side', ben:'Core-limb dissociation, low-back protection'}
    ]},
    { key:'downshift', label:'Nervous System Downshift', units:1, list:[
      {id:'g8', name:'Box Breathing / Nasal Walk', vol:'5-10 min', ben:'Parasympathetic downshift, speeds recovery'},
      {id:'g12', name:'Legs-Up-The-Wall + Slow Breathing', vol:'8-10 min', ben:'Passive parasympathetic recovery, drains leg swelling'}
    ]},
    { key:'warm_up', label:'Warm-Up', units:1, list:[
      {id:'g15', name:'Field Warm-Up', vol:'10-12 min', ben:'Raises temperature and rehearses landing and cutting; structured warm-ups cut injuries by about a third in field sports'},
      {id:'g16', name:'Gym Warm-Up', vol:'8-10 min', ben:'Mobility and ramp-up sets before the first lift'}
    ]}
  ]
};

// How to do each exercise: short cues (setup, the movement, the key safety
// point), shown when you tap an exercise in the Exercise Bank and in the panel
// that opens when you tap an exercise in a workout. Keyed by exercise id; an
// exercise without an entry just shows no cues.
const HOW_TO = {
  // Orange — strength & power
  o1: ['Stand in the middle of the bar, feet hip-width. Push your hips back and bend your knees to grip the handles, chest up and back flat.',
       'Take a big breath, brace your stomach and push the floor away until you stand tall. Hips and shoulders rise together.',
       'Lower by pushing your hips back first, and reset your brace every rep. Never let your lower back round.'],
  o2: ['Rest the bar on the front of your shoulders with your fingertips under it (or arms crossed), elbows high and pointing forward.',
       'Brace, then sit straight down between your heels with your chest up and knees tracking over your toes.',
       'Go as deep as you can while your back stays flat and your elbows stay up, then drive up through the whole foot.'],
  o3: ['Set the bar on your upper back, not your neck. Feet about shoulder-width, toes turned out slightly. Use safety pins or a spotter.',
       'Breathe in and brace, then sit down and back, knees following your toes.',
       'Reach at least parallel with a flat back, then stand up by driving the floor away.'],
  o4: ['Hold dumbbells at your sides. Put the top of your back foot on a bench and step the front foot out far enough to sink straight down.',
       'The tempo 3010 means 3 seconds down, no pause, 1 second up. Lower until your back knee nearly touches the floor.',
       'Push up through the front foot, keeping the front knee over the middle of the foot and your hips square.'],
  o5: ['Stand on one leg with a slight knee bend, holding a dumbbell in the opposite hand.',
       'Hinge at the hip, sending the free leg straight back as your chest lowers. Keep your hips level and pointing at the floor.',
       'Stop when you feel a hamstring stretch, then drive the hip forward to stand. Go slowly; balance is part of the work.'],
  o6: ['Use a box about knee height and hold dumbbells at your sides. Put your whole foot on the box.',
       'Lean slightly forward and drive through the top foot until you stand fully on the box. Do not push off the bottom foot.',
       'Lower slowly and finish all reps on one leg before switching.'],
  o7: ['Hold dumbbells at your sides and stand tall.',
       'Take a long step and lower until your back knee almost touches the ground, front knee over the foot.',
       'Push through the front foot and bring the back leg through into the next step. Count 10 steps per leg.'],
  o8: ['Hang with your hands just outside shoulder width and pull your shoulders down, away from your ears.',
       'Pull until your chin clears the bar, then lower all the way to a straight-arm hang. No kipping or swinging.',
       'If you cannot do 6 yet, use an assistance band, or do inverted rows under a bar with your body straight.'],
  o9: ['Put one hand and the same-side knee on a bench, back flat, with the dumbbell hanging under your shoulder.',
       'Pull the dumbbell toward your hip, keeping your elbow close, and squeeze your shoulder blade back.',
       'Lower to a full stretch without twisting your torso.'],
  o10: ['Set the bench to 30–45°. Start with the dumbbells at chest level, shoulder blades squeezed back and down, feet flat.',
        'Press up until your arms are straight, bringing the dumbbells slightly together.',
        'Lower for about 2 seconds to the sides of your chest, elbows about 45° from your body rather than flared out.'],
  o11: ['Hold the end of a barbell wedged in a landmine or a corner at shoulder height, in a half-kneeling or split stance.',
        'Brace and press up and forward until your arm is straight, letting the shoulder blade move with it.',
        'Lower under control. Keep your ribs down and do not lean back.'],
  o12: ['Stand side-on to a cable or band set at chest height, hands at your sternum, feet shoulder-width, knees soft.',
        'Press the handle straight out and hold 1–2 seconds without letting your torso turn toward the anchor.',
        'Bring it back slowly. Step farther from the anchor to make it harder.'],
  o13: ['Chop: with the cable set high, pull it diagonally down across your body to the opposite hip. Lift: set it low and pull from one hip diagonally up and across.',
        'Turn your hips and trunk together. Your arms stay long and just steer.',
        'Control the return. Do all reps in one direction, then switch sides.'],
  o16: ['Stand side-on to a solid wall about 1–2 m away, holding a 6–10 lb med ball at your back hip.',
        'Load the back hip, then turn your hips, trunk and arms in that order and throw the ball into the wall as hard as you can.',
        'Reset fully before each throw. Every rep should be max speed, so end the set when the throws slow down.'],
  o14: ['Pick up a heavy dumbbell or kettlebell in each hand, lifting with a flat back.',
        'Walk tall with short, quick steps, shoulders down and ribs stacked over your hips.',
        'Do not let the weights swing or your body lean. Set them down with a hip hinge.'],
  o15: ['Hold one heavy dumbbell or kettlebell in one hand only.',
        'Walk tall without leaning toward or away from the weight. Your trunk is working to stay straight.',
        'Switch hands for the other side.'],
  o20: ['Do 3 squats at about 85% of your max: heavy, but every rep crisp.',
        'Rack the bar and go straight into 3 max-effort broad jumps, swinging your arms and sticking each landing.',
        'Rest 3–4 minutes between rounds. If the jumps get shorter, end the set.'],
  o21: ['Do 3 heavy trap bar deadlifts, fast and crisp, not grinding.',
        'Then do 4 max-effort vertical jumps with an arm swing. Land softly with knees over toes and reset between jumps.',
        'Rest 3–4 minutes between rounds.'],
  o22: ['Do 5 heavy split squats on one leg while holding dumbbells.',
        'Put the weights down and do 5 split jumps on the same leg: jump straight up from the split stance and land softly in the same stance.',
        'Switch legs. Rest 2–3 minutes between rounds.'],

  // Red — max speed, plyometrics, deceleration, change of direction
  r15: ['Start in an athletic or staggered stance with a slight forward lean.',
        'Drive hard for the first three steps with big arm swings, pushing the ground back, and let your body rise gradually over 10–20 m.',
        'Walk back and go again. Every rep is full effort; stop the set when you start to slow.'],
  r16: ['Stand tall on your toes and lean forward from the ankles, keeping your body straight.',
        'When you are about to fall, explode into a sprint for 10 m, driving your knees and arms.',
        'Take full rest between reps so every start is sharp.'],
  r1: ['Warm up fully first, including 3–4 build-up runs at 70–90% speed.',
       'Accelerate over 20–30 m, then hold top speed for another 10–20 m. Run tall and relaxed, with fast arms and feet landing under your hips.',
       'Walk back and take the full 3–5 minutes of rest. Stop at any hamstring tightness, or when you start slowing down.'],
  r2: ['Set cones for a 20–30 m run-in, then a 30 m sprint zone.',
       'Build speed through the run-in so you reach the first cone near full speed, then sprint all-out through the zone.',
       'Slow down gradually after the last cone. Take full rest between reps.'],
  r11: ['Load the sled to about 10% of your bodyweight so it still looks like sprinting, not a grind. Attach it at your waist.',
        'From a staggered start, lean forward and drive the ground back with powerful steps for 20 m.',
        'Walk back and rest fully between reps.'],
  r12: ['A partner in front holds a long elastic band attached to your waist, or use a very gentle downhill.',
        'Let the band pull you just faster than your normal top speed. Keep your steps quick and under you; do not overstride.',
        'Keep the assist light and rest fully. Stop if your form breaks down.'],
  r3: ['Start on a low box, 12–18 in high. Step off; do not jump off.',
       'Land on the balls of both feet and rebound straight up as fast as you can, as if the ground is hot.',
       'Reset between reps. If you cannot rebound quickly or land quietly, use a lower box.'],
  r4: ['Drop catch: stand tall on your toes, then drop fast into an athletic quarter squat and stop dead, feet flat and knees over toes.',
       'Reactive bound: once the catch is solid, land the drop and bounce straight into a forward bound, spending as little time on the ground as possible.',
       'Keep every landing quiet and controlled.'],
  r5: ['From a standing start, push off one leg and hop forward and up, driving the opposite knee and arm.',
       'Land on the same leg and take off again right away, 4 hops in a row.',
       'Stick the last landing. Aim for distance with control.'],
  r13: ['Set a low hurdle or cone a short distance in front of a low box.',
        'Step off, land on both feet and rebound over the hurdle immediately, keeping ground contact short.',
        'Stay tall with knees and hips stacked. Only progress to this once your regular depth jumps are clean.'],
  r14: ['Step off a very low box (6–12 in) onto one leg.',
        'Absorb for a split second with your knee over your toes, then bound forward off the same leg and stick the landing.',
        'This is the most demanding jump in the bank. Take full rest and stop at the first sloppy landing.'],
  r6: ['Stand with feet hip-width, swing your arms back and jump forward as far as you can.',
       'Land on both feet with hips back and knees over toes, and hold the landing for 2 seconds without moving your feet.',
       'Reset between reps. A clean landing matters more than distance.'],
  r7: ['Sprint 15 m at close to full speed.',
       'Stop completely within 2–3 steps: lower your hips, shorten your steps and lean back slightly.',
       'Finish in an athletic stance with knees over toes. Walk back and recover fully.'],
  r8: ['Stand on one leg and push off sideways like a speed skater, jumping as far as you can.',
       'Land on the other leg with hip and knee bent and knee over your toes, and hold for 2 seconds.',
       'Bound back the other way. That is one rep on each leg.'],
  r9: ['Mark three lines 5 yd apart and start straddling the middle line in an athletic stance.',
       'Sprint 5 yd to one side and touch the line, sprint 10 yd to the far line and touch it, then sprint 5 yd back through the middle.',
       'Stay low through the turns and plant on the outside foot. Alternate the starting direction and rest 60–90 seconds.'],
  r10: ['Run at a cone, plant hard on your outside foot at the cone and cut into a sprint at 45° or 90°.',
        'Drop your hips before the cut and keep your knee over your foot, not caving inward.',
        'Mix directions and angles. With a thrower, catch a disc coming out of the cut.'],
  r20: ['Do 3 quality depth jumps from a low box.',
        'Walk to your start line and sprint 20 m all-out from a staggered start.',
        'Rest 3–4 minutes between rounds.'],
  r21: ['Push a heavy sled 15 m with a low body angle, driving hard with every step.',
        'Walk back to the start, then sprint 20 m with no load.',
        'Rest fully between rounds. The free sprint should feel light and fast.'],
  r22: ['With a light trap bar (about 20–30% of your deadlift), dip and jump as high as you can 3 times, landing softly each time.',
        'Then build up over about 20 m and sprint all-out through a 20 m zone.',
        'Rest fully between rounds.'],

  // Blue — conditioning
  b1: ['Warm up well, then sprint 20 m all-out.',
       'Walk back to the start during the 20-second rest and go again, 10 times.',
       'Try to keep your last sprint as fast as your first. A phone interval timer helps.'],
  b8: ['Set cones at 10, 20 and 30 m.',
       'Sprint to 10 m and back, 20 m and back, then 30 m and back. That is one rep.',
       'Touch each line and turn low and hard. Rest 30 seconds between reps.'],
  b2: ['Set cones at 5, 10, 15 and 20 yd.',
       'Sprint to the first cone and back, then the second and back, and so on up the ladder.',
       'Turn low and under control every time. Rest 90 seconds between ladders.'],
  b9: ['Mark two lines 25 yd apart.',
       'Sprint there and back 6 times (12 lengths, 300 yd) as fast as you can, touching each line.',
       'Write down each time and rest 3 minutes. It is the same run as the conditioning test in the Athlete tab.'],
  b3: ['Run 100 m at about 70% of top speed: smooth and relaxed, not a sprint.',
       'Walk or jog easily for about 30 seconds, then go again.',
       'Run on grass if you can. You should finish feeling like you could do more.'],
  b4: ['Run or bike continuously for 30–40 minutes at an easy, steady pace.',
       'Zone 2 means you can talk in full sentences, roughly 60–70% of your max heart rate.',
       'If it feels hard, slow down. Easy is the point.'],
  b10: ['Ride a bike, stationary bike or swim continuously for 30–40 minutes.',
        'Keep it conversational: you can talk in full sentences, roughly 60–70% of your max heart rate.',
        'A good choice the day after a hard practice, when your legs need the aerobic work without the pounding.'],
  b5: ['Warm up for 5–10 minutes on a stationary or air bike.',
       'Sprint all-out for 15 seconds against solid resistance, then pedal easily for 45 seconds.',
       'Repeat 8 times. There is no impact, so this is a good choice when your legs are beat up.'],
  b6: ['Warm up for 5–10 minutes.',
       'Go all-out for 20 seconds, then rest 10 seconds, for 8 rounds (4 minutes total).',
       'On a rower, drive with legs, then body, then arms, and return in the reverse order.'],
  b7: ['Play 3-on-3 ultimate on a small field, about 20 by 30 yd, with small end zones.',
       'Play 4-minute games at full intensity with 2 minutes of rest between them.',
       'Use a short stall count (such as 6) to force quick decisions.'],
  b20: ['Work for the time shown (your logged average point length), moving like a real point: cuts, clears, short sprints and resets.',
        'Rest for the time shown, then go again.',
        'Match the intensity of a real game point on every rep.'],
  b21: ['Set two cones 10–20 m apart.',
        'Shuttle between them for the work time shown, with a hard change of direction on every length.',
        'Rest for the time shown. Try to match your shuttle count on every rep.'],
  b22: ['Do one point-length effort, rest only 25 seconds, then do a second one, like playing two points without a sub.',
        'Then take the long rest shown.',
        'Move like a real point: cuts, deep sprints and clears.'],

  // Skill — throwing, footwork, contested disc
  s1: ['With a partner or a target, throw 6 backhands from 20 yd, then move back 5 yd each set, up to 45 yd.',
       'Power comes from your legs and hips: step out, turn the hips, then pull the arm through and snap the wrist.',
       'Only move back while the throws stay flat and accurate.'],
  s2: ['Same ladder with forehands, from 15 yd up to 40 yd.',
       'Use a two-finger grip, step out, lead with the elbow and snap the wrist. Power comes from the hips and wrist, not a big arm swing.',
       'Keep the outside edge slightly down so the disc does not flutter.'],
  s3: ['A partner marks you at arm length, forcing one way.',
       'Fake, then pivot wide and low to throw inside-out and around breaks, releasing past the marker.',
       'Throw 10 to each side per set, and switch the force between sets.'],
  s4: ['From 10–15 yd, throw with your non-throwing hand, backhand and forehand.',
       'Do 15 of each shape per set (flat, inside-out, outside-in) with a clean release and lots of spin.',
       'Accuracy matters more than distance.'],
  s5: ['Warm up your shoulder first. Start at the goal line with a 3-step approach.',
       'Turn your hips and throw for height and distance, with a slight angle so the disc hangs and lands in the field.',
       'Rest fully between pulls and stop when your distance drops.'],
  s16: ['A partner runs deep cuts while you throw hucks with two different shapes, such as inside-out and outside-in.',
        'Release early as the cutter commits, and aim at space ahead of them, not at them.',
        'Needs a partner and a reliable long throw.'],
  s6: ['Place a cone as your defender, with a thrower holding the disc.',
       'Start your cut when the thrower is ready to throw (pivot set, eyes up), not before. Sprint out, catch and turn upfield.',
       'Walk back between reps. Mix under cuts and deep cuts.'],
  s7: ['Sell the first move with 2–3 hard steps or a jab step, as if it is the real cut.',
       'Plant and explode the other way. Hips, eyes and arms all need to commit to the fake.',
       'Do 2 reps in each direction per set.'],
  s8: ['Run a quick pattern through an agility ladder, such as two feet in every box or lateral in-in-out-out.',
       'As you leave the ladder, plant and sprint 10 yd into a cut.',
       'Keep your feet quick but stay balanced. The acceleration out is the main event.'],
  s9: ['Face a partner 2–3 m away. For 15 seconds they move randomly side to side and forward and back.',
       'Mirror them and stay in front: low stance, hips square, shuffle without crossing your feet, and drop-step when they turn upfield.',
       'Swap roles after each rep.'],
  s17: ['A defender guards you while a thrower holds the disc.',
        'Use your fakes and timing to get open against the defender, then catch and turn upfield.',
        'Do 8 rounds of 2 cuts at full speed. Needs solid cutting and stopping mechanics first.'],
  s10: ['Use soft grass, sand or a mat. Start from your knees, falling forward to reach for a disc.',
        'Land on your chest and the side of your body with your arms reaching, not on your elbows or knees. Keep your head up.',
        'Progress from kneeling, to a squat, to a jog, to a run.'],
  s11: ['A partner throws high, floating discs.',
        'Read the flight, time your approach and jump to catch at your highest point, using a one- or two-foot takeoff.',
        'Watch the disc into your hands and land softly on both feet.'],
  s12: ['With a partner as the defender, get to where the disc will come down first.',
        'Widen your stance and hold your spot with your back and hips, without pushing with your hands.',
        'Then go up for the catch. Win the position early and keep the contact legal.'],
  s13: ['A partner throws slightly off-target discs: out wide, high and low.',
        'Catch one-handed with a rim grip while reaching or moving, watching the disc all the way into your hand.',
        'Use both hands across the sets.'],
  s18: ['On a soft surface, start from a trailing position while a partner throws to a receiver or target.',
        'Time a layout bid to get a hand on the disc, and only commit when you can reach it.',
        'Land on your chest and side, never on your knees or elbows. Needs solid layout mechanics first.'],
  s14: ['With a partner, throw, then sprint to a new spot to get the disc back, keeping it moving for 60 seconds.',
        'Alone, throw a short pass ahead of you, sprint to pick it up, pivot and throw again.',
        'Keep your throws clean even while you are breathing hard.'],
  s15: ['One player holds the disc and pivots and fakes for 45 seconds.',
        'The other marks: low stance, arms wide, quick feet, counting the stall out loud and taking away the break throws.',
        'Swap roles every set.'],

  // Green — recovery, mobility, prehab
  g1: ['Kneel on a pad with your ankles held by a partner or hooked under something solid.',
       'Keep a straight line from knees to head and lower yourself forward as slowly as you can, resisting with your hamstrings.',
       'Catch yourself with your hands and push back up. Expect soreness the first few times, so start with fewer reps.'],
  g2: ['Lie on your side with your top knee resting on a bench and your forearm on the floor under your shoulder.',
       'Lift your hips until your body is straight from shoulders to knees, holding yourself up with the inner thigh of the top leg.',
       'Hold 20–30 seconds per side. Later, progress to the straight-leg version with your foot on the bench.'],
  g13: ['Stand on one leg with a soft knee and your hands on your hips.',
        'Reach the other foot as far as you can in front, out to the side and behind you, like the points of a Y, touching the ground lightly without putting weight on it.',
        'Keep the standing knee over your toes and the arch from collapsing. Make it harder by standing on a cushion or closing your eyes.'],
  g14: ['Stand on one foot on the edge of a step, holding a rail for balance.',
        'Rise as high as you can onto your toes, pause, then lower for 3 seconds until your heel is below the step.',
        'Do a set with your knee straight, then one with it bent to work the soleus. Hold a dumbbell once 12 feels easy.'],
  g3: ['Sit on the floor with both knees bent at 90°, one leg in front of you and one out to the side.',
       'Keeping your feet on the floor, rotate both knees over to the other side to switch positions.',
       'Sit tall and move slowly. Use your hands for support if you need to.'],
  g4: ['Circles (CARs): lift one foot and slowly draw the biggest circle you can with the ankle, 5 each direction, moving only the ankle.',
       'Banded mob: loop a band low around the front of your ankle, anchored behind you. In a half-kneel with that foot flat, rock the knee forward over your toes, heel down.',
       'Do 10 rocks per side.'],
  g5: ['Lie on your side with your knees bent to 90° and stacked, arms straight out in front with your hands together.',
       'Open the top arm up and over to the other side, following it with your eyes and turning through your upper back while your knees stay down.',
       'Breathe out at the end of the turn, then return.'],
  g6: ['Step into a long lunge with your right foot and put your left hand on the floor. Drop your right elbow toward your right instep.',
       'Rotate your right arm up toward the ceiling, following it with your eyes.',
       'Put the hand back down, straighten the front leg to stretch the hamstring, then switch sides.'],
  g7: ['Slowly roll your calves, quads, hamstrings, glutes, inner thighs and upper back, about 30–60 seconds each.',
       'Pause on tender spots and breathe.',
       'Do not roll directly over joints or your lower back.'],
  g11: ['Sit on a lacrosse ball under one glute, or rest your calf on it.',
        'Find a tender spot and hold gentle pressure for 30–60 seconds while breathing slowly, then move to the next spot.',
        'It should feel like firm pressure. Stop if it is sharp, or if you feel numbness or tingling.'],
  g9: ['Set up like the Pallof press, with a lighter load.',
       'Press the handle out and hold for 10 seconds without letting your torso turn, then bring it back.',
       'Do 8 holds per side each set, breathing normally.'],
  g10: ['Bird dog: on hands and knees, reach one arm forward and the opposite leg back, keeping your back flat and hips still. Pause, return and switch.',
        'Dead bug: on your back with arms up and knees over hips, press your lower back into the floor and slowly lower the opposite arm and leg.',
        'Move slowly. If your back starts to arch, shorten the reach.'],
  g8: ['Box breathing: breathe in through your nose for 4 seconds, hold for 4, breathe out for 4, hold for 4. Repeat for about 5 minutes.',
       'Or take an easy 5–10 minute walk breathing only through your nose.',
       'You should feel calmer by the end.'],
  g15: ['Jog easily for 2–3 minutes, then do skips, side shuffles, carioca and backpedals across about 20 m.',
        'Dynamic mobility, about 5 each side: leg swings, walking lunges with a twist, World Greatest Stretch.',
        'Activation, then ramp up: 10 glute bridges and 10 lateral band steps each way, then 3–4 build-up runs to 80–90% before any sprinting or cutting.'],
  g16: ['Row, bike or jog easily for 3–5 minutes.',
        'Mobility, about 5 each side: 90/90 hip switches, ankle rocks and thoracic rotations.',
        'Ramp into your first lift with 2–3 lighter warm-up sets, adding weight each set.'],
  g12: ['Lie on your back with your hips close to a wall and your legs resting straight up it.',
        'Breathe slowly: about 4 seconds in through the nose and 6–8 seconds out.',
        'Stay for 8–10 minutes, then get up slowly.']
};

// Rough minutes per exercise including its rest, for the time estimate on each
// day. Anything missing counts as 8 minutes.
const EST_MIN = {
  o1:14, o2:14, o3:14, o4:12, o5:8, o6:8, o7:7, o8:9, o9:7, o10:9, o11:7, o12:5, o13:5, o16:6, o14:4, o15:5, o20:16, o21:16, o22:12,
  r15:10, r16:8, r1:22, r2:16, r11:14, r12:14, r3:6, r4:6, r5:6, r13:8, r14:7, r6:6, r7:8, r8:5, r9:8, r10:8, r20:12, r21:12, r22:12,
  b1:6, b8:6, b2:11, b9:17, b3:12, b4:35, b10:35, b5:8, b6:6, b7:22, b20:10, b21:9, b22:15,
  s1:12, s2:12, s3:15, s4:12, s5:15, s16:15, s6:10, s7:8, s8:8, s9:6, s17:12, s10:12, s11:8, s12:8, s13:8, s18:12, s14:12, s15:8,
  g1:6, g2:6, g3:4, g4:4, g5:3, g6:4, g7:8, g11:7, g9:4, g10:4, g8:8, g12:9, g13:5, g14:5, g15:11, g16:9
};
const estMinutes = rows => rows.reduce((sum, r)=> sum + (EST_MIN[r.ex.id] || 8), 0);

// ---------- game intensity scale ----------
// blocksHeavy is now the actual gate for classifying a day as "blocked"
// (see dayClass) rather than a redundant level>2 comparison.
// buffersRed: no max-speed work the day before or after (fatigued hamstrings
// sprinting is the classic strain setup, and nobody sprints well into a game).
// buffersOrange: no heavy lifting either side. buffersOrangeEve: only the day
// before — the day after a medium game is a normal in-season lift day.
const GAME_LEVELS = [
  { level:0, label:'No Game',                          abbr:'None',  hex:'#3a4145', green:0, blocksHeavy:false, buffersRed:false, buffersOrange:false, buffersOrangeEve:false },
  { level:1, label:'Chill Pickup (easy jog / social)',  abbr:'Chill', hex:'#4C9A6A', green:1, blocksHeavy:false, buffersRed:false, buffersOrange:false, buffersOrangeEve:false },
  { level:2, label:'Light Practice / Easy Scrimmage',   abbr:'Light', hex:'#3E7CB8', green:1, blocksHeavy:false, buffersRed:false, buffersOrange:false, buffersOrangeEve:false },
  { level:3, label:'Medium Competitive Game',           abbr:'Medium',hex:'#E08A34', green:2, blocksHeavy:true,  buffersRed:true,  buffersOrange:false, buffersOrangeEve:true },
  { level:4, label:'High-Intensity Competitive Game',   abbr:'High',  hex:'#C6413E', green:2, blocksHeavy:true,  buffersRed:true,  buffersOrange:true,  buffersOrangeEve:true },
  { level:5, label:'Max: 3hr Practice + Conditioning',  abbr:'Max',   hex:'#8A1F22', green:3, blocksHeavy:true,  buffersRed:true,  buffersOrange:true,  buffersOrangeEve:true }
];

const SEASON_PHASES = {
  offseason: { label:'Off-Season', desc:'General prep — highest strength and skill volume, conditioning general.',
    mult:{ orange:1.2, red:1.0, blue:1.0, skill:1.25 } },
  preseason: { label:'Pre-Season', desc:'Specific prep — speed and conditioning rise, strength held.',
    mult:{ orange:1.0, red:1.15, blue:1.15, skill:1.0 } },
  inseason:  { label:'In-Season', desc:'Maintenance — strength volume drops, intensity (RPE) held. Games carry the load.',
    mult:{ orange:0.67, red:0.85, blue:0.85, skill:1.0 } }
};

const ORDERED_DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];

const root = document.getElementById('husky-root');
const $ = (sel, ctx) => (ctx||root).querySelector(sel);
const $$ = (sel, ctx) => Array.from((ctx||root).querySelectorAll(sel));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

// ---------- toasts & choice dialog ----------
const recentToasts = {};
function toast(msg, kind, ms, onTap){
  const text = String(msg);
  const now = Date.now();
  if(recentToasts[text] && now - recentToasts[text] < 3000) return;
  recentToasts[text] = now;
  const box = $('#hp-toasts');
  if(!box) return;
  const t = document.createElement('div');
  t.className = 'hp-toast ' + (kind || 'info');
  t.textContent = text;
  const remove = ()=>{ if(t.parentNode) t.parentNode.removeChild(t); };
  t.onclick = ()=>{ remove(); if(onTap) onTap(); };
  box.appendChild(t);
  setTimeout(remove, ms || (kind === 'error' ? 7000 : 3500));
}
function choose(title, bodyHtml, options){
  return new Promise(resolve=>{
    const m = $('#hp-choice-modal');
    $('#hp-choice-title').textContent = title;
    $('#hp-choice-body').innerHTML = bodyHtml;
    $('#hp-choice-foot').innerHTML = options.map((o,i)=>
      '<button type="button" data-i="' + i + '" class="' + (o.cls || '') + '">' + esc(o.label) + '</button>').join('');
    $$('#hp-choice-foot button').forEach(b=>{
      b.onclick = ()=>{ m.classList.remove('open'); resolve(options[Number(b.dataset.i)].value); };
    });
    m.classList.add('open');
  });
}

// ---------- rest timer ----------
// Rest between sets, read from the prescription where it says ("90s rest",
// "2 min rest", "3-5min rest", "full rest"), otherwise a default for the kind
// of work: heavy compound lifts 3 min, speed and power 2 min (quality needs
// near-full recovery), accessory lifts 90 s, conditioning and skill 1 min,
// prehab 30 s. A range starts in the middle; +30s on the timer covers the rest.
const MAIN_LIFTS = ['o1','o2','o3','o20','o21'];
function restSecondsFor(ex, color){
  const v = String(volFor(ex) || '').toLowerCase();
  let m;
  if((m = v.match(/(\d+)\s*-\s*(\d+)\s*min\w*\s*rest/))) return Math.round((Number(m[1]) + Number(m[2])) / 2 * 60);
  if((m = v.match(/(\d+(?:\.\d+)?)\s*min\w*\s*rest/))) return Math.round(Number(m[1]) * 60);
  if((m = v.match(/(\d+)\s*s(?:ec\w*)?\s*rest/))) return Number(m[1]);
  if(v.indexOf('full rest') >= 0) return color === 'orange' ? 180 : 120;
  if(v.indexOf('walk-back') >= 0) return 45;
  if(color === 'orange') return MAIN_LIFTS.indexOf(ex.id) >= 0 ? 180 : 90;
  return { red:120, blue:60, skill:60, green:30 }[color] || 60;
}
// Timed work ("30-40 min Z2", "10-12 min") and work/rest intervals with the
// rest built in ("8x20s/10s") have no sets to rest between.
function isTimedBlock(ex){
  const v = String(volFor(ex) || '').toLowerCase();
  return (/^\s*\d+(\s*-\s*\d+)?\s*min\b/.test(v) && v.indexOf('rest') < 0) || /\d+s\s*\/\s*\d+s\b/.test(v);
}
const fmtClock = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
const REST_CHOICES = [30, 45, 60, 90, 120, 150, 180, 240, 300];
function restStartHtml(ex, color){
  if(isTimedBlock(ex)) return '';
  const secs = restSecondsFor(ex, color);
  const alts = REST_CHOICES.filter(x=>x !== secs)
    .sort((a,b)=> Math.abs(Math.log(a / secs)) - Math.abs(Math.log(b / secs))).slice(0, 3).sort((a,b)=>a - b);
  const label = esc(ex.name);
  return '<div class="hp-how-label">Rest between sets</div><div class="hp-rest-start">' +
    '<button type="button" class="hp-btn primary" data-rest="' + secs + '" data-rest-label="' + label + '">Start ' + fmtClock(secs) + '</button>' +
    alts.map(x=>'<button type="button" class="hp-preset-btn" data-rest="' + x + '" data-rest-label="' + label + '">' + fmtClock(x) + '</button>').join('') +
    '</div>';
}

// One timer at a time, outside the re-rendered views, so ticking a box or
// switching tabs does not reset it. While it runs it keeps the screen awake
// where the browser allows it (HTTPS or the installed app), so the countdown
// stays in view and the end beep can play; at zero it beeps and vibrates.
let restTimer = null;   // { endAt, total, label, done, doneAt }
let restTick = null;
let wakeLock = null;
let audioCtx = null;
async function holdScreenOn(on){
  try {
    if(on){
      if(!wakeLock && navigator.wakeLock && document.visibilityState === 'visible'){
        const lock = await navigator.wakeLock.request('screen');
        wakeLock = lock;
        lock.addEventListener('release', ()=>{ if(wakeLock === lock) wakeLock = null; });
      }
    } else if(wakeLock){
      const lock = wakeLock; wakeLock = null; await lock.release();
    }
  } catch(e){ wakeLock = null; }
}
// Browsers only allow sound after a tap, so the tap that starts the timer
// unlocks it for the beep at the end.
function primeAudio(){
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if(!AC) return;
    if(!audioCtx) audioCtx = new AC();
    if(audioCtx.state === 'suspended') audioCtx.resume();
  } catch(e){}
}
function restBeep(){
  if(!audioCtx) return;
  try {
    const t0 = audioCtx.currentTime + 0.02;
    [0, 0.28, 0.56].forEach(off=>{
      const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = 'sine'; osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, t0 + off);
      gain.gain.exponentialRampToValueAtTime(0.35, t0 + off + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + off + 0.2);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(t0 + off); osc.stop(t0 + off + 0.22);
    });
  } catch(e){}
}
function startRest(secs, label){
  primeAudio();
  restTimer = { endAt: Date.now() + secs * 1000, total: secs, label: label || '', done:false, doneAt:0 };
  if(!restTick) restTick = setInterval(paintRest, 250);
  holdScreenOn(true);
  paintRest();
}
function stopRest(){
  restTimer = null;
  if(restTick){ clearInterval(restTick); restTick = null; }
  holdScreenOn(false);
  paintRest();
}
function paintRest(){
  const bar = $('#hp-rest-bar');
  if(!bar) return;
  if(!restTimer){ bar.classList.remove('show', 'done'); return; }
  const left = Math.max(0, Math.ceil((restTimer.endAt - Date.now()) / 1000));
  if(left === 0 && !restTimer.done){
    restTimer.done = true; restTimer.doneAt = Date.now();
    // Only alert on time: a phone that slept through the end just shows Go.
    if(Date.now() - restTimer.endAt < 3000){
      restBeep();
      try { if(navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch(e){}
    }
    holdScreenOn(false);
  }
  // A finished timer clears itself if nobody closes it.
  if(restTimer.done && Date.now() - restTimer.doneAt > 30000){ stopRest(); return; }
  bar.classList.add('show');
  bar.classList.toggle('done', restTimer.done);
  $('#hp-rest-time').textContent = restTimer.done ? 'Go' : fmtClock(left);
  $('#hp-rest-label').textContent = restTimer.done ? 'Rest over — next set' : 'Rest · ' + restTimer.label;
  $('#hp-rest-fill').style.width = (restTimer.done ? 0 : Math.min(100, 100 * left / restTimer.total)) + '%';
  $('#hp-rest-stop').textContent = restTimer.done ? 'Close' : 'Stop';
}
$('#hp-rest-add').onclick = ()=>{
  if(!restTimer) return;
  if(restTimer.done){ startRest(30, restTimer.label); return; }
  restTimer.endAt += 30000; restTimer.total += 30;
  paintRest();
};
$('#hp-rest-stop').onclick = stopRest;
// The screen lock is dropped whenever the page is hidden; take it back on return.
document.addEventListener('visibilitychange', ()=>{
  if(!restTimer) return;
  if(document.visibilityState === 'visible' && !restTimer.done) holdScreenOn(true);
  paintRest();
});

// ---------- storage abstraction ----------
const hasClaudeStorage = (typeof window !== 'undefined' && !!window.storage);

// A value that fails to parse is reset to its default rather than taking the
// whole app down, and the raw text is kept aside so nothing is silently lost.
const corruptKeys = [];
function safeParse(res, fallback, key, check){
  if(!res || res.value == null || res.value === '') return fallback;
  try {
    const v = JSON.parse(res.value);
    if(check && !check(v)) throw new Error('unexpected shape');
    return v;
  } catch(e){
    corruptKeys.push(key);
    if(!hasClaudeStorage){ try { localStorage.setItem('husky__corrupt_' + key + '_' + Date.now(), String(res.value)); } catch(_){} }
    return fallback;
  }
}

let lastStorageFailToast = 0;
const storageAPI = {
  async get(key){
    if(hasClaudeStorage){
      try { return await window.storage.get(key, false); } catch(e){ return null; }
    } else {
      try {
        const v = localStorage.getItem('husky_' + key);
        return v !== null ? { value: v } : null;
      } catch(e){ return null; }
    }
  },
  async set(key, value){
    if(hasClaudeStorage){
      try { return await window.storage.set(key, value, false); } catch(e){ console.error(e); return null; }
    }
    try { localStorage.setItem('husky_' + key, value); }
    catch(e){
      console.error(e);
      if(Date.now() - lastStorageFailToast > 10000){
        lastStorageFailToast = Date.now();
        toast('Could not save — browser storage is full or blocked. Download a backup from Athlete → Data & Sync.', 'error');
      }
      return null;
    }
    markDirty(key);
    return { value };
  },
  // An empty value reads back as "nothing stored" (see safeParse), which is
  // how the sandboxed storage forgets a key; localStorage removes it outright
  // and the sync queue uploads the removal.
  async remove(key){
    if(hasClaudeStorage) return this.set(key, '');
    try { localStorage.removeItem('husky_' + key); } catch(e){ return null; }
    markDirty(key);
    return true;
  }
};

// ---------- cloud sync (optional: Google sign-in + Firestore) ----------
// Paste the firebaseConfig object from the Firebase console here to enable
// sync on every device that loads this file. It identifies the project; it is
// not a secret. Access is enforced by the Firestore security rules (README).
const FIREBASE_CONFIG = null;
const FIREBASE_SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
// Keys with this prefix are device-local bookkeeping and never leave the device.
const LOCAL_ONLY_PREFIX = 'husky__';

const Sync = { state:'off', detail:'', user:null, fb:null, auth:null, db:null, col:null, unsub:null,
  authWired:false, flushing:false, flushTimer:null, retryTimer:null, reloadTimer:null };

function metaGet(k, fallback){
  try { const v = localStorage.getItem(LOCAL_ONLY_PREFIX + k); return v == null ? fallback : JSON.parse(v); }
  catch(e){ return fallback; }
}
function metaSet(k, v){ try { localStorage.setItem(LOCAL_ONLY_PREFIX + k, JSON.stringify(v)); } catch(e){ console.error(e); } }
function deviceId(){
  let id = metaGet('deviceId', null);
  if(!id){ id = 'dev_' + Math.random().toString(36).slice(2) + Date.now().toString(36); metaSet('deviceId', id); }
  return id;
}
function allLocalKeys(){
  const out = [];
  try {
    for(let i=0; i<localStorage.length; i++){
      const k = localStorage.key(i);
      if(k && k.indexOf('husky_') === 0 && k.indexOf(LOCAL_ONLY_PREFIX) !== 0) out.push(k.slice(6));
    }
  } catch(e){}
  return out;
}
function getDirty(){ return metaGet('dirty', []); }
// Changes are only queued once this device is linked to an account, so a
// device that never signs in does not accumulate an ever-growing queue.
function markDirty(key){
  if(hasClaudeStorage || key.indexOf('/') >= 0 || !metaGet('linkedUid', null)) return;
  const d = getDirty();
  if(d.indexOf(key) < 0){ d.push(key); metaSet('dirty', d); }
  scheduleFlush();
}
function scheduleFlush(delay){
  clearTimeout(Sync.flushTimer);
  Sync.flushTimer = setTimeout(()=>{ syncFlush(); }, delay == null ? 800 : delay);
}
function syncConfig(){ return FIREBASE_CONFIG || metaGet('firebaseConfig', null); }
// Accepts either JSON or the JS object literal the Firebase console shows.
function parseFirebaseConfig(text){
  const out = {};
  const re = /["']?(\w+)["']?\s*:\s*["']([^"']+)["']/g;
  let m;
  while((m = re.exec(text))) out[m[1]] = m[2];
  return (out.apiKey && out.authDomain && out.projectId && out.appId) ? out : null;
}

function setSyncState(state, detail){
  Sync.state = state;
  Sync.detail = detail || '';
  const pill = $('#hp-sync-pill');
  const map = {
    off: null,
    unconfigured: ['☁ Sync off', ''],
    'signed-out': ['☁ Sign in to sync', 'warn'],
    connecting: ['☁ Connecting…', ''],
    syncing: ['☁ Syncing…', ''],
    synced: ['☁ Synced', 'ok'],
    offline: ['☁ Offline', 'warn'],
    error: ['☁ Sync error', 'err']
  };
  const m = map[state];
  pill.style.display = m ? '' : 'none';
  if(m){ pill.textContent = m[0]; pill.className = 'hp-sync-pill ' + m[1]; pill.title = Sync.detail; }
  $('#hp-mode-note').textContent = hasClaudeStorage ? '' :
    state === 'unconfigured' ? 'Saved in this browser only — set up cloud sync in Athlete → Data & Sync to use several devices.' :
    state === 'signed-out' ? 'Saved in this browser only until you sign in (Athlete → Data & Sync).' :
    state === 'offline' ? 'Offline — changes are saved on this device and upload when you reconnect.' :
    state === 'error' ? 'Cloud sync problem: ' + Sync.detail + '. Your data is still saved on this device.' : '';
  renderSyncCard();
}
function syncFail(e){
  console.error(e);
  const code = (e && e.code) || '';
  const msg = code.indexOf('permission-denied') >= 0 ? 'permission denied — check the Firestore security rules in the README'
    : code === 'auth/unauthorized-domain' ? 'this web address is not in Firebase Auth → Settings → Authorized domains'
    : (e && e.message) || String(e);
  setSyncState(navigator.onLine === false ? 'offline' : 'error', msg);
}

async function syncInit(){
  if(hasClaudeStorage){ setSyncState('off'); return; }
  const cfg = syncConfig();
  if(!cfg){ setSyncState('unconfigured'); return; }
  if(location.protocol === 'file:'){
    setSyncState('error', 'sign-in needs the app served over http(s), not opened as a file');
    return;
  }
  setSyncState('connecting');
  try {
    if(!Sync.fb){
      const mods = await Promise.all(['firebase-app.js','firebase-auth.js','firebase-firestore.js'].map(f=>import(FIREBASE_SDK + f)));
      Sync.fb = { app: mods[0], auth: mods[1], fs: mods[2] };
      const fbApp = Sync.fb.app.initializeApp(cfg);
      Sync.auth = Sync.fb.auth.getAuth(fbApp);
      Sync.db = Sync.fb.fs.getFirestore(fbApp);
    }
    if(!Sync.authWired){
      Sync.authWired = true;
      Sync.fb.auth.onAuthStateChanged(Sync.auth, user=>{
        if(user) syncOnSignIn(user).catch(syncFail);
        else { syncStopListening(); Sync.user = null; Sync.col = null; setSyncState('signed-out'); }
      });
      Sync.fb.auth.getRedirectResult(Sync.auth).catch(syncFail);
    }
  } catch(e){ syncFail(e); }
}

async function syncSignIn(){
  if(!Sync.auth){ await syncInit(); if(!Sync.auth) return; }
  const A = Sync.fb.auth;
  const provider = new A.GoogleAuthProvider();
  try {
    if(navigator.standalone) await A.signInWithRedirect(Sync.auth, provider);
    else await A.signInWithPopup(Sync.auth, provider);
  } catch(e){
    if(e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')){
      await A.signInWithRedirect(Sync.auth, provider);
      return;
    }
    if(e && (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request')) return;
    syncFail(e);
    toast('Sign-in failed: ' + Sync.detail, 'error');
  }
}
async function syncSignOut(){
  syncStopListening();
  await Sync.fb.auth.signOut(Sync.auth);
  toast('Signed out. Your data stays on this device.');
}

function localHasUserData(){
  return allLocalKeys().some(k=>{
    if(/^(check|swap|readiness|daystatus2):/.test(k)) return true;
    let v = null;
    try { v = JSON.parse(localStorage.getItem('husky_' + k)); } catch(e){ return false; }
    if(k === 'events' || k === 'tests' || k === 'activities') return Array.isArray(v) && v.length > 0;
    if(k === 'overload') return isObj(v) && Object.keys(v).length > 0;
    return false;
  });
}
function snapshotLocalData(){
  const keys = {};
  allLocalKeys().forEach(k=>{ keys[k] = localStorage.getItem('husky_' + k); });
  return keys;
}
function stashLocalBackup(label){
  const keys = snapshotLocalData();
  if(!Object.keys(keys).length) return true;
  try {
    localStorage.setItem(LOCAL_ONLY_PREFIX + 'backup_' + label, JSON.stringify({ savedAt: new Date().toISOString(), keys }));
    return true;
  } catch(e){ console.warn('Local backup failed', e); return false; }
}

async function syncOnSignIn(user){
  Sync.user = user;
  setSyncState('syncing');
  const F = Sync.fb.fs;
  Sync.col = F.collection(Sync.db, 'users', user.uid, 'kv');
  if(metaGet('linkedUid', null) !== user.uid){
    // First sign-in on this device for this account: decide whose data wins.
    const snap = await F.getDocs(Sync.col);
    const remote = {};
    let maxT = 0;
    snap.forEach(ds=>{
      const v = ds.data();
      const t = v.t && v.t.toMillis ? v.t.toMillis() : 0;
      if(t > maxT) maxT = t;
      remote[ds.id] = v.v == null ? null : String(v.v);
    });
    const remoteLive = Object.keys(remote).filter(k=>remote[k] != null);
    let mode = 'upload';
    if(remoteLive.length){
      mode = !localHasUserData() ? 'cloud' : await choose('Your cloud account already has training data',
        'This device also has its own saved data. Which copy should this device use?<br><br>' +
        '<b style="color:var(--ink)">Use cloud data</b> — pick this if you have been training on another device. This device\'s current data is replaced (a backup copy is kept on this device).<br><br>' +
        '<b style="color:var(--ink)">Replace cloud with this device</b> — pick this if this device has your real history. Your other devices switch to it.',
        [{label:'Use cloud data', value:'cloud', cls:'save'}, {label:'Replace cloud with this device', value:'upload', cls:'cancel'}]);
    }
    if(!stashLocalBackup('pre-sync')) exportBackup();
    if(mode === 'cloud'){
      allLocalKeys().forEach(k=>{ if(remote[k] == null) localStorage.removeItem('husky_' + k); });
      remoteLive.forEach(k=>{ localStorage.setItem('husky_' + k, remote[k]); });
      metaSet('dirty', []);
    } else {
      // Cloud-only keys are queued too; they flush as tombstones (v:null).
      const local = allLocalKeys();
      metaSet('dirty', local.concat(remoteLive.filter(k=>local.indexOf(k) < 0)));
    }
    metaSet('lastPull_' + user.uid, maxT);
    metaSet('linkedUid', user.uid);
    if(mode === 'cloud') await reloadAllState();
  }
  syncListen();
  await syncFlush();
  if(Sync.state === 'syncing' && !Sync.flushing) setSyncState('synced');
}

function syncListen(){
  syncStopListening();
  const F = Sync.fb.fs;
  const uid = Sync.user.uid;
  const since = metaGet('lastPull_' + uid, 0);
  const q = F.query(Sync.col, F.where('t', '>', F.Timestamp.fromMillis(since)), F.orderBy('t'));
  Sync.unsub = F.onSnapshot(q, snap=>{
    let lastPull = metaGet('lastPull_' + uid, 0);
    let changed = false;
    const dirty = getDirty();
    const me = deviceId();
    snap.docChanges().forEach(ch=>{
      if(ch.type === 'removed' || ch.doc.metadata.hasPendingWrites) return;
      const data = ch.doc.data();
      const t = data.t && data.t.toMillis ? data.t.toMillis() : 0;
      if(!t) return;
      if(t > lastPull) lastPull = t;
      // Our own echo, or a key with a local edit still waiting to upload (that edit wins).
      if(data.d === me || dirty.indexOf(ch.doc.id) >= 0) return;
      const lk = 'husky_' + ch.doc.id;
      const cur = localStorage.getItem(lk);
      if(data.v == null){ if(cur != null){ localStorage.removeItem(lk); changed = true; } }
      else if(cur !== String(data.v)){ localStorage.setItem(lk, String(data.v)); changed = true; }
    });
    metaSet('lastPull_' + uid, lastPull);
    if(changed){
      clearTimeout(Sync.reloadTimer);
      Sync.reloadTimer = setTimeout(()=>{ reloadAllState().catch(e=>console.error(e)); }, 400);
    }
    if(!Sync.flushing && !getDirty().length && Sync.state !== 'synced') setSyncState('synced');
  }, syncFail);
}
function syncStopListening(){ if(Sync.unsub){ Sync.unsub(); Sync.unsub = null; } }

async function syncFlush(){
  if(!Sync.user || !Sync.col || Sync.flushing) return;
  const dirty = getDirty();
  if(!dirty.length) return;
  Sync.flushing = true;
  setSyncState('syncing');
  const F = Sync.fb.fs;
  const me = deviceId();
  try {
    const sent = {};
    for(let i=0; i<dirty.length; i+=400){
      const batch = F.writeBatch(Sync.db);
      dirty.slice(i, i+400).forEach(k=>{
        const v = localStorage.getItem('husky_' + k);
        sent[k] = v;
        batch.set(F.doc(Sync.col, k), { v: v, t: F.serverTimestamp(), d: me });
      });
      await batch.commit();
    }
    // Anything edited again while the upload was in flight stays queued.
    const still = getDirty().filter(k=> !(k in sent) || localStorage.getItem('husky_' + k) !== sent[k]);
    metaSet('dirty', still);
    Sync.flushing = false;
    if(still.length) scheduleFlush(300);
    else setSyncState('synced');
  } catch(e){
    Sync.flushing = false;
    syncFail(e);
    clearTimeout(Sync.retryTimer);
    Sync.retryTimer = setTimeout(()=>{ syncFlush(); }, 20000);
  }
}
window.addEventListener('online', ()=>{
  if(Sync.user){ setSyncState('syncing'); scheduleFlush(0); }
  // Opened with no connection, the sync library never loaded: try again now.
  else if(!Sync.fb && !hasClaudeStorage && syncConfig()) syncInit();
});
window.addEventListener('offline', ()=>{ if(Sync.user) setSyncState('offline'); });

// ---------- backup / restore ----------
function downloadJson(obj, filename){
  const blob = new Blob([JSON.stringify(obj, null, 1)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url), 1500);
}
function exportBackup(){
  if(hasClaudeStorage){ toast('Backup download works when the app is opened in a normal browser.', 'warn'); return; }
  downloadJson({ app:'husky-pipeline', version:1, exportedAt:new Date().toISOString(), keys: snapshotLocalData() },
    'breakside-backup-' + toISODate(new Date()) + '.json');
  metaSet('lastBackupAt', Date.now());
}
async function importBackup(file){
  let data;
  try { data = JSON.parse(await file.text()); }
  catch(e){ toast('That file is not a valid backup (could not read it as JSON).', 'error'); return; }
  const kv = isObj(data) && isObj(data.keys) ? data.keys : data;
  if(!isObj(kv) || !Object.keys(kv).length || Object.keys(kv).some(k=> typeof kv[k] !== 'string' || k.charAt(0) === '_')){
    toast('That file does not look like a Breakside backup.', 'error');
    return;
  }
  const n = Object.keys(kv).length;
  const ok = await choose('Restore this backup?',
    'This replaces all data on this device' + (Sync.user ? ' <b style="color:var(--ink)">and in your cloud account</b>' : '') +
    ' with the ' + n + ' saved items in the file' + (data.exportedAt ? ' (exported ' + esc(String(data.exportedAt).slice(0,10)) + ')' : '') +
    '. A copy of the current data is kept on this device first.',
    [{label:'Restore', value:true, cls:'save'}, {label:'Cancel', value:false, cls:'cancel'}]);
  if(!ok) return;
  if(!stashLocalBackup('pre-import')) exportBackup();
  const before = snapshotLocalData();
  try {
    allLocalKeys().forEach(k=>{ if(!(k in kv)){ localStorage.removeItem('husky_' + k); markDirty(k); } });
    Object.keys(kv).forEach(k=>{ localStorage.setItem('husky_' + k, kv[k]); markDirty(k); });
  } catch(e){
    // Out of space part-way through: put the previous data back rather than
    // leaving a half-restored mix of the two.
    console.error(e);
    try {
      allLocalKeys().forEach(k=>{ if(!(k in before)) localStorage.removeItem('husky_' + k); });
      Object.keys(before).forEach(k=>{ localStorage.setItem('husky_' + k, before[k]); markDirty(k); });
    } catch(_){}
    await reloadAllState();
    toast('Restore failed: this browser ran out of storage space. Your previous data was put back.', 'error');
    return;
  }
  await reloadAllState();
  toast('Backup restored.', 'success');
}

// ---------- date utilities (real calendar dates, not a sealed Mon-Sun box) ----------
function toISODate(d){ const y=d.getFullYear(), m=String(d.getMonth()+1).padStart(2,'0'), day=String(d.getDate()).padStart(2,'0'); return y+'-'+m+'-'+day; }
function parseISODate(s){ const p=s.split('-').map(Number); return new Date(p[0], p[1]-1, p[2]); }
function addDays(dateStr, n){ const d=parseISODate(dateStr); d.setDate(d.getDate()+n); return toISODate(d); }
function daysBetween(a, b){ return Math.round((parseISODate(b) - parseISODate(a)) / 86400000); }
function mondayOf(dateStr){ const d=parseISODate(dateStr); const dow=(d.getDay()+6)%7; d.setDate(d.getDate()-dow); return toISODate(d); }
function formatShort(dateStr){ const d=parseISODate(dateStr); return d.toLocaleDateString(undefined,{weekday:'short', month:'short', day:'numeric'}); }
function dayOfWeekName(dateStr){ const names=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']; return names[parseISODate(dateStr).getDay()]; }
function weekDates(mondayStr){ const out=[]; for(let i=0;i<7;i++) out.push(addDays(mondayStr, i)); return out; }

// Both move forward when the app is left open past midnight (rollOverToNewDay).
let todayDate = new Date();
let todayStr = toISODate(todayDate);
let weekAnchor = mondayOf(todayStr); // Monday of the currently displayed week — navigable
function paintTodayLabel(){ $('#hp-today-label').textContent = todayDate.toLocaleDateString(undefined,{weekday:'long', month:'short', day:'numeric'}); }
paintTodayLabel();

// ---------- state ----------
let checklistCache = {};   // dateStr -> Set of slotKeys
let overridesCache = {};   // dateStr -> { slotKey: exerciseId }
let dateStatusCache = {};  // dateStr -> {level, off} manual per-date settings, persistent
let events = [];           // [{id, name, type, start, end, prepDays, recoveryDays, pointLength}]
let readinessCache = {};   // dateStr -> check-in (see DEFAULT_READINESS)
let compliance = {};       // dateStr -> {p:prescribed, d:done, status, op/od: lift exercises prescribed/done}
let planCache = {};        // dateStr -> frozen prescription {counts, prehab, rest, rows, why} or null
let overloadLog = {};      // dateStr -> { slotKey: {exId, w, reps, rpe} }
let tests = [];            // [{id, date, bw, oneRm, jump, height, landA, landB, landC, shuttle, shuttleTarget}]
let activities = [];       // [{id, date, type, min, hr, kcal, source, name}]
let progressionStart = null;
let openDay = todayStr;
let openSwapSlotKey = null;
let openLoadSlotKey = null;
let openReadinessDate = null;
let setupOpen = false;
let calMonthAnchor = todayStr.slice(0,7) + '-01';
let calSelectedDate = null;
let lockedDays = {};
let lockedDayPrescriptions = {};
let daySubstitutions = {};
let openSubstituteDate = null;
let didInitialTodayScroll = false;

const DEFAULT_SETTINGS = {
  seasonPhase: 'auto',
  tier: 'foundation',
  tierUnlockedAt: null,
  tierManualOverride: false,
  foundationStart: null,
  bodyweight: 165,
  height: 70,
  avgPointLength: 90,       // measured on-field stints run about two minutes; 45 s undershot
  shuttleTarget: 68,
  restDay: 'auto',          // 'auto' or a weekday name; a game on that day always wins
  stravaClientId: '',
  stravaProxy: '',
  stravaToken: '',
  stravaTokenExp: 0,
  stravaRefresh: '',
  stravaLastSync: null,
  checklistDateKeyedSince: null
};
let settings = Object.assign({}, DEFAULT_SETTINGS);

// Fields match the Garmin Forerunner 55. sleepScore / trainingReadiness / hrv
// are kept only so check-ins logged before the switch still display.
const DEFAULT_READINESS = { logged:false, sleep:7, soreness:3, feel:'ready', bodyBattery:null, restingHr:null,
  avgStress:null, recoveryHours:null, calories:null, sessionRpe:null, note:'',
  sleepScore:null, trainingReadiness:null, hrv:null };

async function loadSettings(){
  const r = await storageAPI.get('settings2');
  settings = Object.assign({}, DEFAULT_SETTINGS, safeParse(r, {}, 'settings2', isObj));
  if(!isDate(settings.foundationStart)){ settings.foundationStart = todayStr; await saveSettings(); }
}
async function saveSettings(){ await storageAPI.set('settings2', JSON.stringify(settings)); }

async function loadDayChecklist(dateStr){
  const res = await storageAPI.get('check:' + dateStr);
  checklistCache[dateStr] = new Set(safeParse(res, [], 'check:' + dateStr, Array.isArray));
}
async function saveDayChecklist(dateStr){
  await storageAPI.set('check:' + dateStr, JSON.stringify(Array.from(checklistCache[dateStr] || [])));
}
async function loadDayOverrides(dateStr){
  const res = await storageAPI.get('swap:' + dateStr);
  overridesCache[dateStr] = safeParse(res, {}, 'swap:' + dateStr, isObj);
}
async function saveDayOverrides(dateStr){
  await storageAPI.set('swap:' + dateStr, JSON.stringify(overridesCache[dateStr] || {}));
}
// A day's prescription is frozen once the day is in the past, or once anything
// on it has been ticked or logged, so later changes (a tournament added, next
// week's games entered, the tier unlocked) re-plan only the days still ahead.
// Before, every render rebuilt every day from current settings: finished days
// were rewritten and scored against work nobody saw, and a workout already in
// progress could change under you. Rows keep the default exercise, not a
// swap, so swaps stay separate and can still be reset to Auto.
const isPlan = p => isObj(p) && isObj(p.counts) && Array.isArray(p.rows);
async function loadDayPlan(dateStr){
  if(planCache[dateStr] !== undefined) return planCache[dateStr];
  const res = await storageAPI.get('plan:' + dateStr);
  planCache[dateStr] = safeParse(res, null, 'plan:' + dateStr, isPlan);
  return planCache[dateStr];
}
async function freezeDay(d, rows, why){
  if(!d || d.status.isOff || planCache[d.dateStr]) return;
  const plan = { v:1, why, counts: Object.assign({}, d.counts), prehab: (d.prehab || []).slice(), rest: !!d.isRest,
    rows: rows.map(r=>({ slotKey:r.slotKey, exId:r.baseExId || r.ex.id, color:r.color, catKey:r.catKey,
      occurrence:r.occurrence, orderRank:r.orderRank, orderIndex:r.orderIndex })) };
  planCache[d.dateStr] = plan;
  await storageAPI.set('plan:' + d.dateStr, JSON.stringify(plan));
}
async function unfreezeDay(dateStr){
  if(!planCache[dateStr]) return;
  planCache[dateStr] = null;
  await storageAPI.remove('plan:' + dateStr);
}
// The checklist used to be keyed by weekday name and never cleared, so last
// Monday's ticks showed up on every Monday. One-time move onto real dates: each
// weekday's ticks go to its most recent past occurrence (the only date they can
// honestly describe); swaps also carry forward to the upcoming occurrence.
async function migrateWeekdayChecklists(){
  if(settings.checklistDateKeyedSince) return;
  const legacy = {};
  for(const wd of ORDERED_DAYS){
    const p = await storageAPI.get('progress:' + wd);
    const o = await storageAPI.get('overrides:' + wd);
    if(!p && !o) continue;
    legacy[wd] = { progress: p ? p.value : null, overrides: o ? o.value : null };
    const checks = safeParse(p, [], 'progress:' + wd, Array.isArray);
    const swaps = safeParse(o, {}, 'overrides:' + wd, isObj);
    let past = todayStr;
    while(dayOfWeekName(past) !== wd) past = addDays(past, -1);
    if(checks.length) await storageAPI.set('check:' + past, JSON.stringify(checks));
    if(Object.keys(swaps).length){
      await storageAPI.set('swap:' + past, JSON.stringify(swaps));
      if(past !== todayStr) await storageAPI.set('swap:' + addDays(past, 7), JSON.stringify(swaps));
    }
  }
  if(!hasClaudeStorage && Object.keys(legacy).length){
    metaSet('legacy_weekday_checklists', legacy);
    ORDERED_DAYS.forEach(wd=>{
      try { localStorage.removeItem('husky_progress:' + wd); localStorage.removeItem('husky_overrides:' + wd); } catch(e){}
    });
  }
  settings.checklistDateKeyedSince = todayStr;
  await saveSettings();
}
async function loadDateStatus(dateStr){
  if(dateStatusCache[dateStr] !== undefined) return dateStatusCache[dateStr];
  const res = await storageAPI.get('daystatus2:' + dateStr);
  const val = safeParse(res, {level:0, off:false}, 'daystatus2:' + dateStr, isObj);
  dateStatusCache[dateStr] = val;
  return val;
}
async function saveDateStatus(dateStr, val){
  const prev = dateStatusCache[dateStr] || {level:0, off:false};
  dateStatusCache[dateStr] = val;
  progPauseMemo = {}; progWeekMemo = {};
  await storageAPI.set('daystatus2:' + dateStr, JSON.stringify(val));
  // Changing a day's own game or day-off setting is an explicit edit of that
  // day, so its frozen plan gives way and the day is rebuilt from the new setting.
  if((prev.level || 0) !== (val.level || 0) || !!prev.off !== !!val.off){
    await loadDayPlan(dateStr);
    await unfreezeDay(dateStr);
  }
}
async function loadEvents(){
  const res = await storageAPI.get('events');
  events = safeParse(res, [], 'events', Array.isArray).filter(e => isObj(e) && isDate(e.start) && isDate(e.end));
}
async function saveEvents(){
  progPauseMemo = {}; progWeekMemo = {};
  await storageAPI.set('events', JSON.stringify(events));
}
// Readiness defaults are NOT treated as a log. An unlogged day returns
// {logged:false}, which getReadinessScale reads as "no data" (full training),
// and which keeps the check-in button showing as un-logged.
async function loadReadiness(dateStr){
  if(readinessCache[dateStr] !== undefined) return readinessCache[dateStr];
  const res = await storageAPI.get('readiness:' + dateStr);
  const stored = safeParse(res, null, 'readiness:' + dateStr, isObj);
  const val = stored ? Object.assign({}, DEFAULT_READINESS, stored, {logged: stored.logged !== false}) : Object.assign({}, DEFAULT_READINESS);
  readinessCache[dateStr] = val;
  return val;
}
async function saveReadiness(dateStr, val){
  const note = String(val.note || '').trim().slice(0, 1000);
  readinessCache[dateStr] = Object.assign({}, DEFAULT_READINESS, val, {note, logged:true});
  await storageAPI.set('readiness:' + dateStr, JSON.stringify(readinessCache[dateStr]));
}
async function clearReadiness(dateStr){
  readinessCache[dateStr] = Object.assign({}, DEFAULT_READINESS);
  await storageAPI.set('readiness:' + dateStr, JSON.stringify(readinessCache[dateStr]));
}
async function loadProgressionStart(){
  const res = await storageAPI.get('progressionStart');
  const valid = !!(res && isDate(res.value));
  progressionStart = valid ? res.value : todayStr;
  if(!valid) await storageAPI.set('progressionStart', progressionStart);
  return progressionStart;
}
async function loadLockedDays(){
  const res = await storageAPI.get('lockedDays');
  lockedDays = safeParse(res, {}, 'lockedDays', isObj);
  const res2 = await storageAPI.get('lockedDayPrescriptions');
  lockedDayPrescriptions = safeParse(res2, {}, 'lockedDayPrescriptions', isObj);
}
async function saveLockedDays(){
  await storageAPI.set('lockedDays', JSON.stringify(lockedDays));
  await storageAPI.set('lockedDayPrescriptions', JSON.stringify(lockedDayPrescriptions));
}
async function loadDaySubstitutions(){
  const res = await storageAPI.get('daySubstitutions');
  daySubstitutions = safeParse(res, {}, 'daySubstitutions', isObj);
}
async function saveDaySubstitutions(){
  await storageAPI.set('daySubstitutions', JSON.stringify(daySubstitutions));
}
async function setDaySubstitution(dateStr, substitution){
  if(substitution === null) delete daySubstitutions[dateStr];
  else daySubstitutions[dateStr] = substitution;
  await saveDaySubstitutions();
  await loadDayPlan(dateStr);
  await unfreezeDay(dateStr);
}
// Locking stores the day's exact exercises (a frozen plan), not just its
// counts, so a locked day keeps the same workout as well as the same size.
async function lockDay(dateStr, dayInfo, rows){
  lockedDays[dateStr] = true;
  lockedDayPrescriptions[dateStr] = {
    orange: dayInfo.counts.orange || 0,
    red: dayInfo.counts.red || 0,
    blue: dayInfo.counts.blue || 0,
    skill: dayInfo.counts.skill || 0,
    green: dayInfo.counts.green || 0
  };
  await saveLockedDays();
  if(rows) await freezeDay(dayInfo, rows, 'locked');
}
// Unlocking releases only a plan the lock itself froze; a day that is past or
// already started stays as it was.
async function unlockDay(dateStr){
  delete lockedDays[dateStr];
  delete lockedDayPrescriptions[dateStr];
  await saveLockedDays();
  if(planCache[dateStr] && planCache[dateStr].why === 'locked') await unfreezeDay(dateStr);
}
function isDayLocked(dateStr){ return lockedDays[dateStr] === true; }

// Compliance, overload, tests and activities are each ONE stored document
// keyed by date, rather than one record per date — a 10-week adherence gate
// needs to read the whole history at once, and 70+ storage reads on load
// is not a reasonable way to do that.
const RETAIN_DAYS = 400;
function pruneByDate(obj){
  const cutoff = addDays(todayStr, -RETAIN_DAYS);
  Object.keys(obj).forEach(k=>{ if(k < cutoff) delete obj[k]; });
}
async function loadCompliance(){
  const r = await storageAPI.get('compliance');
  compliance = safeParse(r, {}, 'compliance', isObj);
  Object.keys(compliance).forEach(k=>{ if(!isObj(compliance[k])) delete compliance[k]; });
  pruneByDate(compliance);
}
async function saveCompliance(){ await storageAPI.set('compliance', JSON.stringify(compliance)); }
async function loadOverload(){
  const r = await storageAPI.get('overload');
  overloadLog = safeParse(r, {}, 'overload', isObj);
  Object.keys(overloadLog).forEach(k=>{ if(!isObj(overloadLog[k])) delete overloadLog[k]; });
  pruneByDate(overloadLog);
}
async function saveOverload(){ await storageAPI.set('overload', JSON.stringify(overloadLog)); }
async function loadTests(){
  const r = await storageAPI.get('tests');
  tests = safeParse(r, [], 'tests', Array.isArray).filter(t => isObj(t) && isDate(t.date));
}
async function saveTests(){ await storageAPI.set('tests', JSON.stringify(tests)); }
async function loadActivities(){
  const r = await storageAPI.get('activities');
  activities = safeParse(r, [], 'activities', Array.isArray).filter(a => isObj(a) && isDate(a.date));
  if(activities.length > 250) activities = activities.slice(-250);
}
async function saveActivities(){ await storageAPI.set('activities', JSON.stringify(activities)); }

// ---------- tier gating (Foundation -> Advanced) ----------
function isAdvanced(){ return settings.tier === 'advanced'; }

// Categories and individual exercises tagged tier:'advanced' stay hidden until
// the gate is passed, so the generator cannot prescribe depth-jump contrast work
// to somebody without a landing base.
function catsFor(color){
  const adv = isAdvanced();
  let cats = EXERCISES[color]
    .filter(cat => adv || !cat.tier)
    .map(cat => Object.assign({}, cat, { list: cat.list.filter(ex => adv || !ex.tier) }))
    .filter(cat => cat.list.length);
  if(!adv) return cats;
  // An advanced category with `supersedes` REPLACES the foundation block it
  // stands in for, in that block's own slot — a heavy-squat-to-broad-jump
  // contrast complex is how you do your squat block at this tier, not an
  // extra block bolted onto the end of the session. Without this, unlocking
  // the tier would quietly inflate every full session by a category.
  const superseded = {};
  cats.forEach(cat=>{ if(cat.supersedes) superseded[cat.supersedes] = cat; });
  const out = [];
  cats.forEach(cat=>{
    if(cat.supersedes) return;               // placed into its target's slot below
    if(superseded[cat.key]) out.push(superseded[cat.key]);
    else out.push(cat);
  });
  return out;
}
// ---------- injuries & limits ----------
// Not an injury list: you mark what hurts by what it stops you doing. Each
// area is Full, Easier or Skip. Easier drops the exercises that load the area
// hardest and trims sets and minutes on the rest; Skip drops everything that
// uses it. Single exercises can also be skipped by name ("this hurts").
const LIMIT_AREAS = [
  { key:'speed',    group:'Running & jumping', label:'Top-speed sprinting',     hint:'max-velocity and flying sprints' },
  { key:'cutting',  group:'Running & jumping', label:'Short sprints & cutting', hint:'acceleration, cuts, stops, agility' },
  { key:'jumping',  group:'Running & jumping', label:'Jumping & landing',       hint:'plyos, bounds, skying for the disc' },
  { key:'running',  group:'Running & jumping', label:'Running conditioning',    hint:'tempo, shuttles, repeat sprints, long runs' },
  { key:'squat',    group:'Lifting',           label:'Squats & lunges',         hint:'knee-dominant leg lifts' },
  { key:'hinge',    group:'Lifting',           label:'Deadlifts & hamstrings',  hint:'hinges, RDLs, Nordics, lower back' },
  { key:'push',     group:'Lifting',           label:'Pushing',                 hint:'presses: chest and shoulders' },
  { key:'pull',     group:'Lifting',           label:'Pulling & grip',          hint:'rows, pull-ups, carries: back, arms, hands' },
  { key:'core',     group:'Lifting',           label:'Core & rotation',         hint:'chops, rotational throws, anti-rotation' },
  { key:'throwing', group:'Disc',              label:'Throwing',                hint:'every throwing drill' },
  { key:'catching', group:'Disc',              label:'Catching & layouts',      hint:'catching, contested disc, diving' }
];
const LIMIT_LEVELS = [{ key:'full', label:'Full' }, { key:'easy', label:'Easier' }, { key:'skip', label:'Skip' }];
// What each exercise asks of those areas: 1 uses it, 2 loads it hard.
// Exercises not listed (mobility, breathing, most prehab) ask nothing of them.
const LIMIT_TAGS = {
  o1:{hinge:2, squat:1, pull:1}, o2:{squat:2}, o3:{squat:2, hinge:1}, o4:{squat:2}, o5:{hinge:1}, o6:{squat:1}, o7:{squat:2},
  o8:{pull:2}, o9:{pull:1}, o10:{push:2}, o11:{push:1}, o12:{core:1}, o13:{core:2}, o16:{core:2}, o14:{pull:2, core:1}, o15:{pull:1, core:1},
  o20:{squat:2, jumping:2}, o21:{hinge:2, jumping:2, pull:1}, o22:{squat:2, jumping:2},
  r15:{cutting:1}, r16:{cutting:1}, r1:{speed:2}, r2:{speed:2}, r11:{cutting:1}, r12:{speed:2},
  r3:{jumping:2}, r4:{jumping:2}, r5:{jumping:2}, r6:{jumping:1}, r7:{cutting:2}, r8:{jumping:1, cutting:1}, r9:{cutting:2}, r10:{cutting:2},
  r20:{jumping:2, cutting:1}, r21:{cutting:1, squat:1}, r22:{jumping:2, speed:2}, r13:{jumping:2}, r14:{jumping:2},
  b1:{running:2, cutting:1}, b8:{running:2, cutting:2}, b2:{running:2, cutting:1}, b9:{running:2, cutting:1}, b4:{running:1}, b3:{running:1},
  b6:{pull:1}, b7:{running:2, cutting:2, throwing:1, catching:1}, b20:{running:2, cutting:1}, b21:{running:2, cutting:2}, b22:{running:2, cutting:1},
  s1:{throwing:2}, s2:{throwing:2}, s3:{throwing:1}, s4:{throwing:1}, s5:{throwing:2}, s16:{throwing:2},
  s6:{cutting:1, catching:1}, s7:{cutting:2}, s8:{cutting:1}, s9:{cutting:1}, s17:{cutting:2, catching:1},
  s10:{catching:2}, s11:{jumping:2, catching:1}, s12:{catching:1}, s13:{catching:1}, s18:{catching:2, cutting:1},
  s14:{running:1, throwing:1, catching:1}, s15:{cutting:1},
  g1:{hinge:2}, g9:{core:1}, g15:{running:1, cutting:1}
};
// Sets and minutes left on an exercise eased by a limit: about two-thirds.
const EASE_SCALE = 0.67;
function normalizeLimits(raw){
  const L = isObj(raw) ? raw : {};
  const areas = {};
  if(isObj(L.areas)) LIMIT_AREAS.forEach(a=>{ if(L.areas[a.key] === 'easy' || L.areas[a.key] === 'skip') areas[a.key] = L.areas[a.key]; });
  const skipEx = Array.isArray(L.skipEx) ? L.skipEx.filter(id=> typeof id === 'string' && findExercise(id)).filter((id, i, arr)=> arr.indexOf(id) === i) : [];
  const out = { areas, skipEx, note: typeof L.note === 'string' ? L.note.slice(0, 80) : '' };
  if(isDate(L.since)) out.since = L.since;
  return out;
}
let limitsMemo = null;
function limits(){
  if(!limitsMemo || limitsMemo.src !== settings.limits) limitsMemo = { src: settings.limits, val: normalizeLimits(settings.limits) };
  return limitsMemo.val;
}
const limitLevel = (area, L) => (L || limits()).areas[area] || 'full';
const hasAnyLimit = L => Object.keys(L.areas).length > 0 || L.skipEx.length > 0;
function limitsActive(){ return hasAnyLimit(limits()); }
// Whether your limits take an exercise out of the plan.
function exerciseBlocked(ex, L){
  if(!ex) return false;
  L = L || limits();
  if(L.skipEx.indexOf(ex.id) >= 0) return true;
  const tags = LIMIT_TAGS[ex.id];
  if(!tags) return false;
  return Object.keys(tags).some(a=>{ const lv = limitLevel(a, L); return lv === 'skip' || (lv === 'easy' && tags[a] >= 2); });
}
// The Easier areas an exercise uses lightly: it stays, with less volume.
function easedAreas(ex, L){
  const tags = ex && LIMIT_TAGS[ex.id];
  if(!tags) return [];
  return LIMIT_AREAS.filter(a=> tags[a.key] === 1 && limitLevel(a.key, L) === 'easy');
}
// The bank as the planner sees it: your limits applied, empty categories gone.
function catsForPlan(color){
  return catsFor(color).map(cat=>Object.assign({}, cat, { list: cat.list.filter(ex=>!exerciseBlocked(ex)) })).filter(cat=>cat.list.length);
}
// Timed work under an Easier limit keeps about two-thirds of the minutes.
function trimMinutes(vol, scale){
  return String(vol).replace(/^(\d+)(?:-(\d+))?(\s*min\b)/, (m, a, b, unit)=>{
    const lo = Math.max(1, Math.round(Number(a) * scale));
    const hi = b != null ? Math.max(lo, Math.round(Number(b) * scale)) : null;
    return lo + (hi != null && hi !== lo ? '-' + hi : '') + unit;
  });
}

function volFor(ex){
  if(!ex.dyn) return ex.vol;
  const p = Math.max(15, Math.min(180, Number(settings.avgPointLength) || 90));
  const rest = Math.round(p * 1.2);
  if(ex.dyn === 'point_repeat') return '6x' + p + 's work / ' + rest + 's rest';
  if(ex.dyn === 'point_shuttle') return '5x' + p + 's shuttle / ' + rest + 's rest';
  if(ex.dyn === 'point_b2b') return '4x(' + p + 's + 25s + ' + p + 's) / ' + (rest * 2) + 's rest';
  return ex.vol;
}
// The HOW_TO cues as a numbered list. The bank passes withBenefit so phones,
// which hide the bank's "what it's for" column, still see it when expanded.
function howHtml(ex, withBenefit){
  const steps = HOW_TO[ex.id];
  if(!steps || !steps.length) return '';
  return '<div class="hp-how">' +
    (withBenefit ? '<div class="hp-how-ben">' + esc(ex.ben) + '</div>' : '') +
    '<div class="hp-how-label">How to do it</div>' +
    '<ol class="hp-how-steps">' + steps.map(s=>'<li>' + esc(s) + '</li>').join('') + '</ol>' +
  '</div>';
}

// Epley on reps-to-failure: a set of 5 at RPE 8 left about 2 reps in reserve,
// so it estimates like a 7-rep max. Ignoring RPE understated every set that
// was not taken to failure, which is almost all of them at RPE 6-8.
// On a day trimmed by the check-in, the leading set or rep count comes down:
// "4x5" at 85% shows as "3x5", "4-6x" at 67% as "3-4x". Times and distances
// are left alone, and nothing drops below two sets except on a Touch day.
function adjustVolForReadiness(vol, scale){
  if(!vol || !(scale < 1)) return vol;
  const cut = n => Math.max(scale <= 0.4 ? 1 : 2, Math.round(n * scale));
  return String(vol).replace(/^(\d+)(?:-(\d+))?(x|\s*reps\b|\s*pulls\b)/, (m, a, b, sep)=>{
    const lo = Number(a), hi = b != null ? Number(b) : null;
    if(lo < 2) return m;
    const nlo = Math.min(lo, cut(lo));
    const nhi = hi != null ? Math.min(hi, Math.max(nlo, cut(hi))) : null;
    return nlo + (nhi != null && nhi !== nlo ? '-' + nhi : '') + sep;
  });
}
// The heaviest RPE to work up to on a trimmed day: the low end of this week's
// range at 85%, no more than 7 at 67%, and 6 on a Touch day.
function readinessRpeCap(rpeLabel, scale){
  const low = Number((String(rpeLabel).match(/RPE (\d+)/) || [])[1]) || 7;
  return 'RPE ' + (scale <= 0.4 ? 6 : scale <= 0.67 ? Math.min(low, 7) : low);
}
function readinessEffectText(scale){
  if(!(scale < 1)) return 'the full session';
  if(scale > 0.67) return 'one set fewer on the bigger exercises, lifts at the low end of the RPE range';
  if(scale > 0.4) return 'fewer sets, lifts capped at RPE 7, and one block less of speed, conditioning and skill';
  return 'a short session: a touch of each quality, lifts capped at RPE 6';
}

function epley1RM(weight, reps, rpe){
  const w = Number(weight), r = Number(reps);
  if(!w || !r) return null;
  const rir = (rpe == null || rpe === '') ? 0 : Math.max(0, Math.min(5, 10 - Number(rpe)));
  const toFailure = r + rir;
  if(toFailure === 1) return w;
  return Math.round(w * (1 + toFailure / 30));
}
function latestTest(){
  if(!tests.length) return null;
  return tests.slice().sort((a,b)=> b.date.localeCompare(a.date))[0];
}
// The shuttle target is yours to set, but only up to 75 s: a self-set 120 s
// target let the conditioning test pass without testing anything.
const TEST_TARGETS = { relStrength: 1.5, jumpRatio: 1.2, shuttleMax: 75 };
function evaluateTest(t){
  const out = {};
  const bw = t ? Number(t.bw) : 0;
  const oneRm = t ? Number(t.oneRm) : 0;
  const rel = (bw && oneRm) ? oneRm / bw : null;
  out.relStrength = {
    name: 'Relative strength (squat or trap-bar e1RM ÷ bodyweight)',
    value: rel ? rel.toFixed(2) + 'x' : null,
    target: '>= ' + TEST_TARGETS.relStrength + 'x',
    pass: rel != null && rel >= TEST_TARGETS.relStrength
  };
  const jump = t ? Number(t.jump) : 0;
  const ht = t ? Number(t.height) : 0;
  const jr = (jump && ht) ? jump / ht : null;
  out.jump = {
    name: 'Standing broad jump ÷ height',
    value: jr ? jr.toFixed(2) + 'x' : null,
    target: '>= ' + TEST_TARGETS.jumpRatio + 'x',
    pass: jr != null && jr >= TEST_TARGETS.jumpRatio
  };
  const land = t ? (!!t.landA && !!t.landB && !!t.landC) : false;
  out.landing = {
    name: 'Landing mechanics (quiet, no valgus, 3s stable stick)',
    value: t ? (land ? 'all three' : 'incomplete') : null,
    target: 'all three',
    pass: land
  };
  const sh = t ? Number(t.shuttle) : 0;
  const shT = Math.min(TEST_TARGETS.shuttleMax,
    t ? (Number(t.shuttleTarget) || Number(settings.shuttleTarget)) : Number(settings.shuttleTarget));
  out.conditioning = {
    name: '300-yard shuttle',
    value: sh ? sh.toFixed(1) + 's' : null,
    target: '<= ' + shT + 's',
    pass: !!sh && sh <= shT
  };
  return out;
}
// Adherence gate: only weeks where >=80% of prescribed work was completed
// advance the 10-week clock. Weeks below that do not count — the point of the
// time requirement is time actually trained, not time elapsed.
const FOUNDATION_WEEKS_REQUIRED = 10;
const ADHERENCE_FLOOR = 0.8;
function weeklyComplianceRollup(){
  const byWeek = {};
  Object.keys(compliance).forEach(d=>{
    const c = compliance[d];
    if(!c || !c.p) return;
    const m = mondayOf(d);
    if(!byWeek[m]) byWeek[m] = {p:0, d:0, missed:0};
    byWeek[m].p += c.p;
    byWeek[m].d += c.d;
    if(c.status === 'missed') byWeek[m].missed++;
  });
  return byWeek;
}
function foundationProgress(){
  const byWeek = weeklyComplianceRollup();
  const weeks = Object.keys(byWeek).filter(m => m >= mondayOf(settings.foundationStart)).sort();
  let adherent = 0;
  weeks.forEach(m=>{ if(byWeek[m].d / byWeek[m].p >= ADHERENCE_FLOOR) adherent++; });
  return { weeksLogged: weeks.length, adherentWeeks: adherent, timeMet: adherent >= FOUNDATION_WEEKS_REQUIRED };
}
function tierGateStatus(){
  const prog = foundationProgress();
  const t = latestTest();
  const ev = evaluateTest(t);
  const keys = ['relStrength','jump','landing','conditioning'];
  const failing = keys.filter(k => !ev[k].pass);
  const retestDue = t ? addDays(t.date, 35) : null;
  const retestOverdue = t ? (todayStr > addDays(t.date, 42)) : false;
  return {
    prog, test: t, ev, failing,
    testsPass: t != null && failing.length === 0,
    eligible: prog.timeMet && t != null && failing.length === 0,
    retestDue, retestOverdue
  };
}
async function maybeAutoUnlockTier(){
  if(isAdvanced()) return false;
  const g = tierGateStatus();
  if(g.eligible){
    settings.tier = 'advanced';
    settings.tierUnlockedAt = todayStr;
    await saveSettings();
    return true;
  }
  return false;
}

// ---------- compliance / missed-session detection ----------
// An unchecked prescribed day that was never explicitly marked off used to have
// zero downstream effect: checklistCache only fed the progress ring. Past days
// now get a compliance snapshot, which feeds recovery-week detection and a
// rolling volume nudge so the generator stops assuming full prior compliance.
function activityOnDate(dateStr){
  return activities.find(a => a.date === dateStr) || null;
}
function complianceStatus(prescribed, done, isOff, dateStr){
  if(isOff) return 'off';
  if(!prescribed) return 'none';
  if(done / prescribed >= ADHERENCE_FLOOR) return 'complete';
  if(done > 0) return 'partial';
  // Nothing checked. A synced/logged activity that day is evidence the session
  // happened and just was not ticked off, so it is not counted as missed.
  if(activityOnDate(dateStr)) return 'external';
  return 'missed';
}
// The checklist is date-keyed, so the last two weeks can be scored even if the
// app was not opened for a while. Dates from before the migration only ever had
// six unambiguous days of checks, so nothing older than that gets re-scored.
const SNAPSHOT_WINDOW = 13;
function canSnapshot(dateStr){
  if(dateStr >= todayStr) return false;
  const age = daysBetween(dateStr, todayStr);
  if(age <= 0 || age > SNAPSHOT_WINDOW || dateStr < settings.foundationStart) return false;
  const since = settings.checklistDateKeyedSince;
  return !since || dateStr >= addDays(since, -6);
}
let compliancePendingSave = false;
// `extra.played` marks a Medium-or-harder game or practice day: the session
// itself is the day's work, so it scores as done in full ("played") and the
// optional recovery rows cannot turn it into a missed session. A casual
// Chill/Light pickup day is still scored on its prescribed work. `op`/`od`
// (lift exercises prescribed/done) are what the strength wave reads.
function snapshotCompliance(dateStr, prescribed, done, isOff, source, extra){
  if(!canSnapshot(dateStr)) return;
  // A tournament or tryout day is the hardest training of the block. Logging it
  // as a missed session because the auto-added mobility work went unticked
  // would invert the signal it is supposed to carry, so event days are not
  // scored at all.
  if(source === 'event') return;
  // Days scored before plans were frozen keep the score they had: re-scoring
  // them against a plan rebuilt by today's rules would rewrite history again.
  if(settings.plansSince && dateStr < settings.plansSince && compliance[dateStr]) return;
  const x = extra || {};
  const played = !!x.played && !isOff;
  const status = played ? 'played' : complianceStatus(prescribed, done, isOff, dateStr);
  const rec = { p: prescribed, d: played ? prescribed : done, status, op: x.op || 0, od: x.od || 0 };
  const prev = compliance[dateStr];
  if(prev && prev.p === rec.p && prev.d === rec.d && prev.status === rec.status && prev.op === rec.op && prev.od === rec.od) return;
  compliance[dateStr] = rec;
  compliancePendingSave = true;
}
function missedInWindow(days){
  const cutoff = addDays(todayStr, -days);
  return Object.keys(compliance).filter(d => d >= cutoff && d < todayStr && compliance[d].status === 'missed').length;
}
function adherenceInWindow(days){
  const cutoff = addDays(todayStr, -days);
  let p = 0, dn = 0;
  Object.keys(compliance).forEach(d=>{
    if(d < cutoff || d >= todayStr) return;
    const c = compliance[d];
    if(!c.p) return;
    p += c.p; dn += c.d;
  });
  return p ? dn / p : null;
}
// A rolling missed-session count trims volume rather than letting the generator
// keep prescribing against an assumption of full compliance.
function missedLoadMultiplier(){
  const m = missedInWindow(14);
  if(m >= 4) return { mult: 0.85, missed: m, label: 'trimmed 15%' };
  if(m >= 2) return { mult: 0.93, missed: m, label: 'trimmed 7%' };
  return { mult: 1.0, missed: m, label: null };
}

// ---------- progression cycle (4-week strength wave, taper-aware) ----------
let progPauseMemo = {};
let progWeekMemo = {};
// The wave advances only through weeks that were real strength weeks, so the
// strength wave and the competitive calendar do not drift apart. A week pauses
// it when it held a taper/event/recovery window, or, once finished, when its
// lifts mostly did not happen (under half the prescribed lift exercises
// ticked, or none prescribed). Planned rest days no longer count against it:
// before, three rest days marked off froze the wave at week 1 for good.
// It reads only stored compliance and events, which are always fully loaded,
// never the per-day settings cache (which holds only the weeks near the one
// on screen), so the week number no longer depends on where you have looked.
// Weeks not finished yet are assumed to advance, as a projection.
function weekIsPaused(mondayStr){
  if(progPauseMemo[mondayStr] !== undefined) return progPauseMemo[mondayStr];
  const ds = weekDates(mondayStr);
  let paused = ds.some(d=>getEventPhase(d));
  if(!paused && ds[6] < todayStr){
    let op = 0, od = 0, scored = false, legacyMissed = 0;
    ds.forEach(d=>{
      const c = compliance[d];
      if(!c) return;
      if(c.op != null){ scored = true; op += c.op; od += c.od || 0; }
      else if(c.status === 'missed') legacyMissed++;
    });
    // Records from before lift counts were stored fall back to "most of the
    // week was missed".
    if(scored) paused = !op || od / op < 0.5;
    else paused = legacyMissed >= 4;
  }
  progPauseMemo[mondayStr] = paused;
  return paused;
}
// How many real strength weeks have passed since the wave started (paused
// weeks do not count). The wave week is that count mod 4, plus one. The wave
// number, which 4-week cycle you are in, picks the lifts (see buildWeekRows).
function progressionAdvance(dateStr){
  if(!progressionStart) return 0;
  if(progWeekMemo[dateStr] !== undefined) return progWeekMemo[dateStr];
  const startMon = mondayOf(progressionStart);
  const targetMon = mondayOf(dateStr);
  let advanced = 0;
  if(targetMon > startMon){
    let cur = startMon, guard = 0;
    while(cur < targetMon && guard++ < 520){
      if(!weekIsPaused(cur)) advanced++;
      cur = addDays(cur, 7);
    }
  }
  progWeekMemo[dateStr] = advanced;
  return advanced;
}
function getProgressionWeek(dateStr){ return (progressionAdvance(dateStr) % 4) + 1; }
function progressionCycle(dateStr){ return Math.floor(progressionAdvance(dateStr) / 4); }
function getRPETargetForWeek(weekNum){
  if(weekNum === 1) return {label:'RPE 6-7', desc:'(light, learn form)'};
  if(weekNum === 2) return {label:'RPE 7-8', desc:'(moderate)'};
  if(weekNum === 3) return {label:'RPE 8-9', desc:'(heavy)'};
  return {label:'RPE 6-7', desc:'(deload week)'};
}
// Week 4 used to change only the RPE label while prescribing the same number of
// session-blocks, which is not a deload. Volume now comes down with it.
function getProgressionMultipliers(weekNum){
  if(weekNum === 4) return { orange:0.6, red:0.7, blue:0.85, skill:1.0 };
  if(weekNum === 3) return { orange:1.0, red:1.0, blue:1.0, skill:1.0 };
  return { orange:1.0, red:1.0, blue:1.0, skill:1.0 };
}

// ---------- season phase ----------
// Inferred per week, not from today, so a week months out reflects its own
// calendar. Regular competitive games count as well as tournaments: three or
// more Medium-or-harder games across the surrounding three weeks is a season
// in progress, and the games are already carrying the load.
// A once-a-week summer-league game should not cut a summer strength block, so
// the bar is a game-heavy week or a sustained two-a-week schedule.
const SEASON_GAME_WINDOW = { before: 7, after: 13 };
const IN_SEASON_WEEK_GAMES = 3;
const IN_SEASON_WINDOW_GAMES = 5;
function competitiveGames(mondayStr, from, to){
  let n = 0;
  for(let i = from; i <= to; i++){
    const s = dateStatusCache[addDays(mondayStr, i)];
    if(s && !s.off && s.level >= 3) n++;
  }
  return n;
}
function inferSeasonPhase(refDate){
  const ref = mondayOf(refDate || todayStr);
  const soon = events.some(ev => ev.start >= addDays(ref, -10) && ev.start <= addDays(ref, 28));
  const gameHeavy = competitiveGames(ref, 0, 6) >= IN_SEASON_WEEK_GAMES ||
    competitiveGames(ref, -SEASON_GAME_WINDOW.before, SEASON_GAME_WINDOW.after) >= IN_SEASON_WINDOW_GAMES;
  if(soon || gameHeavy) return 'inseason';
  const mid = events.some(ev => ev.start > addDays(ref, 28) && ev.start <= addDays(ref, 70));
  if(mid) return 'preseason';
  return 'offseason';
}
function activeSeasonPhase(refDate){
  return settings.seasonPhase === 'auto' ? inferSeasonPhase(refDate) : settings.seasonPhase;
}

// ---------- readiness scaling ----------
// Built around what a Garmin Forerunner 55 actually records: Body Battery,
// sleep hours, resting heart rate, all-day stress and post-run recovery time.
// It has no Sleep Score, HRV Status or Training Readiness, so nothing here
// depends on them.
// Body Battery (the watch's own HR / stress / sleep / activity composite) is
// the primary signal when logged; sleep hours and soreness are the fallback.
// Critically: an unlogged day scales to FULL. No data is not bad data — the old
// formula silently scaled every unlogged day to 67% of target.
const RHR_BASELINE_DAYS = 28;
const RHR_MIN_SAMPLES = 5;
const RHR_ELEVATED_BPM = 5;
const SHORT_SLEEP_HOURS = 6;
// Garmin's own Body Battery reserve zones (Forerunner 55 manual).
function bodyBatteryZone(bb){ return bb >= 76 ? 'high' : bb >= 51 ? 'medium' : bb >= 26 ? 'low' : 'very low'; }
// Garmin's stress zones: 0–25 rest, 26–50 low, 51–75 medium, 76–100 high.
function stressZone(s){ return s >= 76 ? 'high' : s >= 51 ? 'medium' : s >= 26 ? 'low' : 'rest'; }
// Median of the resting HRs logged over the previous four weeks — the median
// shrugs off one sick or badly slept day that an average would chase.
function restingHrBaseline(dateStr){
  if(!dateStr) return null;
  const vals = [];
  for(let i = 1; i <= RHR_BASELINE_DAYS; i++){
    const r = readinessCache[addDays(dateStr, -i)];
    if(r && r.logged && r.restingHr != null && r.restingHr !== '') vals.push(Number(r.restingHr));
  }
  if(vals.length < RHR_MIN_SAMPLES) return null;
  vals.sort((a,b)=>a-b);
  return vals[Math.floor(vals.length / 2)];
}
function getReadinessScale(readiness, dateStr){
  const r = readiness || DEFAULT_READINESS;
  if(!r.logged) return { scale:1.0, label:'Full', color:'#4C9A6A', source:'default', note:'No check-in logged — full session as prescribed.' };

  let band;
  if(r.bodyBattery != null && r.bodyBattery !== ''){
    const bb = Number(r.bodyBattery);
    if(bb >= 65) band = { scale:1.0, label:'Full', color:'#4C9A6A' };
    else if(bb >= 45) band = { scale:0.85, label:'Trimmed', color:'#E08A34' };
    else if(bb >= 30) band = { scale:0.67, label:'Moderate', color:'#E08A34' };
    else band = { scale:0.4, label:'Touch', color:'#C6413E' };
    band.source = 'bodyBattery';
    band.note = 'Body Battery ' + bb + ' (Garmin: ' + bodyBatteryZone(bb) + ' reserve) — primary readiness signal.';
  } else {
    // Recalibrated against realistic ranges: 7h sleep with soreness 3 (an
    // ordinary day) scores as Full, which the old formula did not.
    const score = Number(r.sleep) - Number(r.soreness) * 0.5;
    if(score >= 5.0) band = { scale:1.0, label:'Full', color:'#4C9A6A' };
    else if(score >= 3.5) band = { scale:0.85, label:'Trimmed', color:'#E08A34' };
    else if(score >= 2.0) band = { scale:0.67, label:'Moderate', color:'#E08A34' };
    else band = { scale:0.4, label:'Touch', color:'#C6413E' };
    band.source = 'sleepSoreness';
    band.note = r.sleep + 'h sleep, soreness ' + r.soreness + '/10.';
  }
  // Every trigger is named in the note, even when an earlier one already
  // brought the day lower, so the explanation never hides a warning sign.
  const cap = (scale, label, why) => {
    band = Object.assign({}, band, { note: band.note + ' ' + why });
    if(band.scale > scale) Object.assign(band, { scale, label, color:'#E08A34' });
  };
  if(r.feel === 'off') cap(0.67, 'Moderate', 'You logged "off today" (caps the day at 67%).');
  // Short sleep is an injury-risk signal on its own, even when Body Battery
  // recharged well from a quiet day.
  if(band.source === 'bodyBattery' && Number(r.sleep) < SHORT_SLEEP_HOURS) cap(0.85, 'Trimmed', 'Under ' + SHORT_SLEEP_HOURS + 'h of sleep.');
  // A resting HR well above your own baseline is the classic early sign of
  // accumulated fatigue or oncoming illness.
  const base = restingHrBaseline(dateStr);
  if(base != null && r.restingHr != null && r.restingHr !== '' && Number(r.restingHr) >= base + RHR_ELEVATED_BPM){
    cap(0.85, 'Trimmed', 'Resting HR ' + r.restingHr + ' is ' + (Number(r.restingHr) - base) + ' bpm above your usual ' + base + '.');
  }
  // Stress and recovery time are already folded into Body Battery, so they
  // inform rather than scale.
  if(r.recoveryHours != null && r.recoveryHours !== '' && Number(r.recoveryHours) >= 24){
    band = Object.assign({}, band, { note: band.note + ' Watch shows ' + r.recoveryHours + 'h recovery left — keep hard sets at the low end of the RPE range.' });
  }
  if(r.avgStress != null && r.avgStress !== '' && Number(r.avgStress) >= 51){
    band = Object.assign({}, band, { note: band.note + ' Yesterday\'s stress averaged ' + r.avgStress + ' (' + stressZone(Number(r.avgStress)) + ').' });
  }
  return band;
}

// ---------- session-building engine ----------
// Blue's categories are NOT complementary — RSA, aerobic tempo and
// game-specific work train competing energy systems, so a Blue session caps at
// 2 categories instead of pulling every one the way Orange/Red/Green do.
const SESSION_CATEGORY_CAP = { orange: 99, red: 99, blue: 2, green: 99, skill: 3 };
// Conditioning sessions by season phase. The week's first Blue day takes the
// first template, the second the next, and so on. Each session holds at most
// one hard interval drill, paired with an easy aerobic piece, so the week mixes
// energy systems instead of stacking sprint work. Off-season builds the
// aerobic base; pre-season adds repeat sprints and game-like intervals;
// in-season, the games carry most of it. Before, every session was repeat
// sprints plus shuttles, and aerobic work could never appear.
const BLUE_TEMPLATES = {
  offseason: [['aerobic_base'], ['game_specific', 'tempo'], ['alt_modality', 'tempo']],
  preseason: [['rsa', 'tempo'], ['game_specific'], ['shuttle_conditioning', 'tempo']],
  inseason:  [['tempo'], ['rsa']]
};
// Skill sessions always lead with throwing; the other blocks rotate through
// the week so footwork, contested-disc work and disc-in-hand conditioning all
// get turns. Before, disc-in-hand conditioning could never appear.
const SKILL_ROTATION = [['footwork_cutting', 'contested_disc'], ['contested_disc', 'disc_conditioning'], ['footwork_cutting', 'disc_conditioning']];

function buildQueue(n, categories, colorKey){
  const cap = Math.min(categories.length, SESSION_CATEGORY_CAP[colorKey] || 99);
  const total = cap;
  if(n<=0 || !total) return [];
  if(n===1) return [categories[0]];
  if(n===2) return categories.slice(0, Math.min(3, total));
  const queue = categories.slice(0, total);
  let extra = n - queue.length;
  let i = 0;
  while(extra > 0){ queue.push(categories[i % total]); i++; extra--; }
  return queue;
}
function withOccurrence(queue){
  const seen = {};
  return queue.map(cat=>{
    seen[cat.key] = (seen[cat.key]||0) + 1;
    return { cat, occurrence: seen[cat.key]-1 };
  });
}
function pickExercise(cat, usageIndex, seed){
  const list = cat.list;
  const idx = ((seed || 0) + usageIndex) % list.length;
  return list[idx];
}
function tierLabel(n){
  if(n<=0) return '';
  if(n===1) return 'Touch';
  if(n===2) return 'Moderate';
  if(n===3) return 'Full Session';
  return 'Full Session+';
}
function getExerciseOrderForSession(color, categories){
  if(color === 'red'){
    const order = ['acceleration', 'contrast_reactive', 'top_speed', 'reactive_plyo', 'deceleration', 'multidirectional_cod'];
    return categories.map(c=>c.key).sort((a,b)=> order.indexOf(a) - order.indexOf(b));
  }
  if(color === 'blue'){
    const order = ['rsa', 'game_sim_rsa', 'shuttle_conditioning', 'alt_modality', 'game_specific', 'tempo', 'aerobic_base'];
    return categories.map(c=>c.key).sort((a,b)=> order.indexOf(a) - order.indexOf(b));
  }
  if(color === 'skill'){
    // Technical, highest-precision work first while the CNS is fresh; the
    // fatiguing disc-conditioning block goes last.
    const order = ['throwing_power', 'footwork_cutting', 'contested_disc', 'disc_conditioning'];
    return categories.map(c=>c.key).sort((a,b)=> order.indexOf(a) - order.indexOf(b));
  }
  return categories.map(c=>c.key);
}
function getOrderNote(color, catKey, orderIndex){
  if(color === 'red' && orderIndex === 0) return 'Do first (max CNS)';
  if(color === 'red' && orderIndex === 1) return 'Do second (while fresh)';
  if(color === 'blue' && orderIndex === 0) return 'Do first (peak power)';
  if(color === 'blue' && orderIndex === 1) return 'Do second (while fresh)';
  if(color === 'skill' && orderIndex === 0) return 'Do first (technical quality)';
  if(color === 'skill' && catKey === 'disc_conditioning') return 'Do last (fatiguing)';
  return null;
}

// ---------- event-phase resolution ----------
function getEventPhase(dateStr){
  for(const ev of events){
    if(dateStr >= ev.start && dateStr <= ev.end) return {phase:'event', event:ev};
  }
  for(const ev of events){
    if(!ev.prepDays) continue;
    const prepStart = addDays(ev.start, -ev.prepDays);
    if(dateStr >= prepStart && dateStr < ev.start) return {phase:'taper', event:ev};
  }
  for(const ev of events){
    if(!ev.recoveryDays) continue;
    const recEnd = addDays(ev.end, ev.recoveryDays);
    if(dateStr > ev.end && dateStr <= recEnd) return {phase:'recovery', event:ev};
  }
  return null;
}

function getEffectiveStatus(dateStr){
  const evPhase = getEventPhase(dateStr);
  if(evPhase){
    const ev = evPhase.event;
    if(evPhase.phase==='event'){
      return { level:5, isOff:false, meta:GAME_LEVELS[5], source:'event',
        chipLabel: ev.type + ': ' + ev.name, chipClass:'game', chipHex:GAME_LEVELS[5].hex,
        note: ev.type + ' — treat this as max intensity. Training stays recovery-only around it.' };
    }
    if(evPhase.phase==='taper'){
      const daysOut = daysBetween(dateStr, ev.start);
      return { level:3, isOff:false, meta:{green:1, blocksHeavy:true, buffersRed:true, buffersOrange:false}, source:'taper',
        chipLabel:'Taper (' + daysOut + 'd to ' + ev.name + ')', chipClass:'taper', chipHex:'#E08A34',
        note:'Tapering into ' + ev.name + ' — no new heavy strength/speed added here so you arrive fresh. Throwing stays in.' };
    }
    if(evPhase.phase==='recovery'){
      return { level:4, isOff:false, meta:{green:2, blocksHeavy:true, buffersRed:true, buffersOrange:true}, source:'recovery',
        chipLabel:'Recovery from ' + ev.name, chipClass:'recovery', chipHex:'#4C9A6A',
        note:'Recovering from ' + ev.name + ' — kept light regardless of what the calendar would normally schedule.' };
    }
  }
  const manual = dateStatusCache[dateStr] || {level:0, off:false};
  if(manual.off){
    return { level:0, isOff:true, meta:GAME_LEVELS[0], source:'manual', chipLabel:null, chipClass:null, chipHex:null, note:null };
  }
  const lvl = manual.level || 0;
  const gl = GAME_LEVELS[lvl];
  return { level:lvl, isOff:false, meta:gl, source:'manual',
    chipLabel: lvl>0 ? gl.abbr + ': ' + gl.label : null, chipClass:'game', chipHex: lvl>0 ? gl.hex : null, note:null };
}

// blocksHeavy is the gate, not level>2 — the flag now actually does the job it
// was declared for, and changing a level's flag changes behavior.
function dayClass(status){
  if(status.isOff) return 'off';
  if(status.level === 0) return 'open';
  return status.meta.blocksHeavy ? 'blocked' : 'semi';
}

// ---------- dynamic weekly generator ----------
// Reads the displayed week's game/practice/event intensities and builds the rest
// of the week around them. Buffering checks look at the *actual* calendar day
// before/after each date — including across the displayed week's boundaries —
// so a Sunday game correctly protects the following Monday's lift.
const LOAD_WEIGHT = { green:1, blue:1, orange:1, red:1, skill:0.5 };
const MAX_DAILY_UNITS = 7;
// One lifting or max-speed session tops out around five blocks and one
// conditioning session around three; past that, quality drops.
const ORANGE_SESSION_MAX = 5;
const RED_SESSION_MAX = 5;
const BLUE_SESSION_MAX = 3;
const REENTRY_SESSION_MAX = 3;
const REENTRY_DAY_LOAD = 4;
// Placement costs used when choosing the week's rest, sprint and lifting days.
// Distance from hard sessions (games and hard practices) comes first: lifting
// the day before one costs more than the day after, and lifting on the same
// day, after the session, is the last resort. A lift or speed session below
// the week's minimum costs more than any single awkward placement, so a
// crowded week keeps its strength and speed work instead of dropping it:
// before, two hard practices and a game a week left no lift at all, all season.
const PLACE_PENALTY = {
  unplacedUnit: 3,          // volume that does not fit is trimmed, not crammed
  missedLift: 20,           // per lift below the week's minimum
  missedSpeed: 14,
  singleLiftDay: 3,         // lifting twice a week beats one long session
  backToBackLift: 6,
  liftDayBeforeSprint: 6,   // sprinting on legs sore from yesterday's lift
  liftDayAfterSprint: 3,
  sandwich: 4,              // lift / sprint / lift
  sprintWithLift: 2,        // one long high day: sprint first, then lift
  liftBeforeHard: 10,       // heavy legs at tomorrow's game or practice
  liftAfterHard: 3,
  liftBetweenHard: 6,       // on top of both, for a day with a hard session either side
  liftOnHardDay: 12,        // after practice, only when nothing else fits
  sprintAfterHard: 5,
  sprintOnPickupDay: 7,     // the pickup is already running; sprints go elsewhere when they can
  restOnCleanDay: 3,        // a day clear of hard sessions is a good training day
  restAfterHard: 1,
  restBeforeHard: 0.5
};
// The squeezed placements above are kept short.
const SHARED_DAY_RED_MAX = 2;     // speed and a lift on the same day
const SHARED_DAY_ORANGE_MAX = 2;
const HARD_DAY_ORANGE_MAX = 2;    // a lift after a game or practice
const AFTER_HARD_RED_MAX = 2;     // sprinting the day after one
// The week's minimum number of lifts: two while building, one in-season,
// since one heavy session a week is enough to hold strength.
const MIN_LIFTS = { offseason: 2, preseason: 2, inseason: 1 };
// Up to two days marked off a week are ordinary rest, not a recovery week.
const PLANNED_REST_ALLOWANCE = 2;
// Weekly prehab. The hamstring/groin block is a Nordic plus a Copenhagen, the
// ankle block a balance reach plus calf raises. They are placed by the week,
// not by the day, so the dose is steady and never lands right before a hard
// session.
const PREHAB_CATS = { posterior_chain_prehab: 'hamstring', ankle_calf: 'ankle' };
const PREHAB_PER_WEEK = {
  hamstring: { offseason: 2, preseason: 2, inseason: 1 },
  ankle:     { offseason: 2, preseason: 2, inseason: 2 }
};
// A prehab block is only added to a day with room for it, so a lift day does
// not end up at a dozen exercises. A pickup day's budget is lower because the
// pickup itself comes on top.
const DAY_EXERCISE_BUDGET = { normal: 10, pickup: 8 };

function computeCustomWeek(dates){
  const info = dates.map((dateStr, idx)=>{
    const status = getEffectiveStatus(dateStr);
    const cls = dayClass(status);
    const readiness = readinessCache[dateStr] || DEFAULT_READINESS;
    const readinessScale = getReadinessScale(readiness, dateStr);
    const comp = compliance[dateStr] || null;
    return { dateStr, day: dayOfWeekName(dateStr), idx, status, cls,
      counts:{green:0, blue:0, orange:0, red:0, skill:0}, readiness, readinessScale, comp, prehab: [] };
  });

  info.forEach(d=>{
    if(d.cls==='blocked') d.counts.green = d.status.meta.green || 0;
    if(d.cls==='semi') d.counts.green = 1;
  });

  const openDays = info.filter(d=>d.cls==='open');
  const activeInfo = info.filter(d=>d.cls!=='off');
  const totalGameLoad = activeInfo.reduce((s,d)=>s+d.status.level,0);
  const highIntensityCount = activeInfo.filter(d=>d.status.level>=4).length;

  // Recovery-week detection. Missed sessions earn partial credit toward the
  // same signal days off feed: a week where half the prescribed work silently
  // did not happen is a de-facto lighter week, and pretending otherwise is how
  // the next week gets built on a false baseline. Up to two days marked off
  // are ordinary rest and do not count; before, marking three rest days off
  // (as the README suggests) made every week a "recovery week".
  const totalDays = info.length;
  const offDayCount = info.filter(d=>d.status.isOff).length;
  const missedDays = info.filter(d=>d.comp && d.comp.status === 'missed');
  const effectiveOffRatio = (Math.max(0, offDayCount - PLANNED_REST_ALLOWANCE) + 0.5 * missedDays.length) / totalDays;

  let redMultiplier = 1.0, blueMultiplier = 1.0, orangeMultiplier = 1.0, skillMultiplier = 1.0;
  if(effectiveOffRatio > 0.6){
    redMultiplier = 0.5; blueMultiplier = 0.5; orangeMultiplier = 0.7; skillMultiplier = 0.75;
  } else if(effectiveOffRatio > 0.4){
    redMultiplier = 0.75; blueMultiplier = 0.75; orangeMultiplier = 0.85; skillMultiplier = 0.9;
  }

  // Season phase, 4-week wave (deload cuts volume, not just the RPE label), and
  // the rolling missed-session nudge all fold into the same target math.
  const phase = activeSeasonPhase(dates[0]);
  const seasonMult = SEASON_PHASES[phase].mult;
  const progWeek = getProgressionWeek(dates[0]);
  const progMult = getProgressionMultipliers(progWeek);
  info.forEach(d=>{ d.phase = phase; });
  const missedInfo = missedLoadMultiplier();

  const baseRed = highIntensityCount>=2 ? 3 : (highIntensityCount===1 ? 4 : 5);
  const baseOrange = 6;
  // Three-plus competitive games is already a big repeated-sprint week; extra
  // conditioning on top only adds fatigue.
  const baseBlue = totalGameLoad>=10 ? 1 : totalGameLoad>=7 ? 2 : (totalGameLoad>=4 ? 4 : 6);
  const baseSkill = 4;

  const applyAll = (base, key, floor) => {
    const v = base * (key==='red'?redMultiplier:key==='blue'?blueMultiplier:key==='orange'?orangeMultiplier:skillMultiplier)
      * (seasonMult[key] || 1) * (progMult[key] || 1) * missedInfo.mult;
    return Math.max(floor, Math.round(v));
  };
  let redTarget = applyAll(baseRed, 'red', 1);
  let orangeTarget = applyAll(baseOrange, 'orange', 2);
  let blueTarget = applyAll(baseBlue, 'blue', 1);
  let skillTarget = applyAll(baseSkill, 'skill', 1);
  // A pillar your injury limits leave empty (every exercise in it skipped)
  // gets no target, so the week is not planned around a session with nothing in it.
  if(!catsForPlan('red').length) redTarget = 0;
  if(!catsForPlan('orange').length) orangeTarget = 0;
  if(!catsForPlan('blue').length) blueTarget = 0;
  if(!catsForPlan('skill').length) skillTarget = 0;

  const targetsRequested = { redTarget, orangeTarget, blueTarget, skillTarget };

  // Frozen days (past, started or locked) keep their stored prescription and
  // exact exercises; locks from before plans were stored keep their counts.
  // Either way their units come off the week's targets, so the rest of the
  // week is built around what is already fixed. Substituted days swap color.
  const substitutedDaysList = [];
  info.forEach(d=>{
    const subst = daySubstitutions[d.dateStr];
    const plan = d.status.isOff ? null : planCache[d.dateStr];
    if(plan || isDayLocked(d.dateStr)){
      const p = plan ? plan.counts : (lockedDayPrescriptions[d.dateStr] || {});
      d.counts = { orange:p.orange||0, red:p.red||0, blue:p.blue||0, skill:p.skill||0, green:p.green||0 };
      d.fixed = true;
      if(plan){ d.plan = plan; d.prehab = (plan.prehab || []).slice(); d.isRest = !!plan.rest; }
      redTarget = Math.max(0, redTarget - d.counts.red);
      orangeTarget = Math.max(0, orangeTarget - d.counts.orange);
      blueTarget = Math.max(0, blueTarget - d.counts.blue);
      skillTarget = Math.max(0, skillTarget - d.counts.skill);
    } else if(subst){
      // The substituted day is excluded from the allocation pools below, but the
      // week's target is deliberately NOT reduced: swapping a day away because
      // you have no gym is a reason to lift somewhere else that week, not a
      // reason to lose the session. If no safe day exists the units surface as
      // unplaced in the warning banner instead of disappearing silently.
      substitutedDaysList.push({dateStr: d.dateStr, subst});
    }
  });

  const unplaced = {orange:0, red:0, blue:0, skill:0};
  const totalLoad = d => Object.keys(d.counts).reduce((s,k)=> s + d.counts[k] * (LOAD_WEIGHT[k]||1), 0);

  function adjacentStatus(dateStr, offset){
    const neighborDate = addDays(dateStr, offset);
    const idx = info.findIndex(d=>d.dateStr===neighborDate);
    const st = idx >= 0 ? info[idx].status : getEffectiveStatus(neighborDate);
    return { meta: st.meta, isOff: st.isOff, source: st.source };
  }
  info.forEach(d=>{ d.prev = adjacentStatus(d.dateStr, -1); d.next = adjacentStatus(d.dateStr, 1); });
  // A hard day: a Medium-or-harder game or practice, or a tournament window day.
  const hard = s => !s.isOff && !!s.meta.blocksHeavy;
  const isEventWindow = s => s.source === 'event' || s.source === 'taper' || s.source === 'recovery';
  // A game or hard practice you entered yourself, as opposed to a tournament window.
  const isSessionDay = d => d.cls === 'blocked' && d.status.source === 'manual';
  const isFixed = d => !!d.fixed || !!daySubstitutions[d.dateStr];
  // In the week that holds today, a past day the app can never score (from
  // before you started using it) is history, not a place to put new work.
  // Past days inside the scoring window keep being planned as part of the
  // week, then freeze, so a day you did not open the app for still has its
  // workout to tick late.
  const weekHasToday = dates.indexOf(todayStr) >= 0;
  const unavailable = d => isFixed(d) || (weekHasToday && d.dateStr < todayStr && !canSnapshot(d.dateStr));

  // A competitive game is itself a hard repeated-sprint session, so no extra
  // conditioning the day before (that day is for staying fresh). The day after
  // can take conditioning only as easy aerobic work (buildWeekRows makes it
  // Zone 2), which helps recovery and builds the base for late points.
  function blueClearOfGames(d){ return !hard(d.next); }
  // First training day after two or more days off: a normal session, not a
  // maximal one, while the body re-adapts.
  function isReentryDay(d){
    return adjacentStatus(d.dateStr, -1).isOff && adjacentStatus(d.dateStr, -2).isOff;
  }
  const dayLoadCap = d => isReentryDay(d) ? REENTRY_DAY_LOAD : MAX_DAILY_UNITS;
  const hasOn = (offset, d, color) => { const n = info[d.idx + offset]; return !!n && n.counts[color] > 0; };
  // Advanced tier runs a second allocation ruleset: dedicated single-quality
  // days rather than blended sessions. Conditioning and skill stop sharing a
  // day with max-CNS or heavy strength work when there is any alternative.
  function isSafeForBlue(d){
    if(!isAdvanced()) return true;
    return d.counts.red === 0 && d.counts.orange === 0;
  }
  // On a day with a full lift or speed session (or both), extra conditioning
  // or skill is kept to a one-block touch so the day stays one session long.
  const heavyDay = d => d.counts.orange >= 3 || d.counts.red >= 3 || (d.counts.orange > 0 && d.counts.red > 0);
  function isSafeForSkill(d){
    // Throwing is low-CNS and belongs near game days; layout/contested work is
    // the part that needs a buffer, which the taper note calls out.
    if(isAdvanced()) return d.counts.red === 0;
    return true;
  }
  function neighborConflictCount(d, colorKey){
    const prev = info[d.idx-1], next = info[d.idx+1];
    let c = 0;
    if(prev && prev.counts[colorKey]>0) c++;
    if(next && next.counts[colorKey]>0) c++;
    return c;
  }
  function allocateBlocks(target, colorKey, safeFn, pool, opts){
    opts = opts || {};
    const maxDaySplit = opts.maxDaySplit || 2;
    const avoidAdjacentTo = opts.avoidAdjacentTo || [];
    const hardSafety = opts.hardSafety !== false;
    const blockMax = opts.blockMax || 3;
    const dayMaxOf = d => opts.dayMaxFn ? opts.dayMaxFn(d) : (opts.dayMax || 99);
    const extraPenalty = opts.extraPenalty || (()=>0);
    let remaining = target, guard = 0, daysUsed = 0;
    while(remaining>0 && guard<20){
      guard++;
      let blockSize = Math.min(blockMax, remaining);
      const w = LOAD_WEIGHT[colorKey] || 1;
      const underCap = d => (totalLoad(d) + blockSize * w) <= dayLoadCap(d) && d.counts[colorKey] + blockSize <= dayMaxOf(d);
      const findCandidates = ()=>{
        let c = pool.filter(safeFn).filter(underCap).filter(d=>d.counts[colorKey]===0);
        if(!c.length) c = pool.filter(safeFn).filter(underCap);
        if(!c.length && !hardSafety) c = pool.filter(underCap);
        return c;
      };
      let candidates = findCandidates();
      // A full block may not fit anywhere while a one-block touch still does
      // (a heavy day takes one block of throwing, not two).
      if(!candidates.length && blockSize > 1){ blockSize = 1; candidates = findCandidates(); }
      if(!candidates.length) break;
      const scored = candidates.map(d=>{
        let penalty = neighborConflictCount(d, colorKey) * 5 + extraPenalty(d);
        avoidAdjacentTo.forEach(ck=>{
          if(d.counts[ck] > 0) penalty += 4;
          penalty += neighborConflictCount(d, ck) * 3;
        });
        return { d, penalty, load: totalLoad(d) };
      });
      scored.sort((a,b)=> a.penalty-b.penalty || a.load-b.load || a.d.idx-b.d.idx);
      const chosen = scored[0].d;
      daysUsed++;
      const capRoom = Math.min(Math.floor((dayLoadCap(chosen) - totalLoad(chosen)) / w), dayMaxOf(chosen) - chosen.counts[colorKey]);
      if(daysUsed >= maxDaySplit){
        const place = Math.max(0, Math.min(remaining, capRoom));
        chosen.counts[colorKey] += place;
        remaining -= place;
        break;
      } else {
        chosen.counts[colorKey] += blockSize;
        remaining -= blockSize;
      }
    }
    return remaining;
  }

  // Days that can take speed or strength: open and pickup days, plus game or
  // practice days as a last-resort home for a short lift after the session.
  const trainPool = info.filter(d=>!unavailable(d) && (d.cls === 'open' || d.cls === 'semi' || isSessionDay(d)));
  // Max-speed work never goes on a hard day, the day before one, the first day
  // back after time off, or the day after a tournament window: fatigued
  // hamstrings sprinting is the classic strain setup. The day after a game or
  // practice you entered is allowed, but costed and kept short.
  function canSprint(d){
    if(isSessionDay(d) || isReentryDay(d)) return false;
    if(!d.next.isOff && d.next.meta.buffersRed) return false;
    if(!d.prev.isOff && d.prev.meta.buffersRed && isEventWindow(d.prev)) return false;
    return true;
  }
  // No lifting on the day either side of a tournament or tryout day itself;
  // the taper and recovery windows are already off-limits.
  function canLift(d){
    return !(hard(d.next) && d.next.source === 'event') && !(hard(d.prev) && d.prev.source === 'event');
  }
  function liftCost(d){
    const before = !d.next.isOff && (d.next.meta.buffersOrange || d.next.meta.buffersOrangeEve);
    const after = !d.prev.isOff && d.prev.meta.buffersOrange;
    let c = isSessionDay(d) ? PLACE_PENALTY.liftOnHardDay : 0;
    if(before) c += PLACE_PENALTY.liftBeforeHard;
    if(after) c += PLACE_PENALTY.liftAfterHard;
    if(before && hard(d.prev)) c += PLACE_PENALTY.liftBetweenHard;
    return c;
  }
  function sprintCost(d){
    return (hard(d.prev) ? PLACE_PENALTY.sprintAfterHard : 0) + (d.cls === 'semi' ? PLACE_PENALTY.sprintOnPickupDay : 0);
  }
  function restCost(d){
    const before = hard(d.next), after = hard(d.prev);
    if(before && after) return 0;
    if(before) return PLACE_PENALTY.restBeforeHard;
    if(after) return PLACE_PENALTY.restAfterHard;
    return PLACE_PENALTY.restOnCleanDay;
  }

  // One day a week stays free of training. A day marked off already counts,
  // as does a fixed day that held no work. Otherwise the search below picks
  // it, or uses your chosen weekday when that day is free: a game on that day
  // always wins, and the rest day moves.
  const hasRest = info.some(d=>d.status.isOff || (d.fixed && (d.isRest || (totalLoad(d) === 0 && !(d.plan && d.plan.rows.length)))));
  const restCandidates = hasRest ? [] : info.filter(d=>d.cls === 'open' && !unavailable(d));
  const preferredRest = settings.restDay && settings.restDay !== 'auto' ? restCandidates.find(d=>d.day === settings.restDay) : null;
  const restOptions = preferredRest ? [preferredRest] : (restCandidates.length ? restCandidates : [null]);

  const minLifts = orangeTarget > 0 ? Math.min(MIN_LIFTS[phase] || 1, orangeTarget >= 4 ? 2 : 1) : 0;
  // Shares `total` units across days with the given caps, as evenly as the caps allow.
  function splitUnits(total, caps){
    const amts = caps.map(()=>0);
    let left = total;
    caps.forEach((c, i)=>{ const give = Math.min(c, Math.ceil(left / (caps.length - i))); amts[i] = give; left -= give; });
    caps.forEach((c, i)=>{ const add = Math.min(left, c - amts[i]); amts[i] += add; left -= add; });
    return amts;
  }

  // The rest day, the Red day and the Orange days are placed together: every
  // combination of a rest day, one Red day and one or two Orange days is scored
  // and the best kept (a few hundred options). Placing them one after another
  // let the first claim the slot the next needed.
  function placeRestRedAndOrange(){
    const room = d => Math.max(0, Math.min(Math.floor(dayLoadCap(d) - totalLoad(d)), isReentryDay(d) ? REENTRY_SESSION_MAX : 99));
    const redDays = redTarget > 0 ? trainPool.filter(canSprint) : [];
    const orangeDays = orangeTarget > 0 ? trainPool.filter(canLift) : [];
    const fixedRed = info.filter(d=>d.fixed && d.counts.red > 0);
    const fixedOrange = info.filter(d=>d.fixed && d.counts.orange > 0);
    const orangeOptions = [[]];
    orangeDays.forEach((a, i)=>{
      orangeOptions.push([a]);
      if(orangeTarget >= 4) orangeDays.slice(i+1).forEach(b=>orangeOptions.push([a, b]));
    });
    let best = null;
    restOptions.forEach(rest=>{
      [null].concat(redDays).forEach(r=>{
        if(r && r === rest) return;
        orangeOptions.forEach(opt=>{
          if(rest && opt.indexOf(rest) >= 0) return;
          const shared = !!r && opt.indexOf(r) >= 0;
          let redCap = RED_SESSION_MAX;
          if(r && hard(r.prev)) redCap = Math.min(redCap, AFTER_HARD_RED_MAX);
          if(shared) redCap = Math.min(redCap, SHARED_DAY_RED_MAX);
          const redPlaced = r ? Math.max(0, Math.min(redTarget, room(r), redCap)) : 0;
          const caps = opt.map(o=>{
            let cap = Math.min(ORANGE_SESSION_MAX, room(o) - (o === r ? redPlaced : 0));
            if(isSessionDay(o)) cap = Math.min(cap, HARD_DAY_ORANGE_MAX);
            if(o === r) cap = Math.min(cap, SHARED_DAY_ORANGE_MAX);
            return Math.max(0, cap);
          });
          const amts = splitUnits(orangeTarget, caps);
          const liftDays = opt.filter((o, i)=>amts[i] > 0);
          const orangePlaced = amts.reduce((s,x)=>s+x, 0);
          let score = PLACE_PENALTY.unplacedUnit * ((redTarget - redPlaced) + (orangeTarget - orangePlaced));
          const lifts = fixedOrange.length + liftDays.length;
          if(lifts < minLifts) score += PLACE_PENALTY.missedLift * (minLifts - lifts);
          if(redTarget > 0 && !fixedRed.length && !redPlaced) score += PLACE_PENALTY.missedSpeed;
          if(liftDays.length === 1 && !fixedOrange.length && orangeTarget >= 4) score += PLACE_PENALTY.singleLiftDay;
          if(rest) score += restCost(rest);
          if(redPlaced) score += sprintCost(r);
          liftDays.forEach(o=>{ score += liftCost(o); });
          if(redPlaced && liftDays.indexOf(r) >= 0) score += PLACE_PENALTY.sprintWithLift;
          const reds = fixedRed.concat(redPlaced ? [r] : []);
          const oranges = fixedOrange.concat(liftDays);
          oranges.forEach((a, i)=> oranges.slice(i+1).forEach(b=>{
            if(Math.abs(daysBetween(a.dateStr, b.dateStr)) === 1) score += PLACE_PENALTY.backToBackLift;
          }));
          reds.forEach(rd=>{
            let before = false, after = false;
            oranges.forEach(o=>{
              const g = daysBetween(o.dateStr, rd.dateStr);
              if(g === 1){ score += PLACE_PENALTY.liftDayBeforeSprint; before = true; }
              if(g === -1){ score += PLACE_PENALTY.liftDayAfterSprint; after = true; }
            });
            if(before && after) score += PLACE_PENALTY.sandwich;
          });
          // Ties go to the earlier sprint day, then the earlier lifts, then the earlier rest day.
          const tie = (r ? r.idx : 9) * 100 + opt.reduce((s,o)=>s + o.idx, 0) + (rest ? rest.idx : 9) / 10;
          if(!best || score < best.score - 1e-9 || (Math.abs(score - best.score) < 1e-9 && tie < best.tie)){
            best = { score, tie, rest, r, redPlaced, opt, amts };
          }
        });
      });
    });
    if(best.rest) best.rest.isRest = true;
    if(best.r) best.r.counts.red += best.redPlaced;
    best.opt.forEach((d, i)=>{ d.counts.orange += best.amts[i]; });
    unplaced.red = redTarget - best.redPlaced;
    unplaced.orange = orangeTarget - best.amts.reduce((s,x)=>s+x, 0);
  }
  placeRestRedAndOrange();

  // Conditioning and skill fill the easier days: open and pickup days that are
  // not the rest day. Conditioning also stays off pickup days (the pickup is
  // the running) and off the one long day that holds both sprints and a lift;
  // these are pool rules, so the fallback below cannot override them.
  const lightPool = info.filter(d=>!unavailable(d) && !d.isRest && (d.cls === 'open' || d.cls === 'semi'));
  const bluePool = lightPool.filter(d=>blueClearOfGames(d) && d.cls !== 'semi' && !(d.counts.red > 0 && d.counts.orange > 0));
  unplaced.blue = allocateBlocks(blueTarget, 'blue', isSafeForBlue, bluePool, {maxDaySplit:2, hardSafety:false,
    dayMaxFn: d => heavyDay(d) ? 1 : BLUE_SESSION_MAX,
    // Conditioning the day before sprints blunts the sprints; after them on the
    // same day (a high/low "high" day) is the lesser cost.
    extraPenalty: d => (hasOn(1, d, 'red') ? 5 : 0) + (d.counts.red > 0 ? 2 : 0) + (hasOn(-1, d, 'red') ? 2 : 0) + (hard(d.prev) ? 3 : 0)});
  // Skill work is the cheapest quality to fit — low CNS cost, no equipment —
  // so it spreads across up to three days and can share pickup days.
  unplaced.skill = allocateBlocks(skillTarget, 'skill', isSafeForSkill, lightPool, {maxDaySplit:3, blockMax:2, avoidAdjacentTo:[], hardSafety:false,
    dayMaxFn: d => (d.counts.red > 0 && d.counts.orange > 0) ? 0 : heavyDay(d) ? 1 : d.cls === 'semi' ? 2 : 3});

  // Taper days keep a short throwing touch. They are blocked days, so they
  // never got any skill work, although their note has always said throwing
  // stays in. Taper and recovery windows stay at a touch.
  info.forEach(d=>{
    if(unavailable(d)) return;
    if(d.status.source === 'taper' && d.counts.skill === 0) d.counts.skill = 1;
    if((d.status.source === 'taper' || d.status.source === 'recovery') && d.counts.skill > 1) d.counts.skill = 1;
  });

  substitutedDaysList.forEach(({dateStr, subst})=>{
    const d = info.find(x=>x.dateStr === dateStr);
    if(d){
      d.counts[subst.originalColor] = 0;
      d.counts[subst.substituteColor] = (subst.substituteUnits || 3);
    }
  });

  openDays.forEach(d=>{ if(!unavailable(d) && !d.isRest && totalLoad(d)===0) d.counts.green = 1; });

  // Weekly prehab. The hamstring/groin block goes on up to two days (one
  // in-season) and never on the rest day, a low-readiness day, a game or
  // practice day, inside a tournament window, the day before a hard session,
  // or within two days of a tournament: the soreness it causes is the wrong
  // thing to carry into one. Lift days without sprints are preferred. The
  // ankle block is low-fatigue and spreads onto other days. Blocks already on
  // fixed days count toward the week.
  function daysToNextEvent(d){
    let best = null;
    events.forEach(ev=>{ const g = daysBetween(d.dateStr, ev.start); if(g > 0 && (best === null || g < best)) best = g; });
    return best;
  }
  // How many exercises a day will show, counted the way buildWeekRows builds them.
  // Conditioning is one or two drills (see BLUE_TEMPLATES), and a training day
  // opens with a warm-up.
  const recoveryCats = catsForPlan('green').filter(c=>!PREHAB_CATS[c.key] && c.key !== 'warm_up');
  const plannedExercises = d => COLOR_ORDER.reduce((sum, c)=> sum + (d.counts[c] <= 0 ? 0
      : c === 'blue' ? Math.min(2, d.counts.blue)
      : buildQueue(d.counts[c], c === 'green' ? recoveryCats : catsForPlan(c), c).length), 0) +
    d.prehab.reduce((sum, k)=> sum + ((catsForPlan('green').find(c=>c.key === k) || {list:[]}).list.length), 0) +
    (TRAINABLE.some(k=>d.counts[k] > 0) ? 1 : 0);
  function placePrehab(kind, catKey){
    const blockSize = (catsForPlan('green').find(c=>c.key === catKey) || {list:[]}).list.length;
    if(!blockSize) return;   // your limits skip every exercise in the block
    const taken = info.filter(d=>d.prehab.indexOf(catKey) >= 0);
    let need = ((PREHAB_PER_WEEK[kind] || {})[phase] || 0) - taken.length;
    const eligible = info.filter(d=>{
      if(unavailable(d) || d.isRest || d.status.isOff || isEventWindow(d.status)) return false;
      if(plannedExercises(d) + blockSize > (d.cls === 'semi' ? DAY_EXERCISE_BUDGET.pickup : DAY_EXERCISE_BUDGET.normal)) return false;
      if(kind === 'hamstring'){
        if(isSessionDay(d) || hard(d.next) || d.readinessScale.scale <= 0.67) return false;
        const toEvent = daysToNextEvent(d);
        if(toEvent !== null && toEvent <= 2) return false;
      }
      return true;
    });
    const score = d => kind === 'hamstring'
      ? (d.counts.orange > 0 ? -3 : 0) + (d.counts.red > 0 ? 2 : 0) + (hard(d.prev) ? -1 : 0)
      : (d.prehab.length ? 2 : 0) + (d.counts.red > 0 || d.counts.skill > 0 ? -1 : 0) + (isSessionDay(d) ? 1 : 0) +
        (d.counts.red > 0 && d.counts.orange > 0 ? 3 : 0);   // keep the long speed + lift day short
    while(need > 0){
      const options = eligible.filter(d=>d.prehab.indexOf(catKey) < 0 && taken.every(t=>Math.abs(daysBetween(t.dateStr, d.dateStr)) >= 2));
      if(!options.length) break;
      options.sort((a,b)=> score(a) - score(b) || a.idx - b.idx);
      options[0].prehab.push(catKey);
      taken.push(options[0]);
      need--;
    }
  }
  placePrehab('hamstring', 'posterior_chain_prehab');
  placePrehab('ankle', 'ankle_calf');

  const heavyWeek = openDays.length <= 1 || (unplaced.orange + unplaced.red + unplaced.blue + unplaced.skill) > 0;

  // Readiness, applied last and only on days with a check-in logged. Below
  // Full, sets come down and lifts get an RPE cap (adjustVolForReadiness,
  // readinessRpeCap), so a rough morning keeps its exercises at less volume and
  // intensity. At Moderate or lower, speed, conditioning and skill also lose
  // blocks; a Touch day keeps only a touch of everything. Before, only blocks
  // were removed, and rounding meant a 4-unit lift at 67% still showed all six
  // exercises unchanged. Frozen and locked days were scaled when they were
  // fixed, so they are not scaled a second time.
  info.forEach(d=>{
    if(d.fixed) return;
    const f = d.readinessScale.scale;
    if(f >= 1.0 || f > 0.67) return;
    TRAINABLE.forEach(k=>{
      if(k === 'orange' && f > 0.4) return;
      d.counts[k] = Math.max(0, Math.round(d.counts[k] * f));
    });
  });

  return { days: info, unplaced, targets:targetsRequested, totalGameLoad, highIntensityCount,
    heavyWeek, openDayCount: openDays.length, offDayRatio: effectiveOffRatio, offDayCount,
    missedDays, missedInfo, phase, progWeek, isDeload: progWeek === 4, minLifts,
    restDay: info.find(d=>d.isRest) || null };
}

// ---------- thumb-friendly numeric steppers ----------
// The value in the middle can also be typed: tapping +/- to a 185 lb squat
// from the 95 lb default took 18 taps.
// Whole-number fields still show a typed half (97.5 lb) instead of rounding it away.
function stepFmt(v, digits){ const n = Number(v); return digits ? n.toFixed(digits) : String(Math.round(n * 10) / 10); }
function stepperHtml(field, value, opts){
  const o = Object.assign({step:1, min:0, max:100, digits:0, def:null, sub:'', nullable:false, aria:null}, opts||{});
  const has = !(value == null || value === '');
  const aria = o.aria || (o.sub && o.sub.indexOf('<') < 0 ? o.sub : field.replace(/([A-Z])/g, ' $1').toLowerCase());
  return '<div class="hp-stepper grow" data-stepper="' + field + '" data-step="' + o.step + '" data-min="' + o.min +
    '" data-max="' + o.max + '" data-digits="' + o.digits + '" data-default="' + (o.def == null ? o.min : o.def) + '">' +
    '<button class="hp-step-btn" data-delta="-1" type="button" aria-label="Decrease ' + esc(aria) + '">&minus;</button>' +
    '<div class="hp-step-val"><input class="hp-step-input" data-step-val type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done"' +
      ' placeholder="—" aria-label="' + esc(aria) + '" value="' + (has ? stepFmt(value, o.digits) : '') + '">' + (o.sub ? '<small>' + o.sub + '</small>' : '') + '</div>' +
    '<button class="hp-step-btn" data-delta="1" type="button" aria-label="Increase ' + esc(aria) + '">+</button>' +
    (o.nullable ? '<button class="hp-step-clear' + (has ? '' : ' on') + '" data-step-clear type="button">n/a</button>' : '') +
    '</div>';
}
function wireSteppers(ctx, state, onChange){
  $$('[data-stepper]', ctx).forEach(st=>{
    const field = st.dataset.stepper;
    const step = Number(st.dataset.step), min = Number(st.dataset.min), max = Number(st.dataset.max);
    const digits = Number(st.dataset.digits || 0), def = Number(st.dataset.default);
    const valEl = $('[data-step-val]', st);
    const clearEl = $('[data-step-clear]', st);
    const paint = ()=>{
      const v = state[field];
      const has = !(v == null || v === '');
      valEl.value = has ? stepFmt(v, digits) : '';
      if(clearEl) clearEl.classList.toggle('on', !has);
    };
    // Typing keeps the value current as you go (so Save works without leaving
    // the box); leaving it clamps to the allowed range, and an empty box means
    // not logged.
    const typed = ()=>{ const t = valEl.value.trim().replace(',', '.'); return t === '' ? null : Number(t); };
    valEl.oninput = ()=>{
      const n = typed();
      if(n != null && isFinite(n) && n >= min && n <= max) state[field] = n;
    };
    valEl.onchange = ()=>{
      const n = typed();
      if(n == null) state[field] = null;
      else if(isFinite(n)) state[field] = Math.max(min, Math.min(max, n));
      paint();
      if(onChange) onChange();
    };
    valEl.onkeydown = (e)=>{ if(e.key === 'Enter') valEl.blur(); };
    valEl.onclick = (e)=> e.stopPropagation();
    valEl.onfocus = ()=>{ try { valEl.select(); } catch(e){} };
    $$('.hp-step-btn', st).forEach(b=>{
      b.onclick = (e)=>{
        e.stopPropagation();
        const raw = state[field];
        const has = !(raw == null || raw === '');
        let nv = has ? Number(raw) + Number(b.dataset.delta) * step : def;
        nv = Math.max(min, Math.min(max, nv));
        state[field] = nv;
        paint();
        if(onChange) onChange();
      };
    });
    if(clearEl) clearEl.onclick = (e)=>{ e.stopPropagation(); state[field] = null; paint(); if(onChange) onChange(); };
    paint();
  });
}

// ---------- render: game setup panel ----------
function renderGameSetup(dates){
  $('#hp-week-nav-label').textContent = formatShort(dates[0]) + ' – ' + formatShort(dates[6]);

  const rowsEl = $('#hp-games-rows');
  rowsEl.innerHTML = dates.map(dateStr=>{
    const status = getEffectiveStatus(dateStr);
    const isEvent = status.source !== 'manual';
    const current = status.isOff ? -1 : status.level;
    const btns = GAME_LEVELS.map(gl=>{
      const on = !isEvent && current === gl.level;
      return '<button class="hp-level-btn' + (on?' on':'') + '" style="' + (on?('background:'+gl.hex+';border-color:'+gl.hex+';'):'') +
        '" data-date="' + dateStr + '" data-level="' + gl.level + '" ' +
        (isEvent?'disabled title="Controlled by an event — edit it in the Calendar tab"':'') + '>' + gl.abbr + '</button>';
    }).join('');
    const label = dayOfWeekName(dateStr).slice(0,3) + ' ' + parseISODate(dateStr).getDate();
    return '<div class="hp-games-row"><div class="hp-games-day">' + label + '</div><div class="hp-level-btns">' + btns + '</div>' +
      (isEvent?'<div style="font-family:\'JetBrains Mono\'; font-size:11px; color:var(--ink-dim); width:100%;">' + esc(status.chipLabel) + '</div>':'') + '</div>';
  }).join('');

  $$('.hp-level-btn', rowsEl).forEach(btn=>{
    if(btn.disabled) return;
    btn.onclick = async ()=>{
      await saveDateStatus(btn.dataset.date, {level: parseInt(btn.dataset.level,10), off:false});
      renderDays();
    };
  });

  $('#hp-scale-key').innerHTML = GAME_LEVELS.map(gl=>'<span><span class="hp-scale-dot" style="background:'+gl.hex+'"></span>'+gl.abbr+' — '+gl.label+'</span>').join('');

  const presets = [
    { name:'Standard Week', type:'manual', map:{Tuesday:3, Sunday:4} },
    { name:'Tournament Weekend', type:'event', eventName:'Weekend Tournament', eventType:'Tournament', prepDays:2, recoveryDays:1, extraMap:{Tuesday:3} },
    { name:'Academic / Pickup Week', type:'manual', map:{Saturday:2} }
  ];
  $('#hp-presets').innerHTML = presets.map((p,i)=>'<button class="hp-preset-btn" data-preset="'+i+'">'+p.name+'</button>').join('');
  // Scoped to the preset row: other buttons share the class (Back to today, the
  // rest-timer lengths) and must not pick up a preset by position.
  $$('.hp-preset-btn', $('#hp-presets')).forEach((btn,i)=>{
    btn.onclick = async ()=>{
      const p = presets[i];
      if(p.type === 'manual'){
        // A day you marked off stays off unless the preset puts a game on it.
        for(const dateStr of dates){
          const lvl = p.map[dayOfWeekName(dateStr)] || 0;
          const wasOff = !!(dateStatusCache[dateStr] && dateStatusCache[dateStr].off);
          await saveDateStatus(dateStr, {level: lvl, off: lvl ? false : wasOff});
        }
      } else if(p.type === 'event'){
        const satDate = dates.find(d=>dayOfWeekName(d)==='Saturday');
        const sunDate = dates.find(d=>dayOfWeekName(d)==='Sunday');
        // Tapping the preset twice used to add the same tournament twice.
        if(events.some(ev=>ev.start === satDate && ev.end === sunDate)){
          toast('This weekend already has a tournament. Edit or delete it in the Calendar tab.', 'warn');
          return;
        }
        events.push({ id:'ev_'+Date.now(), name:p.eventName, type:p.eventType, start:satDate, end:sunDate,
          prepDays:p.prepDays, recoveryDays:p.recoveryDays, pointLength:null });
        await saveEvents();
        if(p.extraMap){
          for(const dateStr of dates){
            const wd = dayOfWeekName(dateStr);
            if(p.extraMap[wd]) await saveDateStatus(dateStr, {level:p.extraMap[wd], off:false});
          }
        }
      }
      renderDays();
    };
  });

  $('#hp-repeat').innerHTML = '<div class="hp-repeat-label">Same practices every week? Copy this week\'s games and practices forward:</div>' +
    '<button class="hp-preset-btn" data-repeat="4">Next 4 weeks</button><button class="hp-preset-btn" data-repeat="8">Next 8 weeks</button>';
  $$('[data-repeat]', $('#hp-repeat')).forEach(btn=>{
    btn.onclick = ()=> repeatWeekSchedule(dates, Number(btn.dataset.repeat));
  });

  $('#hp-setup-card').classList.toggle('open', setupOpen);
}

// Copies each day's game or practice setting to the same weekday in the weeks
// that follow, so a regular schedule is entered once. Only days still ahead
// are written (a finished day keeps the plan it was scored on), a day you
// marked off there stays off, and tournaments are left alone: their windows
// override the day either way. Add keeps one-off games already entered on the
// other days; Replace clears them, for when the regular schedule itself
// changed. Nothing stays tied to a weekday: any single day can still change.
async function repeatWeekSchedule(dates, weeks){
  for(const dateStr of dates) await loadDateStatus(dateStr);
  const levels = dates.map(dateStr=> (dateStatusCache[dateStr] || {}).level || 0);
  const summary = dates.map((dateStr, i)=> levels[i] ? dayOfWeekName(dateStr).slice(0,3) + ' ' + GAME_LEVELS[levels[i]].abbr : null).filter(Boolean);
  if(!summary.length){ toast('This week has no games or practices set to copy.', 'warn'); return; }
  const first = addDays(dates[0], 7), last = addDays(dates[6], 7 * weeks);
  const mode = await choose('Repeat for the next ' + weeks + ' weeks?',
    '<p>Copies <b>' + esc(summary.join(', ')) + '</b> to the same days from ' + formatShort(first) + ' to ' + formatShort(last) + '.</p>' +
    '<p><b>Add</b> keeps games you already entered on other days. <b>Replace</b> also clears them, for when your regular schedule changed.</p>' +
    '<p>Days you marked off stay off, tournaments are left alone, and you can still change any single day afterwards.</p>',
    [{label:'Add', value:'add', cls:'save'}, {label:'Replace', value:'replace', cls:'confirm'}, {label:'Cancel', value:null, cls:'cancel'}]);
  if(!mode) return;
  let written = 0;
  for(let w = 1; w <= weeks; w++){
    for(let i = 0; i < 7; i++){
      const target = addDays(dates[i], 7 * w);
      if(target <= todayStr) continue;
      if(!levels[i] && mode === 'add') continue;
      const cur = await loadDateStatus(target);
      if((cur.level || 0) === levels[i]) continue;
      await saveDateStatus(target, {level: levels[i], off: !!cur.off});
      written++;
    }
  }
  toast(written ? 'Schedule copied to the next ' + weeks + ' weeks.' : 'Those weeks already match this one.', 'success');
  renderDays();
}
$('#hp-setup-head').onclick = ()=>{ setupOpen = !setupOpen; $('#hp-setup-card').classList.toggle('open', setupOpen); };
$('#hp-week-prev').onclick = ()=>{ weekAnchor = addDays(weekAnchor, -7); renderDays(); };
$('#hp-week-next').onclick = ()=>{ weekAnchor = addDays(weekAnchor, 7); renderDays(); };

// ---------- build the week's exercise rows ----------
// Rows are built once for the whole week so exercise rotation stays consistent
// across days, then displayed in the session's CNS/energy-system order so the
// numbering on screen matches the order they should actually be performed in.
// Any category or exercise in the bank, whatever the current tier: frozen days
// name what they were built from.
function findCategory(color, key){ return (EXERCISES[color] || []).find(c=>c.key === key) || null; }
function findExercise(id){
  for(const color of Object.keys(EXERCISES)){
    for(const cat of EXERCISES[color]){ const f = cat.list.find(x=>x.id === id); if(f) return f; }
  }
  return null;
}
function buildWeekRows(days){
  const categoryUsage = {};
  const out = {};
  // Rotation is seeded by the week being built, not the week on screen, so the
  // Today view and the week view always agree on which exercise a slot gets.
  // Lifts are seeded by the strength wave instead, so the same lifts run for a
  // whole 4-week wave: the app's own check (week 3 heavier than week 1 at the
  // same RPE) needs the same exercise both weeks. They change with each wave.
  const seedMonday = days.length ? mondayOf(days[0].dateStr) : weekAnchor;
  const weekSeed = parseInt(seedMonday.replace(/-/g,''), 10) || 0;
  const liftSeed = progressionCycle(seedMonday);
  // Session templates start one step further along each week, so over a few
  // weeks every conditioning and skill template gets its turn.
  const weekNo = Math.round(parseISODate(seedMonday).getTime() / 604800000);
  let blueSession = weekNo, skillSession = weekNo;
  const makeRow = (color, cat, exercise, baseEx, slotKey, occurrence, orderRank, orderIndex)=>({
    ex: exercise, baseExId: baseEx.id, color, slotKey, catLabel: cat ? cat.label : '', catKey: cat ? cat.key : '',
    advanced: !!((cat && cat.tier === 'advanced') || exercise.tier === 'advanced'),
    orderRank, orderIndex, orderNote: orderIndex ? getOrderNote(color, cat ? cat.key : '', orderIndex - 1) : null,
    occurrence
  });
  days.forEach(d=>{
    const wd = d.day;
    const overrides = overridesCache[d.dateStr] || {};
    const rows = [];
    const choose = (cat, slotKey, usageIndex, seed)=>{
      const defaultEx = pickExercise(cat, usageIndex, seed);
      const overrideId = overrides[slotKey];
      return { defaultEx, exercise: overrideId ? (cat.list.find(x=>x.id===overrideId) || defaultEx) : defaultEx };
    };
    // A frozen day shows exactly the exercises it was built with, plus any swap.
    // From today on, injury limits still apply: a skipped exercise is swapped for
    // one that fits in the same category, or dropped if none does. Finished days
    // stay exactly as they were scored.
    if(d.plan){
      const live = d.dateStr >= todayStr;
      d.plan.rows.forEach(p=>{
        const cat = findCategory(p.color, p.catKey);
        const baseEx = findExercise(p.exId) || { id: p.exId, name: 'Exercise no longer in the bank', vol: '', ben: '' };
        const overrideId = overrides[p.slotKey];
        let exercise = overrideId && cat ? (cat.list.find(x=>x.id===overrideId) || baseEx) : baseEx;
        let planned = baseEx;
        if(live && exerciseBlocked(exercise)){
          const fits = catsForPlan(p.color).find(c=>c.key === p.catKey);
          const used = d.plan.rows.map(q=>q.exId).concat(rows.map(r=>r.ex.id));
          const alt = fits ? fits.list.find(x=>used.indexOf(x.id) < 0) : null;
          if(!alt) return;
          // The swap becomes the day's planned exercise, so it is what the day
          // keeps once it is over.
          exercise = alt; planned = alt;
        }
        const usageKey = p.color + ':' + p.catKey;
        categoryUsage[usageKey] = (categoryUsage[usageKey] || 0) + 1;
        rows.push(makeRow(p.color, cat, exercise, planned, p.slotKey, p.occurrence, p.orderRank, p.orderIndex));
      });
      if(d.plan.rows.some(p=>p.color === 'blue')) blueSession++;
      if(d.plan.rows.some(p=>p.color === 'skill')) skillSession++;
      out[d.dateStr] = rows;
      return;
    }
    COLOR_ORDER.forEach(color=>{
      // Prehab blocks are placed by the week (see computeCustomWeek) and lead
      // the day's Green work; the day's Green count covers recovery only.
      let categories = catsForPlan(color);
      const prehabCats = color === 'green' ? (d.prehab || []).map(k=>categories.find(c=>c.key === k)).filter(Boolean) : [];
      if(color === 'green') categories = categories.filter(c=>!PREHAB_CATS[c.key] && c.key !== 'warm_up');
      const n = d.counts[color];
      if(n <= 0 && !prehabCats.length) return;
      const built = [];
      if(color === 'blue' && n > 0){
        // One conditioning session from the phase template: the hard drill
        // first, then the easy aerobic piece. When a day that already holds a
        // lift or a speed session only has room for one drill, it gets short
        // tempo work, not another hard drill or a 40-minute run.
        const tpl = BLUE_TEMPLATES[d.phase] || BLUE_TEMPLATES.offseason;
        const find = k => categories.find(c=>c.key === k) || categories.find(c=>c.supersedes === k);
        const easy = c => c.key === 'tempo' || c.key === 'aerobic_base';
        let session = tpl[blueSession % tpl.length].map(find).filter(Boolean);
        blueSession++;
        // Limits can empty a template (no running): the low-impact work fills in.
        if(!session.length) session = [find('alt_modality') || find('aerobic_base') || categories[0]].filter(Boolean);
        const afterHard = !!(d.prev && !d.prev.isOff && d.prev.meta && d.prev.meta.blocksHeavy);
        if(n === 1 && (d.counts.orange > 0 || d.counts.red > 0)) session = [find('tempo') || session.find(easy) || session[0]];
        else if(afterHard) session = [find('aerobic_base') || find('tempo') || session[0]];
        else if(n === 1) session = session.slice(0, 1);
        session.forEach((cat, i)=>{
          const slotKey = wd + ':blue:' + cat.key + ':0';
          const usageKey = 'blue:' + cat.key;
          const usageIndex = categoryUsage[usageKey] || 0;
          categoryUsage[usageKey] = usageIndex + 1;
          const pick = choose(cat, slotKey, usageIndex, weekSeed);
          const row = makeRow('blue', cat, pick.exercise, pick.defaultEx, slotKey, 0, i, i + 1);
          row.orderNote = session.length > 1 ? (easy(cat) ? 'Easy pace to finish' : 'Do first (the hard part)') : null;
          built.push(row);
        });
        built.forEach(r=>rows.push(r));
        return;
      }
      if(color === 'skill' && n > 0){
        const rotation = SKILL_ROTATION[skillSession % SKILL_ROTATION.length];
        skillSession++;
        const lead = categories.filter(c=>c.key === 'throwing_power');
        const picked = rotation.map(k=>categories.find(c=>c.key === k)).filter(Boolean);
        categories = lead.concat(picked, categories.filter(c=>lead.indexOf(c) < 0 && picked.indexOf(c) < 0));
      }
      const orderKeys = prehabCats.map(c=>c.key).concat(getExerciseOrderForSession(color, categories));
      prehabCats.forEach(cat=>{
        const catOrder = orderKeys.indexOf(cat.key);
        const full = findCategory(color, cat.key);
        cat.list.forEach((ex, j)=>{
          // Slots keep the exercise's place in the full block, so a limit that
          // drops one exercise does not move the other's tick onto it.
          const i = full ? full.list.indexOf(ex) : j;
          const slotKey = wd + ':' + color + ':' + cat.key + ':' + i;
          const overrideId = overrides[slotKey];
          const exercise = overrideId ? (cat.list.find(x=>x.id===overrideId) || ex) : ex;
          built.push(makeRow(color, cat, exercise, ex, slotKey, i, catOrder, catOrder + 1));
        });
      });
      if(n > 0 && categories.length){
        // One exercise per category. With injury limits a pillar can lose
        // categories, and topping the session back up from what is left gave
        // doubles like Back Squat and Front Squat on one day; a shorter session
        // is the point. (Without limits no plan repeats a category anyway.)
        withOccurrence(buildQueue(n, categories, color)).filter(item=> item.occurrence === 0).forEach(item=>{
          const slotKey = wd + ':' + color + ':' + item.cat.key + ':' + item.occurrence;
          const usageKey = color + ':' + item.cat.key;
          const usageIndex = categoryUsage[usageKey] || 0;
          categoryUsage[usageKey] = usageIndex + 1;
          const pick = choose(item.cat, slotKey, usageIndex, color === 'orange' ? liftSeed : weekSeed);
          const catOrder = orderKeys.indexOf(item.cat.key);
          built.push(makeRow(color, item.cat, pick.exercise, pick.defaultEx, slotKey, item.occurrence,
            catOrder < 0 ? 99 : catOrder, catOrder >= 0 ? catOrder + 1 : null));
        });
      }
      built.sort((a,b)=> a.orderRank - b.orderRank || a.occurrence - b.occurrence);
      built.forEach(r=>rows.push(r));
    });
    // Every training day opens with a warm-up: on the field for speed,
    // conditioning or disc work, in the gym for a lift-only day. Structured
    // warm-ups are among the best-supported injury-prevention habits.
    // With running or cutting skipped, the gym warm-up stands in for the field one.
    const warm = findCategory('green', 'warm_up');
    const warmOk = warm ? warm.list.filter(ex=>!exerciseBlocked(ex)) : [];
    if(warmOk.length && rows.some(r=>TRAINABLE.indexOf(r.color) >= 0)){
      const onField = rows.some(r=>r.color === 'red' || r.color === 'blue' || r.color === 'skill');
      const want = warm.list[onField ? 0 : 1] || warm.list[0];
      const base = warmOk.indexOf(want) >= 0 ? want : warmOk[0];
      const slotKey = wd + ':green:warm_up:0';
      const overrideId = overrides[slotKey];
      const exercise = overrideId ? (warmOk.find(x=>x.id===overrideId) || base) : base;
      rows.unshift(makeRow('green', warm, exercise, base, slotKey, 0, -1, null));
    }
    out[d.dateStr] = rows;
  });
  return out;
}
function countDone(dateStr, rows){
  const checked = checklistCache[dateStr] || new Set();
  return rows.reduce((s,r)=> s + (checked.has(r.slotKey) ? 1 : 0), 0);
}

// ---------- week data (shared by the week view and the Today view) ----------
// Preloads the week plus its flanking days (what lets buffering see across a
// week boundary), computes it, snapshots compliance for finished days, freezes
// them, then recomputes so the missed-session signal feeds this week's
// targets instead of arriving a render too late.
async function loadWeekData(mondayStr){
  const dates = weekDates(mondayStr);
  // Game settings for the surrounding weeks feed season-phase detection.
  for(let i = -SEASON_GAME_WINDOW.before; i <= SEASON_GAME_WINDOW.after; i++) await loadDateStatus(addDays(mondayStr, i));
  const toPreload = [addDays(dates[0], -1)].concat(dates).concat([addDays(dates[6], 1)]);
  for(const dateStr of toPreload) await loadReadiness(dateStr);
  // Four weeks of earlier check-ins give the resting-HR baseline.
  for(let i = 2; i <= RHR_BASELINE_DAYS + 1; i++) await loadReadiness(addDays(dates[0], -i));
  for(const dateStr of dates){
    if(!checklistCache[dateStr]) await loadDayChecklist(dateStr);
    if(!overridesCache[dateStr]) await loadDayOverrides(dateStr);
    await loadDayPlan(dateStr);
  }
  let week = computeCustomWeek(dates);
  let rowsByDate = buildWeekRows(week.days);
  week.days.forEach(d=>{
    const rows = rowsByDate[d.dateStr] || [];
    const lifts = rows.filter(r=>r.color === 'orange');
    snapshotCompliance(d.dateStr, rows.length, countDone(d.dateStr, rows), d.status.isOff, d.status.source,
      { played: d.cls === 'blocked' && d.status.source === 'manual', op: lifts.length, od: countDone(d.dateStr, lifts) });
  });
  // Finished days inside the scoring window are frozen exactly as they were
  // scored, so nothing later can rewrite them.
  let froze = false;
  for(const d of week.days){
    if(canSnapshot(d.dateStr) && !planCache[d.dateStr] && !d.status.isOff){
      await freezeDay(d, rowsByDate[d.dateStr] || [], 'past');
      froze = true;
    }
  }
  if(compliancePendingSave || froze){
    if(compliancePendingSave){
      compliancePendingSave = false;
      progPauseMemo = {}; progWeekMemo = {};
      await saveCompliance();
    }
    week = computeCustomWeek(dates);
    rowsByDate = buildWeekRows(week.days);
  }
  week.days.forEach(d=>{ d.rows = rowsByDate[d.dateStr] || []; });
  return { dates, week, rowsByDate };
}

// Missed-session detection cannot depend on the user happening to navigate to
// the week a skipped day lives in. Recent weeks are scored on load, oldest
// first so their missed-session signal feeds the newer weeks' targets.
async function snapshotRecentWeeks(){
  const mondays = [];
  [addDays(todayStr, -SNAPSHOT_WINDOW), addDays(todayStr, -7), todayStr].forEach(d=>{
    const m = mondayOf(d);
    if(mondays.indexOf(m) < 0) mondays.push(m);
  });
  for(const m of mondays){
    if(weekDates(m).some(canSnapshot)) await loadWeekData(m);
  }
}

function annotateRows(d, rows){
  const checked = checklistCache[d.dateStr] || new Set();
  let done = 0;
  rows.forEach(r=>{
    r.checked = checked.has(r.slotKey);
    if(r.checked) done++;
    r.progWeek = r.color==='orange' ? getProgressionWeek(d.dateStr) : null;
    r.rpeTarget = r.progWeek ? getRPETargetForWeek(r.progWeek) : null;
  });
  return { total: rows.length, done };
}

// Chips and summaries describe what is actually prescribed: the number of
// exercises per pillar. The old unit-based labels called 4–6 strength units
// "Full Session+" although they produce the same six exercises as three.
const exerciseCount = n => n + ' exercise' + (n === 1 ? '' : 's');
function pillarCount(d, color){ return d.rows ? d.rows.filter(r=>r.color === color).length : d.counts[color]; }
function dayChipsHtml(d, withTime){
  const comp = compliance[d.dateStr];
  let html = '';
  if(d.status.isOff){
    html += '<div class="hp-chip offchip">Day Off</div>';
  } else if(d.status.chipLabel){
    html += '<div class="hp-chip ' + d.status.chipClass + '" style="background:' + d.status.chipHex + '">' + esc(d.status.chipLabel) + '</div>';
  }
  if(d.isRest && !d.status.isOff) html += '<div class="hp-chip offchip">Rest day</div>';
  COLOR_ORDER.forEach(color=>{
    const n = pillarCount(d, color);
    if(n <= 0) return;
    const c = COLORS[color];
    const sizeText = (d.rows ? exerciseCount(n) : tierLabel(n)) + (color==='red' && n===1 ? ' (low volume, still max effort)' : '');
    const rpeTarget = color==='orange' ? getRPETargetForWeek(getProgressionWeek(d.dateStr)) : null;
    html += '<div class="hp-chip" style="background:' + c.dim + '; color:' + c.hex + '">' + c.label + ' · ' + sizeText +
      (rpeTarget ? ' · ' + rpeTarget.label : '') + '</div>';
  });
  // Game and practice days leave it out: the game is the session.
  if(withTime && d.rows && d.rows.length && d.cls !== 'blocked' && !d.status.isOff && !d.isRest){
    html += '<div class="hp-chip timechip">~' + estMinutes(d.rows) + ' min</div>';
  }
  if(d.readinessScale.scale < 1.0){
    html += '<div class="hp-chip readychip" style="color:' + d.readinessScale.color + '">Readiness: ' +
      d.readinessScale.label + ' (' + Math.round(d.readinessScale.scale*100) + '%)</div>';
  }
  if(comp && comp.status === 'missed') html += '<div class="hp-chip missedchip">Missed</div>';
  if(comp && comp.status === 'played') html += '<div class="hp-chip verifiedchip">Played</div>';
  if(comp && comp.status === 'external') html += '<div class="hp-chip verifiedchip">Logged externally</div>';
  else if(activityOnDate(d.dateStr)) html += '<div class="hp-chip verifiedchip">Activity synced</div>';
  return html;
}

function dayNoteText(d){
  if(d.status.isOff) return 'Day off — no training or games scheduled.';
  if(d.status.note) return d.status.note;
  if(d.isRest) return 'Rest day — no training. Recovery is part of the plan. If a game comes up, set it and the week re-plans around it.';
  if(d.cls==='blocked') return 'Game or practice day — it counts as your session. The recovery work below is optional.' +
    (d.counts.orange > 0 ? ' A short lift is added after it because no better day was free this week.' : '');
  if(d.cls==='semi') return 'Casual pickup day — the pickup is not the whole workout, so the work below still counts.';
  return null;
}

function daySummaryText(d){
  if(d.status.isOff) return 'Day off';
  if(d.isRest) return 'Rest day';
  const parts = [];
  if(d.status.chipLabel) parts.push(d.status.chipLabel);
  COLOR_ORDER.forEach(c=>{
    const n = pillarCount(d, c);
    if(n > 0) parts.push(COLORS[c].label + ' ' + (d.rows ? exerciseCount(n) : tierLabel(n).toLowerCase()));
  });
  return parts.join(' · ') || 'Rest';
}

function exerciseRowsHtml(d, rows){
  const overrides = overridesCache[d.dateStr] || {};
  // The check-in trims sets on any day, frozen or not: a frozen plan stores
  // the exercises, not their sets, so skipping the trim on frozen days put the
  // full volume back after the first tick. Injury limits apply from today on.
  const live = d.dateStr >= todayStr;
  const readinessScale = d.readinessScale ? d.readinessScale.scale : 1;
  return rows.map(r=>{
    const baseVol = volFor(r.ex);
    const eased = live && r.catKey !== 'warm_up' ? easedAreas(r.ex) : [];
    const setScale = Math.min(TRAINABLE.indexOf(r.color) >= 0 ? readinessScale : 1, eased.length ? EASE_SCALE : 1);
    let shownVol = setScale < 1 ? adjustVolForReadiness(baseVol, setScale) : baseVol;
    if(eased.length) shownVol = trimMinutes(shownVol, EASE_SCALE);
    const rpeScale = Math.min(readinessScale, eased.length ? EASE_SCALE : 1);
    const logRec = (overloadLog[d.dateStr] || {})[r.slotKey];
    const prevLog = lastLoadFor(r.ex.id, d.dateStr);
    const loggable = r.color === 'orange';
    return '<div>' +
      '<div class="hp-ex-row" data-slotkey="' + r.slotKey + '" data-date="' + d.dateStr + '" data-color="' + r.color + '" data-catkey="' + r.catKey + '" data-exid="' + r.ex.id + '">' +
        '<div class="hp-ex-color-tab" style="background:' + COLORS[r.color].hex + '"></div>' +
        '<div class="hp-checkbox' + (r.checked?' checked':'') + '" data-role="check" role="checkbox" tabindex="0" aria-label="' + esc(r.ex.name) + ' done" aria-checked="' + (r.checked?'true':'false') + '"></div>' +
        '<div class="hp-ex-info" data-role="info">' +
          '<div class="hp-ex-cat">' + esc(r.catLabel) +
            (r.advanced ? '<span class="hp-adv-badge">ADV</span>' : '') + '</div>' +
          '<div class="hp-ex-name' + (r.checked?' done':'') + '">' +
            (r.orderIndex ? '<span style="display:inline-block; width:20px; height:20px; background:' + COLORS[r.color].hex +
              '; color:#0d1410; border-radius:50%; text-align:center; line-height:20px; font-size:11px; font-weight:700; margin-right:6px; font-family:\'JetBrains Mono\';">' + r.orderIndex + '</span>' : '') +
            esc(r.ex.name) + '</div>' +
          '<div class="hp-ex-meta">' + esc(shownVol) + (shownVol !== baseVol ? ' (trimmed from ' + esc(String(baseVol).split(',')[0]) + ')' : '') + ' · ' + esc(r.ex.ben) + '</div>' +
          (r.orderNote ? '<div class="hp-ex-order-note">' + r.orderNote + '</div>' : '') +
          (eased.length ? '<div class="hp-ex-limit">Lighter for your limit: ' + esc(eased.map(a=>a.label.toLowerCase()).join(', ')) + '</div>' : '') +
          (r.rpeTarget ? '<div style="color:var(--orange); font-family:\'JetBrains Mono\'; font-size:11px; margin-top:3px;"><b>Week ' + r.progWeek + ':</b> ' + r.rpeTarget.label + ' ' + r.rpeTarget.desc +
            (rpeScale < 1 ? ' · <b>today: ' + readinessRpeCap(r.rpeTarget.label, rpeScale) + ' max</b>' : '') + '</div>' : '') +
          (logRec ? '<div class="hp-load-prev">Logged: ' + logRec.w + ' x ' + logRec.reps + ' @ RPE ' + logRec.rpe +
            (epley1RM(logRec.w, logRec.reps, logRec.rpe) ? ' · e1RM ' + epley1RM(logRec.w, logRec.reps, logRec.rpe) : '') + '</div>'
            : (prevLog ? '<div class="hp-load-prev" style="color:var(--ink-dim)">Last time: ' + prevLog.w + ' x ' + prevLog.reps + ' @ RPE ' + prevLog.rpe + '</div>' : '')) +
        '</div>' +
        '<div class="hp-ex-btns">' +
          '<button class="hp-swap-btn" data-role="swap" title="How to do it, rest timer, or swap it" aria-label="How to do ' + esc(r.ex.name) + ', rest timer, or swap it">&#8646;</button>' +
          (loggable ? '<button class="hp-log-btn' + (logRec?' has-log':'') + '" data-role="log" title="Log weight / reps / RPE actually used" aria-label="Log the weight used for ' + esc(r.ex.name) + '">&#9638;</button>' : '') +
        '</div>' +
      '</div>' +
      '<div class="hp-swap-panel" data-swap-panel="' + r.slotKey + '" style="display:' + (openSwapSlotKey===r.slotKey ? 'block':'none') + '">' +
        howHtml(r.ex) +
        restStartHtml(r.ex, r.color) +
        '<div class="hp-how-label">Swap exercise</div>' +
        '<select data-role="swap-select" aria-label="Swap exercise">' +
          '<option value="">— Auto (rotates weekly) —</option>' +
          (live ? catsForPlan : catsFor)(r.color).filter(c=>c.key===r.catKey).reduce((acc,c)=>c.list,[]).map(ex=>
            '<option value="' + ex.id + '" ' + (overrides[r.slotKey]===ex.id ? 'selected':'') + '>' + esc(ex.name) + ' — ' + esc(volFor(ex)) + '</option>').join('') +
        '</select>' +
        '<div class="hp-swap-hint">Same movement pattern (' + esc(r.catLabel) + ') only. Set back to Auto to let it rotate.</div>' +
        (live ? '<div class="hp-how-label" style="margin-top:12px">Injured or sore?</div>' +
          '<div class="hp-rest-start"><button type="button" class="hp-preset-btn" data-skip-ex="' + r.ex.id + '">This hurts: skip it from now on</button>' +
          '<button type="button" class="hp-link-btn" style="padding:0" data-open-limits>More limits ›</button></div>' : '') +
      '</div>' +
      (loggable ? '<div class="hp-load-panel" data-load-panel="' + r.slotKey + '" style="display:' + (openLoadSlotKey===r.slotKey ? 'block':'none') + '">' +
        '<div class="hp-swap-hint" style="margin:0 0 8px;">What you actually lifted — verifies the wave is progressing, not just displaying a target.</div>' +
        '<div class="hp-load-grid">' +
          stepperHtml('w', logRec ? logRec.w : (prevLog ? prevLog.w : null), {step:5, min:0, max:800, def: prevLog ? prevLog.w : 95, sub:'weight'}) +
          stepperHtml('reps', logRec ? logRec.reps : (prevLog ? prevLog.reps : 5), {step:1, min:1, max:30, def:5, sub:'reps'}) +
          stepperHtml('rpe', logRec ? logRec.rpe : (prevLog ? prevLog.rpe : 8), {step:0.5, min:5, max:10, digits:1, def:8, sub:'RPE'}) +
        '</div>' +
        '<div class="hp-btn-row"><button class="hp-btn primary" data-role="load-save">Save set</button>' +
          (logRec ? '<button class="hp-btn danger" data-role="load-clear">Delete</button>' : '') + '</div>' +
      '</div>' : '') +
    '</div>';
  }).join('') || '<div style="color:var(--ink-dim); font-size:12.5px; padding:8px 0;">No standalone tasks today.</div>';
}

function wireExerciseRows(container, d, rows, rerender){
  const dateStr = d.dateStr;
  // The first tick or logged set freezes the day, so a schedule change made
  // mid-workout cannot rewrite the session you are in the middle of.
  const markStarted = ()=> freezeDay(d, rows, 'started');
  $$('.hp-ex-row', container).forEach(row=>{
    const slotKey = row.dataset.slotkey;
    const chk = row.querySelector('[data-role="check"]');
    chk.onkeydown = (ev)=>{ if(ev.key === ' ' || ev.key === 'Enter'){ ev.preventDefault(); chk.click(); } };
    chk.onclick = async (ev)=>{
      ev.stopPropagation();
      await markStarted();
      const set = checklistCache[dateStr] || (checklistCache[dateStr] = new Set());
      if(set.has(slotKey)) set.delete(slotKey);
      else set.add(slotKey);
      await saveDayChecklist(dateStr);
      rerender();
    };
    const togglePanel = (ev)=>{
      ev.stopPropagation();
      openSwapSlotKey = (openSwapSlotKey === slotKey) ? null : slotKey;
      openLoadSlotKey = null;
      rerender();
    };
    row.querySelector('[data-role="info"]').onclick = togglePanel;
    row.querySelector('[data-role="swap"]').onclick = togglePanel;
    const logBtn = row.querySelector('[data-role="log"]');
    if(logBtn) logBtn.onclick = (ev)=>{
      ev.stopPropagation();
      openLoadSlotKey = (openLoadSlotKey === slotKey) ? null : slotKey;
      openSwapSlotKey = null;
      rerender();
    };
  });

  $$('[data-rest]', container).forEach(b=>{
    b.onclick = (ev)=>{ ev.stopPropagation(); startRest(Number(b.dataset.rest), b.dataset.restLabel || ''); };
  });
  $$('[data-skip-ex]', container).forEach(b=>{
    b.onclick = (ev)=>{ ev.stopPropagation(); skipExerciseNamed(b.dataset.skipEx); };
  });

  $$('[data-role="swap-select"]', container).forEach(sel=>{
    sel.onchange = async (ev)=>{
      ev.stopPropagation();
      const slotKey = sel.closest('[data-swap-panel]').dataset.swapPanel;
      const ovr = overridesCache[dateStr] || (overridesCache[dateStr] = {});
      if(sel.value) ovr[slotKey] = sel.value;
      else delete ovr[slotKey];
      await saveDayOverrides(dateStr);
      rerender();
    };
    sel.onclick = (ev)=> ev.stopPropagation();
  });

  $$('[data-load-panel]', container).forEach(panel=>{
    const slotKey = panel.dataset.loadPanel;
    if(slotKey !== openLoadSlotKey) return;
    const row = $$('.hp-ex-row', container).find(r=>r.dataset.slotkey === slotKey);
    const exId = row ? row.dataset.exid : null;
    const existing = (overloadLog[dateStr] || {})[slotKey];
    const prev = lastLoadFor(exId, dateStr);
    const state = {
      w: existing ? existing.w : (prev ? prev.w : null),
      reps: existing ? existing.reps : (prev ? prev.reps : 5),
      rpe: existing ? existing.rpe : (prev ? prev.rpe : 8)
    };
    panel.onclick = (ev)=> ev.stopPropagation();
    wireSteppers(panel, state);
    const saveBtn = panel.querySelector('[data-role="load-save"]');
    if(saveBtn) saveBtn.onclick = async (ev)=>{
      ev.stopPropagation();
      if(state.w == null){ toast('Enter the weight you used first (tap + or −).', 'warn'); return; }
      if(state.reps == null) state.reps = 5;
      await markStarted();
      if(!overloadLog[dateStr]) overloadLog[dateStr] = {};
      overloadLog[dateStr][slotKey] = { exId, w: Number(state.w), reps: Number(state.reps), rpe: Number(state.rpe == null ? 8 : state.rpe) };
      await saveOverload();
      openLoadSlotKey = null;
      toast('Set logged.', 'success');
      rerender();
    };
    const clearBtn = panel.querySelector('[data-role="load-clear"]');
    if(clearBtn) clearBtn.onclick = async (ev)=>{
      ev.stopPropagation();
      if(overloadLog[dateStr]) delete overloadLog[dateStr][slotKey];
      await saveOverload();
      openLoadSlotKey = null;
      rerender();
    };
  });
}

async function toggleDayOff(dateStr){
  const current = dateStatusCache[dateStr] || {level:0, off:false};
  await saveDateStatus(dateStr, {level: current.level, off: !current.off});
}
async function toggleDayLock(d, rows){
  if(isDayLocked(d.dateStr)) await unlockDay(d.dateStr);
  else await lockDay(d.dateStr, d, rows);
}

// ---------- render: week view ----------
async function renderDays(){
  const el = $('#hp-days');
  const { dates, week, rowsByDate } = await loadWeekData(weekAnchor);

  const { days, unplaced, targets, totalGameLoad, highIntensityCount, heavyWeek,
    openDayCount, offDayRatio, offDayCount, missedDays, missedInfo, phase, progWeek, isDeload } = week;

  el.innerHTML = '';

  const isRecoveryWeek = offDayRatio > 0.4;
  const phaseLabel = SEASON_PHASES[phase].label;
  const seasonSrc = settings.seasonPhase === 'auto' ? ' (auto)' : '';

  $('#hp-week-explain').innerHTML =
    '<b>' + phaseLabel + seasonSrc + ' · progression week ' + progWeek + '/4' + (isDeload ? ' (deload)' : '') + '</b><br>' +
    'Targets — Orange ' + targets.orangeTarget + ' · Red ' + targets.redTarget + ' · Blue ' + targets.blueTarget +
    ' · Skill ' + targets.skillTarget + ' units. Red is set by ' + highIntensityCount + ' high-intensity game' +
    (highIntensityCount===1?'':'s') + '; Blue scales inversely to ' + totalGameLoad + ' game-load points. ' +
    (week.minLifts > 0 && targets.redTarget > 0 ? 'At least ' + week.minLifts + ' lift' + (week.minLifts===1?'':'s') + ' and one speed session are kept every week; '
      : week.minLifts > 0 ? 'At least ' + week.minLifts + ' lift' + (week.minLifts===1?' is':'s are') + ' kept every week (your limits leave no speed work); '
      : targets.redTarget > 0 ? 'One speed session is kept every week (your limits leave no lifting); ' : '') +
    (week.restDay ? 'rest day: ' + week.restDay.day + '.' : 'rest: a day you marked off.') +
    (isRecoveryWeek ? ' <b style="color:var(--green)">Recovery week detected.</b>' : '');

  let phaseBanner = '';
  if(isDeload){
    phaseBanner += '<div class="hp-info-banner"><b>Deload week (week 4/4)</b> — RPE drops to 6-7 <i>and</i> prescribed volume comes down (Orange &minus;40%, Red &minus;30%). Adaptation happens here, not in week 3.</div>';
  }
  if(phase === 'inseason'){
    phaseBanner += '<div class="hp-info-banner"><b>In-season maintenance</b> — Orange volume is cut to about two-thirds while the RPE target stays where it is. Games carry the load; the lifts exist to hold what you built.</div>';
  }
  if(missedInfo.missed >= 2){
    phaseBanner += '<div class="hp-warning-banner"><b>' + missedInfo.missed + ' missed session' + (missedInfo.missed===1?'':'s') +
      ' in the last 14 days</b> — weekly volume ' + missedInfo.label + ' rather than assuming you absorbed the work you did not do. ' +
      'Check the boxes as you go, or mark a day off explicitly, and this clears itself.</div>';
  }
  $('#hp-phase-banner').innerHTML = limitsBannerHtml() + phaseBanner;

  const unplacedTotal = unplaced.orange + unplaced.red + unplaced.blue + unplaced.skill;
  if(isRecoveryWeek){
    const recoveryPhrase = offDayRatio > 0.6 ? 'Aggressive recovery/reentry' : 'Moderate recovery';
    $('#hp-heavy-warning').innerHTML = '<div class="hp-warning-banner" style="background:rgba(76,154,106,0.15); border-color:var(--green);">' +
      '<b style="color:var(--green);">' + recoveryPhrase + ' week</b> — ' + offDayCount + ' day(s) off' +
      (missedDays.length ? ' plus ' + missedDays.length + ' missed session(s) counted at half weight' : '') +
      ', so targets are scaled down to ease back in.' +
      (unplacedTotal>0 ? ' ' + unplacedTotal + ' unit(s) still could not fit safely — quality over quantity this week.' : '') + '</div>';
  } else if(heavyWeek && openDayCount >= 4){
    $('#hp-heavy-warning').innerHTML = '<div class="hp-info-banner"><b>' + unplacedTotal + ' unit' + (unplacedTotal===1?'':'s') + ' trimmed</b> — ' +
      'fitting them would have meant stacking hard days (lifting the day before sprints, back-to-back lifts, or an oversized session) around your games. ' +
      'Your minimum lifts and speed session are kept; fresher sessions beat a little extra volume.</div>';
  } else if(heavyWeek){
    $('#hp-heavy-warning').innerHTML = '<div class="hp-warning-banner"><b>Heavy game week</b> — only ' + openDayCount + ' day' +
      (openDayCount===1?'':'s') + ' left with no game/practice/event on it.' +
      (unplacedTotal>0 ? ' ' + unplacedTotal + ' training unit(s) did not fit and were trimmed; the lifts and speed work that fit are kept short and placed as far from your games as the week allows.' : '') +
      ' Treat this as a lighter week — recovery matters more right now than hitting every target.</div>';
  } else {
    $('#hp-heavy-warning').innerHTML = '';
  }

  let totalTasks = 0, totalDone = 0;
  const colorTally = {}, colorDone = {};
  Object.keys(COLORS).forEach(c=>{ colorTally[c]=0; colorDone[c]=0; });

  days.forEach((d)=>{
    const isToday = d.dateStr === todayStr;
    const dateLabel = d.day.slice(0,3) + ' ' + parseISODate(d.dateStr).getDate();
    const rows = rowsByDate[d.dateStr] || [];
    const comp = compliance[d.dateStr];

    const dayEl = document.createElement('div');
    dayEl.className = 'hp-day'
      + (isToday ? ' today' : '')
      + (openDay===d.dateStr ? ' open' : '')
      + (d.status.isOff ? ' status-off' : '')
      + (comp && comp.status === 'missed' ? ' missed' : '');
    dayEl.dataset.date = d.dateStr;

    const tally = annotateRows(d, rows);
    rows.forEach(r=>{
      totalTasks++; colorTally[r.color]++;
      if(r.checked){ totalDone++; colorDone[r.color]++; }
    });

    const pct = tally.total ? Math.round(100*tally.done/tally.total) : 0;
    const note = dayNoteText(d);
    const readinessLogged = !!(readinessCache[d.dateStr] && readinessCache[d.dateStr].logged);
    const isLocked = isDayLocked(d.dateStr);
    const hasSubstitution = daySubstitutions[d.dateStr] !== undefined;

    dayEl.innerHTML =
      '<div class="hp-day-head">' +
        '<div class="hp-day-name">' + dateLabel + '</div>' +
        '<div class="hp-day-pct">' + (tally.total ? pct+'%' : '') + '</div>' +
        '<div class="hp-day-caret">›</div>' +
        '<div class="hp-day-chips">' + dayChipsHtml(d, true) + '</div>' +
        '<div class="hp-status-btns">' +
          '<button class="hp-readiness-btn' + (readinessLogged?' logged':'') + '" data-role="readiness" title="Readiness check-in (Body Battery / sleep / soreness)" aria-label="' + (readinessLogged ? 'Edit check-in' : 'Log check-in') + ' for ' + dateLabel + '">' + (readinessLogged?'✓':'○') + '</button>' +
          '<button class="hp-status-btn' + (hasSubstitution?' substituted':'') + '" data-role="substitute-day" title="Substitute this day (no gym, no field)" aria-label="Substitute ' + dateLabel + '">&#8646;</button>' +
          '<button class="hp-status-btn' + (isLocked?' locked':'') + '" data-role="lock-day" title="Lock this day so it will not recalculate" aria-label="' + (isLocked ? 'Unlock ' : 'Lock ') + dateLabel + '">' + (isLocked?'🔒':'🔓') + '</button>' +
          '<button class="hp-status-btn' + (d.status.isOff?' on-off':'') + '" data-role="mark-off" title="Mark day off" aria-label="' + (d.status.isOff ? 'Unmark day off, ' : 'Mark day off, ') + dateLabel + '">✕</button>' +
        '</div>' +
      '</div>' +
      '<div class="hp-day-body">' +
        (note ? '<div class="hp-day-note">' + esc(note) + '</div>' : '') +
        (d.readinessScale.scale < 1.0 ? '<div class="hp-day-note" style="color:' + d.readinessScale.color + '">Set to ' +
          Math.round(d.readinessScale.scale*100) + '% by the check-in: ' + readinessEffectText(d.readinessScale.scale) + '. ' + esc(d.readinessScale.note) + '</div>' : '') +
        exerciseRowsHtml(d, rows) +
        '<button class="hp-link-btn" data-role="open-day">Open in Today view ›</button>' +
      '</div>';

    dayEl.querySelector('[data-role="mark-off"]').onclick = async (ev)=>{
      ev.stopPropagation();
      await toggleDayOff(d.dateStr);
      renderDays();
    };
    dayEl.querySelector('[data-role="substitute-day"]').onclick = (ev)=>{
      ev.stopPropagation();
      openSubstituteDate = d.dateStr;
      renderSubstituteModal(d);
    };
    dayEl.querySelector('[data-role="lock-day"]').onclick = async (ev)=>{
      ev.stopPropagation();
      await toggleDayLock(d, rows);
      renderDays();
    };
    dayEl.querySelector('[data-role="readiness"]').onclick = (ev)=>{
      ev.stopPropagation();
      // Same rule as the Today tab: a check-in describes a morning that has happened.
      if(d.dateStr > todayStr){ toast('Check-in opens on the day.', 'warn'); return; }
      openReadinessDate = d.dateStr;
      renderReadinessModal();
    };
    dayEl.querySelector('[data-role="open-day"]').onclick = (ev)=>{
      ev.stopPropagation();
      dayViewDate = d.dateStr;
      showPanel('day');
    };
    dayEl.querySelector('.hp-day-head').onclick = ()=>{
      openDay = (openDay===d.dateStr) ? null : d.dateStr;
      openSwapSlotKey = null; openLoadSlotKey = null;
      renderDays();
    };
    wireExerciseRows(dayEl, d, rows, renderDays);

    el.appendChild(dayEl);
  });

  const overallPct = totalTasks ? Math.round(100*totalDone/totalTasks) : 0;
  const circumference = 150.8;
  $('#hp-ring-fg').setAttribute('stroke-dashoffset', circumference - (circumference*overallPct/100));
  $('#hp-ring-pct').textContent = overallPct + '%';

  $('#hp-week-sub').textContent = totalDone + ' of ' + totalTasks + ' exercises done'
    + (unplacedTotal ? ' · ' + unplacedTotal + ' units could not fit safely' : '');

  $('#hp-color-tally').innerHTML = COLOR_ORDER.map(c=>
    '<div class="hp-tally-item"><div class="hp-tally-dot" style="background:' + COLORS[c].hex + '"></div>' +
    '<div class="hp-tally-num">' + colorDone[c] + '/' + colorTally[c] + '</div></div>').join('');

  renderGameSetup(dates);
  updateTodayJump();
}

function lastLoadFor(exId, beforeDate){
  if(!exId) return null;
  const dates = Object.keys(overloadLog).filter(d=>d < beforeDate).sort().reverse();
  for(const d of dates){
    const slots = overloadLog[d];
    for(const k of Object.keys(slots)){
      if(slots[k].exId === exId) return Object.assign({date:d}, slots[k]);
    }
  }
  return null;
}
function scrollToToday(smooth){
  const target = root.querySelector('.hp-day[data-date="' + todayStr + '"]');
  if(!target) return;
  try { target.scrollIntoView({behavior: smooth ? 'smooth' : 'auto', block:'start'}); }
  catch(e){ target.scrollIntoView(); }
}
function updateTodayJump(){
  const btn = $('#hp-today-jump');
  const weekPanelActive = $('#panel-week').classList.contains('active');
  const todayShown = weekDates(weekAnchor).indexOf(todayStr) >= 0;
  btn.classList.toggle('show', weekPanelActive && todayShown);
}
$('#hp-today-jump').onclick = async ()=>{
  if(weekDates(weekAnchor).indexOf(todayStr) < 0){
    weekAnchor = mondayOf(todayStr);
    await renderDays();
  }
  if(openDay !== todayStr){ openDay = todayStr; await renderDays(); }
  scrollToToday(true);
};

// ---------- Strava ----------
// Strava OAuth needs a client secret for the code->token exchange, which cannot
// live in a client-side file. Three paths are supported, in order of how much
// infrastructure they need:
//   1. Paste an access token (no backend, expires in ~6 hours)
//   2. Point at your own token-exchange proxy (see strava-proxy-worker.js)
//   3. Log activities by hand
// Note: network calls are blocked in sandboxed artifact frames. Strava sync
// works when this file is opened directly in a browser or self-hosted.
const STRAVA_API = 'https://www.strava.com/api/v3';
function stravaTokenFresh(){
  return !!settings.stravaToken && (!settings.stravaTokenExp || settings.stravaTokenExp * 1000 > Date.now() + 60000);
}
function stravaCanRefresh(){ return !!settings.stravaRefresh && !!settings.stravaProxy; }
function stravaConnected(){ return stravaTokenFresh() || stravaCanRefresh(); }
// The proxy hands back a refresh token alongside the ~6h access token; using
// it is what makes the proxy connection durable instead of expiring daily.
async function ensureStravaToken(force){
  if(!force && stravaTokenFresh()) return true;
  if(!stravaCanRefresh()) return false;
  const base = settings.stravaProxy.replace(/\/+$/,'');
  // Sent in a POST body so the refresh token stays out of URLs and server logs.
  // Plain text skips the CORS preflight; a proxy deployed before POST support
  // answers 400 (or fails), and the older GET form is used instead.
  let res = null;
  try {
    res = await fetch(base + '/refresh', { method:'POST', headers:{ 'Content-Type':'text/plain' },
      body: JSON.stringify({ refresh_token: settings.stravaRefresh }) });
  } catch(e){ res = null; }
  if(!res || res.status === 400 || res.status === 404 || res.status === 405){
    res = await fetch(base + '/refresh?refresh_token=' + encodeURIComponent(settings.stravaRefresh));
  }
  if(!res.ok) return false;
  const j = await res.json();
  if(!j || !j.access_token) return false;
  settings.stravaToken = j.access_token;
  settings.stravaTokenExp = Number(j.expires_at) || 0;
  if(j.refresh_token) settings.stravaRefresh = j.refresh_token;
  await saveSettings();
  return true;
}
function stravaAuthUrl(){
  if(!settings.stravaClientId || !settings.stravaProxy) return null;
  const redirect = settings.stravaProxy.replace(/\/+$/,'') + '/callback';
  return 'https://www.strava.com/oauth/authorize?client_id=' + encodeURIComponent(settings.stravaClientId) +
    '&response_type=code&redirect_uri=' + encodeURIComponent(redirect) +
    '&approval_prompt=auto&scope=activity:read_all&state=' + encodeURIComponent(location.href.split('#')[0]);
}
async function captureStravaRedirect(){
  const h = location.hash || '';
  if(h.indexOf('strava_token=') < 0) return false;
  const params = new URLSearchParams(h.replace(/^#/,''));
  const token = params.get('strava_token');
  if(!token) return false;
  settings.stravaToken = token;
  settings.stravaTokenExp = Number(params.get('expires_at') || 0);
  settings.stravaRefresh = params.get('refresh_token') || settings.stravaRefresh || '';
  await saveSettings();
  try { history.replaceState(null, '', location.pathname + location.search); }
  catch(e){
    try { location.hash = ''; } catch(_){}
    toast('Strava connected, but the token could not be cleared from the address bar — avoid sharing this URL.', 'warn', 8000);
    return true;
  }
  toast('Strava connected.', 'success');
  return true;
}
async function stravaSync(statusEl, opts){
  const silent = !!(opts && opts.silent);
  const say = m => { if(statusEl) statusEl.textContent = m; };
  if(!stravaConnected()){ say('Not connected — paste an access token or configure a proxy first.'); return; }
  const afterDate = settings.stravaLastSync ? addDays(settings.stravaLastSync, -2) : addDays(todayStr, -30);
  const afterEpoch = Math.floor(parseISODate(afterDate).getTime() / 1000);
  say('Syncing…');
  try {
    if(!(await ensureStravaToken())){ say('Could not refresh the Strava token — reconnect via the proxy or paste a fresh token.'); return; }
    const call = ()=> fetch(STRAVA_API + '/athlete/activities?per_page=100&after=' + afterEpoch, {
      headers: { Authorization: 'Bearer ' + settings.stravaToken }
    });
    let res = await call();
    if(res.status === 401 && stravaCanRefresh() && await ensureStravaToken(true)) res = await call();
    if(res.status === 401){ say('Strava rejected the token (401) — it has probably expired. Paste a fresh one or reconnect via the proxy.'); return; }
    if(!res.ok){ say('Strava returned ' + res.status + '.'); return; }
    const list = await res.json();
    let added = 0;
    list.forEach(a=>{
      const id = 'st_' + a.id;
      if(activities.some(x=>x.id === id)) return;
      activities.push({
        id, date: String(a.start_date_local || '').slice(0,10),
        type: a.sport_type || a.type || 'Activity',
        min: a.moving_time ? Math.round(a.moving_time/60) : null,
        hr: a.average_heartrate ? Math.round(a.average_heartrate) : null,
        kcal: a.calories != null ? Math.round(a.calories) : null,
        suffer: a.suffer_score != null ? Math.round(a.suffer_score) : null,
        source: 'strava', name: a.name || ''
      });
      added++;
    });
    activities.sort((x,y)=> x.date.localeCompare(y.date));
    if(activities.length > 250) activities = activities.slice(-250);
    settings.stravaLastSync = todayStr;
    await saveActivities();
    await saveSettings();
    say('Synced ' + added + ' new activit' + (added===1?'y':'ies') + '.');
    if(silent && added) toast('Strava: ' + added + ' new activit' + (added===1?'y':'ies') + ' synced.', 'success');
    await rerenderActive();
  } catch(e){
    say('Request blocked or failed: ' + e.message + '. Sandboxed artifact frames block outbound network calls — open this file directly in a browser to sync.');
  }
}

// ---------- render: athlete panel ----------
function renderAthlete(){
  const el = $('#panel-athlete');
  const phase = activeSeasonPhase();
  const gate = tierGateStatus();
  const prog = gate.prog;
  const adherence14 = adherenceInWindow(14);
  const missed14 = missedInWindow(14);
  const weeksPct = Math.min(100, Math.round(100 * prog.adherentWeeks / FOUNDATION_WEEKS_REQUIRED));

  const testRow = (k)=>{
    const t = gate.ev[k];
    const badge = t.value == null ? '<span class="hp-badge none">not tested</span>'
      : (t.pass ? '<span class="hp-badge pass">pass</span>' : '<span class="hp-badge fail">gap</span>');
    return '<div class="hp-test-row"><div class="hp-test-name">' + t.name + '</div>' +
      '<div class="hp-test-val">' + (t.value == null ? '—' : t.value) + ' &nbsp;/&nbsp; ' + t.target + '</div>' + badge + '</div>';
  };

  const mainLifts = MAIN_LIFTS;   // the contrast complexes' heavy part is a squat or trap-bar pull
  const liftRows = [];
  Object.keys(overloadLog).sort().reverse().forEach(d=>{
    Object.keys(overloadLog[d]).forEach(k=>{
      const r = overloadLog[d][k];
      liftRows.push(Object.assign({date:d}, r));
    });
  });
  const bestByEx = {};
  liftRows.forEach(r=>{
    const e = epley1RM(r.w, r.reps, r.rpe);
    if(e == null) return;
    if(!bestByEx[r.exId] || e > bestByEx[r.exId].e1rm) bestByEx[r.exId] = {e1rm:e, date:r.date, w:r.w, reps:r.reps, rpe:r.rpe};
  });
  const exName = id => {
    for(const c of Object.keys(EXERCISES)){
      for(const cat of EXERCISES[c]){
        const f = cat.list.find(x=>x.id===id);
        if(f) return f.name;
      }
    }
    return id;
  };
  const bestSquatE1RM = mainLifts.map(id=>bestByEx[id]).filter(Boolean).reduce((m,x)=> (!m || x.e1rm > m.e1rm) ? x : m, null);

  const recentReadiness = [];
  for(let i=0;i<7;i++){
    const d = addDays(todayStr, -i);
    const r = readinessCache[d];
    if(r && r.logged) recentReadiness.push({date:d, r});
  }
  const recentActivities = activities.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,8);

  el.innerHTML =
    '<div class="hp-ref-card">' +
      '<h3>Season Phase</h3>' +
      '<p>Off-season carries the highest strength and skill volume; in-season drops strength <i>volume</i> while holding intensity, because the games are the load. Auto-detect switches to in-season when a tournament or tryout is within four weeks, or when a week has ' + IN_SEASON_WEEK_GAMES + '+ Medium-or-harder games (or ' + IN_SEASON_WINDOW_GAMES + '+ across the surrounding three weeks); an event 4–10 weeks out means pre-season.</p>' +
      '<div class="hp-seg" id="hp-season-seg">' +
        ['auto','offseason','preseason','inseason'].map(k=>
          '<button class="hp-seg-btn' + (settings.seasonPhase===k?' on':'') + '" data-phase="' + k + '">' +
          (k==='auto'?'Auto':SEASON_PHASES[k].label) + '</button>').join('') +
      '</div>' +
      '<div class="hp-sub">Currently applying <b style="color:var(--ink)">' + SEASON_PHASES[phase].label + '</b>' +
        (settings.seasonPhase==='auto' ? ' this week (auto-detected from your events and games)' : '') + ' — ' + SEASON_PHASES[phase].desc +
        '<br>Multipliers: Orange &times;' + SEASON_PHASES[phase].mult.orange + ' · Red &times;' + SEASON_PHASES[phase].mult.red +
        ' · Blue &times;' + SEASON_PHASES[phase].mult.blue + ' · Skill &times;' + SEASON_PHASES[phase].mult.skill + '</div>' +
    '</div>' +

    '<div class="hp-ref-card">' +
      '<h3>Weekly Rest Day</h3>' +
      '<p>Every week keeps one day free of training. Auto picks the day that fits around your games best, usually one wedged between hard sessions. A game or practice always takes priority over a chosen rest day, so you can still play any day: the rest day moves for that week.</p>' +
      '<div class="hp-field" style="margin-bottom:0"><label for="hp-rest-day">Preferred rest day</label>' +
        '<select id="hp-rest-day">' + ['auto'].concat(ORDERED_DAYS).map(k=>
          '<option value="' + k + '"' + ((settings.restDay || 'auto') === k ? ' selected' : '') + '>' + (k === 'auto' ? 'Auto' : k) + '</option>').join('') +
        '</select></div>' +
    '</div>' +

    '<div class="hp-ref-card">' +
      '<h3>Injuries &amp; Limits</h3>' +
      '<p>Hurt something? Mark what hurts rather than the diagnosis. Each area (top-speed sprinting, jumping, running, the main lifts, pulling and grip, throwing, catching) can be Full, Easier or Skip, and single exercises can be skipped by name. The plan works around it from today on.</p>' +
      (limitsActive() ? limitsBannerHtml()
        : '<div class="hp-sub" style="margin-top:0">No limits set: you get the full plan.</div><div class="hp-btn-row"><button class="hp-btn" data-open-limits>Set limits</button></div>') +
    '</div>' +

    '<div class="hp-ref-card">' +
      '<h3>Athletic Base' + (isAdvanced() ? ' <span class="hp-badge pass">advanced unlocked</span>' : ' <span class="hp-badge locked">foundation tier</span>') + '</h3>' +
      '<p>Advanced reactive work — depth-jump contrast complexes, overspeed sprints, live layout D — assumes a strength and landing-mechanics base already exists. Skipping that base is one of the most common avoidable injury paths, so it is gated on both time served and a test battery.</p>' +
      '<div style="font-family:\'JetBrains Mono\'; font-size:12px; color:var(--ink-dim);">Adherent foundation weeks: <b style="color:var(--ink)">' +
        prog.adherentWeeks + ' / ' + FOUNDATION_WEEKS_REQUIRED + '</b>' +
        (prog.weeksLogged > prog.adherentWeeks ? ' (' + (prog.weeksLogged - prog.adherentWeeks) + ' logged week(s) below the 80% floor did not count)' : '') + '</div>' +
      '<div class="hp-bar"><div class="hp-bar-fill" style="width:' + weeksPct + '%; background:' + (prog.timeMet ? 'var(--green)' : 'var(--orange)') + '"></div></div>' +
      '<div style="margin-top:14px;">' + ['relStrength','jump','landing','conditioning'].map(testRow).join('') + '</div>' +
      '<div class="hp-sub">' +
        (gate.test ? 'Last tested ' + formatShort(gate.test.date) + ' · next retest ' + formatShort(gate.retestDue) +
          (gate.retestOverdue ? ' <b style="color:var(--orange)">(overdue)</b>' : '') : 'No test battery logged yet.') +
      '</div>' +
      (isAdvanced() ? '<div class="hp-sub" style="color:var(--green)">Advanced tier unlocked' +
          (settings.tierUnlockedAt ? ' on ' + formatShort(settings.tierUnlockedAt) : '') +
          (settings.tierManualOverride ? ' by manual override' : '') +
          '. The generator now builds dedicated single-quality days and can prescribe advanced exercises.</div>'
        : (gate.failing.length && gate.test
            ? '<div class="hp-sub">Not yet unlocked. The specific gap' + (gate.failing.length>1?'s are':' is') + ': <b style="color:var(--orange)">' +
              gate.failing.map(k=>gate.ev[k].name).join('; ') + '</b>' + (prog.timeMet ? '' : ' — and the 10-week time minimum is not met yet') + '.</div>'
            : '<div class="hp-sub">Not yet unlocked — ' + (
                !gate.test ? 'log a test battery to check the physical standards.'
                : 'all four physical standards are met. The time minimum is what is left: <b style="color:var(--orange)">' +
                  prog.adherentWeeks + ' of ' + FOUNDATION_WEEKS_REQUIRED + '</b> adherent weeks banked.'
              ) + '</div>')) +
      '<div class="hp-btn-row">' +
        '<button class="hp-btn primary" id="hp-open-test">Log test battery</button>' +
        (isAdvanced()
          ? '<button class="hp-btn danger" id="hp-tier-down">Return to Foundation</button>'
          : '<button class="hp-btn danger" id="hp-tier-override">Override: unlock advanced</button>') +
      '</div>' +
      (bestSquatE1RM ? '<div class="hp-sub">Best logged e1RM from your training log: <b style="color:var(--ink)">' + esc(bestSquatE1RM.e1rm) +
        '</b> (' + esc(bestSquatE1RM.w) + ' x ' + esc(bestSquatE1RM.reps) + ' on ' + formatShort(bestSquatE1RM.date) + ') — use it in the test form.</div>' : '') +
      (tests.length > 1 ? '<table class="hp-mini-table"><tr><th>Date</th><th>Rel. str.</th><th>Jump ratio</th><th>300yd</th></tr>' +
        tests.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,6).map(t=>{
          const e = evaluateTest(t);
          return '<tr><td class="mono">' + esc(t.date) + '</td><td class="mono">' + esc(e.relStrength.value||'—') + '</td><td class="mono">' +
            esc(e.jump.value||'—') + '</td><td class="mono">' + esc(e.conditioning.value||'—') + '</td></tr>';
        }).join('') + '</table>' : '') +
    '</div>' +

    '<div class="hp-ref-card">' +
      '<h3>Progressive Overload Log</h3>' +
      '<p>Every Orange exercise has a log button (&#9638;) on its row. Logging the weight, reps and RPE you actually used is what turns the 4-week wave from a displayed target into something verifiable — week 3 should be heavier than week 1 at the same RPE, and if it is not, the wave is not working.</p>' +
      (Object.keys(bestByEx).length
        ? '<table class="hp-mini-table"><tr><th>Lift</th><th>Best e1RM</th><th>From</th><th>When</th></tr>' +
          Object.keys(bestByEx).sort((a,b)=>bestByEx[b].e1rm-bestByEx[a].e1rm).slice(0,10).map(id=>
            '<tr><td>' + esc(exName(id)) + '</td><td class="mono">' + esc(bestByEx[id].e1rm) + '</td><td class="mono">' +
            esc(bestByEx[id].w) + ' x ' + esc(bestByEx[id].reps) + ' @ ' + esc(bestByEx[id].rpe) + '</td><td class="mono">' + esc(bestByEx[id].date) + '</td></tr>').join('') +
          '</table>'
        : '<div class="hp-sub">Nothing logged yet. Open a strength day, tap &#9638; on a lift, and log the set.</div>') +
      '<div class="hp-grid2" style="margin-top:14px;">' +
        '<div class="hp-field"><label>Bodyweight (lb)</label>' + stepperHtml('bodyweight', settings.bodyweight, {step:1, min:60, max:400, def:165, sub:'lb'}) + '</div>' +
        '<div class="hp-field"><label>Height (in)</label>' + stepperHtml('height', settings.height, {step:1, min:48, max:90, def:70, sub:'in'}) + '</div>' +
      '</div>' +
    '</div>' +

    '<div class="hp-ref-card">' +
      '<h3>Adherence &amp; Missed Sessions</h3>' +
      '<p>A prescribed day left entirely unchecked past end-of-day is logged as a missed session. Missed sessions earn half credit toward recovery-week detection and trim the next week down, instead of the generator assuming you absorbed work you did not do. Medium-or-harder games and practices count as played on their own; the recovery work on those days is optional. A casual pickup day still has work that counts. Explicitly marking a day off is always cleaner than ghosting it.</p>' +
      '<div style="font-family:\'JetBrains Mono\'; font-size:12px; color:var(--ink-dim); line-height:1.8;">' +
        '14-day adherence: <b style="color:var(--ink)">' + (adherence14 == null ? 'no data yet' : Math.round(adherence14*100) + '%') + '</b><br>' +
        'Missed sessions (14d): <b style="color:' + (missed14>=2?'var(--red)':'var(--ink)') + '">' + missed14 + '</b><br>' +
        'Tracking since: ' + formatShort(settings.foundationStart) +
      '</div>' +
      (Object.keys(compliance).length
        ? '<table class="hp-mini-table"><tr><th>Date</th><th>Done</th><th>Status</th></tr>' +
          Object.keys(compliance).sort().reverse().slice(0,10).map(d=>
            '<tr><td class="mono">' + esc(d) + '</td><td class="mono">' + esc(compliance[d].d) + '/' + esc(compliance[d].p) + '</td><td class="mono">' +
            esc(compliance[d].status) + '</td></tr>').join('') + '</table>'
        : '') +
    '</div>' +

    '<div class="hp-ref-card">' +
      '<h3>Readiness Inputs (Garmin Forerunner 55)</h3>' +
      '<p>Log these each morning on the <b style="color:var(--ink)">Today</b> tab: Body Battery at wake-up, sleep hours, resting heart rate and yesterday\'s average stress, plus soreness (which no watch can measure). The Forerunner 55 has no Sleep Score, HRV Status or Training Readiness, so the app does not ask for them. Garmin has no accessible personal API — the Connect Developer Program is partner-gated — so these are quick manual entries rather than a sync.</p>' +
      (restingHrBaseline(addDays(todayStr, 1)) != null
        ? '<div class="hp-sub" style="margin-top:0">Your resting-HR baseline (median of the last four weeks): <b style="color:var(--ink)">' + restingHrBaseline(addDays(todayStr, 1)) + ' bpm</b>. A morning ' + RHR_ELEVATED_BPM + '+ bpm above it trims that day to 85%.</div>'
        : '<div class="hp-sub" style="margin-top:0">Log resting HR on ' + RHR_MIN_SAMPLES + '+ mornings and the app learns your baseline, then trims days when it runs ' + RHR_ELEVATED_BPM + '+ bpm high.</div>') +
      (recentReadiness.length
        ? '<table class="hp-mini-table"><tr><th>Date</th><th>Body Batt.</th><th>Sleep h</th><th>RHR</th><th>Stress</th><th>Sore</th></tr>' +
          recentReadiness.map(x=>'<tr><td class="mono">' + esc(x.date) + '</td><td class="mono">' + esc(x.r.bodyBattery ?? '—') + '</td><td class="mono">' +
            esc(x.r.sleep) + '</td><td class="mono">' + esc(x.r.restingHr ?? '—') + '</td><td class="mono">' + esc(x.r.avgStress ?? '—') + '</td><td class="mono">' +
            esc(x.r.soreness) + '</td></tr>').join('') + '</table>'
        : '<div class="hp-sub">No check-ins logged in the last 7 days. Unlogged days train at full prescription — no data is not treated as bad data.</div>') +
      '<div class="hp-grid2" style="margin-top:14px;">' +
        '<div class="hp-field"><label>Avg point length (s) — feeds advanced RSA</label>' + stepperHtml('avgPointLength', settings.avgPointLength, {step:5, min:15, max:180, def:90, sub:'sec'}) + '</div>' +
        '<div class="hp-field"><label>300-yd shuttle target (s)</label>' + stepperHtml('shuttleTarget', Math.min(TEST_TARGETS.shuttleMax, settings.shuttleTarget), {step:1, min:45, max:TEST_TARGETS.shuttleMax, def:68, sub:'sec'}) + '</div>' +
      '</div>' +
    '</div>' +

    '<div class="hp-ref-card">' +
      '<h3>Activity Log &amp; Strava</h3>' +
      '<p>Strava carries per-activity duration, heart rate and calories, which is enough to confirm a prescribed session actually happened and how hard it was. An activity logged on a day you never checked off downgrades that day from <i>missed</i> to <i>logged externally</i>. Strava does <b style="color:var(--ink)">not</b> carry Body Battery, sleep or stress — that data is Garmin-proprietary and never enters Strava\'s data model, which is why the manual entries above are not redundant with this.</p>' +
      '<p><b style="color:var(--ink)">The OAuth constraint:</b> the code-to-token exchange needs a client secret, which cannot live in a client-side file. Paste a short-lived access token for a one-off sync, or deploy the included <code>strava-proxy-worker.js</code> and point the proxy field at it for a durable connection. Sandboxed artifact frames also block outbound requests — sync works when this file is opened directly in a browser.</p>' +
      '<div class="hp-field"><label>Strava access token (expires in ~6h)</label><input type="password" id="hp-strava-token" placeholder="paste token for a one-off sync" value="' + esc(settings.stravaToken) + '"></div>' +
      '<div class="hp-grid2">' +
        '<div class="hp-field"><label>Strava client ID (for proxy flow)</label><input type="text" id="hp-strava-client" value="' + esc(settings.stravaClientId) + '" placeholder="12345"></div>' +
        '<div class="hp-field"><label>Token-exchange proxy base URL</label><input type="text" id="hp-strava-proxy" value="' + esc(settings.stravaProxy) + '" placeholder="https://your-worker.workers.dev"></div>' +
      '</div>' +
      '<div class="hp-btn-row">' +
        '<button class="hp-btn" id="hp-strava-save">Save credentials</button>' +
        '<button class="hp-btn" id="hp-strava-connect">Connect via proxy</button>' +
        '<button class="hp-btn primary" id="hp-strava-sync">Sync activities</button>' +
      '</div>' +
      '<div class="hp-sub" id="hp-strava-status">' + (stravaConnected()
        ? (stravaCanRefresh() ? 'Connected via proxy — the token refreshes automatically' : 'Token present') +
          (settings.stravaLastSync ? ' · last sync ' + formatShort(settings.stravaLastSync) : '') + '.'
        : 'Not connected.') + '</div>' +
      '<div style="border-top:1px solid var(--line); margin-top:16px; padding-top:14px;">' +
        '<label style="font-family:\'JetBrains Mono\'; font-size:11px; color:var(--ink-dim); text-transform:uppercase; letter-spacing:0.05em;">Log an activity by hand</label>' +
        '<div class="hp-grid2" style="margin-top:10px;">' +
          '<div class="hp-field"><label>Date</label><input type="date" id="hp-act-date" value="' + todayStr + '"></div>' +
          '<div class="hp-field"><label>Type</label><input type="text" id="hp-act-type" placeholder="e.g. Ultimate, Lift, Run"></div>' +
        '</div>' +
        '<div class="hp-grid2">' +
          '<div class="hp-field"><label>Duration (min)</label>' + stepperHtml('min', 60, {step:5, min:5, max:300, def:60, sub:'min'}) + '</div>' +
          '<div class="hp-field"><label>Avg HR (optional)</label>' + stepperHtml('hr', null, {step:5, min:60, max:220, def:150, sub:'bpm', nullable:true}) + '</div>' +
        '</div>' +
        '<div class="hp-btn-row"><button class="hp-btn" id="hp-act-add">Add activity</button></div>' +
      '</div>' +
      (recentActivities.length
        ? '<table class="hp-mini-table"><tr><th>Date</th><th>Type</th><th>Min</th><th>HR</th><th>Src</th><th></th></tr>' +
          recentActivities.map(a=>'<tr><td class="mono">' + esc(a.date) + '</td><td>' + esc(a.type) + '</td><td class="mono">' + esc(a.min ?? '—') +
            '</td><td class="mono">' + esc(a.hr ?? '—') + '</td><td class="mono">' + esc(a.source) + '</td>' +
            '<td><button class="hp-event-delete" data-act-del="' + esc(a.id) + '" title="Delete" aria-label="Delete ' + esc(a.type) + ' on ' + esc(a.date) + '">✕</button></td></tr>').join('') + '</table>'
        : '') +
    '</div>' +

    '<div class="hp-ref-card" id="hp-sync-card">' +
      '<h3>Data, Backup &amp; Sync</h3>' +
      '<div id="hp-sync-card-body"></div>' +
    '</div>';
  renderSyncCard();

  // season phase
  $$('#hp-season-seg .hp-seg-btn', el).forEach(btn=>{
    btn.onclick = async ()=>{
      settings.seasonPhase = btn.dataset.phase;
      await saveSettings();
      renderAthlete();
      renderDays();
    };
  });
  $('#hp-rest-day', el).onchange = async (e)=>{
    settings.restDay = e.target.value;
    await saveSettings();
    toast(settings.restDay === 'auto' ? 'Rest day: picked automatically each week.' : 'Rest day: ' + settings.restDay + ', unless a game is on it.', 'success');
    renderDays();
  };
  // settings steppers
  wireSteppers(el, settings, async ()=>{ await saveSettings(); renderDays(); });

  $('#hp-open-test', el).onclick = ()=> renderTestModal();
  const overrideBtn = $('#hp-tier-override', el);
  if(overrideBtn) overrideBtn.onclick = async ()=>{
    if(!confirm('Unlock advanced tier without passing the gate?\n\nThe gate exists because depth-jump contrast work and live layout D assume a strength and landing base. Only do this if you genuinely have years of that base already.')) return;
    settings.tier = 'advanced';
    settings.tierUnlockedAt = todayStr;
    settings.tierManualOverride = true;
    await saveSettings();
    renderAthlete(); renderBank(); renderDays();
  };
  const downBtn = $('#hp-tier-down', el);
  if(downBtn) downBtn.onclick = async ()=>{
    if(!confirm('Return to Foundation tier? Advanced exercises will be removed from generated sessions.')) return;
    settings.tier = 'foundation';
    settings.tierManualOverride = false;
    await saveSettings();
    renderAthlete(); renderBank(); renderDays();
  };

  $('#hp-strava-save', el).onclick = async ()=>{
    const token = $('#hp-strava-token', el).value.trim();
    // A newly pasted token gets a fresh ~6h window; before, a new token pasted
    // over an expired one inherited the old expiry and read as expired at once.
    if(token !== settings.stravaToken){
      settings.stravaToken = token;
      settings.stravaTokenExp = token ? Math.floor(Date.now()/1000) + 6*3600 : 0;
    }
    settings.stravaClientId = $('#hp-strava-client', el).value.trim();
    settings.stravaProxy = $('#hp-strava-proxy', el).value.trim();
    if(settings.stravaProxy && !/^https:\/\//i.test(settings.stravaProxy)){
      toast('The proxy URL should start with https://', 'warn');
    }
    await saveSettings();
    $('#hp-strava-status', el).textContent = 'Saved.';
  };
  $('#hp-strava-connect', el).onclick = ()=>{
    const url = stravaAuthUrl();
    if(!url){ $('#hp-strava-status', el).textContent = 'Set both a client ID and a proxy base URL first (then Save credentials).'; return; }
    if(!confirm('Open Strava authorization in this tab? Your proxy must be deployed and reachable first.')) return;
    location.href = url;
  };
  $('#hp-strava-sync', el).onclick = ()=> stravaSync($('#hp-strava-status', el));

  const actState = { min: 60, hr: null };
  wireSteppers($('#hp-act-add', el).closest('.hp-ref-card'), actState);
  $('#hp-act-add', el).onclick = async ()=>{
    const date = $('#hp-act-date', el).value;
    const type = $('#hp-act-type', el).value.trim().slice(0, 60) || 'Activity';
    if(!isDate(date)){ toast('Pick a date for the activity.', 'warn'); return; }
    activities.push({ id:'mn_'+Date.now(), date, type, min: actState.min, hr: actState.hr, kcal:null, source:'manual', name:'' });
    activities.sort((a,b)=>a.date.localeCompare(b.date));
    await saveActivities();
    renderAthlete(); renderDays();
  };
  $$('[data-act-del]', el).forEach(btn=>{
    btn.onclick = async ()=>{
      activities = activities.filter(a=>a.id !== btn.dataset.actDel);
      await saveActivities();
      renderAthlete(); renderDays();
    };
  });
}

// ---------- render: test battery modal ----------
function renderTestModal(){
  const modal = $('#hp-test-modal');
  const prev = latestTest();
  const state = {
    bw: prev ? prev.bw : settings.bodyweight,
    oneRm: prev ? prev.oneRm : null,
    jump: prev ? prev.jump : null,
    height: prev ? prev.height : settings.height,
    shuttle: prev ? prev.shuttle : null,
    shuttleTarget: settings.shuttleTarget
  };
  const landing = { a:false, b:false, c:false };

  $('#hp-test-body').innerHTML =
    '<div class="hp-field"><label>Squat or trap-bar deadlift — estimated 1RM (lb)</label>' +
      stepperHtml('oneRm', state.oneRm, {step:5, min:0, max:800, def:225, sub:'lb'}) +
      '<div class="hp-readiness-note">Target is at least ' + TEST_TARGETS.relStrength + 'x bodyweight. Epley from a heavy set of 3-5 is fine — no need for a true 1RM attempt.</div></div>' +
    '<div class="hp-field"><label>Bodyweight (lb)</label>' + stepperHtml('bw', state.bw, {step:1, min:60, max:400, def:165, sub:'lb'}) + '</div>' +
    '<div class="hp-field"><label>Standing broad jump (in)</label>' + stepperHtml('jump', state.jump, {step:1, min:20, max:150, def:84, sub:'in'}) +
      '<div class="hp-readiness-note">Target is at least ' + TEST_TARGETS.jumpRatio + 'x your height. Standing start, both feet, stick the landing.</div></div>' +
    '<div class="hp-field"><label>Height (in)</label>' + stepperHtml('height', state.height, {step:1, min:48, max:90, def:70, sub:'in'}) + '</div>' +
    '<div class="hp-field"><label>Landing mechanics self-check — all three required</label>' +
      '<div class="hp-readiness-buttons" style="flex-direction:column; gap:8px;">' +
        '<button class="hp-readiness-btn-option" data-land="a">Quiet landing (no audible thud)</button>' +
        '<button class="hp-readiness-btn-option" data-land="b">No knee valgus (knees track over toes)</button>' +
        '<button class="hp-readiness-btn-option" data-land="c">3-second stable stick, no wobble</button>' +
      '</div>' +
      '<div class="hp-readiness-note">Film it from the front on your phone. Be honest — this is the test that protects your knees.</div></div>' +
    '<div class="hp-field"><label>300-yard shuttle (seconds)</label>' + stepperHtml('shuttle', state.shuttle, {step:0.5, min:40, max:150, digits:1, def:70, sub:'sec'}) + '</div>' +
    '<div class="hp-field"><label>Your shuttle target (seconds)</label>' + stepperHtml('shuttleTarget', state.shuttleTarget, {step:1, min:45, max:TEST_TARGETS.shuttleMax, def:68, sub:'sec'}) + '</div>';

  wireSteppers($('#hp-test-body'), state);
  $$('[data-land]', $('#hp-test-body')).forEach(btn=>{
    btn.onclick = (e)=>{
      e.stopPropagation();
      const k = btn.dataset.land;
      landing[k] = !landing[k];
      btn.classList.toggle('selected', landing[k]);
    };
  });

  $('#hp-test-save').onclick = async ()=>{
    if(state.oneRm == null || state.jump == null){ toast('Log at least the strength and jump numbers.', 'warn'); return; }
    tests.push({
      id: 't_' + Date.now(), date: todayStr,
      bw: state.bw, oneRm: state.oneRm, jump: state.jump, height: state.height,
      landA: landing.a, landB: landing.b, landC: landing.c,
      shuttle: state.shuttle, shuttleTarget: state.shuttleTarget
    });
    await saveTests();
    settings.bodyweight = state.bw;
    settings.height = state.height;
    settings.shuttleTarget = state.shuttleTarget;
    await saveSettings();
    const unlockedNow = await maybeAutoUnlockTier();
    modal.classList.remove('open');
    renderAthlete(); renderBank(); renderDays();
    if(unlockedNow) toast('Advanced tier unlocked — you met the 10-week adherence minimum and passed every test. Contrast complexes, overspeed sprints and game-simulated RSA are now in the rotation.', 'success', 9000);
    else toast('Test battery saved.', 'success');
  };
  $('#hp-test-cancel').onclick = ()=> modal.classList.remove('open');
  modal.onclick = (e)=>{ if(e.target === modal) modal.classList.remove('open'); };
  modal.classList.add('open');
}

// ---------- render: exercise bank ----------
let activeFilters = new Set(Object.keys(COLORS));
let searchTerm = '';
// Exercises whose how-to is expanded; kept across re-renders so typing in the
// search box does not collapse what you are reading.
const openHowIds = new Set();

function renderFilterRow(){
  const el = $('#hp-filter-row');
  el.innerHTML = '';
  COLOR_ORDER.forEach(c=>{
    const chip = document.createElement('div');
    const on = activeFilters.has(c);
    chip.className = 'hp-filter-chip' + (on ? ' on' : '');
    chip.style.background = on ? COLORS[c].hex : '';
    chip.style.borderColor = on ? COLORS[c].hex : '';
    chip.textContent = COLORS[c].label;
    chip.onclick = ()=>{
      if(activeFilters.has(c)) activeFilters.delete(c); else activeFilters.add(c);
      renderFilterRow(); renderBank();
    };
    el.appendChild(chip);
  });
}

// The bank shows advanced work even while it is locked, marked as such — the
// point of a tier system is that you can see what you are working toward.
function renderBank(){
  const el = $('#hp-bank-content');
  el.innerHTML = '';
  const adv = isAdvanced();
  COLOR_ORDER.forEach(c=>{
    if(!activeFilters.has(c)) return;
    const categories = EXERCISES[c].map(cat=>Object.assign({}, cat, {
      list: cat.list.filter(ex => !searchTerm || ex.name.toLowerCase().includes(searchTerm) || ex.ben.toLowerCase().includes(searchTerm))
    })).filter(cat=>cat.list.length);
    if(!categories.length) return;
    const group = document.createElement('div');
    group.className = 'hp-bank-group';
    group.innerHTML =
      '<div class="hp-bank-title"><span class="hp-bank-dot" style="background:' + COLORS[c].hex + '"></span>' +
        COLORS[c].label + ' — ' + COLORS[c].desc + '</div>' +
      categories.map(cat=>{
        const catLocked = cat.tier === 'advanced' && !adv;
        return '<div class="hp-bank-cat">' +
          '<div class="hp-bank-cat-title">' + esc(cat.label) +
            (cat.tier === 'advanced' ? ' <span class="hp-adv-badge">' + (adv ? 'ADVANCED' : '🔒 ADVANCED — LOCKED') + '</span>' : '') +
          '</div>' +
          '<table class="hp-bank-table">' +
            cat.list.map(ex=>{
              const locked = catLocked || (ex.tier === 'advanced' && !adv);
              const open = openHowIds.has(ex.id);
              return '<tr class="hp-bank-ex' + (locked?' locked':'') + (open?' open':'') + '" data-how-id="' + ex.id + '"><td>' +
                '<button type="button" class="hp-how-toggle" aria-expanded="' + open + '" aria-controls="hp-how-' + ex.id + '">' +
                  '<span class="hp-how-caret" aria-hidden="true">›</span><span>' + esc(ex.name) +
                  (ex.tier === 'advanced' && !cat.tier ? ' <span class="hp-adv-badge">' + (adv?'ADV':'🔒') + '</span>' : '') +
                  (exerciseBlocked(ex) ? '<span class="hp-lim-badge skip">SKIPPED</span>' : easedAreas(ex).length && cat.key !== 'warm_up' ? '<span class="hp-lim-badge easy">LIGHTER</span>' : '') +
                '</span></button>' +
                '</td><td class="vol">' + esc(volFor(ex)) + '</td><td class="ben">' + esc(ex.ben) + '</td></tr>' +
                '<tr class="hp-how-row" id="hp-how-' + ex.id + '"' + (open ? '' : ' hidden') + '><td colspan="3">' + howHtml(ex, true) +
                  (limits().skipEx.indexOf(ex.id) >= 0 ? '<button type="button" class="hp-preset-btn" data-bank-skip="' + ex.id + '">Skipped: bring it back</button>'
                    : exerciseBlocked(ex) ? '<div class="hp-swap-hint">Left out while your injury limits are on.</div>'
                    : '<button type="button" class="hp-preset-btn" data-bank-skip="' + ex.id + '">This hurts: skip it from now on</button>') +
                '</td></tr>';
            }).join('') +
          '</table>' +
        '</div>';
      }).join('');
    el.appendChild(group);
  });
  // Tap anywhere on an exercise row to show or hide how to do it.
  $$('.hp-bank-ex', el).forEach(tr=>{
    tr.onclick = ()=>{
      const id = tr.dataset.howId;
      const open = !openHowIds.has(id);
      if(open) openHowIds.add(id); else openHowIds.delete(id);
      tr.classList.toggle('open', open);
      tr.querySelector('.hp-how-toggle').setAttribute('aria-expanded', String(open));
      const howRow = el.querySelector('#hp-how-' + id);
      if(howRow) howRow.hidden = !open;
    };
  });
  $$('[data-bank-skip]', el).forEach(b=>{
    b.onclick = async (ev)=>{
      ev.stopPropagation();
      const id = b.dataset.bankSkip, L = limits();
      if(L.skipEx.indexOf(id) < 0){ await skipExerciseNamed(id); return; }
      await saveLimits(Object.assign({}, L, { skipEx: L.skipEx.filter(x=>x !== id) }));
      const ex = findExercise(id);
      toast((ex ? ex.name : 'That exercise') + ' is back in your plans.', 'success');
    };
  });
  if(!el.children.length){
    el.innerHTML = '<div style="color:var(--ink-dim); font-size:13px; padding:20px 0; text-align:center;">No exercises match.</div>';
  }
}

// ---------- render: month calendar ----------
async function renderCalendar(){
  const monthDate = parseISODate(calMonthAnchor);
  const year = monthDate.getFullYear(), month = monthDate.getMonth();
  $('#hp-cal-nav-label').textContent = monthDate.toLocaleDateString(undefined,{month:'long', year:'numeric'});

  const firstOfMonth = new Date(year, month, 1);
  const startOffset = (firstOfMonth.getDay()+6)%7;
  const daysInMonth = new Date(year, month+1, 0).getDate();
  const gridDates = [];
  for(let i=0;i<startOffset;i++) gridDates.push(null);
  for(let d=1; d<=daysInMonth; d++) gridDates.push(toISODate(new Date(year, month, d)));

  for(const dateStr of gridDates){ if(dateStr) await loadDateStatus(dateStr); }

  const dowLabels = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const gridEl = $('#hp-cal-grid');
  gridEl.innerHTML = dowLabels.map(l=>'<div class="hp-cal-dow">'+l+'</div>').join('')
    + gridDates.map(dateStr=>{
      if(!dateStr) return '<div class="hp-cal-cell empty"></div>';
      const status = getEffectiveStatus(dateStr);
      const isToday = dateStr === todayStr;
      const isSelected = dateStr === calSelectedDate;
      const dotHex = status.isOff ? null : (status.chipHex || null);
      const comp = compliance[dateStr];
      const label = parseISODate(dateStr).toLocaleDateString(undefined,{weekday:'long', month:'long', day:'numeric'}) +
        (status.isOff ? ', day off' : status.chipLabel ? ', ' + status.chipLabel : '');
      return '<div class="hp-cal-cell' + (isToday?' today':'') + (isSelected?' selected':'') + (status.isOff?' off':'') + '" data-date="' + dateStr + '"' +
        ' role="button" tabindex="0" aria-label="' + esc(label) + '"' + (isSelected ? ' aria-pressed="true"' : '') + '>' +
        parseISODate(dateStr).getDate() +
        (dotHex ? '<div class="hp-cal-dot" style="background:' + dotHex + '"></div>'
                : (status.isOff ? '<div class="hp-cal-dot" style="background:var(--ink-dim)"></div>' : '')) +
        (comp && comp.status === 'missed' ? '<div class="hp-cal-event-bar" style="background:var(--red)"></div>' : '') +
        (comp && (comp.status === 'complete' || comp.status === 'played') ? '<div class="hp-cal-event-bar" style="background:var(--green)"></div>' : '') +
        '</div>';
    }).join('');

  $$('.hp-cal-cell:not(.empty)', gridEl).forEach(cell=>{
    cell.onclick = ()=>{ calSelectedDate = cell.dataset.date; renderCalendar(); };
    cell.onkeydown = (e)=>{ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); cell.click(); } };
  });

  const editorEl = $('#hp-cal-day-editor');
  if(!calSelectedDate){
    editorEl.innerHTML = '';
  } else {
    const status = getEffectiveStatus(calSelectedDate);
    const isEvent = status.source !== 'manual';
    const comp = compliance[calSelectedDate];
    const btns = GAME_LEVELS.map(gl=>{
      const on = !isEvent && !status.isOff && status.level === gl.level;
      return '<button class="hp-level-btn' + (on?' on':'') + '" style="' + (on?('background:'+gl.hex+';border-color:'+gl.hex+';'):'') +
        '" data-level="' + gl.level + '" ' + (isEvent?'disabled':'') + '>' + gl.abbr + '</button>';
    }).join('') +
      (isEvent ? '' : '<button class="hp-level-btn' + (status.isOff ? ' on' : '') + '" data-off="1" aria-pressed="' + (status.isOff ? 'true' : 'false') + '"' +
        (status.isOff ? ' style="background:var(--ink-dim);border-color:var(--ink-dim);"' : '') + '>Day off</button>');
    editorEl.innerHTML =
      '<div class="hp-cal-day-editor">' +
        '<div class="hp-cal-day-editor-title">' + parseISODate(calSelectedDate).toLocaleDateString(undefined,{weekday:'long', month:'long', day:'numeric'}) + '</div>' +
        '<div class="hp-level-btns">' + btns + '</div>' +
        (isEvent ? '<div class="hp-cal-day-editor-note">' + esc(status.note) + ' Edit or delete the event below to change this.</div>' : '') +
        (comp ? '<div class="hp-cal-day-editor-note">Logged: ' + comp.d + ' of ' + comp.p + ' prescribed — ' + comp.status + '.</div>' : '') +
        '<button class="hp-link-btn" id="hp-cal-open-day">Open this day ›</button>' +
      '</div>';
    $('#hp-cal-open-day', editorEl).onclick = ()=>{ dayViewDate = calSelectedDate; showPanel('day'); };
    if(!isEvent){
      $$('.hp-level-btn', editorEl).forEach(btn=>{
        btn.onclick = async ()=>{
          if(btn.dataset.off) await toggleDayOff(calSelectedDate);
          else await saveDateStatus(calSelectedDate, {level: parseInt(btn.dataset.level,10), off:false});
          renderCalendar();
        };
      });
    }
  }
}
$('#hp-cal-prev').onclick = ()=>{ const d=parseISODate(calMonthAnchor); d.setMonth(d.getMonth()-1); calMonthAnchor = toISODate(d); renderCalendar(); };
$('#hp-cal-next').onclick = ()=>{ const d=parseISODate(calMonthAnchor); d.setMonth(d.getMonth()+1); calMonthAnchor = toISODate(d); renderCalendar(); };

// ---------- render: events manager ----------
function renderEvents(){
  const listEl = $('#hp-events-list');
  if(!events.length){
    listEl.innerHTML = '<div style="color:var(--ink-dim); font-size:13px; padding:8px 0;">No tryouts or tournaments scheduled yet.</div>';
  } else {
    const sorted = events.slice().sort((a,b)=> a.start.localeCompare(b.start));
    listEl.innerHTML = sorted.map(ev=>{
      const taperStart = ev.prepDays ? addDays(ev.start, -ev.prepDays) : ev.start;
      const recEnd = ev.recoveryDays ? addDays(ev.end, ev.recoveryDays) : ev.end;
      return '<div class="hp-event-card">' +
        '<div class="hp-event-type-tag">' + esc(ev.type) + '</div>' +
        '<div class="hp-event-info">' +
          '<div class="hp-event-name">' + esc(ev.name) + '</div>' +
          '<div class="hp-event-dates">' + formatShort(ev.start) + (ev.start!==ev.end ? ' – '+formatShort(ev.end) : '') +
            ((ev.prepDays||ev.recoveryDays) ? ' · window ' + formatShort(taperStart) + ' – ' + formatShort(recEnd) : '') +
            (ev.pointLength ? ' · avg point ' + ev.pointLength + 's' : '') + '</div>' +
        '</div>' +
        '<button class="hp-event-delete" data-id="' + esc(ev.id) + '" title="Delete event" aria-label="Delete ' + esc(ev.name) + '">✕</button>' +
      '</div>';
    }).join('');
    $$('.hp-event-delete', listEl).forEach(btn=>{
      btn.onclick = async ()=>{
        // One tap used to delete a tournament and its taper/recovery windows.
        const ev = events.find(e=>e.id === btn.dataset.id);
        const ok = await choose('Delete ' + (ev ? ev.name : 'this event') + '?',
          'Its taper and recovery days go back to your normal schedule. This cannot be undone.',
          [{label:'Delete', value:true, cls:'cancel'}, {label:'Keep it', value:false, cls:'save'}]);
        if(!ok) return;
        events = events.filter(e=>e.id !== btn.dataset.id);
        await saveEvents();
        renderEvents(); renderCalendar(); renderDays(); renderAthlete();
      };
    });
  }
  renderEventForm();
}

function renderEventForm(){
  const el = $('#hp-event-form');
  el.innerHTML =
    '<div class="hp-event-form-row"><label>Event Name</label>' +
      '<input type="text" id="hp-ev-name" placeholder="e.g. Fall Tryouts"></div>' +
    '<div class="hp-event-form-grid">' +
      '<div class="hp-event-form-row"><label>Type</label><select id="hp-ev-type">' +
        '<option>Tryout</option><option>Tournament</option><option>Camp</option><option>Other</option></select></div>' +
      '<div class="hp-event-form-row"><label>Avg point length (s, optional)</label>' +
        '<input type="number" id="hp-ev-point" min="15" max="180" placeholder="e.g. 45"></div>' +
      '<div class="hp-event-form-row"><label>Start Date</label><input type="date" id="hp-ev-start"></div>' +
      '<div class="hp-event-form-row"><label>End Date</label><input type="date" id="hp-ev-end"></div>' +
      '<div class="hp-event-form-row"><label>Taper Days Before</label><input type="number" id="hp-ev-prep" min="0" max="14" value="3"></div>' +
      '<div class="hp-event-form-row"><label>Recovery Days After</label><input type="number" id="hp-ev-recovery" min="0" max="14" value="2"></div>' +
    '</div>' +
    '<button class="hp-event-add-btn" id="hp-ev-add">+ Add Event</button>';
  $('#hp-ev-add').onclick = async ()=>{
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const name = $('#hp-ev-name').value.trim().slice(0, 80);
    const type = $('#hp-ev-type').value;
    const start = $('#hp-ev-start').value;
    const end = $('#hp-ev-end').value || start;
    const prepDays = clamp(parseInt($('#hp-ev-prep').value,10) || 0, 0, 14);
    const recoveryDays = clamp(parseInt($('#hp-ev-recovery').value,10) || 0, 0, 14);
    const rawPoint = parseInt($('#hp-ev-point').value,10);
    const pointLength = rawPoint ? clamp(rawPoint, 15, 180) : null;
    if(!name || !isDate(start)){ toast('Enter at least a name and a start date.', 'warn'); return; }
    if(!isDate(end) || end < start){ toast('The end date must be on or after the start date.', 'warn'); return; }
    if(daysBetween(start, end) > 21){ toast('That event is longer than three weeks — check the dates.', 'warn'); return; }
    if(rawPoint && rawPoint !== pointLength) toast('Point length adjusted to ' + pointLength + 's (allowed range 15–180s).', 'warn');
    const clash = events.find(ev => ev.start <= end && ev.end >= start);
    if(clash) toast('Heads up: this overlaps ' + clash.name + '.', 'warn');
    events.push({ id: 'ev_' + Date.now(), name, type, start, end, prepDays, recoveryDays, pointLength });
    await saveEvents();
    // A logged point length from a real event is what the advanced
    // game-simulated RSA work is built from, rather than a generic interval.
    if(pointLength){ settings.avgPointLength = pointLength; await saveSettings(); }
    toast('Added ' + name + '.', 'success');
    renderEvents(); renderCalendar(); renderDays(); renderAthlete();
  };
}

// ---------- render: substitute modal ----------
function renderSubstituteModal(dayInfo){
  const modal = $('#hp-substitute-modal');
  const dateStr = openSubstituteDate;
  if(!dateStr) return;

  const primary = ['orange','red','blue','skill'].find(c=>dayInfo.counts[c]>0);
  const currentSubst = daySubstitutions[dateStr];
  const closeModal = ()=>{ modal.classList.remove('open'); openSubstituteDate = null; };
  $('#hp-substitute-cancel').onclick = (e)=>{ e.stopPropagation(); closeModal(); };
  $('#hp-substitute-clear').onclick = async (e)=>{
    e.stopPropagation();
    await setDaySubstitution(dateStr, null);
    closeModal();
    await rerenderActive();
  };
  $('#hp-substitute-clear').style.display = currentSubst ? '' : 'none';
  modal.onclick = (e)=>{ if(e.target === modal) closeModal(); };
  // Game, practice and tournament days, and days with no training, have
  // nothing to swap. Before, the modal fell back to "Blue (3 units)" and
  // offered a full lift, which put six strength exercises on a High game day.
  if(!primary || (dayInfo.cls === 'blocked' && !currentSubst)){
    $('#hp-substitute-current').innerHTML = dayInfo.cls === 'blocked'
      ? '<b>This is a game, practice or tournament day.</b> The session is the training, so there is nothing to swap. Use ✕ if you are not playing.'
      : '<b>No training is planned on this day,</b> so there is nothing to swap.';
    $('#hp-substitute-options').innerHTML = '';
    $('#hp-substitute-confirm').style.display = 'none';
    modal.classList.add('open');
    return;
  }
  $('#hp-substitute-confirm').style.display = '';
  const units = dayInfo.counts[primary];
  $('#hp-substitute-current').innerHTML = '<b>Current:</b> ' + COLORS[primary].label + ' (' + units + ' unit' + (units>1?'s':'') +
    '), Green ' + (dayInfo.counts.green || 0) + '<br>Swapping replaces this day\'s primary block. The removed color is re-placed elsewhere in the week if a safe day exists.';

  const options = [];
  if(primary === 'orange'){
    options.push({color:'skill', label:'Skill (Disc Work)', desc:'Throwing and footwork — needs no gym'});
    options.push({color:'green', label:'Green (Recovery)', desc:'Mobility, prehab, light stretching'});
    options.push({color:'blue', label:'Blue (Conditioning)', desc:'No equipment needed'});
  } else if(primary === 'red'){
    options.push({color:'skill', label:'Skill (Disc Work)', desc:'Keeps quality work in without CNS cost'});
    options.push({color:'blue', label:'Blue (Conditioning)', desc:'Build aerobic base instead'});
    options.push({color:'green', label:'Green (Recovery)', desc:'Mobility, prehab, rest'});
  } else if(primary === 'blue'){
    options.push({color:'skill', label:'Skill (Disc Work)', desc:'Throwing and cutting technique'});
    options.push({color:'green', label:'Green (Recovery)', desc:'Active recovery, low intensity'});
    if(dayInfo.counts.orange===0) options.push({color:'orange', label:'Orange (Strength)', desc:'If you have gym access'});
  } else if(primary === 'skill'){
    options.push({color:'green', label:'Green (Recovery)', desc:'No field or partner available'});
    options.push({color:'blue', label:'Blue (Conditioning)', desc:'Solo conditioning instead'});
  }

  let selectedSubstitute = null;
  $('#hp-substitute-options').innerHTML = options.map(opt=>
    '<div class="hp-substitute-option" data-color="' + opt.color + '">' +
      '<div class="hp-substitute-option-label">' + opt.label + '</div>' +
      '<div class="hp-substitute-option-desc">' + opt.desc + '</div>' +
    '</div>').join('');

  $$('.hp-substitute-option', modal).forEach(opt=>{
    opt.onclick = (e)=>{
      e.stopPropagation();
      selectedSubstitute = opt.dataset.color;
      $$('.hp-substitute-option', modal).forEach(o=>o.classList.remove('selected'));
      opt.classList.add('selected');
    };
  });

  if(currentSubst){
    selectedSubstitute = currentSubst.substituteColor;
    const optEl = modal.querySelector('[data-color="' + selectedSubstitute + '"]');
    if(optEl) optEl.classList.add('selected');
  }

  $('#hp-substitute-confirm').onclick = async (e)=>{
    e.stopPropagation();
    if(!selectedSubstitute){ toast('Pick a substitute first.', 'warn'); return; }
    await setDaySubstitution(dateStr, {
      originalColor: primary, originalUnits: units,
      substituteColor: selectedSubstitute, substituteUnits: units
    });
    closeModal();
    await rerenderActive();
  };
  modal.classList.add('open');
}

// ---------- readiness form (shared by the Today tab and the week-view modal) ----------
// Copies every stored field, so editing an older check-in keeps values the
// form no longer asks for.
function readinessState(stored){
  const s = Object.assign({}, DEFAULT_READINESS, stored || {});
  delete s.logged;
  s.note = s.note || '';
  return s;
}
function readinessFormHtml(state){
  const field = (label, inner, note) => '<div class="hp-readiness-field"><label class="hp-readiness-label">' + label + '</label>' +
    inner + (note ? '<div class="hp-readiness-note">' + note + '</div>' : '') + '</div>';
  const slider = (key, min, max, step, left, right) =>
    '<input type="range" class="hp-readiness-slider" data-rf="' + key + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + state[key] + '">' +
    '<div style="display:flex; justify-content:space-between; align-items:center; margin-top:8px;">' +
      '<div class="hp-readiness-value">' + left + '</div>' +
      '<div style="font-size:11px; color:var(--ink-dim); font-family:\'JetBrains Mono\';">' + right + '</div></div>';
  const moreOpen = state.recoveryHours != null || state.calories != null;
  return field('How do you feel?', '<div class="hp-readiness-buttons">' +
      ['ready','okay','off'].map(f=>'<button type="button" class="hp-readiness-btn-option' + (state.feel===f?' selected':'') +
        '" data-feel="' + f + '">' + (f==='ready'?'Ready to go':f==='okay'?'Okay':'Off today') + '</button>').join('') + '</div>') +
    field('Body Battery when you woke up (5–100)',
      stepperHtml('bodyBattery', state.bodyBattery, {step:1, min:5, max:100, def:70, sub:'<span data-rf-zone="bodyBattery"></span>', nullable:true}),
      'Forerunner 55: Body Battery widget, or the morning high in Garmin Connect. Use the wake-up number, not the current one — it drops all day. When logged it is the primary readiness signal.') +
    field('Sleep last night (hours on your watch)', slider('sleep', 0, 12, 0.25, '<span data-rf-val="sleep">' + state.sleep + '</span> hours', 'Garmin Connect → Sleep')) +
    '<div class="hp-grid2">' +
      field('Resting heart rate', stepperHtml('restingHr', state.restingHr, {step:1, min:30, max:120, def:55, sub:'bpm', nullable:true}),
        'Heart rate widget (RHR). After a week of logging, a reading ' + RHR_ELEVATED_BPM + '+ bpm above your usual trims the day.') +
      field('Yesterday\'s average stress', stepperHtml('avgStress', state.avgStress, {step:1, min:0, max:100, def:30, sub:'<span data-rf-zone="avgStress"></span>', nullable:true}),
        'Garmin Connect → Stress. For your own trends; Body Battery already accounts for it.') +
    '</div>' +
    field('Soreness (1 = fresh, 10 = severe)', slider('soreness', 1, 10, 1, 'Soreness <span data-rf-val="soreness">' + state.soreness + '</span>/10', 'your call — the watch can\'t tell')) +
    '<details class="hp-details"' + (moreOpen ? ' open' : '') + '><summary>More from your watch (optional)</summary>' +
      '<div class="hp-grid2">' +
        field('Recovery time left', stepperHtml('recoveryHours', state.recoveryHours, {step:1, min:0, max:96, def:12, sub:'hours', nullable:true}),
          'Shown after a run. 24h+ adds a note to keep hard sets easy.') +
        field('Calories burned', stepperHtml('calories', state.calories, {step:50, min:0, max:8000, def:2500, sub:'kcal', nullable:true})) +
      '</div>' +
    '</details>' +
    field('Notes', '<textarea class="hp-textarea" data-rf="note" maxlength="1000" placeholder="Energy, niggles, what went well…">' + esc(state.note) + '</textarea>') +
    '<div class="hp-scale-preview" data-rf="preview"></div>';
}
function wireReadinessForm(ctx, state, onChange, dateStr){
  const preview = ()=>{
    const band = getReadinessScale(Object.assign({}, state, {logged:true}), dateStr);
    const p = $('[data-rf="preview"]', ctx);
    if(p) p.innerHTML = '<b style="color:' + band.color + '">' + band.label + ' (' + Math.round(band.scale*100) + '%): ' +
      readinessEffectText(band.scale) + '</b><br><span style="color:var(--ink-dim)">' + esc(band.note) + '</span>';
    const has = v => v != null && v !== '';
    const bbZ = $('[data-rf-zone="bodyBattery"]', ctx);
    if(bbZ) bbZ.textContent = has(state.bodyBattery) ? bodyBatteryZone(Number(state.bodyBattery)) : '5-100';
    const stZ = $('[data-rf-zone="avgStress"]', ctx);
    if(stZ) stZ.textContent = has(state.avgStress) ? stressZone(Number(state.avgStress)) : '0-100';
  };
  const changed = ()=>{ preview(); if(onChange) onChange(); };
  wireSteppers(ctx, state, changed);
  ['sleep','soreness'].forEach(k=>{
    const inp = $('input[data-rf="' + k + '"]', ctx);
    inp.oninput = (e)=>{
      state[k] = Number(e.target.value);
      $('[data-rf-val="' + k + '"]', ctx).textContent = e.target.value;
      changed();
    };
  });
  $$('[data-feel]', ctx).forEach(btn=>{
    btn.onclick = (e)=>{
      e.stopPropagation();
      state.feel = btn.dataset.feel;
      $$('[data-feel]', ctx).forEach(b=>b.classList.remove('selected'));
      btn.classList.add('selected');
      changed();
    };
  });
  const note = $('[data-rf="note"]', ctx);
  if(note){
    note.oninput = (e)=>{ state.note = e.target.value.slice(0, 1000); if(onChange) onChange(); };
    // Keep the text box above the on-screen keyboard.
    note.addEventListener('focus', ()=>{ setTimeout(()=>{ try { note.scrollIntoView({block:'center', behavior:'smooth'}); } catch(e){} }, 150); });
  }
  preview();
}

// ---------- render: readiness modal (week view) ----------
function renderReadinessModal(){
  const modal = $('#hp-readiness-modal');
  const dateStr = openReadinessDate;
  if(!dateStr) return;
  const state = readinessState(readinessCache[dateStr]);
  const body = $('#hp-readiness-body');
  $('#hp-readiness-date').textContent = parseISODate(dateStr).toLocaleDateString(undefined,{weekday:'long', month:'long', day:'numeric'});
  body.innerHTML = readinessFormHtml(state) +
    '<div class="hp-readiness-note" style="margin:8px 0 12px;">Leaving this un-logged trains at 100% — no data is not treated as bad data.</div>';
  wireReadinessForm(body, state, null, dateStr);

  const close = ()=>{ modal.classList.remove('open'); openReadinessDate = null; };
  $('#hp-readiness-save').onclick = async (e)=>{
    e.stopPropagation();
    await saveReadiness(dateStr, state);
    close();
    toast('Check-in saved.', 'success');
    await rerenderActive();
  };
  $('#hp-readiness-clear').onclick = async (e)=>{
    e.stopPropagation();
    await clearReadiness(dateStr);
    close();
    await rerenderActive();
  };
  $('#hp-readiness-cancel').onclick = (e)=>{ e.stopPropagation(); close(); };
  modal.onclick = (e)=>{ if(e.target === modal) close(); };
  modal.classList.add('open');
}

// ---------- injuries & limits: saving and the editor ----------
function limitsBannerHtml(){
  if(!limitsActive()) return '';
  const L = limits();
  const parts = LIMIT_AREAS.filter(a=>L.areas[a.key]).map(a=> a.label + ': ' + (L.areas[a.key] === 'skip' ? 'skip' : 'easier'));
  if(L.skipEx.length) parts.push(L.skipEx.length + ' exercise' + (L.skipEx.length === 1 ? '' : 's') + ' skipped');
  return '<div class="hp-limits-banner"><div><b>Working around ' + (L.note ? esc(L.note) : 'an injury') + '</b>' +
    (L.since ? ' <span style="color:var(--ink-dim)">since ' + formatShort(L.since) + '</span>' : '') + '<br>' + esc(parts.join(' · ')) + '</div>' +
    '<button type="button" class="hp-btn" data-open-limits>Edit</button></div>';
}
// Started and locked days from today on take new limits into their stored
// plan too (skipped exercises swapped within their category, or dropped), so
// once such a day is over it keeps what you could actually do.
async function refreezeLiveDays(){
  const mondays = Object.keys(planCache).filter(ds=> ds >= todayStr && planCache[ds]).map(mondayOf)
    .filter((m, i, arr)=> arr.indexOf(m) === i).sort();
  for(const m of mondays){
    const data = await loadWeekData(m);
    for(const d of data.week.days){
      const plan = planCache[d.dateStr];
      if(!plan || d.dateStr < todayStr) continue;
      planCache[d.dateStr] = null;   // freezeDay only writes a day that is not already frozen
      await freezeDay(d, data.rowsByDate[d.dateStr] || [], plan.why);
    }
  }
}
async function saveLimits(next){
  const wasActive = limitsActive();
  const clean = normalizeLimits(next);
  if(!hasAnyLimit(clean)){ delete clean.since; clean.note = ''; }
  else if(!wasActive || !clean.since) clean.since = todayStr;
  settings.limits = clean;
  await saveSettings();
  await refreezeLiveDays();
  renderBank();
  await rerenderActive();
}
async function skipExerciseNamed(id){
  const ex = findExercise(id), L = limits();
  if(!ex || L.skipEx.indexOf(id) >= 0) return;
  await saveLimits(Object.assign({}, L, { skipEx: L.skipEx.concat([id]) }));
  toast(ex.name + ' is skipped from now on. Tap here to undo.', 'success', 8000, async ()=>{
    const cur = limits();
    await saveLimits(Object.assign({}, cur, { skipEx: cur.skipEx.filter(x=>x !== id) }));
  });
}
// What the draft limits leave out or lighten, from the bank at your tier.
const PILLAR_NAMES = { orange:'lifting', red:'speed work', blue:'conditioning', skill:'skill work' };
function limitsEffectHtml(L){
  const skipped = [], lighter = [];
  let lighterLift = false;
  COLOR_ORDER.forEach(c=> catsFor(c).forEach(cat=> cat.list.forEach(ex=>{
    if(exerciseBlocked(ex, L)) skipped.push(ex.name);
    else if(cat.key !== 'warm_up' && easedAreas(ex, L).length){ lighter.push(ex.name); if(c === 'orange') lighterLift = true; }
  })));
  if(!skipped.length && !lighter.length) return 'Nothing is limited: you get the full plan.';
  const gone = TRAINABLE.filter(c=> catsFor(c).every(cat=> cat.list.every(ex=>exerciseBlocked(ex, L))));
  return (gone.length ? '<div class="gone"><b class="gone">No ' + gone.map(c=>PILLAR_NAMES[c]).join(' or ') + '</b> is planned while this is set.</div>' : '') +
    (skipped.length ? '<div><b>Left out (' + skipped.length + '):</b> ' + esc(skipped.join(', ')) + '</div>' : '') +
    (lighter.length ? '<div style="margin-top:6px"><b>Lighter (' + lighter.length + '):</b> ' + esc(lighter.join(', ')) + ' — about a third fewer sets or minutes' +
      (lighterLift ? ', lifts capped at RPE 7' : '') + '.</div>' : '');
}
let limitsDraft = null;
function openLimitsEditor(){
  limitsDraft = JSON.parse(JSON.stringify(limits()));
  renderLimitsEditor();
  $('#hp-limits-modal').classList.add('open');
}
function renderLimitsEditor(){
  const L = limitsDraft;
  const body = $('#hp-limits-body');
  let group = '';
  const rows = LIMIT_AREAS.map(a=>{
    const lv = L.areas[a.key] || 'full';
    const head = a.group !== group ? '<div class="hp-lim-group">' + esc(a.group) + '</div>' : '';
    group = a.group;
    return head + '<div class="hp-lim-row"><div class="hp-lim-label">' + esc(a.label) + '<small>' + esc(a.hint) + '</small></div>' +
      '<div class="hp-lim-seg" role="radiogroup" aria-label="' + esc(a.label) + '">' +
      LIMIT_LEVELS.map(l=>'<button type="button" role="radio" class="hp-lim-btn ' + l.key + (lv === l.key ? ' on' : '') +
        '" aria-checked="' + (lv === l.key) + '" data-area="' + a.key + '" data-lv="' + l.key + '">' + l.label + '</button>').join('') +
      '</div></div>';
  }).join('');
  const skipped = L.skipEx.map(findExercise).filter(Boolean);
  body.innerHTML =
    '<p class="hp-lim-intro">Mark what hurts. <b>Easier</b> drops the exercises that load it hardest and trims sets and minutes on the rest. <b>Skip</b> takes out everything that uses it. The plan changes from today; finished days keep what they had.</p>' +
    '<div class="hp-field"><label for="hp-lim-note">What\'s hurt? (optional)</label>' +
      '<input type="text" id="hp-lim-note" maxlength="80" placeholder="e.g. left heel, right hamstring" value="' + esc(L.note) + '"></div>' +
    rows +
    '<div class="hp-lim-group">Single exercises you skipped</div>' +
    (skipped.length
      ? '<div class="hp-lim-chips">' + skipped.map(ex=>'<span class="hp-lim-chip">' + esc(ex.name) +
          '<button type="button" data-unskip="' + ex.id + '" aria-label="Bring back ' + esc(ex.name) + '">✕</button></span>').join('') + '</div>'
      : '<p class="hp-lim-intro" style="margin:4px 0 0">None. To skip one, tap it in a workout and choose <i>This hurts</i>.</p>') +
    '<div class="hp-lim-effect" id="hp-lim-effect">' + limitsEffectHtml(L) + '</div>' +
    '<p class="hp-lim-intro" style="margin:14px 0 4px">Pain that lasts more than a week or two, keeps getting worse, or changes how you move is worth showing a physio or doctor.</p>';
  $$('[data-area]', body).forEach(b=>{
    b.onclick = ()=>{
      const a = b.dataset.area, lv = b.dataset.lv;
      if(lv === 'full') delete limitsDraft.areas[a]; else limitsDraft.areas[a] = lv;
      $$('[data-area="' + a + '"]', body).forEach(x=>{
        const on = x.dataset.lv === lv;
        x.classList.toggle('on', on);
        x.setAttribute('aria-checked', on ? 'true' : 'false');
      });
      $('#hp-lim-effect', body).innerHTML = limitsEffectHtml(limitsDraft);
    };
  });
  $$('[data-unskip]', body).forEach(b=>{
    b.onclick = ()=>{ limitsDraft.skipEx = limitsDraft.skipEx.filter(id=>id !== b.dataset.unskip); renderLimitsEditor(); };
  });
  $('#hp-lim-note', body).oninput = (e)=>{ limitsDraft.note = e.target.value.slice(0, 80); };
}
$('#hp-limits-save').onclick = async ()=>{
  $('#hp-limits-modal').classList.remove('open');
  const had = limitsActive();
  await saveLimits(limitsDraft);
  toast(limitsActive() ? 'Limits saved. From today the plan works around them.' : had ? 'Limits cleared: back to the full plan.' : 'No limits set.', 'success');
};
$('#hp-limits-clear').onclick = ()=>{ limitsDraft = { areas:{}, skipEx:[], note:'' }; renderLimitsEditor(); };
$('#hp-limits-cancel').onclick = ()=>{ $('#hp-limits-modal').classList.remove('open'); };
$('#hp-limits-modal').onclick = (e)=>{ if(e.target === $('#hp-limits-modal')) $('#hp-limits-modal').classList.remove('open'); };
// Any "Set limits" / "Edit" button anywhere in the app opens the editor.
root.addEventListener('click', (e)=>{
  const t = e.target && e.target.closest ? e.target.closest('[data-open-limits]') : null;
  if(t){ e.preventDefault(); e.stopPropagation(); openLimitsEditor(); }
});

// ---------- render: Today (single-day) view ----------
let dayViewDate = todayStr;
// Unsaved check-in edits survive re-renders (including ones triggered by sync).
let dayForm = { date:null, state:null, dirty:false, editing:false };

function readinessSummaryHtml(r, dateStr){
  const has = v => v != null && v !== '';
  const cell = (k, v) => '<div class="hp-kv"><div class="k">' + k + '</div><div class="v">' + (has(v) ? esc(v) : '—') + '</div></div>';
  const feel = r.feel === 'ready' ? 'Ready' : r.feel === 'okay' ? 'Okay' : 'Off';
  const base = restingHrBaseline(dateStr);
  const rhr = has(r.restingHr) ? r.restingHr + (base != null ? ' (' + (r.restingHr - base >= 0 ? '+' : '') + (r.restingHr - base) + ')' : '') : null;
  return '<div class="hp-kv-grid">' +
      cell('Feel', feel) +
      cell('Body Battery', has(r.bodyBattery) ? r.bodyBattery + ' ' + bodyBatteryZone(Number(r.bodyBattery)) : null) +
      cell('Sleep', r.sleep + 'h') + cell('Resting HR', rhr) +
      cell('Stress', has(r.avgStress) ? r.avgStress + ' ' + stressZone(Number(r.avgStress)) : null) +
      cell('Soreness', r.soreness + '/10') +
      (has(r.recoveryHours) ? cell('Recovery left', r.recoveryHours + 'h') : '') +
      (has(r.calories) ? cell('Calories', r.calories) : '') +
      // From check-ins logged before the Forerunner 55 fields.
      (has(r.sleepScore) ? cell('Sleep score', r.sleepScore) : '') +
      (has(r.trainingReadiness) ? cell('Training readiness', r.trainingReadiness) : '') +
      (has(r.hrv) ? cell('HRV', r.hrv + ' ms') : '') +
    '</div>' +
    (r.note ? '<div class="hp-day-note" style="margin-top:10px; padding:0; font-style:normal; color:var(--ink); white-space:pre-wrap;">' + esc(r.note) + '</div>' : '');
}

function goDay(dateStr){
  if(dayForm.dirty && !confirm('Discard your unsaved check-in changes?')) return;
  dayForm = { date:null, state:null, dirty:false, editing:false };
  dayViewDate = dateStr;
  openSwapSlotKey = null; openLoadSlotKey = null;
  renderDay();
}

// Session effort is logged after training, apart from the morning check-in,
// so logging it never marks the check-in as done.
async function saveSessionEffort(dateStr, rpe){
  const cur = readinessCache[dateStr] || Object.assign({}, DEFAULT_READINESS);
  readinessCache[dateStr] = Object.assign({}, cur, { sessionRpe: rpe });
  if(dayForm.date === dateStr && dayForm.state) dayForm.state.sessionRpe = rpe;
  await storageAPI.set('readiness:' + dateStr, JSON.stringify(readinessCache[dateStr]));
}

// The Today tab leads with the workout, the thing you open it for mid-session.
// The check-in sits below it as a compact card that expands when you tap Log
// check-in; before, the full ten-field form came first on every unlogged day
// and pushed the exercises about two and a half screens down.
async function renderDay(){
  const el = $('#panel-day');
  const dateStr = dayViewDate;
  const data = await loadWeekData(mondayOf(dateStr));
  const d = data.week.days.find(x=>x.dateStr === dateStr);
  const rows = data.rowsByDate[dateStr] || [];
  const tally = annotateRows(d, rows);
  const isToday = dateStr === todayStr, isFuture = dateStr > todayStr;
  const stored = readinessCache[dateStr] || DEFAULT_READINESS;
  if(dayForm.date !== dateStr) dayForm = { date:dateStr, state:readinessState(stored), dirty:false, editing:false };
  else if(!dayForm.dirty) dayForm.state = readinessState(stored);
  const showForm = !isFuture && (dayForm.editing || dayForm.dirty);

  const tmr = addDays(dateStr, 1);
  const tData = mondayOf(tmr) === data.dates[0] ? data : await loadWeekData(mondayOf(tmr));
  const td = tData.week.days.find(x=>x.dateStr === tmr);

  const pct = tally.total ? Math.round(100 * tally.done / tally.total) : 0;
  const note = dayNoteText(d);
  const isLocked = isDayLocked(dateStr);
  const hasSub = daySubstitutions[dateStr] !== undefined;
  const dayActs = activities.filter(a=>a.date === dateStr);
  const dp = parseISODate(dateStr);
  const rel = isToday ? 'Today' : dateStr === addDays(todayStr, -1) ? 'Yesterday' : dateStr === addDays(todayStr, 1) ? 'Tomorrow' : '';
  const mins = !d.status.isOff && d.cls !== 'blocked' && tally.total ? estMinutes(rows) : 0;
  const planTitle = d.status.isOff ? 'Day off' : d.isRest ? 'Rest day' : tally.total ? 'Plan · ' + exerciseCount(tally.total) + (mins ? ' · ~' + mins + ' min' : '') : 'Recovery day';
  const hasTraining = rows.some(r=>TRAINABLE.indexOf(r.color) >= 0);
  const effort = { sessionRpe: stored.sessionRpe == null ? null : stored.sessionRpe };
  const askEffort = !isFuture && (hasTraining || d.cls === 'blocked' || d.cls === 'semi' || effort.sessionRpe != null);

  let feelHtml;
  if(isFuture){
    feelHtml = '<div class="hp-sub" style="margin-top:0">Check-in opens on the day. The plan above can still shift as the week fills in.</div>';
  } else if(showForm){
    feelHtml = '<p style="margin-bottom:14px">Read these off your Forerunner 55 (or Garmin Connect) in the morning. Body Battery sets today\'s volume; short sleep or a resting HR above your usual trims it.</p>' +
      '<div id="hp-dv-form">' + readinessFormHtml(dayForm.state) + '</div>' +
      '<div class="hp-dv-actions"><button class="hp-btn primary" id="hp-dv-save">Save check-in</button>' +
        '<button class="hp-btn" id="hp-dv-cancel">Cancel</button>' +
        (stored.logged ? '<button class="hp-btn danger" id="hp-dv-clear">Clear log</button>' : '') +
      '</div>';
  } else if(stored.logged){
    feelHtml = readinessSummaryHtml(stored, dateStr) +
      '<div class="hp-sub">' + (d.readinessScale.scale < 1
        ? '<b style="color:' + d.readinessScale.color + '">Today is set to ' + Math.round(d.readinessScale.scale*100) + '%: ' + readinessEffectText(d.readinessScale.scale) + '.</b> ' + esc(d.readinessScale.note)
        : 'Full session — ' + esc(d.readinessScale.note)) + '</div>';
  } else {
    feelHtml = '<div class="hp-sub" style="margin-top:0">' + (isToday
      ? 'Not logged yet. Log Body Battery, sleep and soreness and the day adjusts to how you feel; skip it and you get the full session.'
      : 'No check-in was logged for this day.') + '</div>' +
      '<div class="hp-dv-actions"><button class="hp-btn primary" id="hp-dv-log">Log check-in</button></div>';
  }

  el.innerHTML =
    '<div class="hp-dv-nav">' +
      '<button class="hp-week-nav-btn" id="hp-dv-prev" aria-label="Previous day">‹ Prev</button>' +
      '<div class="hp-dv-title"><div class="big">' + dp.toLocaleDateString(undefined,{weekday:'long'}) + '</div>' +
        '<div class="small">' + dp.toLocaleDateString(undefined,{month:'long', day:'numeric', year:'numeric'}) + (rel ? ' · <b>' + rel + '</b>' : '') + '</div></div>' +
      '<button class="hp-week-nav-btn" id="hp-dv-next" aria-label="Next day">Next ›</button>' +
    '</div>' +
    '<div class="hp-dv-sub">' +
      (isToday ? '' : '<button class="hp-preset-btn" id="hp-dv-today">Back to today</button>') +
      '<input type="date" id="hp-dv-pick" value="' + dateStr + '" aria-label="Jump to a date">' +
    '</div>' +
    (dateStr >= todayStr ? limitsBannerHtml() : '') +

    '<div class="hp-ref-card">' +
      '<div class="hp-card-head"><h3>' + planTitle + '</h3>' +
        '<div class="hp-status-btns">' +
          '<button class="hp-status-btn' + (hasSub?' substituted':'') + '" data-role="substitute-day" title="Substitute this day (no gym, no field)" aria-label="Substitute this day">&#8646;</button>' +
          '<button class="hp-status-btn' + (isLocked?' locked':'') + '" data-role="lock-day" title="Lock this day so it will not recalculate" aria-label="' + (isLocked ? 'Unlock this day' : 'Lock this day') + '">' + (isLocked?'🔒':'🔓') + '</button>' +
          '<button class="hp-status-btn' + (d.status.isOff?' on-off':'') + '" data-role="mark-off" title="Mark day off" aria-label="' + (d.status.isOff ? 'Unmark day off' : 'Mark day off') + '">✕</button>' +
        '</div></div>' +
      '<div class="hp-day-chips">' + dayChipsHtml(d) + '</div>' +
      (note ? '<div class="hp-day-note" style="padding:10px 0 0">' + esc(note) + '</div>' : '') +
      (isToday && !stored.logged && !showForm && hasTraining ? '<button class="hp-link-btn" id="hp-dv-log-top">Log today\'s check-in ›</button>' : '') +
      (limitsActive() ? '' : '<button class="hp-link-btn" style="display:block" data-open-limits>Injured or sore? Set limits ›</button>') +
    '</div>' +

    '<div class="hp-ref-card">' +
      '<div class="hp-card-head"><h3>Workout</h3>' +
        (tally.total ? '<div class="hp-day-pct" style="font-size:13px">' + tally.done + '/' + tally.total + ' · ' + pct + '%</div>' : '') + '</div>' +
      (tally.total ? '<div class="hp-bar" style="margin-top:0"><div class="hp-bar-fill" style="width:' + pct + '%"></div></div>' : '') +
      (d.readinessScale.scale < 1 ? '<div class="hp-day-note" style="color:' + d.readinessScale.color + '">Adjusted for ' + (isToday ? 'today\'s' : 'this day\'s') + ' check-in (' +
        Math.round(d.readinessScale.scale*100) + '%): ' + readinessEffectText(d.readinessScale.scale) + '.</div>' : '') +
      '<div id="hp-dv-rows">' + exerciseRowsHtml(d, rows) + '</div>' +
      (tally.total && tally.done < tally.total && !isFuture ? '<div class="hp-dv-actions"><button class="hp-btn" id="hp-dv-all">Mark all done</button></div>' : '') +
      (askEffort ? '<div class="hp-field" id="hp-dv-effort" style="margin:16px 0 0"><label>Session effort — how hard the whole session felt' +
        (d.cls === 'blocked' || d.cls === 'semi' ? ', game or practice included' : '') + '</label>' +
        stepperHtml('sessionRpe', effort.sessionRpe, {step:0.5, min:1, max:10, digits:1, def:7, sub:'RPE 1-10', nullable:true}) + '</div>' : '') +
    '</div>' +

    '<div class="hp-ref-card" id="hp-dv-feel">' +
      '<div class="hp-card-head"><h3>Check-in</h3>' +
        (stored.logged && !showForm && !isFuture ? '<button class="hp-btn" id="hp-dv-edit">Edit</button>'
          : (dayForm.dirty ? '<span class="hp-unsaved">Unsaved changes</span>' : '')) + '</div>' +
      feelHtml +
    '</div>' +

    '<div class="hp-ref-card">' +
      '<h3>Activity</h3>' +
      (dayActs.length
        ? '<table class="hp-mini-table"><tr><th>Activity</th><th>Min</th><th>HR</th><th>kcal</th><th>Effort</th></tr>' +
          dayActs.map(a=>'<tr><td>' + esc(a.type) + (a.name ? '<div style="color:var(--ink-dim); font-size:11px">' + esc(a.name) + '</div>' : '') +
            '</td><td class="mono">' + esc(a.min ?? '—') + '</td><td class="mono">' + esc(a.hr ?? '—') + '</td><td class="mono">' + esc(a.kcal ?? '—') +
            '</td><td class="mono">' + esc(a.suffer ?? '—') + '</td></tr>').join('') + '</table>'
        : '<div class="hp-sub" style="margin-top:0">No Strava or hand-logged activity on this day.' +
            (stravaConnected() ? '' : ' Connect Strava or log one by hand in the Athlete tab.') + '</div>') +
    '</div>' +

    (td ? '<div class="hp-legend" style="text-align:center">Up next — <b>' + formatShort(tmr) + '</b>: ' + esc(daySummaryText(td)) + '</div>' : '');

  $('#hp-dv-prev', el).onclick = ()=> goDay(addDays(dateStr, -1));
  $('#hp-dv-next', el).onclick = ()=> goDay(addDays(dateStr, 1));
  const todayBtn = $('#hp-dv-today', el);
  if(todayBtn) todayBtn.onclick = ()=> goDay(todayStr);
  $('#hp-dv-pick', el).onchange = (e)=>{ if(isDate(e.target.value)) goDay(e.target.value); };

  $('[data-role="mark-off"]', el).onclick = async ()=>{ await toggleDayOff(dateStr); renderDay(); };
  $('[data-role="lock-day"]', el).onclick = async ()=>{ await toggleDayLock(d, rows); renderDay(); };
  $('[data-role="substitute-day"]', el).onclick = ()=>{ openSubstituteDate = dateStr; renderSubstituteModal(d); };

  const openForm = async ()=>{
    dayForm.editing = true;
    await renderDay();
    const card = $('#hp-dv-feel', el);
    if(card){ try { card.scrollIntoView({behavior:'smooth', block:'start'}); } catch(e){ card.scrollIntoView(); } }
  };
  ['#hp-dv-log', '#hp-dv-log-top', '#hp-dv-edit'].forEach(id=>{ const b = $(id, el); if(b) b.onclick = openForm; });
  if(showForm){
    wireReadinessForm($('#hp-dv-form', el), dayForm.state, ()=>{
      if(dayForm.dirty) return;
      dayForm.dirty = true;
      const head = $('#hp-dv-feel .hp-card-head', el);
      if(head && !head.querySelector('.hp-unsaved')) head.insertAdjacentHTML('beforeend', '<span class="hp-unsaved">Unsaved changes</span>');
    }, dateStr);
    $('#hp-dv-save', el).onclick = async ()=>{
      await saveReadiness(dateStr, dayForm.state);
      dayForm.dirty = false; dayForm.editing = false;
      toast('Check-in saved.', 'success');
      await renderDay();
    };
    const cancelBtn = $('#hp-dv-cancel', el);
    if(cancelBtn) cancelBtn.onclick = ()=>{ dayForm.dirty = false; dayForm.editing = false; renderDay(); };
    const clearBtn = $('#hp-dv-clear', el);
    if(clearBtn) clearBtn.onclick = async ()=>{
      if(!confirm('Clear this day\'s check-in?')) return;
      await clearReadiness(dateStr);
      dayForm = { date:null, state:null, dirty:false, editing:false };
      await renderDay();
    };
  }
  const effortEl = $('#hp-dv-effort', el);
  if(effortEl) wireSteppers(effortEl, effort, async ()=>{ await saveSessionEffort(dateStr, effort.sessionRpe); });

  wireExerciseRows($('#hp-dv-rows', el), d, rows, renderDay);
  const allBtn = $('#hp-dv-all', el);
  if(allBtn) allBtn.onclick = async ()=>{
    await freezeDay(d, rows, 'started');
    const set = checklistCache[dateStr] || (checklistCache[dateStr] = new Set());
    rows.forEach(r=> set.add(r.slotKey));
    await saveDayChecklist(dateStr);
    toast('Nice work — day complete.', 'success');
    renderDay();
  };
  updateTabBadge();
}

// ---------- render: data, backup & sync card ----------
function renderSyncCard(){
  const el = $('#hp-sync-card-body');
  if(!el) return;
  if(hasClaudeStorage){
    el.innerHTML = '<p>Running inside a sandboxed frame. Cloud sync and file backup work when the app is opened in a normal browser.</p>';
    return;
  }
  const s = Sync.state;
  const statusText = {
    unconfigured: 'Not set up yet — this device only.',
    'signed-out': 'Ready — sign in on this device to start syncing.',
    connecting: 'Connecting…',
    syncing: 'Syncing…',
    synced: 'Synced' + (Sync.user && Sync.user.email ? ' as ' + esc(Sync.user.email) : '') + '.',
    offline: 'Offline — changes are saved here and upload when you reconnect.',
    error: 'Problem: ' + esc(Sync.detail)
  }[s] || '';
  const localCfg = metaGet('firebaseConfig', null);
  const showCfg = !FIREBASE_CONFIG && (s === 'unconfigured' || (s === 'error' && !Sync.user));
  // Guarded like every other storage read: with storage blocked (iOS "Block
  // All Cookies", for one) this line used to throw and take the app down.
  let hasStash = false;
  try { hasStash = !!localStorage.getItem(LOCAL_ONLY_PREFIX + 'backup_pre-sync') || !!localStorage.getItem(LOCAL_ONLY_PREFIX + 'backup_pre-import'); } catch(e){}
  el.innerHTML =
    '<p>Sign in with the same Google account on each device and every check-off, check-in and setting follows you. Each device keeps a full working copy, so the app still works offline and catches up when it reconnects.</p>' +
    '<div class="hp-sub" style="margin-top:0">Status: <b style="color:var(--ink)">' + statusText + '</b></div>' +
    '<div class="hp-btn-row">' +
      (!Sync.user && (s === 'signed-out' || (s === 'error' && Sync.auth)) ? '<button class="hp-btn primary" id="hp-sync-signin">Sign in with Google</button>' : '') +
      (Sync.user ? '<button class="hp-btn" id="hp-sync-now">Sync now</button><button class="hp-btn danger" id="hp-sync-signout">Sign out</button>' : '') +
    '</div>' +
    (showCfg
      ? '<div class="hp-field" style="margin-top:14px"><label>Firebase web config (one-time, from the Firebase console)</label>' +
          '<textarea class="hp-textarea" id="hp-fb-config" placeholder="const firebaseConfig = { apiKey: &quot;…&quot;, authDomain: &quot;…&quot;, projectId: &quot;…&quot;, appId: &quot;…&quot; };">' +
          esc(localCfg ? JSON.stringify(localCfg, null, 1) : '') + '</textarea></div>' +
        '<div class="hp-btn-row"><button class="hp-btn" id="hp-fb-save">Save config &amp; connect</button>' +
          (localCfg ? '<button class="hp-btn danger" id="hp-fb-clear">Remove config</button>' : '') + '</div>' +
        '<div class="hp-sub">Setup steps are in the README under “Cloud sync”. These values identify your Firebase project; they are not passwords.</div>'
      : '') +
    '<div style="border-top:1px solid var(--line); margin-top:16px; padding-top:14px;">' +
      '<h3 style="font-size:14px">Backup</h3>' +
      '<p>Download everything as one file, or restore from one. The file includes your Strava token, so keep it private.</p>' +
      '<div class="hp-btn-row">' +
        '<button class="hp-btn" id="hp-export">Download backup</button>' +
        '<button class="hp-btn" id="hp-import-btn">Restore from file</button>' +
        (hasStash ? '<button class="hp-btn" id="hp-stash-dl">Download pre-sync copy</button>' : '') +
        '<input type="file" id="hp-import-file" accept="application/json,.json" style="display:none">' +
      '</div>' +
    '</div>';

  const on = (id, fn)=>{ const b = $('#' + id, el); if(b) b.onclick = fn; };
  on('hp-sync-signin', ()=> syncSignIn());
  on('hp-sync-now', ()=>{ scheduleFlush(0); syncListen(); toast('Syncing…'); });
  on('hp-sync-signout', ()=> syncSignOut().catch(syncFail));
  on('hp-fb-save', ()=>{
    const cfg = parseFirebaseConfig($('#hp-fb-config', el).value);
    if(!cfg){ toast('Could not find apiKey, authDomain, projectId and appId in that text.', 'error'); return; }
    metaSet('firebaseConfig', cfg);
    toast('Saved — reloading to connect…', 'success');
    setTimeout(()=> location.reload(), 700);
  });
  on('hp-fb-clear', ()=>{
    if(!confirm('Remove the Firebase config from this device? Your data stays here.')) return;
    try { localStorage.removeItem(LOCAL_ONLY_PREFIX + 'firebaseConfig'); } catch(e){}
    location.reload();
  });
  on('hp-export', exportBackup);
  on('hp-import-btn', ()=> $('#hp-import-file', el).click());
  const fileInput = $('#hp-import-file', el);
  if(fileInput) fileInput.onchange = ()=>{ const f = fileInput.files && fileInput.files[0]; if(f) importBackup(f); fileInput.value = ''; };
  on('hp-stash-dl', ()=>{
    try {
      const raw = localStorage.getItem(LOCAL_ONLY_PREFIX + 'backup_pre-sync') || localStorage.getItem(LOCAL_ONLY_PREFIX + 'backup_pre-import');
      const b = JSON.parse(raw); downloadJson({ app:'husky-pipeline', version:1, exportedAt:b.savedAt, keys:b.keys }, 'breakside-pre-sync-copy.json'); }
    catch(e){ toast('That saved copy could not be read.', 'error'); }
  });
}

// ---------- panel switching & whole-app refresh ----------
function activePanel(){ const t = $('.hp-tab.active'); return t ? t.dataset.panel : 'day'; }
function updateTabBadge(){
  const r = readinessCache[todayStr];
  const tab = $('.hp-tab[data-panel="day"]');
  if(tab) tab.classList.toggle('needs-checkin', !(r && r.logged));
}
async function showPanel(name){
  $$('.hp-tab').forEach(t=>{
    const on = t.dataset.panel === name;
    t.classList.toggle('active', on);
    t.setAttribute('aria-selected', on ? 'true' : 'false');
    t.tabIndex = on ? 0 : -1;
  });
  $$('.hp-panel').forEach(p=>p.classList.toggle('active', p.id === 'panel-' + name));
  if(name === 'day') await renderDay();
  if(name === 'week'){
    await renderDays();
    if(!didInitialTodayScroll && weekDates(weekAnchor).indexOf(todayStr) >= 0){
      didInitialTodayScroll = true;
      requestAnimationFrame(()=>scrollToToday(false));
    }
  }
  if(name === 'calendar') await renderCalendar();
  if(name === 'athlete') renderAthlete();
  updateTodayJump();
  updateTabBadge();
}
async function rerenderActive(){
  const p = activePanel();
  if(p === 'day') await renderDay();
  else if(p === 'week') await renderDays();
  else if(p === 'calendar') await renderCalendar();
  else if(p === 'athlete') renderAthlete();
  updateTabBadge();
}
async function loadCoreState(){
  await loadSettings();
  await loadEvents();
  await loadProgressionStart();
  await loadLockedDays();
  await loadDaySubstitutions();
  await loadCompliance();
  await loadOverload();
  await loadTests();
  await loadActivities();
  // Plans freeze from this day on; days scored before it keep their old score.
  if(!isDate(settings.plansSince)){ settings.plansSince = todayStr; await saveSettings(); }
  prunePlans();
  // Readiness for the last two weeks, so the Athlete summary and the
  // compliance snapshot window both have their data.
  for(let i=0; i<=Math.max(SNAPSHOT_WINDOW, RHR_BASELINE_DAYS); i++) await loadReadiness(addDays(todayStr, -i));
  // The Athlete tab shows this week's season phase, which reads nearby games.
  const thisMonday = mondayOf(todayStr);
  for(let i = -SEASON_GAME_WINDOW.before; i <= SEASON_GAME_WINDOW.after; i++) await loadDateStatus(addDays(thisMonday, i));
}
// Used after a restore or when another device's changes arrive.
// Frozen plans are kept as long as the rest of the history, then dropped.
function prunePlans(){
  if(hasClaudeStorage) return;
  const cutoff = addDays(todayStr, -RETAIN_DAYS);
  allLocalKeys().forEach(k=>{
    if(k.indexOf('plan:') === 0 && k.slice(5) < cutoff){ try { localStorage.removeItem('husky_' + k); } catch(e){} }
  });
}
async function reloadAllState(){
  checklistCache = {}; overridesCache = {}; dateStatusCache = {}; readinessCache = {}; planCache = {};
  progPauseMemo = {}; progWeekMemo = {};
  await loadCoreState();
  renderFilterRow();
  renderBank();
  renderEvents();
  await rerenderActive();
}

// ---------- render: how it works ----------
function renderHowItWorks(){
  const el = $('#panel-frameworks');
  el.innerHTML = `
    <div class="hp-ref-card">
      <h3>Today, Sync &amp; Backup</h3>
      <p><b style="color:var(--ink)">Today</b> is the one-day version of the week. The workout comes first, numbered in the order to do it, with an estimate of how long it takes; the morning check-in sits below it and opens with <i>Log check-in</i>. Tap an exercise for how to do it, a rest timer and swaps. After training, set <i>Session effort</i> at the bottom of the workout. Prev / Next or the date picker reach any day — past days show what was prescribed and what you checked off, future days show the current plan. A red dot on the tab means today's check-in is not logged yet.</p>
      <p>Check-offs are saved against the real date, so ticking Monday this week no longer marks every Monday. <b style="color:var(--ink)">Cloud sync</b> (Athlete → Data, Backup &amp; Sync) mirrors everything to your Google account so it follows you between phone and laptop; each device keeps a working copy for offline use. <b style="color:var(--ink)">Download backup</b> saves one file you can restore from at any time.</p>
    </div>
    <div class="hp-ref-card">
      <h3>The Five Pillars</h3>
      <p><b style="color:var(--orange)">Orange — Strength &amp; Power.</b> Lifts, unilateral work, rotational power. Runs on a 4-week RPE wave.</p>
      <p><b style="color:var(--skill)">Skill — Throwing, Footwork &amp; Contested Disc.</b> The pillar that makes you a better <i>ultimate player</i> rather than a more athletic generic team-sport athlete. Throwing power and mechanics, cut-timing and fake-and-go footwork (disc-reading and timing, distinct from Red's raw change-of-direction), and layout/sky/box-out work. Low CNS cost, so it fits on days strength and speed cannot.</p>
      <p><b style="color:var(--blue)">Blue — Aerobic &amp; Anaerobic Capacity.</b> RSA, shuttles, tempo, aerobic base. Each session follows a plan for the season phase: off-season builds the aerobic base with tempo and game-specific work, pre-season adds repeat sprints and shuttles, in-season keeps short tempo and repeat-sprint work. The day after a hard practice gets easy Zone 2 instead, and a day that also has sprints or a lift gets a short tempo finish. At most two categories per session, because these energy systems compete.</p>
      <p><b style="color:var(--red)">Red — Max CNS / Plyo / Speed.</b> Acceleration over 10–20 m first (most cuts in ultimate are short), then top-end speed, reactive plyos, deceleration and COD. Always concentrated into one day.</p>
      <p><b style="color:var(--green)">Green — Recovery &amp; Mobility.</b> Every training day starts with a warm-up: a field warm-up before sprints, conditioning or throwing, a shorter gym warm-up before a lift. Then joint mobility, tissue work and downshift work, plus prehab placed by the week: a Nordic + Copenhagen block twice a week (once in-season) and an ankle &amp; calf block twice a week.</p>
    </div>
    <div class="hp-ref-card">
      <h3>How the Week Is Built</h3>
      <p>Put games and practices on any day; everything else is planned around them. The app scores every combination of a rest day, a sprint day and one or two lifting days and keeps the best:</p>
      <ul style="margin:8px 0; padding-left:20px; color:var(--ink-dim); font-size:12.5px; line-height:1.6;">
        <li><b style="color:var(--ink)">One rest day a week</b>, with no training. A day you marked off counts. Set a preferred rest day in the Athlete tab; a game on it always wins and the rest day moves.</li>
        <li><b style="color:var(--ink)">A minimum dose:</b> at least two lifts a week while building (one in-season) and one speed session, even in a crowded week. One heavy session a week is enough to hold strength; none for a season is not.</li>
        <li><b style="color:var(--ink)">Distance from hard sessions:</b> lifts go as far from games and hard practices as the week allows. The day after one beats the day before, and a short lift after practice on the same day is the last resort.</li>
        <li><b style="color:var(--ink)">Spacing:</b> no lifting the day before sprints, no back-to-back lifts, no lift / sprint / lift runs where avoidable. When days are scarce, sprints and a short lift share one day, sprints first.</li>
        <li><b style="color:var(--ink)">One session per day:</b> on a lift or speed day, extra throwing or conditioning is a single block, and a prehab block only goes where there is room. Volume that does not fit is trimmed rather than crammed.</li>
      </ul>
      <p>Prehab follows the same logic. Nordics and Copenhagens never land on the rest day, a game or practice day, the day before one, or within two days of a tournament: the soreness they cause is the wrong thing to carry into a hard session.</p>
      <p><b style="color:var(--ink)">A regular schedule is entered once.</b> Set one week's practices and games, then open <i>Set This Week's Games</i> and copy it to the next 4 or 8 weeks. <i>Add</i> keeps one-off games already entered; <i>Replace</i> clears them for when the regular schedule itself changed. Days you marked off stay off, tournaments are untouched, and any single day can still be changed: nothing is tied to a weekday.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Readiness Check-In (Garmin Forerunner 55)</h3>
      <p>The check-in asks only for what a Forerunner 55 records: <b style="color:var(--ink)">Body Battery at wake-up</b>, sleep hours, resting heart rate, yesterday's average stress, and optionally recovery time left and calories — plus soreness and a note. The Forerunner 55 has no Sleep Score, HRV Status or Training Readiness, so nothing depends on them. Check in on the Today tab, or with the ○ / ✓ button on any day in This Week. Session effort is separate: you set it after training, at the bottom of the workout.</p>
      <p><b style="color:var(--ink)">Body Battery is the primary signal when logged</b> — it is the watch's own composite of heart rate, stress, sleep and activity. Log the wake-up number: it drains all day, so an afternoon reading would trim a day that started fully charged. Sleep hours and soreness are the fallback on days without one.</p>
      <p><b style="color:var(--ink)">A day with no check-in trains at 100% of prescription.</b> That matters more than it sounds: an earlier version defaulted every unlogged day to a sleep/soreness pair that scored into the "moderate" band, which silently cut every un-logged day to 67% of target with no indication anywhere in the UI. No data is not bad data.</p>
      <table class="hp-ref-table">
        <tr><td>Body Battery 65+</td><td class="d">Full session (100%)</td></tr>
        <tr><td>45–64</td><td class="d">Trimmed (85%)</td></tr>
        <tr><td>30–44</td><td class="d">Moderate (67%)</td></tr>
        <tr><td>Under 30</td><td class="d">Touch (40%)</td></tr>
        <tr><td>No Body Battery</td><td class="d">Falls back to sleep hours minus half your soreness score</td></tr>
        <tr><td>"Off today"</td><td class="d">Caps the day at 67% regardless of the numbers</td></tr>
        <tr><td>Under 6h sleep</td><td class="d">Caps at 85% even if Body Battery recharged</td></tr>
        <tr><td>Resting HR 5+ bpm high</td><td class="d">Caps at 85% — measured against the median of your last four weeks (needs 5+ logged mornings)</td></tr>
        <tr><td>Stress, recovery time</td><td class="d">Shown as notes only; Body Battery already accounts for them</td></tr>
      </table>
      <p>What a lower score changes: at 85%, one set fewer on the bigger exercises and lifts at the low end of the week's RPE range. At 67%, fewer sets, lifts capped at RPE 7, and one block less of speed, conditioning and skill. At 40%, a short session with a touch of each quality and lifts capped at RPE 6. Each exercise shows its trimmed sets next to the original, so you can see exactly what changed.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Strength Progression (4-Week Wave)</h3>
      <p>Orange sessions run a 4-week cycle: weeks 1–3 step up in RPE, week 4 deloads. <b style="color:var(--ink)">Week 4 cuts prescribed volume too</b> — Orange down 40%, Red down 30% — not just the RPE label. A deload that keeps the same number of session-blocks and only relabels the target intensity is not a deload.</p>
      <p><b style="color:var(--ink)">The clock pauses when you are not training normally.</b> Taper, event and recovery windows do not advance the wave, and neither does a finished week whose lifts mostly did not happen (under half the lift exercises ticked). Rest days never pause it. Otherwise the strength cycle and the competitive calendar drift out of phase over a season, and you arrive at a tournament in what the app thinks is week 3.</p>
      <p><b style="color:var(--ink)">The same lifts stay in place for the whole wave</b>, so week 1 and week 3 loads are comparable and the RPE steps mean something; the rotation moves on when the next wave starts. Log what you actually lift with the ▤ button on any Orange row. The Athlete tab tracks your best estimated 1RM per lift, so the wave can be checked against real numbers rather than trusted because it is displayed.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Season Phase</h3>
      <p>Set off-season / pre-season / in-season in the Athlete tab, or leave it on Auto. Auto works week by week: in-season when a tournament or tryout is within four weeks, or the week has three or more Medium-or-harder games (five or more across the surrounding three weeks — a once-a-week league game alone does not cut your strength block), pre-season when an event is 4–10 weeks out, otherwise off-season. Off-season raises the strength and skill ceiling; in-season drops strength <i>volume</i> to about two-thirds while holding the RPE target, which is standard team-sport periodization — general prep heavy in the off-season, specific prep and maintenance in-season, with the games themselves carrying the load.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Missed Sessions</h3>
      <p>A prescribed day that is still entirely unchecked after end-of-day — and was never explicitly marked off — is logged as a missed session. Games and practices rated Medium or harder count as <i>played</i> on their own, so the optional recovery work on those days never turns them into missed sessions; a casual Chill/Light pickup day still has work that counts. A missed day has three downstream effects:</p>
      <ul style="margin:8px 0; padding-left:20px; color:var(--ink-dim); font-size:12.5px; line-height:1.6;">
        <li>Half credit toward recovery-week detection, alongside explicit days off.</li>
        <li>A rolling 14-day count that trims weekly volume (7% at 2 missed, 15% at 4+), so the generator stops assuming you absorbed work you did not do.</li>
        <li>It counts against the 80% adherence floor on the Foundation tier clock.</li>
      </ul>
      <p>A synced or hand-logged Strava activity on that date downgrades it from <i>missed</i> to <i>logged externally</i> — evidence the session happened and just was not ticked off. Marking a day off explicitly is always cleaner than ghosting it.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Foundation → Advanced Tier</h3>
      <p>General prep before specific prep is standard sequencing. Advanced reactive work — depth-jump contrast complexes, resisted and overspeed sprints, live layout D — assumes a strength and landing-mechanics base already exists, and skipping that base is one of the most common avoidable injury paths. So it is gated on <b style="color:var(--ink)">both</b> conditions, not either:</p>
      <ul style="margin:8px 0; padding-left:20px; color:var(--ink-dim); font-size:12.5px; line-height:1.6;">
        <li><b style="color:var(--ink)">Time served:</b> 10 weeks of Foundation training at 80%+ adherence. Weeks below the floor do not advance the clock — the point is time actually trained.</li>
        <li><b style="color:var(--ink)">Test battery:</b> relative strength (squat or trap-bar e1RM ÷ bodyweight ≥ 1.5x), broad jump ÷ height ≥ 1.2x, a three-part landing-mechanics check, and a 300-yard shuttle inside your target. Retest every 4–6 weeks.</li>
      </ul>
      <p>On a failed retest the Athlete tab names the specific test that is the gap. On unlock, advanced exercises enter the rotation and the generator switches to a second ruleset that builds dedicated single-quality days — conditioning and skill stop sharing a day with max-CNS or heavy strength work — instead of blended sessions.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Substitute Days (No Gym? No Field?)</h3>
      <p>Tap ⇄ in a day header to swap that day's primary block. Skill work is usually the best substitute for a missed gym day — throwing and footwork need nothing but a disc and space. The removed color is re-placed elsewhere in the week if a safe day exists; if it cannot fit, it is flagged as unplaced rather than crammed somewhere unsafe. Game and practice days have nothing to swap: the session is the training. Tap ⇄ again and Clear to undo.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Lock Days</h3>
      <p>Finished days keep their workout automatically: once a day is in the past, or you have ticked anything on it, its exact exercises are stored, so a new tournament, next week's games or a tier change re-plan only the days still ahead. Lock (🔒) is for a <i>future</i> day you want kept as it is. Kept and locked days are excluded from reallocation, and their units come off the week's targets so the remaining days are built around what is already fixed.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Exercise Ordering (CNS-Aware Sequencing)</h3>
      <p>Sessions are both numbered and displayed in the order they should be performed, after the warm-up. <b style="color:var(--ink)">Red:</b> acceleration first, then contrast complexes and top-end speed on the freshest CNS, then reactive plyos, then deceleration and COD. <b style="color:var(--ink)">Blue:</b> RSA first at peak power, then shuttles, then aerobic. <b style="color:var(--ink)">Skill:</b> technical throwing and footwork while fresh, disc-in-hand conditioning last. Across colors, a day runs Red → Skill → Orange → Blue → Green.</p>
    </div>
    <div class="hp-ref-card">
      <h3>The Intensity Scale</h3>
      <p>Set every game, practice or pickup from the This Week tab for the current 7 days, or the Calendar tab for any date months out. Settings are saved per real calendar date and persist indefinitely. Whether a level blocks heavy training on its own day is driven by the level's own <code>blocksHeavy</code> flag, so changing that flag changes behavior.</p>
      <table class="hp-ref-table">
        ${GAME_LEVELS.map(gl=>'<tr><td style="color:'+gl.hex+'">'+gl.abbr+'</td><td class="d">'+gl.label+(gl.level>0?(gl.blocksHeavy?' — counts as the day\'s session, with '+gl.green+' optional recovery block(s); a short lift goes after it only when no better day is free':' — a casual day: training still goes here and counts')+(gl.buffersRed?', no max-speed work the day before (the day after is kept short)':'')+(gl.buffersOrange?', lifting avoids the days either side':(gl.buffersOrangeEve?', lifting avoids the day before':''))+(gl.blocksHeavy?', no extra conditioning the days either side':'')+'.':'')+'</td></tr>').join('')}
      </table>
    </div>
    <div class="hp-ref-card">
      <h3>Real Dates, Not a Sealed Week</h3>
      <p>The calendar runs on actual dates, so a game on the last day of one week correctly protects the first day or two of the next. Buffering checks read the real adjacent calendar date, including across the displayed week's boundaries.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Tryouts &amp; Tournaments (Calendar tab)</h3>
      <p>High-load events get three automatic windows: a <b style="color:var(--orange)">taper</b> before (heavy work backs off; throwing stays in, layout and contested work does not), the <b style="color:var(--red)">event</b> itself (max intensity, recovery-only training), and a <b style="color:var(--green)">recovery</b> window after. These override manual game settings on the days they touch, and they pause the strength wave.</p>
      <p>Logging an event's average point length feeds the advanced game-simulated RSA work, so those intervals are built from your real points rather than a generic 20-second template.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Wearables: What Is and Is Not Possible</h3>
      <p>Garmin has no accessible personal API — the Connect Developer Program is business/partner-gated, and community workarounds broke against Garmin's bot detection and are not a stable foundation. So the Forerunner 55's Body Battery, sleep, resting HR and stress numbers are quick manual entries each morning.</p>
      <p>Strava's API does provide per-activity duration, pace, heart rate and calories, which is enough to verify a prescribed session happened and how hard it was. It does <b style="color:var(--ink)">not</b> carry Body Battery, sleep or stress — that is Garmin-proprietary and never enters Strava's data model, which is exactly why the manual entries are not redundant with the integration.</p>
      <p>Strava's OAuth needs a client secret for the code-to-token exchange, which cannot safely live in a single-file client-side app. Three paths, in the Athlete tab: paste a short-lived access token (no backend, expires in hours), deploy the included proxy worker and point the app at it, or log activities by hand. Sandboxed artifact frames also block outbound network calls, so live sync requires opening this file directly in a browser.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Built for a Phone, Mid-Workout</h3>
      <p>Every control has at least a 44px tappable area even where the visual size is smaller; on a phone the tabs sit in a bar at the bottom, within thumb reach; day headers reflow so the button cluster gets its own row instead of squeezing seven elements onto one line; tap states are explicit rather than hover-only; small mono labels have a font-size floor on narrow screens; number fields have − / + steppers and also take a typed value, so a 185 lb squat is not eighteen taps; modals use a sticky footer with dynamic-viewport height so the confirm button survives the on-screen keyboard; and the app opens on the Today tab with the workout first, so the question "what do I do right now" does not start with scrolling.</p>
      <p><b style="color:var(--ink)">Rest timer.</b> Tap an exercise and <i>Start</i> under <i>Rest between sets</i>. The length comes from the prescription where it names one (90s rest, 3-5 min rest, full rest), otherwise from the kind of work: 3 minutes after heavy squats and pulls, 2 after sprints and jumps, 90 seconds after accessory lifts, 1 minute for conditioning and throwing. The countdown stays at the bottom of the screen while you switch tabs or tick boxes, keeps the screen awake where the browser allows it, and beeps at zero (and vibrates, on Android).</p>
    </div>
    <div class="hp-ref-card">
      <h3>Injuries &amp; Limits</h3>
      <p>Hurt something? Open <i>Injured or sore? Set limits</i> on the Today tab, or Athlete → Injuries &amp; Limits. You mark what hurts by what it stops you doing rather than by diagnosis: top-speed sprinting, short sprints and cutting, jumping, running conditioning, squats, deadlifts and hamstrings, pushing, pulling and grip, core and rotation, throwing, and catching and layouts. Each is <b style="color:var(--ink)">Full</b>, <b style="color:var(--ink)">Easier</b> or <b style="color:var(--ink)">Skip</b>.</p>
      <p><b style="color:var(--ink)">Easier</b> drops the exercises that load that area hardest (max-speed sprints, depth jumps, repeat-sprint conditioning, Nordics…) and keeps the rest at about two-thirds of the sets or minutes, with lifts capped at RPE 7. <b style="color:var(--ink)">Skip</b> drops everything that uses the area. If that empties a whole pillar, the week is planned without it; if it empties part of one, the session is simply shorter rather than doubled up from what is left. With running skipped, conditioning moves to the bike or pool and the warm-up moves to the gym version. For one exercise that hurts, tap it in a workout and choose <i>This hurts</i>; you can undo it straight away, or bring it back later in the editor or the Exercise Bank.</p>
      <p>Limits apply from today on, including a day you have already started. Finished days keep what they had, so your history and scores stay true. The banner at the top of Today and This Week shows what you are working around; clear it when you are back to normal. Pain that lasts more than a week or two, keeps getting worse, or changes how you move is worth showing a physio or doctor.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Install It as an App</h3>
      <p>Added to the home screen, the app opens full screen from its own icon. Served over <b style="color:var(--ink)">HTTPS</b> (the README sets this up on the Pi with Tailscale), it also keeps a copy of itself on the phone, so it opens and works with no connection, and it tells you when a newer version is ready. Over plain http on the home network it still works, just not offline: phones only allow offline copies on secure addresses.</p>
      <p>The installed app keeps its own saved data, separate from the browser tab you had before. Move your log across once with <i>Download backup</i> in the old one and <i>Restore</i> in the new one, or turn on cloud sync. Without sync, the app reminds you now and then to download a backup.</p>
    </div>
  `;
}

// ---------- tabs ----------
const tabEls = $$('.hp-tab');
tabEls.forEach((tab, i)=>{
  // A new section starts at its top; on a phone the tabs sit at the bottom.
  const go = ()=>{
    if(activePanel() !== tab.dataset.panel){ try { window.scrollTo(0, 0); } catch(e){} }
    showPanel(tab.dataset.panel);
  };
  tab.onclick = go;
  // Arrow keys move along the tabs; Enter or Space opens one.
  tab.onkeydown = (e)=>{
    if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); go(); return; }
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if(!dir) return;
    e.preventDefault();
    const next = tabEls[(i + dir + tabEls.length) % tabEls.length];
    next.focus();
    next.click();
  };
});
$('#hp-sync-pill').onclick = async ()=>{
  await showPanel('athlete');
  const card = $('#hp-sync-card');
  if(card) card.scrollIntoView({behavior:'smooth', block:'start'});
};

$('#hp-search').oninput = (e)=>{ searchTerm = e.target.value.toLowerCase(); renderBank(); };

$('#hp-reset-btn').onclick = async ()=>{
  if(!confirm('Reset the checklist and exercise swaps for the 7 days currently shown? Other weeks are unaffected.')) return;
  for(const dateStr of weekDates(weekAnchor)){
    checklistCache[dateStr] = new Set();
    overridesCache[dateStr] = {};
    await saveDayChecklist(dateStr);
    await saveDayOverrides(dateStr);
    // Today and later were frozen only because something was ticked; with the
    // ticks gone they can re-plan again. Finished days stay as they were.
    await loadDayPlan(dateStr);
    if(dateStr >= todayStr && planCache[dateStr] && planCache[dateStr].why === 'started') await unfreezeDay(dateStr);
  }
  renderDays();
};

$('#hp-reset-games-btn').onclick = async ()=>{
  if(!confirm('Clear manual game/practice settings for the 7 days currently shown? Days you marked off stay off. Events and other weeks are unaffected.')) return;
  for(const dateStr of weekDates(weekAnchor)){
    await saveDateStatus(dateStr, {level:0, off: !!(dateStatusCache[dateStr] && dateStatusCache[dateStr].off)});
  }
  renderDays();
};

window.addEventListener('unhandledrejection', (e)=>{
  console.error(e.reason);
  toast('Something went wrong: ' + ((e.reason && e.reason.message) || e.reason), 'error');
});
window.addEventListener('error', (e)=>{
  if(e.message) toast('Something went wrong: ' + e.message, 'error');
});

function showFatal(e){
  const wrap = $('.hp-wrap');
  const box = document.createElement('div');
  box.className = 'hp-warning-banner';
  box.innerHTML = '<b>The dashboard hit an error while loading.</b> ' + esc((e && e.message) || e) +
    '<br>Your saved data has not been deleted. Download a backup, then try reloading.' +
    '<div class="hp-btn-row" style="margin-top:10px"><button class="hp-btn" data-f="backup">Download backup</button>' +
    '<button class="hp-btn" data-f="reload">Reload</button></div>';
  wrap.insertBefore(box, wrap.firstChild);
  box.querySelector('[data-f="backup"]').onclick = exportBackup;
  box.querySelector('[data-f="reload"]').onclick = ()=> location.reload();
}

// A phone can keep the app open across midnight. Resumed the next morning it
// used to show yesterday as Today and score the new day's check-in against the
// old one. When the date has moved on, the app re-plans around the new day in
// place. It does not reload: with no connection a reload can lose the page.
// Views that were following today move with it; a date you navigated to, or a
// check-in with unsaved edits, stays where it is.
async function rollOverToNewDay(){
  const prev = todayStr;
  todayDate = new Date();
  todayStr = toISODate(todayDate);
  paintTodayLabel();
  if(dayViewDate === prev && !dayForm.dirty){ dayViewDate = todayStr; openSwapSlotKey = null; openLoadSlotKey = null; }
  if(weekAnchor === mondayOf(prev)) weekAnchor = mondayOf(todayStr);
  if(openDay === prev) openDay = todayStr;
  if(calMonthAnchor === prev.slice(0,7) + '-01') calMonthAnchor = todayStr.slice(0,7) + '-01';
  progPauseMemo = {}; progWeekMemo = {};
  for(let i=0; i<=Math.max(SNAPSHOT_WINDOW, RHR_BASELINE_DAYS); i++) await loadReadiness(addDays(todayStr, -i));
  await snapshotRecentWeeks();
  renderEvents();
  await rerenderActive();
  updateTodayJump();
  if(stravaCanRefresh() && settings.stravaLastSync !== todayStr) stravaSync(null, {silent:true});
}
function checkDateRollover(){
  if(document.visibilityState === 'hidden' || toISODate(new Date()) === todayStr) return;
  rollOverToNewDay().catch(e=>{ console.error(e); toast('Could not move to the new day. Reopen the app.', 'error'); });
}
document.addEventListener('visibilitychange', checkDateRollover);
window.addEventListener('pageshow', checkDateRollover);
setInterval(checkDateRollover, 60000);

// ---------- install as an app ----------
// Served over HTTPS, a service worker (sw.js) keeps a copy of the app on the
// device, so the home-screen icon opens it with no connection like an
// installed app. Plain http on the home network cannot have one (browsers only
// allow it on secure addresses); there the page works as it always has. On
// localhost it is opt-in with ?sw=1, so editing the file is never hidden
// behind an old saved copy.
const OFFLINE_CAPABLE = 'serviceWorker' in navigator && (location.protocol === 'https:' ||
  (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]sw=1\b/.test(location.search)));
const RUNNING_AS_APP = !!(navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches));
if('serviceWorker' in navigator){
  // Listening from the start, before the page finishes loading, so an update
  // notice sent while it loads is not missed.
  navigator.serviceWorker.addEventListener('message', e=>{
    if(e.data && e.data.type === 'husky-updated') toast('A new version of the app is ready. Tap here to load it.', 'info', 20000, ()=> location.reload());
  });
}
if(OFFLINE_CAPABLE){
  window.addEventListener('load', ()=>{
    navigator.serviceWorker.register('sw.js').catch(e=> console.warn('Offline copy not set up:', e));
  });
}
// Installed, ask the browser to keep saved data under storage pressure rather
// than clear it. Only then: some browsers would otherwise show a prompt.
function requestPersistentStorage(){
  try {
    if(RUNNING_AS_APP && navigator.storage && navigator.storage.persist){
      navigator.storage.persisted().then(p=> p || navigator.storage.persist()).catch(()=>{});
    }
  } catch(e){}
}
// Without cloud sync the training log exists only on this device. Once a week
// has passed without a backup, a reminder at most every few days; never while
// sync is set up.
function maybeRemindBackup(){
  if(hasClaudeStorage || syncConfig()) return;
  if(Object.keys(compliance).length < 7) return;
  const now = Date.now(), DAY = 86400000;
  const last = Number(metaGet('lastBackupAt', 0)) || 0;
  if(now - last < 7 * DAY) return;
  if(now - (Number(metaGet('backupNagAt', 0)) || 0) < 3 * DAY) return;
  metaSet('backupNagAt', now);
  const days = last ? Math.floor((now - last) / DAY) : 0;
  toast('Your training log is saved only on this device' + (days ? ' and was last backed up ' + days + ' days ago' : ' and has not been backed up yet') +
    '. Tap here to open Data & Sync.', 'warn', 12000, async ()=>{
      await showPanel('athlete');
      const card = $('#hp-sync-card');
      if(card) card.scrollIntoView({behavior:'smooth', block:'start'});
    });
}

(async function init(){
  try {
    await loadCoreState();
    await captureStravaRedirect();
    await migrateWeekdayChecklists();
    await snapshotRecentWeeks();
    await maybeAutoUnlockTier();
    await renderDay();
    renderFilterRow();
    renderBank();
    renderHowItWorks();
    renderEvents();
    renderAthlete();
    updateTabBadge();
    if(corruptKeys.length){
      toast('Some saved data could not be read and was reset (' + corruptKeys.slice(0,4).join(', ') +
        (corruptKeys.length > 4 ? '…' : '') + '). A copy of the unreadable data was kept on this device.', 'warn', 10000);
    }
  } catch(e){
    console.error(e);
    showFatal(e);
    return;
  }
  syncInit();
  requestPersistentStorage();
  maybeRemindBackup();
  // The proxy path refreshes itself, so a once-a-day background sync keeps
  // "did I actually train?" evidence current without a button press.
  if(stravaCanRefresh() && settings.stravaLastSync !== todayStr) stravaSync(null, {silent:true});
})();
