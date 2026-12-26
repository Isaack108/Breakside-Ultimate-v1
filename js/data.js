// The exercise bank and the fixed tables the planner reads. No state, no page access.
// Exercise ids and list order are data: they drive saved ticks, swaps and rotation.

export const COLORS = {
  orange: { label:'Orange', hex:'#E08A34', dim:'rgba(224,138,52,0.16)', desc:'Strength & Power' },
  skill:  { label:'Skill',  hex:'#8A6FD1', dim:'rgba(138,111,209,0.16)', desc:'Throwing, Footwork & Contested Disc' },
  blue:   { label:'Blue',   hex:'#3E7CB8', dim:'rgba(62,124,184,0.16)', desc:'Aerobic & Anaerobic Capacity' },
  red:    { label:'Red',    hex:'#C6413E', dim:'rgba(198,65,62,0.16)', desc:'Max CNS / Plyo / Speed' },
  prevention: { label:'Prevention', hex:'#D8C24A', dim:'rgba(216,194,74,0.16)', desc:'Warm-Ups, Landing, Hamstrings, Groin, Ankles & Arm Care' },
  green:  { label:'Recovery', hex:'#4C9A6A', dim:'rgba(76,154,106,0.16)', desc:'Mobility, Tissue Work, Core & Breathing' }
};
// Intra-day sequencing: max-CNS work first, then skill quality while fresh,
// then strength, then conditioning, then Nordics and ankle work, then recovery. The
// rest of Prevention, warm-ups and landing drills, comes before all of it.
export const COLOR_ORDER = ['red','skill','orange','blue','prevention','green'];
export const TRAINABLE = ['orange','red','blue','skill'];

