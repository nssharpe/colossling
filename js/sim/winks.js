// What there is to dream about, and how many winks you've found there.
// Five dreams, eight winks in each. Forty winks.
export const DREAMS = {
  lunch: { name: 'The long lunch', text: 'It’s thinking about food. It usually is.' },
  sky: { name: 'Everybody’s up in the air', text: 'Every house on the island has come loose.' },
  hands: { name: 'Nothing but hands', text: 'Yours, mostly. This is what you look like to it.' },
  bath: { name: 'Bath time', text: 'Somebody left the water running.' },
  indoors: { name: 'Home, but not quite', text: 'It knows this room. The room has forgotten the order.' },
};
export const DREAM_IDS = Object.keys(DREAMS),
  WINKS = 8;
export const winksIn = (s, k) => {
  let n = 0;
  for (let i = 0; i < WINKS; i++) n += ((s.tiny?.winks?.[k] || 0) >> i) & 1;
  return n;
};
export const winksAll = (s) => DREAM_IDS.reduce((a, k) => a + winksIn(s, k), 0);
