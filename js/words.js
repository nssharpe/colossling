// What to do, said for fingers. Everything is written once, for keys and a mouse. On a touchscreen it goes through here on its
// way to the screen. tests/touch.test.js reads every line in the game and complains about any key or click left over.
import { byFinger } from './screen.js';

const SAY = [
  // The lessons, and being stuck on one.
  ['Move: drag the ground, or W A S D', 'Move: drag with one finger'],
  ['Turn: Q and E, or right-button drag', 'Turn: twist with two fingers'],
  ['Zoom: scroll, or R and F', 'Zoom: pinch'],
  [
    'Hold the left button on bare ground and drag. Q and E turn you around, and the wheel zooms.',
    'Put one finger on bare ground and drag. Twist two fingers to turn around, and pinch to zoom.',
  ],
  ['Hold the button down on the egg and rub back and forth', 'Put a finger on the egg and rub back and forth'],
  [
    'Press Show me to find the egg. Then hold the button down on it and move back and forth.',
    'Tap Show me to find the egg. Then put a finger on it and rub back and forth.',
  ],
  ['Press and hold on the storehouse', 'Hold a finger on the storehouse'],
  [
    'Put the ring on the storehouse, press, and don’t let go until',
    'Put your finger on the storehouse, and don’t let go until',
  ],
  ['The ring shows what you’re about to grab.', 'The ring shows what you’ve grabbed.'],
  [
    'Point at a tree until the ring sits under it, then press and hold.',
    'Hold a finger on a tree, and up it comes. Two fingers still zoom while you carry it.',
  ],
  [
    'Press Space, hold the mouse button and draw a circle in the air. Then click',
    'Tap Draw, then draw a circle with your finger. Then tap',
  ],
  ['Press Space, hold the button, draw a circle, then click', 'Tap Draw, draw a circle with your finger, then tap'],
  [
    'Press 1 if you’d rather not draw. That picks Bounty right away. Then click the ground.',
    'Tap Bounty if you’d rather not draw. Then tap the ground.',
  ],
  ['Press Space, then draw the shape.', 'Tap Draw, then draw the shape.'],
  ['Hold the mouse button and draw a shape', 'Draw a shape with your finger'],
  ['Hold the button and draw it again', 'Draw it again'],
  [
    'Click to drop it, or drag and let go to throw it.',
    'Tap where you want it, or flick your finger across the screen to throw it.',
  ],
  ['press G for good or B for bad.', 'tap Good! or Bad!'],
  ['Hold the button on Cocklebay’s storehouse to grab food.', 'Hold a finger on Cocklebay’s storehouse to grab food.'],
  [
    'Keep holding, move with W A S D, and let go by its feet.',
    'Don’t let go. Push against the edge of the screen to move along, and let go by its feet.',
  ],
  [
    'Point somewhere and press C. Your creature comes',
    'Drag the view to somewhere new, then tap Call. Your creature comes to the middle of the screen',
  ],
  ['Point somewhere and press C.', 'Look at somewhere new and tap Call.'],
  [
    'Point at the ground, away from {n}, and tap the C key.',
    'Drag the view until some ground away from {n} is in the middle, then tap Call.',
  ],
  ['home to Cocklebay with W A S D, or by pushing against', 'home to Cocklebay by pushing against'],
  ['Keep holding and use W A S D, or push against', 'Don’t let go, and push against'],

  // Calling your creature. The button calls it to the middle of the screen.
  ['Point there, press C,', 'Look there, tap Call,'],
  ['Point at the village and press C.', 'Get the village in the middle of the screen and tap Call.'],
  ['Point beside it and press C,', 'Look there and tap Call,'],
  ['Point here and press C', 'Look here and tap Call'],
  ['Point at each one and press C (or use the Call button).', 'Get each one in the middle of the screen and tap Call.'],
  [' B stops it', ' Bad! stops it'],
  ['Press B, or give it a swat', 'Tap Bad!, or give it a swat'],

  // The little one.
  ['G or a stroke: good. B or a quick flick: bad', 'Stroke it: good. A quick flick: bad'],
  ['press on it, and sweep quickly', 'put a finger on it, and sweep quickly'],

  // Places, and being small.
  ['Click it, or press H.', 'Tap it.'],
  ['Press T for the sea chart', 'Tap Sea chart'],
  ['Press T. Go', 'Tap Sea chart. Go'],
  [
    'Press L to put the tools away, and L to get them back.',
    'Tap Miracles to put the tools away, and Shape the island to get them back.',
  ],
  ['Press M, and', 'Tap More, and'],
  ['Press X again', 'Tap Grow back again'],
  ['Press X on any island to go small', 'Tap Go small on any island'],
  ['Press X.', 'Tap Go small.'],
  ['press N, and', 'tap Hum it to sleep, and'],
  ['press P.', 'tap Picture.'],
  ['Press P to take one.', 'Tap Picture to take one.'],
  ['Press B to try it on.', 'It’s in Your bag.'],
  ['Hold Space in the air to glide', 'Keep your finger on Hop in the air to glide'],
  ['Steer with W A S D.', 'Hold a finger on the ground to steer.'],
  ['Keys 1 to 4, or click.', 'Just tap one.'],
  ['before you press anything', 'before you tap anything'],

  // Knots, and shaping the island.
  ['right-click to take one off', 'or tap Take off to get rid of some'],
  [', or use the arrow keys', ''],
  ['Turn it with the comma and period keys', 'Turn puts it around the other way'],

  // A phone isn't a computer.
  ['this computer', 'this device'],
  ['the other computer', 'the other device'],
  ['other computers', 'other devices'],
  ['another computer', 'another device'],
  ['any computer', 'any device'],
  ['every computer', 'every device'],
  ['two computers', 'two devices'],

  ['when you press Begin', 'when you tap Begin'],
  ['Press “', 'Tap “'],
  ['Press on a height', 'Put a finger on a height'],
  ['hold the button on the sand', 'hold a finger on the sand'],
  ['hold the button down while', 'keep a finger down while'],
  ['Click once to pick up, and again to let go', 'Tap once to pick up, and again to let go'],
  ['Press X outside to go small', 'Tap Go small outside'],
  ['Press and hold', 'Hold a finger down'],
  ['press and hold', 'hold a finger down'],
  // Letters.
  ['(press M)', '(tap More)'],
  ['Press M and', 'Tap More and'],
  ['Press H and sit', 'Tap Spire and sit'],
  ['(press M, then Wardrobe)', '(tap More, then Wardrobe)'],
  [' (E)', ''],
  [' (H)', ''],
  [' (N)', ''],
  [' (R)', ''],
  [' (T)', ''],
  [' (C)', ''],
  [' (X)', ''],
  ['Click', 'Tap'],
  ['click', 'tap'],
];
const FIND = new RegExp(SAY.map(([a]) => a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g'),
  TO = new Map(SAY);

export const forFingers = (text) => text.replace(FIND, (m) => TO.get(m));
export const words = (text) => (byFinger() && typeof text === 'string' ? forFingers(text) : text);