// `tier` on a category or an exercise hides it until that stage: 'build' or 'advanced', whose
// gates are in the Athlete tab. Everything untagged is Foundation's. In Build, `step` names
// the step it also waits for (see engine/build.js), and `replaces` is the exercise it then
// takes over from. A `placed` category goes on days by rules of its own.
export const EXERCISES = {
  // `vol` here is what Advanced does. engine/lifting.js sets the doses of the lifting steps.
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
    ]},
    // Foundation's and Build's lifts, easiest first. engine/lifting.js picks one of each kind
    // for a session, and SHARED_LIFTS below adds the lifts Advanced has too.
    { key:'lift_squat', label:'Squat', units:1, placed:true, list:[
      {id:'o23', name:'Goblet Squat', vol:'3x8', ben:'Teaches a deep, upright squat with a light weight'},
      {id:'o24', name:'Split Squat', vol:'3x8/side', ben:'Single-leg strength for cuts and stops, with or without weights'}
    ]},
    { key:'lift_hinge', label:'Hinge', units:1, placed:true, list:[
      {id:'o26', name:'Single-Leg Glute Bridge', vol:'3x8/side', ben:'Hip strength with no equipment and little load on your back'},
      {id:'o25', name:'Dumbbell Romanian Deadlift', vol:'3x8', ben:'Teaches the hip hinge and strengthens your hamstrings'},
      {id:'o31', name:'Barbell Romanian Deadlift', vol:'3x6', ben:'Heavier hamstring and hip strength for sprinting'}
    ]},
    { key:'lift_push', label:'Push', units:1, placed:true, list:[
      {id:'o27', name:'Push-Up', vol:'3x8', ben:'Pushing and trunk strength with no equipment'},
      {id:'o28', name:'Dumbbell Overhead Press', vol:'3x8', ben:'Shoulder strength for throwing and reaching high'}
    ]},
    { key:'lift_pull', label:'Pull', units:1, placed:true, list:[
      {id:'o30', name:'Backpack Row', vol:'3x8/side', ben:'Back and arm strength with no gym'},
      {id:'o29', name:'Lat Pulldown', vol:'3x8', ben:'Builds up to pull-ups'}
    ]}
  ],
  red: [
    // Acceleration leads: most cuts in ultimate are 5-20 m, and a full speed
    // day used to repeat the top-speed block instead of training the start.
    // engine/speed.js sets how far r15 goes; `vol` here is only the range the bank shows.
    { key:'acceleration', label:'Acceleration', units:1, list:[
      {id:'r15', name:'Acceleration Sprints (10-20m)', vol:'6x10-20m, 90-120s rest', ben:'First-step quickness — most cuts in ultimate are short'},
      {id:'r16', name:'Falling Starts to 10m', vol:'6x10m, 90-120s rest', ben:'Forward lean and first-step drive out of a stance'},
      // `swapOnly` keeps it out of the rotation: engine/check-in.js adds it after two trimmed speed days.
      {id:'r23', name:'Build-Up Runs', vol:'3x30-40m, walk-back rest', swapOnly:true, ben:'Keeps some fast running in when low check-ins have cost you two speed days'}
    ]},
    // The maximal sprints are Advanced. Foundation gets only the relaxed flying 10s, which
    // engine/speed.js adds and doses, so `swapOnly` keeps them out of the rotation.
    { key:'top_speed', label:'Top-End Speed', units:2, list:[
      {id:'r1', name:'Max Velocity Sprints', vol:'4-6x, 3-5min rest', tier:'advanced', ben:'Top-end speed — separating deep for hucks'},
      {id:'r2', name:'Flying 30s', vol:'4x30m fly, 4 min rest', tier:'advanced', ben:'Maximal velocity exposure with a run-in'},
      {id:'r11', name:'Resisted Sled Sprints (10% BW)', vol:'5x20m, full rest', tier:'advanced', ben:'Horizontal force production for the first three steps'},
      {id:'r12', name:'Band-Assisted Overspeed Sprints', vol:'4x30m, 4 min rest', tier:'advanced', ben:'Supramaximal stride rate — raises the speed ceiling'},
      {id:'r24', name:'Relaxed Flying 10s', vol:'2-4x10m fly, 4 min rest', swapOnly:true, ben:'Your first fast running, kept relaxed and built up slowly'},
      {id:'r25', name:'Fast Flying 10s', vol:'3-4x10m fly, 4-5 min rest', tier:'build', swapOnly:true, ben:'Close to top speed for a moment at a time, once relaxed runs are routine'},
      {id:'r26', name:'Fast Flying 20s', vol:'3-4x20m fly, 5 min rest', tier:'build', swapOnly:true, ben:'Holds near-top speed for longer, for deep cuts and deep defense'}
    ]},
    // The two maximal jumps here are Advanced: Foundation gets easier versions in
    // the landing block (under prevention).
    { key:'deceleration', label:'Deceleration', units:1, list:[
      {id:'r6', name:'Broad Jump to Stick', vol:'4x3', tier:'advanced', ben:'Deceleration & layout-landing safety'},
      {id:'r7', name:'Deceleration Sprints', vol:'6x15m, 3-step stop', ben:'Trains eccentric braking'},
      {id:'r8', name:'Lateral Bound to Stick', vol:'3x4/side', tier:'advanced', ben:'Single-leg absorption, ankle/knee resilience'}
    ]},
    { key:'multidirectional_cod', label:'Multi-Directional COD', units:1, list:[
      {id:'r9', name:'5-10-5 Pro Agility', vol:'4-6 reps', tier:'build', step:'turns', ben:'Multi-directional COD under game angles'},
      {id:'r10', name:'Cutting Drill vs. Cone', vol:'6-8 reps', ben:'Planned cuts with a clean plant, before any at full speed'},
      {id:'r31', name:'Full-Speed 90° Cuts', vol:'6-8 reps, 90s rest', tier:'build', step:'cuts', replaces:'r10', ben:'The cut you use in games, planned, at the speed you use it'}
    ]},
    // Every reactive jump is Advanced. Listed last, so a speed session cut to two
    // units keeps the stopping and landing work and drops this.
    { key:'contrast_reactive', label:'Advanced Reactive Work', units:2, tier:'advanced', list:[
      {id:'r20', name:'Depth Jump to Sprint Complex', vol:'4x(3 depth jumps + 20m sprint)', ben:'Potentiated acceleration — the deep-cut launch'},
      {id:'r21', name:'Heavy Sled Push to Free Sprint', vol:'4x(15m sled + 20m free)', ben:'Contrast accel — force then velocity'},
      {id:'r22', name:'Trap Bar Jump to Flying 20', vol:'4x(3 jumps + 20m fly), 4 min rest', ben:'Loaded jump potentiation into max velocity'},
      {id:'r13', name:'Depth Jump to Hurdle Hop', vol:'4x4, full rest', tier:'advanced', ben:'Chains absorption straight into re-projection'},
      {id:'r14', name:'Single-Leg Depth Drop to Bound', vol:'3x3/side', tier:'advanced', ben:'Highest-demand reactive work — needs a real landing base'},
      {id:'r3', name:'Depth Jumps', vol:'3x5, <0.2s contact', ben:'Reactive strength — explosive first-step cuts'},
      {id:'r4', name:'Drop Catch / Reactive Bound', vol:'3x5', ben:'Elastic tendon stiffness, quick re-accel'},
      {id:'r5', name:'Single-Leg Bound', vol:'3x4/side', ben:'Explosive power, layout push-off strength'}
    ]},
    // Build's harder jumps, two feet before one. Which days get them, and how many, is in
    // engine/build.js; `vol` here is only the range the bank shows.
    { key:'build_jumps', label:'Jumps', units:1, tier:'build', placed:true, list:[
      {id:'r27', name:'Low Hurdle Hops', vol:'3-4x4-6', ben:'Quick two-foot rebounds, the first step up from landing drills'},
      {id:'r28', name:'Two-Step Approach Jumps', vol:'3-4x4-6', ben:'Turns a short run into height, for discs in the air'},
      {id:'r29', name:'One-Leg Hop Over and Stick', vol:'2-3x3-4/side', ben:'One-leg landing control from a bigger hop than the landing drills'},
      {id:'r30', name:'Side Bound and Back', vol:'2-3x3-4/side', ben:'A quick change of direction off one leg, at a short distance'}
    ]}
  ],
  blue: [
    // Repeat sprints come last in Build, before the season only (see engine/repeat-sprints.js).
    // The four with 180° turns while tired are `swapOnly` and in no swap menu, so they are
    // only seen on old days.
    { key:'rsa', label:'Repeat Sprints', units:2, list:[
      {id:'b1', name:'Repeat Sprints (20 m)', vol:'2x(6x20m), 30s rest, 3 min between sets', tier:'build', step:'repeats', ben:'Sprint after sprint without slowing down, as late in a long point'},
      {id:'b8', name:'Suicide Sprints (10-20-30m)', vol:'6 reps, 30s rest', tier:'advanced', swapOnly:true, ben:'RSA with progressive distance — mirrors variable cut lengths'}
    ]},
    { key:'shuttle_conditioning', label:'Shuttle Conditioning', units:2, tier:'advanced', list:[
      {id:'b2', name:'Shuttle Run Ladders', vol:'4-6 reps, 90s rest', swapOnly:true, ben:'Repeated COD under fatigue'},
      {id:'b9', name:'300-Yard Shuttle Repeats', vol:'4 reps, 3 min rest', swapOnly:true, ben:'Longer-duration RSA, builds late-point fatigue resistance'}
    ]},
    { key:'aerobic_base', label:'Aerobic Base', units:1, list:[
      {id:'b4', name:'Long Aerobic Run/Bike', vol:'30-40 min Z2', ben:'Capillary density, faster between-point recovery'},
      {id:'b10', name:'Easy Bike or Swim (Z2)', vol:'30-40 min Z2', ben:'Aerobic base with no impact, easy on legs sore from practice'}
    ]},
    { key:'tempo', label:'Tempo Runs', units:1, list:[
      {id:'b3', name:'Tempo Runs (under 70%)', vol:'10x100m, 30s rest', ben:'Aerobic base without excess CNS cost'}
    ]},
    { key:'alt_modality', label:'Low-Impact Alternative', units:1, list:[
      {id:'b5', name:'Bike Sprint Intervals', vol:'8x15s, 45s rest', ben:'RSA stimulus, zero eccentric loading'},
      {id:'b6', name:'Assault Bike / Row Tabata', vol:'8x20s/10s', ben:'Anaerobic glycolytic capacity'}
    ]},
    { key:'game_specific', label:'Game-Specific', units:1, list:[
      {id:'b7', name:'Small-Sided Games (3v3)', vol:'4x4 min, 2 min rest', ben:'Sport-specific conditioning + decisions under fatigue'},
      // `swapOnly`: never planned, only offered in the swap menu (see engine/speed.js).
      {id:'b23', name:'Relaxed 20 m Repeats (no group)', vol:'2x(5x20m), 40-60s rest, 3 min between sets', swapOnly:true, ben:'Straight, relaxed running for when there is nobody to play with'}
    ]},
    { key:'game_sim_rsa', label:'Game-Simulated RSA', units:2, tier:'advanced', list:[
      {id:'b20', name:'Point-Length Repeats (your logged points)', dyn:'point_repeat', vol:'', ben:'Work:rest built from your real logged point lengths, not a generic interval'},
      {id:'b21', name:'Point-Length Shuttle Sim', dyn:'point_shuttle', vol:'', swapOnly:true, ben:'Same duration as your actual points, with COD inside every rep'},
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
      {id:'s16', name:'Huck Reads to a Moving Cutter', vol:'20 throws, 2 shapes', tier:'advanced', ben:'Leading a live cutter, not a cone'},
      // Only for Easy days (see engine/check-in.js).
      {id:'s19', name:'Easy Throwing', vol:'10-15 min, up to 20 yd', swapOnly:true, ben:'Keeps your touch on a day when your body needs a rest'}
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
      {id:'s11', name:'Sky / Jump-Timing Reps', vol:'8-10 jump catches', tier:'advanced', ben:'Reads the disc at height and times the takeoff'},
      {id:'s12', name:'Box-Out & Body Position', vol:'6x2/side', ben:'Wins the space before the disc arrives'},
      {id:'s13', name:'One-Hand / Off-Balance Catches', vol:'3x15', ben:'Catch reliability when two hands are not an option'},
      {id:'s18', name:'Layout D Timing (live thrower)', vol:'10-12 reps', tier:'advanced', ben:'Bid timing at full speed — high-impact, needs a landing base'}
    ]},
    { key:'disc_conditioning', label:'Disc-in-Hand Conditioning', units:1, list:[
      {id:'s14', name:'Throw-and-Chase Continuous', vol:'6x60s, 60s rest', ben:'Holds skill quality under aerobic fatigue'},
      {id:'s15', name:'2-Person Marking Ladder', vol:'5x45s', ben:'Marking footwork while breathing hard'}
    ]}
  ],
  // The week places all of this by its own rules (warm-ups, landing days and
  // PREHAB_PER_WEEK in engine/planner.js), so Prevention has no units.
  prevention: [
    { key:'warm_up', label:'Warm-Up', units:1, list:[
      {id:'g15', name:'Field Warm-Up', vol:'10-12 min', ben:'Raises temperature and builds up to fast running; structured warm-ups cut injuries by about a third in field sports'},
      {id:'g16', name:'Gym Warm-Up', vol:'8-10 min', ben:'Mobility and ramp-up sets before the first lift'}
    ]},
    // Foundation's landing block. Which drills a day gets, and how much of each,
    // is in engine/landing.js; `vol` here is only the range the bank shows.
    { key:'landing', label:'Landing', units:1, list:[
      {id:'g17', name:'Snap-Down', vol:'5-10 landings', ben:'Teaches a quiet, balanced landing before any real jumping'},
      {id:'g18', name:'Jump and Stick', vol:'6-12 landings', ben:'Two-foot landing control — landing practice is among the best-supported knee protection'},
      {id:'g19', name:'One-Leg Hop and Stick', vol:'3-8 a side', ben:'Single-leg landing control for cuts and layout takeoffs'},
      {id:'g20', name:'Skater Hop to Stick', vol:'3-8 a side', ben:'Sideways landing control, the position a hard cut puts you in'},
      {id:'g21', name:'Pogo Hops', vol:'8-12 small hops', ben:'Easy spring for the calves and Achilles'},
      {id:'g22', name:'Low Box Jump (step down)', vol:'8-12 jumps', ben:'Takeoff practice with a soft landing on top of the box'}
    ]},
    { key:'posterior_chain_prehab', label:'Hamstrings & Groin', units:2, list:[
      {id:'g1', name:'Nordic Curl (eccentric only)', vol:'3x3-5 slow', ben:'#1 evidence-backed hamstring-strain preventer'},
      {id:'g2', name:'Copenhagen Plank (bent-knee)', vol:'3x20-30s/side', ben:'Adductor resilience, prevents groin strains'}
    ]},
    { key:'ankle_calf', label:'Ankle & Calf Resilience', units:1, list:[
      {id:'g13', name:'Single-Leg Balance Reach', vol:'2x6 reaches/side', ben:'Ankle and knee control; balance training cuts ankle sprains'},
      {id:'g14', name:'Single-Leg Calf Raise (straight + bent knee)', vol:'2x12/side each', ben:'Calf and soleus strength for cutting, jumping and the Achilles'}
    ]},
    // Before a practice or game, one tick for each part, so a limit or a low check-in can
    // take out one and leave the rest. Which parts a day gets is in engine/practice.js.
    { key:'session_warm_up', label:'Practice & Game Warm-Up', units:1, list:[
      {id:'g23', name:'Jog and Skip', vol:'3 min', ben:'Raises your temperature before any fast running'},
      {id:'g24', name:'Dynamic Mobility', vol:'5/side each', ben:'Opens the hips, hamstrings and ankles for cutting and throwing'},
      {id:'g25', name:'Single-Leg Balance', vol:'2x20s/side', ben:'Ankle and knee control; balance training cuts ankle sprains'},
      {id:'g26', name:'Planned Cuts', vol:'3 each way', ben:'Rehearses stopping and turning before a defender makes you do it'},
      {id:'g27', name:'Warm-Up Build-Ups', vol:'3x30-40m, walk-back rest', ben:'Takes you close to top speed in steps, so the first sprint of the session is not a shock'},
      {id:'g28', name:'Easy Warm-Up Runs', vol:'3x30-40m, walk-back rest', ben:'Warms you up when sprinting is off the table'}
    ]},
    { key:'arm_care', label:'Arm Care', units:1, list:[
      {id:'g29', name:'Band External Rotation', vol:'2x12/side', ben:'Strengthens the small shoulder muscles that slow your arm after a throw'},
      {id:'g30', name:'Prone Y/T Raises', vol:'2x8 each shape', ben:'Shoulder-blade control for hucks, pulls and overhead catches'},
      {id:'g31', name:'Towel Squeeze', vol:'2x10/side, 3s hold', ben:'Grip and forearm strength for forehands'},
      // Offered in place of the band work (see extraSwaps in engine/speed.js).
      {id:'g32', name:'Lying External Rotation (no band)', vol:'2x12/side', swapOnly:true, ben:'The same shoulder work without a band'}
    ]}
  ],
  // Recovery. Its key is still the color it had with Prevention, because saved days hold it.
  green: [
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
    ]}
  ]
};
// Lifts Foundation, Build and Advanced share, in their places in the lists above.
const SHARED_LIFTS = { lift_squat:['o4', 'o2', 'o3', 'o6', 'o7'], lift_hinge:['o1', 'o31', 'o5'], lift_push:['o10', 'o11'], lift_pull:['o9', 'o29', 'o8'] };
Object.entries(SHARED_LIFTS).forEach(([key, ids])=>{
  const cat = findCategory('orange', key);
  cat.list = cat.list.filter(ex=>ids.indexOf(ex.id) < 0).concat(ids.map(findExercise));
});

