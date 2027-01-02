// Where the rest of everything is. For one line of the progress list, the nearest place to go and do some of it:
//   { at: { x, z } }   somewhere on this island        { isle }   another island, on the sea chart
//   { village: id }    a village's card                { guide }  the field guide
//   { small: true }    something you have to be small for      { mind: tab }  the panel about your creature
//   { letter: id }     a letter that's waiting
// Nothing here touches the page.
import { ISLES } from './sim/isles.js';
import { progress, canSail } from './sim/voyage.js';
import { TOWN, townOf, canBuild } from './sim/town.js';
import { KNOTS } from './sim/knots.js';
import { ownOpen } from './sim/unmade.js';
import { ravelOpen } from './sim/ravel.js';
import { rivalHere } from './sim/rivals.js';
import { awake } from './sim/titans.js';
import { wishInfo, LESSONS, WISHES } from './sim/wishes.js';
import { kid, nest } from './sim/little.js';
import { FINERY } from './sim/growth.js';
import { TRIALS } from './sim/trials.js';
import { pile } from './sim/letters.js';

const IDS = Object.keys(ISLES),
  tied = (s, id) => Object.keys(KNOTS).some((k) => KNOTS[k].isle === id && !s.knots?.[k]);

// Where the thing in your hand is supposed to go, if a lesson or a wish says so.
export function takeTo(w) {
  const s = w.s,
    q = s.wishes,
    e = w.hand.hold && w.get(w.hand.hold),
    to = (o, name) => (o && Number.isFinite(o.x) ? { x: o.x, z: o.z, name } : null),
    village = (id) => {
      const v = s.villages.find((o) => o.id === id);
      return to(v, v?.name);
    };
  if (!e) return null;
  if (!s.won && !q.quick && q.lesson < LESSONS.length) {
    const id = LESSONS[q.lesson].id;
    if (id === 'feed' && e.kind === 'food') return to(s.creature, s.creature?.name);
    if (id === 'wood' && (e.kind === 'tree' || e.kind === 'wood')) return to(w.storeOf('cocklebay'), 'Cocklebay');
  }
  if (q.open.child?.fid === e.id) return village('cocklebay');
  if (q.open.strays?.ids?.includes(e.id) && !e.pen) return village(WISHES.strays.vid);
  for (const d of [...Object.values(q.open), s.post?.open?.d || {}])
    for (const st of d.st || [])
      if (st?.to && st.ids?.includes(e.id) && !e.home) {
        const v = s.villages.find((o) => Math.hypot(o.x - st.to.x, o.z - st.to.z) < 20);
        return to(st.to, v ? v.name : 'Take it here');
      }
  return null;
}

export function wayTo(w, part, from = { x: 0, z: 0 }) {
  const s = w.s,
    near = (list) =>
      list
        .filter((o) => o && Number.isFinite(o.x))
        .sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z))[0],
    spot = (list) => {
      const o = near(list);
      return o && { at: { x: o.x, z: o.z } };
    },
    // Another island with some left: one you've been to if there is one, and if not, one you could sail to.
    away = (left) => {
      const can = IDS.filter((id) => id !== s.isle && canSail(s, id)),
        id = can.find((i) => s.atlas[i] && left(s.atlas[i], i)) || can.find((i) => !s.atlas[i]);
      return id ? { isle: id } : null;
    },
    door = s.spots?.door,
    trials = (ok) =>
      spot((s.spots?.trials || []).filter((t) => ok(t.id) && !(s.medals?.[t.id]?.medal >= 2))) ||
      away((_, id) => ISLES[id].trials.some((t) => ok(t) && !(s.medals?.[t]?.medal >= 2))),
    shells = () => spot((s.shells || []).filter((g) => !g.found)) || away((p) => p.shells?.some((g) => !g.found));
  switch (part) {
    case 'villages':
      return (
        spot(s.villages.filter((v) => !v.faithful)) || away((_, id) => progress(s, id).won < ISLES[id].villages.length)
      );
    case 'stories':
      return (
        spot(Object.keys(s.wishes.open).map((id) => wishInfo(w, id).at)) ||
        away((p, id) => ISLES[id].tales.some((t) => !p.tales?.done?.[t]))
      );
    case 'giants':
      return (awake(s.titan) && spot([s.titan])) || away((_, id) => progress(s, id).giant === 'open');
    case 'rivals': {
      const R = rivalHere(w);
      return R && !R.done ? spot([R]) : null;
    }
    case 'miracles':
      return spot((s.glyphs || []).filter((g) => !g.found)) || away((p) => p.glyphs?.some((g) => !g.found));
    case 'medals':
      return trials(() => true);
    case 'shells':
      return shells();
    case 'doors':
      return (door && !door.open && spot([door])) || away((p) => !p.spots?.door?.open);
    case 'knots':
      return (door && tied(s, s.isle) && spot([door])) || away((p, id) => tied(s, id));
    case 'wild':
      return ownOpen(s) ? (s.isle === 'own' ? { guide: true } : { isle: 'own' }) : wayTo(w, 'knots', from);
    case 'town': {
      const ours = s.villages.filter((v) => v.faithful),
        lacks = (v) => Object.keys(TOWN).some((k) => !townOf(w, v, k)),
        v = near(ours.filter((o) => canBuild(w, o))) || near(ours.filter(lacks));
      return v ? { village: v.id } : wayTo(w, 'villages', from);
    }
    case 'finery':
      return trials((t) => TRIALS[t].prize && FINERY[TRIALS[t].prize] && !s.bag?.includes(TRIALS[t].prize)) || shells();
    case 'beads':
    case 'pics':
    case 'hide':
      return s.isle === 'own' ? null : { small: true };
    case 'ravel':
    case 'gold':
      return ravelOpen(s) || part === 'gold' ? door && spot([door]) : wayTo(w, 'doors', from);
    case 'letters': {
      const id = s.post?.open?.id || pile(s)[0];
      return id ? { letter: id } : null; // they come by themselves, from islands that are finished
    }
    // Three islands first. After that your creature sees to it by itself, so go and see what it's up to.
    case 'little': {
      const won = IDS.filter((id) => progress(s, id).done).length;
      return (won < 3 && wayTo(w, 'villages', from)) || (kid(w) ? { mind: 'little' } : spot([nest(w) || s.creature]));
    }
    default:
      return null;
  }
}
