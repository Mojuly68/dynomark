// What each built-in exercise is and how to do it, in plain words for climbers new to training.

export interface ExerciseGuide {
  /** One line for lists. */
  short: string;
  /** What it is and what it's for. */
  what: string;
  steps: string[];
  tip: string;
  /** Gear or wall needed. */
  need: string;
}

export const EXERCISE_GUIDES: Record<string, ExerciseGuide> = {
  'ex-maxhang': {
    short: 'Short, heavy hangs from a small edge',
    what: 'A short hang from a 20 mm edge (about one finger pad deep) with as much weight as you can hold well. It builds finger strength.',
    steps: ['Warm your fingers up first with easy climbing and light hangs.', 'Hold the edge with four fingers, half crimp or open hand. Keep your shoulders pulled down and your arms almost straight.', 'Hang about 10 seconds. You should be able to hold 2 or 3 seconds more.', 'Rest 3 minutes between hangs. Log the weight you added, or a negative number if a band or pulley helps you.'],
    tip: 'Stop at any sharp finger or pulley pain. If you have climbed for less than a year or two, start with your feet on the floor taking some weight.',
    need: 'Hangboard with a 20 mm edge',
  },
  'ex-repeaters': {
    short: 'Hang 7 seconds, rest 3, repeat',
    what: 'Seven seconds of hanging and three seconds of rest, six times in a row. That is one set. It builds finger endurance and strength.',
    steps: ['Choose an edge and a weight you can hold for the whole set.', 'Hang 7 seconds with shoulders engaged.', 'Let go or stand for 3 seconds, shake out, then hang again.', 'Do 6 hangs for one set, then rest 3 minutes.'],
    tip: 'Keep the same grip for all six hangs. If your grip starts to open up, take weight off.',
    need: 'Hangboard',
  },
  'ex-fingerboard': {
    short: 'A mix of hangs on different holds',
    what: 'A free session on the hangboard: different edges, slopers and grip widths, logged by time under tension.',
    steps: ['Start on the biggest holds and work to smaller ones.', 'Hang 5 to 10 seconds on each, with good form.', 'Change the hold or grip on every hang.', 'Log the total seconds you hung in each set.'],
    tip: 'Quality beats quantity. Finish while your fingers still feel fresh.',
    need: 'Hangboard',
  },
  'ex-deadhang': {
    short: 'Hang from a bar or big hold for time',
    what: 'A simple two-arm hang from a pull-up bar or a big jug. It builds grip endurance and shoulder strength.',
    steps: ['Hold the bar a little wider than your shoulders.', 'Pull your shoulders down away from your ears: hang actively, don’t sag.', 'Keep your ribs down and legs still.', 'Hang until your form starts to slip, then step off.'],
    tip: 'Step down from a box or the floor rather than dropping.',
    need: 'Pull-up bar or big holds',
  },
  'ex-grip': {
    short: 'Lift a block held between thumb and fingers',
    what: 'Pinch a block between your thumb and fingers and lift a weight off the floor. It trains the thumb and pinch grip.',
    steps: ['Clip a weight under the pinch block.', 'Stand tall over it with a straight arm, fingers on one side and thumb on the other.', 'Squeeze, then stand up to lift the weight a few centimetres.', 'Hold 2 or 3 seconds, lower slowly, then swap hands.'],
    tip: 'Lift with your legs and a flat back; only your grip should be near its limit.',
    need: 'Pinch block and weights',
  },
  'ex-pullup': {
    short: 'Pull your chin over the bar',
    what: 'The classic pull-up. It builds the back and arm strength you use on steep climbs.',
    steps: ['Hang with palms facing away, hands just wider than your shoulders.', 'Pull your shoulders down first, then drive your elbows to your ribs.', 'Bring your chin over the bar without swinging.', 'Lower all the way down with control.'],
    tip: 'Can’t do one yet? Loop a band under your feet, or jump up and lower slowly for 5 seconds.',
    need: 'Pull-up bar',
  },
  'ex-wpullup': {
    short: 'Pull-ups with extra weight',
    what: 'A pull-up with weight hanging from a belt or harness. For when you can do about eight clean pull-ups.',
    steps: ['Clip the weight to a belt or your harness so it hangs between your legs.', 'Start from a still hang with shoulders engaged.', 'Pull until your chin clears the bar.', 'Lower slowly and stop the weight swinging before the next rep.'],
    tip: 'Add weight in small steps and stop one rep before your form breaks.',
    need: 'Pull-up bar, belt and weights',
  },
  'ex-row': {
    short: 'Pull your chest to a low bar, heels on the floor',
    what: 'A pull-up lying under a low bar or rings, with your heels on the floor. It balances all the overhead pulling in climbing.',
    steps: ['Set a bar or rings at about waist height and lie under it.', 'Hold on with straight arms, body in one straight line from heels to head.', 'Pull your chest to the bar and squeeze your shoulder blades together.', 'Lower slowly until your arms are straight.'],
    tip: 'Too hard? Bend your knees or raise the bar. Too easy? Put your feet on a box.',
    need: 'Low bar, rings or a suspension trainer',
  },
  'ex-fl': {
    short: 'Hang with your knees tucked and your back level',
    what: 'The first step to a front lever: hanging from a bar with straight arms, knees tucked in and your back level with the floor. It builds the core tension that keeps your feet on steep walls.',
    steps: ['Hang from a bar with straight arms.', 'Pull your knees to your chest.', 'Lean back and push the bar toward your hips until your back is level.', 'Hold for time, then lower with control.'],
    tip: 'Keep your arms straight. To make it harder, move your knees away from your chest.',
    need: 'Pull-up bar or rings',
  },
  'ex-legs': {
    short: 'Hang and lift your legs',
    what: 'Hang from a bar and lift your legs in front of you. It helps you get your feet back on when they cut loose.',
    steps: ['Hang with your shoulders pulled down.', 'Tilt your hips and lift your legs without swinging.', 'Go to hip height, or all the way to the bar if you can.', 'Lower slowly.'],
    tip: 'Start with bent knees and straighten your legs as you get stronger.',
    need: 'Pull-up bar',
  },
  'ex-pushup': {
    short: 'Press yourself up from the floor',
    what: 'A press from the floor. Climbing is nearly all pulling, so pushing keeps shoulders and elbows healthy.',
    steps: ['Hands under your shoulders, body in one straight line.', 'Lower until your chest almost touches the floor, elbows at about 45 degrees.', 'Press back up and push the floor away at the top.', 'Keep your hips level the whole time.'],
    tip: 'Put your hands on a bench to make it easier.',
    need: 'Floor',
  },
  'ex-press': {
    short: 'Press a weight from your shoulders to overhead',
    what: 'Press a bar or dumbbells from your shoulders to over your head. It builds shoulder strength to balance your pulling.',
    steps: ['Stand with the weight at your shoulders, elbows just in front.', 'Squeeze your glutes and keep your ribs down.', 'Press straight up until your arms are locked out.', 'Lower slowly back to your shoulders.'],
    tip: 'Don’t lean back to finish a rep. Use less weight instead.',
    need: 'Barbell or dumbbells',
  },
  'ex-mobility': {
    short: 'Move your hips side to side and open them up',
    what: 'Slow side-to-side lunges and hip openers. Open hips get you closer to the wall and make high steps easier.',
    steps: ['Stand with your feet wide, toes slightly out.', 'Shift over one leg and bend that knee, keeping the other leg straight.', 'Sink as low as is comfortable, pause and breathe out.', 'Move slowly to the other side. Keep going for the time.'],
    tip: 'A stretch is fine, pinching in the front of the hip is not. Stay a bit higher if you feel it.',
    need: 'Floor',
  },
  'ex-arc': {
    short: 'Easy, non-stop climbing for 20 to 45 minutes',
    what: 'ARC means easy climbing without a break, long enough to build a light, steady pump. It builds base endurance.',
    steps: ['Pick terrain two or three number grades below your limit, with lots of holds.', 'Climb up, down and sideways without stepping off.', 'Keep a pump of about 4 out of 10: you can still talk.', 'Go for 20 minutes, building up to 45.'],
    tip: 'Getting too pumped? Find a rest or bigger holds, and keep moving.',
    need: 'Climbing wall or auto-belay',
  },
  'ex-4x4': {
    short: '4 problems back to back, 4 rounds',
    what: 'Climb four boulder problems in a row without rest, take a break, and repeat for four rounds. It builds power endurance for long cruxes.',
    steps: ['Choose four problems you can always send, two or three grades below your limit.', 'Climb all four back to back, walking straight to the next one.', 'Rest about 4 minutes.', 'Do four rounds. Log how many problems you topped.'],
    tip: 'Falling in round one means the problems are too hard. Falling in round four is about right.',
    need: 'Bouldering wall',
  },
  'ex-campus': {
    short: 'Climb ladder rungs with no feet',
    what: 'Move up wooden rungs using only your hands: start on rung 1, reach to 3, then to 5. It builds explosive power.',
    steps: ['Start with both hands on rung 1, feet off.', 'Pull and reach one hand to rung 3.', 'Pull through and reach the other hand to rung 5.', 'Match or drop down, rest, and lead with the other hand.'],
    tip: 'For experienced climbers only (about 2 years or more). Very hard on fingers and elbows: warm up well, keep sets short.',
    need: 'Campus board',
  },
};