// How to do each exercise: short cues (setup, the movement, the key safety
// point), shown when you tap an exercise in the Exercise Bank and in the panel
// that opens when you tap an exercise in a workout. Keyed by exercise id; an
// exercise without an entry just shows no cues.
// The field warm-up's last step while top-speed sprinting or the groin is skipped (see
// howToSteps in engine/limits.js): its build-up runs would be the fastest running of the day.
export const EASY_WARM_UP_STEP = 'Activation, then easy running: 10 glute bridges and, if they don\'t hurt, 10 sideways steps each way with a band around your ankles (or 10 lateral lunges), then 3–4 easy runs at under 70%, relaxed and pain-free. These replace the build-up runs while your injury limit is on.';
// Its first step while the groin is skipped: nothing sideways.
export const STRAIGHT_WARM_UP_STEP = 'Jog easily for 2–3 minutes, then do easy skips and backpedals across about 20 m, straight ahead only. Leave out side shuffles, carioca and any other sideways running while your injury limit is on.';
export const HOW_TO = {
  // Orange — strength & power
  o1: ['Stand in the middle of the bar, feet hip-width. Push your hips back and bend your knees to grip the handles, chest up and back flat.',
       'Take a big breath, brace your stomach and push the floor away until you stand tall. Hips and shoulders rise together.',
       'Lower by pushing your hips back first, and reset your brace every rep. Never let your lower back round.'],
  o2: ['Rest the bar on the front of your shoulders with your fingertips under it (or arms crossed), elbows high and pointing forward.',
       'Brace, then sit straight down between your heels with your chest up and knees tracking over your toes.',
       'Go as deep as you can while your back stays flat and your elbows stay up, then drive up through the whole foot.',
       'Set safety pins just below your lowest point. If a rep fails without them, let the bar roll forward off your shoulders and step back.'],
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
       'Push through the front foot and bring the back leg through into the next step. Count each leg separately.'],
  o8: ['Hang with your hands just outside shoulder width and pull your shoulders down, away from your ears.',
       'Pull until your chin clears the bar, then lower all the way to a straight-arm hang. No kipping or swinging.',
       'If you cannot do 6 yet, use an assistance band, or do inverted rows under a bar with your body straight.'],
  o9: ['Put one hand and the same-side knee on a bench or sturdy chair, back flat, with the dumbbell hanging under your shoulder.',
       'Pull the dumbbell toward your hip, keeping your elbow close, and squeeze your shoulder blade back.',
       'Lower to a full stretch without twisting your torso. Weight too light? Pause at the top and take 3 seconds to lower.'],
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
  o23: ['Hold one dumbbell or kettlebell upright against your chest with both hands, feet about shoulder-width.',
        'Sit down between your heels, chest up and knees following your toes. Go as deep as you can with a flat back.',
        'Push the floor away to stand. No weight? Hold a loaded backpack to your chest. Too easy? Take 3 seconds to lower and pause for 2 at the bottom.'],
  o24: ['Step one foot well forward and keep it there. Stay up on the ball of the back foot.',
        'Lower straight down until your back knee nearly touches the floor, with the front knee over the middle of the foot.',
        'Push up through the front foot. Start with no weight, and hold dumbbells or wear a loaded backpack once your reps feel easy. Still easy? Take 3 seconds to lower, then put your back foot on a chair.'],
  o25: ['Stand tall with a dumbbell in each hand in front of your thighs, knees slightly bent.',
        'Push your hips straight back and slide the weights down your legs, back flat, until you feel your hamstrings stretch. That is usually just below the knee.',
        'Drive your hips forward to stand. If your lower back rounds, don\'t go as low. Weights too light? Take 3 seconds to lower.'],
  o26: ['Lie on your back with one foot flat on the floor and the other leg lifted.',
        'Push through the heel and lift your hips until your body is straight from shoulder to knee. Hold for a second.',
        'Lower slowly. Too hard? Use both feet. Too easy? Put your shoulders on a bench or sofa, then hold a loaded backpack on your hips.'],
  o27: ['Put your hands just wider than your shoulders, body straight from head to heels, stomach tight.',
        'Lower until your chest is just above the floor, elbows about 45° from your body, then push back up.',
        'Pick a height you could do 11 or 12 from: hands on a bench or table is easier, feet raised or a loaded backpack is harder.'],
  o28: ['Stand or sit tall with a dumbbell at each shoulder, stomach tight.',
        'Press both straight up until your arms are straight beside your ears. Don\'t lean back.',
        'Lower slowly to your shoulders, over 3 seconds if the weights feel light. If it pinches, turn your palms to face each other or press less far.'],
  o29: ['Sit with your thighs under the pads and hold the bar just wider than your shoulders.',
        'Pull your shoulders down, then bring the bar to the top of your chest, elbows pointing down. Don\'t swing back.',
        'Let it up slowly until your arms are straight.'],
  o30: ['Load a backpack with books or bottles. Put one hand on a chair or table and hinge forward with a flat back.',
        'Pull the bag toward your hip, keeping your elbow close, and squeeze your shoulder blade back.',
        'Lower to a full stretch without twisting. Add weight to the bag when it gets easy, then pause at the top and take 3 seconds to lower.'],
  o31: ['Stand tall holding a barbell just outside your thighs, knees slightly bent. Take it from a rack or lift it with a flat back.',
        'Push your hips straight back, keeping the bar against your legs and your back flat, until you feel your hamstrings stretch.',
        'Drive your hips forward to stand. Stop the set if your lower back starts to round.'],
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
        'Walk back and rest until 90–120 seconds have passed. Every rep is full effort; stop the set when you start to slow.'],
  r16: ['Stand tall on your toes and lean forward from the ankles, keeping your body straight.',
        'When you are about to fall, explode into a sprint for 10 m, driving your knees and arms.',
        'Rest 90–120 seconds between reps so every start is sharp.'],
  r23: ['Warm up first, but skip the build-up runs at the end of the warm-up: these replace them.',
        'Run 30–40 m, getting gradually faster: reach about 85% by the end of the first two and 90% on the last. Stay tall and relaxed, never all-out.',
        'Slow down gradually and walk back before the next one. Stop at any grab or tightness. Don\'t test it.'],
  r1: ['Warm up fully first, including 3–4 build-up runs at 70–90% speed.',
       'Accelerate over 20–30 m, then hold top speed for another 10–20 m. Run tall and relaxed, with fast arms and feet landing under your hips.',
       'Walk back and take the full 3–5 minutes of rest. Stop at any hamstring tightness, or when you start slowing down.'],
  r2: ['Set cones for a 20–30 m run-in, then a 30 m sprint zone.',
       'Build speed through the run-in so you reach the first cone near full speed, then sprint all-out through the zone.',
       'Slow down gradually after the last cone. Rest about 4 minutes between reps.'],
  r24: ['On flat grass or turf, mark a 20 m run-in and then a 10 m zone. Shoes will do. Leave at least 20 m clear after it.',
        'Build speed smoothly over the 20 m, then run the 10 m fast but relaxed: tall, loose jaw and shoulders, quick light steps. Never strain or chase your fastest time.',
        'Slow down gradually over at least 20 m. Never brake hard.',
        'Walk back and rest about 4 minutes. It feels long, but the next run needs fresh legs. Finish early if a run feels slower or tighter.'],
  r11: ['Load the sled to about 10% of your bodyweight so it still looks like sprinting, not a grind. Attach it at your waist.',
        'From a staggered start, lean forward and drive the ground back with powerful steps for 20 m.',
        'Walk back and rest fully between reps.'],
  r12: ['A partner in front holds a long elastic band attached to your waist, or use a very gentle downhill.',
        'Let the band pull you just faster than your normal top speed. Keep your steps quick and under you; do not overstride.',
        'Keep the assist light and rest about 4 minutes between reps. Stop if your form breaks down.'],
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
  r7: ['Run 15 m at a moderate speed, not a sprint.',
       'Stop completely within 2–3 steps: lower your hips, shorten your steps and lean back slightly.',
       'Finish in an athletic stance with knees over toes. Walk back and recover fully.'],
  r8: ['Stand on one leg and push off sideways like a speed skater, jumping as far as you can.',
       'Land on the other leg with hip and knee bent and knee over your toes, and hold for 2 seconds.',
       'Bound back the other way. That is one rep on each leg.'],
  r9: ['Mark three lines 5 yd apart and start straddling the middle line in an athletic stance.',
       'Sprint 5 yd to one side and touch the line, sprint 10 yd to the far line and touch it, then sprint 5 yd back through the middle.',
       'Stay low through the turns and plant on the outside foot. Alternate the starting direction and rest 60–90 seconds.'],
  r10: ['Run at a cone at a moderate speed, not a sprint. Plant on your outside foot and cut away at 45° or 90°.',
        'Drop your hips before the cut and keep your knee over your foot, not caving inward.',
        'Decide the direction and angle before you start, and do both sides. Walk back and recover fully.'],
  r31: ['Mark a cone 10 m away. Run at it at full speed, plant on your outside foot and cut away at 90°.',
        'Shorten your last two steps, drop your hips and keep your knee over your foot. Sprint 5 m out of the cut.',
        'Know the direction before you start, and do both sides. Walk back and rest 90 seconds. Stop when a plant slips or feels slow.'],
  r25: ['On flat grass or turf, mark a 20 m run-in and then a 10 m zone. Leave at least 20 m clear after it.',
        'Build speed over the run-in, then run the zone close to your top speed: tall, quick feet landing under your hips, face and shoulders loose. Fast, but never straining.',
        'Slow down gradually over at least 20 m. Never brake hard.',
        'Walk back and rest 4–5 minutes. Finish early if a run feels slower or tighter.'],
  r26: ['On flat grass or turf, mark a 20 m run-in and then a 20 m zone. Leave at least 20 m clear after it.',
        'Build speed over the run-in, then hold it close to your top speed through the zone: tall, quick feet landing under your hips, face and shoulders loose.',
        'Slow down gradually over at least 20 m. Never brake hard.',
        'Walk back and rest about 5 minutes. Finish early if a run feels slower or tighter.'],
  r27: ['Set 4–6 low hurdles, cones or rolled towels in a line, about 60–90 cm apart and no higher than 15 cm. Lines on the ground work too. Use grass or turf.',
        'Hop over them on both feet without stopping, at 70–80% effort. Land quietly on the balls of your feet with your knees over your toes, and bounce straight into the next.',
        'Stick the last landing for 2 seconds, then walk back and rest about a minute. Stop the set if your landings get loud or your knees cave in.'],
  r28: ['Take two or three quick steps, jump straight up off both feet and reach high with one hand, at 70–80% effort. No disc needed. Use grass or turf.',
        'Land quietly on both feet, hips back and knees over your toes, and hold for 2 seconds.',
        'Walk back between jumps and rest about a minute between sets. Lower the jump if a landing is loud or wobbly.'],
  r29: ['Stand on one leg behind a line, a rolled towel or a cone no higher than 15 cm. Use grass or turf.',
        'Hop forward over it at 70–80% effort and land on the same leg, quietly, with your knee over your toes and not caving inward. This is not for distance.',
        'Hold every landing for 2 seconds, then reset. Finish one leg before switching, and rest about a minute between sets. Use a line on the ground if you wobble.'],
  r30: ['Stand on one leg and push off sideways, about a metre, onto the other. Use grass or turf.',
        'As soon as you land, push straight back to where you started and stick that landing for 2 seconds. Keep your knee over your toes and your hips low.',
        'One landing on each leg is one rep a side. Start on the other leg next set, and rest about a minute between sets. Shorten the bound if you wobble.'],
  r20: ['Do 3 quality depth jumps from a low box.',
        'Walk to your start line and sprint 20 m all-out from a staggered start.',
        'Rest 3–4 minutes between rounds.'],
  r21: ['Push a heavy sled 15 m with a low body angle, driving hard with every step.',
        'Walk back to the start, then sprint 20 m with no load.',
        'Rest fully between rounds. The free sprint should feel light and fast.'],
  r22: ['With a light trap bar (about 20–30% of your deadlift), dip and jump as high as you can 3 times, landing softly each time.',
        'Then build up over about 20 m and sprint all-out through a 20 m zone.',
        'Rest about 4 minutes between rounds.'],

  // Blue — conditioning
  b1: ['Mark 20 m in a straight line on grass or turf. Warm up fully first, then sprint it from a standing start.',
       'Slow down gently past the line and walk back. Go again 30 seconds after you finished. Six sprints are one set.',
       'Rest 3 minutes between sets. Every sprint should be nearly as fast as your first: if you slow down a lot, rest longer or stop there.'],
  b8: ['Set cones at 10, 20 and 30 m.',
       'Sprint to 10 m and back, 20 m and back, then 30 m and back. That is one rep.',
       'Touch each line and turn low and hard. Rest 30 seconds between reps.'],
  b2: ['Set cones at 5, 10, 15 and 20 yd.',
       'Sprint to the first cone and back, then the second and back, and so on up the ladder.',
       'Turn low and under control every time. Rest 90 seconds between ladders.'],
  b9: ['Mark two lines 25 yd apart.',
       'Sprint there and back 6 times (12 lengths, 300 yd) as fast as you can, touching each line.',
       'Write down each time and rest 3 minutes.'],
  b3: ['Run 100 m at under 70% of top speed: easy, smooth and relaxed, never a sprint.',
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
       'Repeat 8 times. There is no impact, so this is a good choice when your legs are beat up.',
       'No bike? Swap this for a run in the swap menu.'],
  b6: ['Warm up for 5–10 minutes.',
       'Go all-out for 20 seconds, then rest 10 seconds, for 8 rounds (4 minutes total).',
       'On a rower, drive with legs, then body, then arms, and return in the reverse order.',
       'No bike or rower? Swap this for a run in the swap menu.'],
  b7: ['Play 3-on-3 ultimate on a small field, about 20 by 30 yd, with small end zones.',
       'Play 4-minute games at full intensity with 2 minutes of rest between them.',
       'Use a short stall count (such as 6) to force quick decisions.',
       'Nobody to play with? After 4 trained weeks, the swap menu offers solo runs instead.'],
  b23: ['Mark 20 m in a straight line on grass or turf. Warm up fully first.',
        'Run it strong but relaxed: tall, loose shoulders, no turn at the end. This is not a sprint.',
        'Walk back and rest 40–60 seconds between runs. Do 5, rest 3 minutes, then do 5 more. Stop if a muscle grabs or feels tight.'],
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
  s1: ['With a partner or a target, throw 6 backhands from the shortest distance on the card, then move back 5 yd each set, up to the longest.',
       'Power comes from your legs and hips: step out, turn the hips, then pull the arm through and snap the wrist.',
       'Only move back while the throws stay flat and accurate. Stop if your shoulder or elbow hurts.'],
  s2: ['With a partner or a target, throw 6 forehands from the shortest distance on the card, then move back 5 yd each set, up to the longest.',
       'Use a two-finger grip, step out, lead with the elbow and snap the wrist. Power comes from the hips and wrist, not a big arm swing.',
       'Keep the outside edge slightly down so the disc does not flutter. Stop if your shoulder or elbow hurts.'],
  s3: ['A partner marks you at arm length, forcing one way.',
       'Fake, then pivot wide and low to throw inside-out and around breaks, releasing past the marker.',
       'Throw to both sides in every set, as many as the card says, and switch the force between sets. Stop if your shoulder or elbow hurts.'],
  s4: ['From 10–15 yd, throw with your non-throwing hand, backhand and forehand.',
       'Do each shape in every set (flat, inside-out, outside-in), as many times as the card says, with a clean release and lots of spin.',
       'Accuracy matters more than distance. Stop if your shoulder or elbow hurts.'],
  s5: ['Warm up your shoulder first. Start at the goal line with a 3-step approach.',
       'Turn your hips and throw for height and distance, with a slight angle so the disc hangs and lands in the field.',
       'Rest fully between pulls. Stop when your distance drops, or if your shoulder or elbow hurts.'],
  s19: ['Stand 10–20 yd from a partner, or throw into a net or an open field.',
        'Throw relaxed backhands and forehands at about half effort. Walk to pick up the disc: no running, jumping or diving.',
        'Stop if your shoulder or elbow hurts, or when you have had enough.'],
  s16: ['A partner runs deep cuts while you throw hucks with two different shapes, such as inside-out and outside-in.',
        'Release early as the cutter commits, and aim at space ahead of them, not at them.',
        'Needs a partner and a reliable long throw. Stop if your shoulder or elbow hurts.'],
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

  // Prevention and Recovery
  g1: ['Kneel on a pad with your ankles held by a partner or hooked under something solid.',
       'Keep a straight line from knees to head and lower yourself forward as slowly as you can, resisting with your hamstrings.',
       'Catch yourself with your hands and push back up. Expect soreness the first few times, so start with fewer reps.'],
  g2: ['Lie on your side with your top knee resting on a bench, sofa or sturdy chair and your forearm on the floor under your shoulder.',
       'Lift your hips until your body is straight from shoulders to knees, holding yourself up with the inner thigh of the top leg.',
       'Hold 20–30 seconds per side. Later, progress to the straight-leg version with your foot up there instead.'],
  g13: ['Stand on one leg with a soft knee and your hands on your hips.',
        'Reach the other foot as far as you can in front, out to the side and behind you, like the points of a Y, touching the ground lightly without putting weight on it.',
        'Keep the standing knee over your toes and the arch from collapsing. Make it harder by standing on a cushion or closing your eyes.'],
  g14: ['Stand on one foot on the edge of a step, holding a rail for balance.',
        'Rise as high as you can onto your toes, pause, then lower for 3 seconds until your heel is below the step.',
        'Do a set with your knee straight, then one with it bent to work the soleus. Hold a dumbbell, or wear a loaded backpack, once 12 feels easy.'],
  g3: ['Sit on the floor with both knees bent at 90°, one leg in front of you and one out to the side.',
       'Keeping your feet on the floor, rotate both knees over to the other side to switch positions.',
       'Sit tall and move slowly. Use your hands for support if you need to.'],
  g4: ['Circles (CARs): lift one foot and slowly draw the biggest circle you can with the ankle, 5 each direction, moving only the ankle.',
       'Banded mob: loop a band low around the front of your ankle, anchored behind you. In a half-kneel with that foot flat, rock the knee forward over your toes, heel down.',
       'Do 10 rocks per side. No band? Do the rocks without one.'],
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
        'Activation, then ramp up: 10 glute bridges and 10 sideways steps each way with a band around your ankles (or 10 lateral lunges), then 3–4 build-up runs to 80–90% before any sprinting or cutting.'],
  g16: ['Row, bike, jog or march on the spot easily for 3–5 minutes.',
        'Mobility, about 5 each side: 90/90 hip switches, ankle rocks and thoracic rotations.',
        'Ramp into your first lift with 2–3 lighter warm-up sets, adding weight each set (or starting with no weight). Leave out any warm-up set or movement that hurts.'],
  g17: ['Stand tall on your toes with your arms overhead.',
        'Drop fast into a quarter squat, swinging your arms down, and land flat-footed with your hips back and knees over your toes.',
        'Freeze for 2 seconds. It should be quiet and still before the next rep. Do it on grass or turf.'],
  g18: ['Stand with feet hip-width, swing your arms and jump forward a short way, at 70–80% effort.',
        'Land quietly on both feet, hips back and knees over your toes, not caving in.',
        'Hold for 2–3 seconds without moving your feet, then reset. If you wobble, jump shorter. Do it on grass or turf.'],
  g19: ['Stand on one leg and hop a short way forward, about one shoe length to start.',
        'Land on the same leg with your hip and knee bent and your knee over your toes.',
        'Hold for 2–3 seconds, then reset. Finish one leg before switching. If you cannot hold it, make the hop smaller.'],
  g20: ['Stand on one leg and hop a short way sideways onto the other, about half a metre to start. This is not a jump for distance.',
        'Land quietly with your hip and knee bent, knee over your toes and not caving inward.',
        'Hold for 2–3 seconds, then hop back the other way. One landing on each leg is one rep a side.'],
  g21: ['Stand tall with soft knees and hop on the spot on both feet, only a few centimetres high.',
        'Bounce from your ankles, landing on the balls of your feet, with quick, quiet contacts.',
        'Stay relaxed and stop if your calves or Achilles hurt. Do it on grass or turf.'],
  g22: ['Use a sturdy box 15–30 cm high. Stand just behind it with feet hip-width.',
        'Swing your arms, jump up and land softly with both whole feet on the box, knees over your toes. Hold for 2 seconds.',
        'Step down one foot at a time. Never jump down.'],
  g23: ['Jog easily for about 2 minutes, then skip and backpedal across about 20 m until 3 minutes are up.',
        'You should be warm and able to talk in full sentences.',
        'If your team runs its own warm-up, do this first, or add the balance and any landings after the team\'s running.'],
  g24: ['Do about 5 on each side: leg swings front to back, leg swings side to side, and walking lunges with a twist.',
        'Finish with 5 slow ankle rocks on each side, knee over your toes and heel down.',
        'Keep moving. These are not long stretches, and nothing should hurt.'],
  g25: ['Stand on one leg with a soft knee and your hips level.',
        'Hold for 20 seconds, then switch. Do each side twice.',
        'If that is easy, turn your head or have a teammate toss you a disc. Put your foot down before you wobble over.'],
  g26: ['Jog 5–8 m to a spot you have picked, plant on your outside foot and cut away at about 45 degrees.',
        'Sink your hips, keep your knee over your toes and push off hard but under control. Do 3 to each side.',
        'Start at about 60% and finish at about 80%. You always know which way you are going.'],
  g27: ['Run 30–40 m, speeding up smoothly the whole way. Slow down gradually after the line.',
        'Do the first at about 80%, the second at 85% and the third at 90%. None is all-out.',
        'Walk back between them. Stay tall and relaxed, and skip the last one if anything feels tight.'],
  g28: ['Run 30–40 m at under 70%, relaxed and straight ahead.',
        'Walk back and repeat until you have done 3.',
        'It should feel easy and pain-free. Stop if it does not.'],
  g29: ['Fix a light band at elbow height and stand side-on to it, with a rolled towel between your elbow and your ribs and your elbow bent to 90°.',
        'Turn your forearm slowly away from your body, pause, then take 3 seconds to come back. Your elbow stays on the towel.',
        'Do all 12 on one side, then the other. It should feel like easy work at the back of the shoulder. Stop if your shoulder or elbow hurts.'],
  g30: ['Lie face down with your forehead on a towel and your thumbs pointing up. No weight at first.',
        'Y: raise your arms overhead in a Y, squeezing your shoulder blades down and back, pause, then lower slowly. Do 8.',
        'T: do 8 more with your arms straight out to the sides. Keep your neck relaxed, and stop if your shoulder or elbow hurts.'],
  g31: ['Roll up a small towel and hold it in one hand with your arm by your side.',
        'Squeeze firmly for 3 seconds, then open your hand and spread your fingers wide. That is one rep.',
        'Do 10 on one side, then the other. Stop if your wrist, elbow or shoulder hurts.'],
  g32: ['Lie on your side with your bottom arm under your head and your top elbow resting on a rolled towel against your ribs, bent to 90°.',
        'Raise your forearm slowly toward the ceiling, pause, then take 3 seconds to lower it. Your elbow stays on the towel.',
        'Do all 12 on one side, then the other. Hold a full water bottle once 12 feels easy. Stop if your shoulder or elbow hurts.'],
  g12: ['Lie on your back with your hips close to a wall and your legs resting straight up it.',
        'Breathe slowly: about 4 seconds in through the nose and 6–8 seconds out.',
        'Stay for 8–10 minutes, then get up slowly.']
};

// Rough minutes per exercise including its rest, for the time estimate on each
// day. Anything missing counts as 8 minutes.
const EST_MIN = {
  o1:14, o2:14, o3:14, o4:12, o5:8, o6:8, o7:7, o8:9, o9:7, o10:9, o11:7, o12:5, o13:5, o16:6, o14:4, o15:5, o20:16, o21:16, o22:12,
  o23:8, o24:8, o25:8, o26:6, o27:6, o28:8, o29:8, o30:7, o31:11,
  r15:10, r16:10, r23:5, r1:22, r2:16, r11:14, r12:16, r24:14, r25:17, r26:20, r3:6, r4:6, r5:6, r13:8, r14:7, r6:6, r7:8, r8:5, r9:8, r10:8, r20:12, r21:12, r22:16, r27:5, r28:5, r29:5, r30:5, r31:12,
  b1:10, b8:6, b2:11, b9:17, b3:12, b4:35, b10:35, b5:8, b6:6, b7:22, b23:12, b20:10, b21:9, b22:15,
  s1:12, s2:12, s3:15, s4:12, s5:15, s16:15, s6:10, s7:8, s8:8, s9:6, s17:12, s10:12, s11:8, s12:8, s13:8, s18:12, s14:12, s15:8, s19:12,
  g1:6, g2:6, g3:4, g4:4, g5:3, g6:4, g7:8, g11:7, g9:4, g10:4, g8:8, g12:9, g13:5, g14:5, g15:11, g16:9, g17:2, g18:3, g19:3, g20:3, g21:2, g22:3, g23:3, g24:3, g25:1, g26:2, g27:3, g28:3, g29:2, g30:2, g31:2, g32:2
};
// `timeShare` is how much of the bank's sets a day has, for lifts with a lighter dose.
export const estMinutes = rows => Math.round(rows.reduce((sum, r)=> sum + (EST_MIN[r.ex.id] || 8) * (r.ex.timeShare || 1), 0));

// ---------- game intensity scale ----------
// blocksHeavy is now the actual gate for classifying a day as "blocked"
// (see dayClass) rather than a redundant level>2 comparison.
// buffersRed: no speed work the day before, and only accelerations the day after (fatigued hamstrings
// sprinting is the classic strain setup, and nobody sprints well into a game).
// buffersOrange: no heavy lifting either side. buffersOrangeEve: only the day
// before — the day after a medium game is a normal in-season lift day.
export const GAME_LEVELS = [
  { level:0, label:'No Game',                          abbr:'None',  hex:'#3a4145', green:0, blocksHeavy:false, buffersRed:false, buffersOrange:false, buffersOrangeEve:false },
  { level:1, label:'Easy jog or social pickup',  abbr:'Chill', hex:'#4C9A6A', green:1, blocksHeavy:false, buffersRed:false, buffersOrange:false, buffersOrangeEve:false },
  { level:2, label:'Easy, almost no sprinting',   abbr:'Light', hex:'#3E7CB8', green:1, blocksHeavy:false, buffersRed:false, buffersOrange:false, buffersOrangeEve:false },
  { level:3, label:'A normal practice or game, with some sprinting', abbr:'Medium',hex:'#E08A34', green:2, blocksHeavy:true,  buffersRed:true,  buffersOrange:false, buffersOrangeEve:true },
  { level:4, label:'Hard for most of it',   abbr:'High',  hex:'#C6413E', green:2, blocksHeavy:true,  buffersRed:true,  buffersOrange:true,  buffersOrangeEve:true },
  { level:5, label:'About 3 hours, several games, or conditioning added',  abbr:'Max',   hex:'#8A1F22', green:3, blocksHeavy:true,  buffersRed:true,  buffersOrange:true,  buffersOrangeEve:true }
];

export const SEASON_PHASES = {
  offseason: { label:'Off-Season', desc:'General prep — highest strength and skill volume, conditioning general.',
    mult:{ orange:1.2, red:1.0, blue:1.0, skill:1.25 } },
  preseason: { label:'Pre-Season', desc:'Specific prep — speed and conditioning come first, strength held.',
    mult:{ orange:1.0, red:1.15, blue:1.15, skill:1.0 } },
  inseason:  { label:'In-Season', desc:'Maintenance — strength volume drops, intensity (RPE) held. Games carry the load.',
    mult:{ orange:0.67, red:0.85, blue:0.85, skill:1.0 } },
  // Only from season dates, never set by hand. It has amounts of its own (see planner.js).
  postseason:{ label:'Post-Season', desc:'Recovery — one light lift and easy aerobic work, with no sprints, jumps or throwing drills.', mult:{} }
};

export const ORDERED_DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];

// Any category or exercise in the bank, whatever the current tier: frozen days
// name what they were built from.
export function findCategory(color, key){ return (EXERCISES[color] || []).find(c=>c.key === key) || null; }
// The color a category is in. Keys are unique across the bank.
export const colorOfCategory = key => Object.keys(EXERCISES).find(color=>findCategory(color, key));
export function findExercise(id){
  for(const color of Object.keys(EXERCISES)){
    for(const cat of EXERCISES[color]){ const f = cat.list.find(x=>x.id === id); if(f) return f; }
  }
  return null;
}
