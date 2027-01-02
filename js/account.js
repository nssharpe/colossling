// The screens for signing in, joining with an invitation, and choosing between two copies of a game.
import { words } from './words.js';
import { update } from './fresh.js';
import * as cloud from './cloud.js';
import { sync, deviceSlots, bringIn } from './store.js';
import { SPECIES, alignWord } from './sim/brain.js';
import { ISLES } from './sim/isles.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ago = (at) => {
  const m = Math.max(0, Math.round((Date.now() - at) / 60000));
  return m < 2
    ? 'just now'
    : m < 60
      ? `${m} minutes ago`
      : m < 1440
        ? `${Math.round(m / 60)} hour${m < 90 ? '' : 's'} ago`
        : new Date(at).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
};
const about = (x) =>
  `${esc(SPECIES[x.species]?.name || 'Creature')}, ${alignWord(Number(x.align) || 0).toLowerCase()} · ${Number(x.mins) || 0} min${ISLES[x.isle] ? ` · ${esc(ISLES[x.isle].name)}` : ''}`;
const field = (name, label, kind, more = '') =>
  `<label class="name">${label}<input name="${name}" type="${kind}" required ${more}></label>`;
const SHOW = '<label class="tick"><input type="checkbox" data-show> Show the secret word</label>';

export class Account {
  constructor(ui, game) {
    this.ui = ui;
    this.g = game;
    this.told = {};
    cloud.cloud.onchange = () => this.changed();
  }
  // Opened from an invitation link?
  start() {
    const code = cloud.offered && /[#&]join=([a-z0-9-]+)/i.exec(location.hash)?.[1];
    if (code) this.join(code);
    return !!code;
  }
  dropHash() {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  }

  // ---- on the title ----
  line() {
    const me = cloud.player();
    if (!me)
      return `<p class="soft">No account needed. Your progress saves by itself in this browser.${cloud.offered ? ' Have an invitation, or played on another computer? <button class="link" data-a="signin">Sign in</button>' : ''}</p>`;
    return `<p class="soft who"><b>Playing as ${esc(me.name)}</b><span id="cloudsay">${this.say()}</span><button class="link" data-a="account">Your account</button></p>`;
  }
  say() {
    const s = cloud.cloud.status;
    if (s === 'out') return 'You’ve been signed out. <button class="link" data-a="signin">Sign in again</button>';
    if (s === 'old') return 'There’s a newer version of the game. <button class="link" data-a="reload">Reload</button>';
    if (s === 'busy') return 'Checking for your latest game…';
    if (!cloud.ready())
      return 'No internet, so your games can’t be fetched yet. <button class="link" data-a="retry">Try again</button>';
    if (cloud.unsent()) return s === 'offline' ? 'No internet. Saved on this computer for now.' : 'Saving…';
    return s === 'offline' ? 'No internet. Showing what’s on this computer.' : 'Saved. Sign in anywhere to carry on.';
  }
  sign() {
    const m = sync();
    return JSON.stringify([
      cloud.player()?.id,
      cloud.ready(),
      m.slots.map((s) => s?.at),
      Object.keys(cloud.cloud.clash),
    ]);
  }
  changed() {
    const el = $('#cloudsay');
    if (el) {
      if (this.shown !== this.sign()) return this.ui.title();
      el.innerHTML = words(this.say());
    }
    if (!this.g.playing) return;
    const tell = (k, text) => {
      if (this.told[k]) return;
      this.told[k] = 1;
      this.ui.toast(text, 'bad', 'first');
    };
    if (cloud.cloud.clash[this.g.slot])
      tell(
        `clash${this.g.slot}`,
        'This game was played on another computer too. Both are safe, and you can choose between them on the title screen.',
      );
    if (cloud.cloud.status === 'out')
      tell(
        'out',
        'You’ve been signed out, so this game is only being saved on this computer. Sign in again from the title screen.',
      );
    if (cloud.cloud.status === 'old')
      tell('old', 'There’s a newer version of the game. Save, quit and reload the page when you get a moment.');
  }
  opened() {
    this.shown = this.sign();
    if (cloud.player() && Date.now() - (this.asked || 0) > 15000) {
      this.asked = Date.now();
      cloud.pull();
    }
  }
  act(a) {
    if (a === 'signin') this.signIn();
    else if (a === 'account') this.menu();
    else if (a === 'reload') update();
    else if (a === 'retry') cloud.pull();
  }

  // ---- forms ----
  form(html, go, leave = () => this.ui.title()) {
    // While the server is being asked there's no way back: the answer changes whose games these are.
    const back = () => b.disabled || leave(),
      s = this.ui.show(
        `<form class="card" autocomplete="on">${html}<p class="problem" hidden role="alert"></p><div class="row"><button type="button" class="link" data-a="back">Back</button><button class="big go" type="submit">${go.say}</button></div></form>`,
        back,
      ),
      f = $('form', s),
      bad = $('.problem', s),
      b = $('[type=submit]', s);
    f.onclick = (e) => {
      const t = e.target;
      if (t.closest('[data-a="back"]')) back();
      else if (t.matches('[data-show]'))
        f.querySelectorAll('[data-word]').forEach((i) => {
          i.type = t.checked ? 'text' : 'password';
        });
    };
    f.onsubmit = async (e) => {
      e.preventDefault();
      if (b.disabled) return;
      bad.hidden = true;
      b.disabled = true;
      b.textContent = 'One moment…';
      try {
        await go.act(Object.fromEntries(new FormData(f)), () => f.isConnected && !this.g.playing);
      } catch (err) {
        bad.textContent = cloud.sayWhy(err);
        bad.hidden = false;
        b.disabled = false;
        b.textContent = go.say;
      }
    };
    f.querySelector('input:not([readonly])')?.focus();
    return s;
  }
  signIn() {
    const me = cloud.player();
    this.form(
      `<h1>Sign in</h1>${field('name', 'Your player name', 'text', `maxlength="20" autocomplete="username" spellcheck="false" autocapitalize="none" value="${me ? esc(me.name) : ''}"`)}${field('word', 'Your secret word', 'password', 'data-word autocomplete="current-password"')}${SHOW}<p class="soft">New here? Open your invitation link. Whoever runs the game can send you one.</p>`,
      {
        say: 'Sign in',
        act: async (d, here) => {
          await cloud.signIn(d.name, d.word, here);
          this.welcome();
        },
      },
    );
  }
  async join(code) {
    const me = cloud.player();
    if (me) {
      const s = this.ui.show(
        `<div class="card"><h1>Already signed in</h1><p class="lead">This computer is signed in as ${esc(me.name)}. An invitation is for somebody new.</p><div class="row"><button class="link" data-a="out">Sign ${esc(me.name)} out and use it</button><button class="big go" data-a="stay">Carry on as ${esc(me.name)}</button></div></div>`,
        () => {
          this.dropHash();
          this.ui.title();
        },
      );
      s.onclick = async (e) => {
        const a = e.target.closest('button')?.dataset.a;
        if (a === 'stay') {
          this.dropHash();
          this.ui.title();
        } else if (a === 'out') {
          this.ui.loading('Saving your games…');
          if (await cloud.signOut()) this.join(code);
          else this.stillIn();
        }
      };
      return;
    }
    this.ui.loading('Opening your invitation…');
    let inv;
    try {
      inv = await cloud.invitation(code);
    } catch (e) {
      if (e.message !== 'offline') this.dropHash();
      return this.ui.title(cloud.sayWhy(e));
    }
    const c = inv.info,
      who = c && `<p class="news">${esc(c.name)} is waiting for you: ${about(c)}</p>`;
    this.form(
      `<h1>${inv.forgot ? 'Choose a new secret word' : c ? 'Carry on anywhere' : 'You’re invited'}</h1>${who || ''}<p class="lead">${inv.forgot ? 'Type the player name you already have, and a new secret word.' : 'Make up a player name and a secret word. With those two, your game follows you to any computer.'}</p>${field('name', inv.forgot ? 'Your player name' : 'Player name (a nickname is best)', 'text', 'minlength="2" maxlength="20" autocomplete="username" spellcheck="false" autocapitalize="none"')}${field('word', 'Secret word (6 letters or more, and not one you use anywhere else)', 'password', 'data-word minlength="6" autocomplete="new-password"')}${SHOW}`,
      {
        say: 'Start playing',
        act: async (d, here) => {
          await cloud.join(code, d.name, d.word, here);
          this.dropHash();
          this.welcome();
        },
      },
      () => {
        this.dropHash();
        this.ui.title();
      },
    );
  }
  // Just signed in. Anything played on this computer before can come along.
  // Signing out was refused because something hasn't been sent yet.
  stillIn() {
    const i = [0, 1, 2].find((k) => cloud.cloud.clash[k]);
    if (i !== undefined) return this.choose(i, 'Choose one of these first, and then you can sign out.');
    this.ui.title(
      'Your latest game hasn’t been saved online yet, so you’re still signed in. Try again when there’s internet.',
    );
  }
  welcome() {
    this.asked = Date.now();
    this.told = {};
    if (cloud.ready() && this.spare().length) this.bring();
    else this.ui.title();
  }
  spare() {
    const mine = sync().slots;
    return deviceSlots()
      .map((x, i) => ({ x, i }))
      .filter(({ x }) => x && !mine.some((m) => m && m.name === x.name && m.species === x.species && m.mins >= x.mins));
  }
  bring() {
    const list = this.spare(),
      free = sync().slots.findIndex((x) => !x);
    const s = this.ui.show(
      `<div class="card"><h1>Games on this computer</h1><p class="lead">These were played here without signing in. ${free < 0 ? 'Your three slots are full, so there’s no room to add one.' : 'If one is yours, add it to your account. The one here stays as it is.'}</p><div class="slots">${list.map(({ x, i }) => `<button class="big pick" data-i="${i}" ${free < 0 ? 'disabled' : ''}><strong>${esc(x.name)}</strong><span>${about({ ...x, isle: x.state?.isle || 'home' })}</span></button>`).join('')}</div><div class="row"><button class="big go" data-a="no">${free < 0 ? 'Back' : 'None of these are mine'}</button></div></div>`,
      () => this.ui.title(),
    );
    s.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.a) return this.ui.title();
      if (
        bringIn(
          +b.dataset.i,
          sync().slots.findIndex((x) => !x),
        )
      ) {
        cloud.push(true);
        if (this.spare().length) this.bring();
        else this.ui.title();
      }
    };
  }

  // ---- two copies of one game ----
  choose(i, first = '') {
    const m = sync().slots[i],
      c = cloud.cloud.clash[i];
    if (!m || !c) return this.ui.title();
    const side = (x, a, where) =>
      `<button class="big pick" data-a="${a}"><strong>${where}</strong><span>${esc(x.name)}. ${about(x)}</span><span>Last played ${ago(x.at)}</span></button>`;
    const s = this.ui.show(
      `<div class="card"><h1>Two versions</h1>${first ? `<p class="problem">${first}</p>` : ''}<p class="lead">This game was played on two computers without meeting up in between. Which one do you want to carry on with?</p><div class="slots">${side({ ...m, isle: m.state.isle || 'home' }, 'mine', 'The one on this computer')}${side(c.info, 'theirs', 'The one from the other computer')}</div><p class="soft">The other one isn’t deleted. You can get it back under Your account, then Older saves.</p><div class="row"><button class="link" data-a="back">Decide later</button></div></div>`,
      () => this.ui.title(),
    );
    s.onclick = async (e) => {
      const a = e.target.closest('button')?.dataset.a;
      if (!a) return;
      if (a !== 'back') {
        this.ui.loading('One moment…');
        await (a === 'mine' ? cloud.keepMine(i) : cloud.takeTheirs(i));
      }
      this.ui.title(cloud.cloud.clash[i] && a !== 'back' ? cloud.SAY.offline : '');
    };
  }

  // ---- the account ----
  menu() {
    const me = cloud.player(),
      d = sync(),
      slots = d.slots.map((x, i) => ({ x, i })).filter((o) => o.x || d.revs[o.i] > 0);
    const s = this.ui.show(
      `<div class="card"><h1>${esc(me.name)}</h1><p class="lead">Sign in with this name and your secret word on any computer, and your games will be there.</p>
<div class="slots">${slots.map(({ x, i }) => `<button class="big pick" data-older="${i}"><strong>Older saves ${x ? `of ${esc(x.name)}` : `from slot ${i + 1}`}</strong><span>${x ? 'Go back to how things were before' : 'Get back a game that was deleted'}</span></button>`).join('')}${cloud.ready() && this.spare().length ? '<button class="big pick" data-a="bring"><strong>Games on this computer</strong><span>Add one that was played without signing in</span></button>' : ''}<button class="big pick" data-a="word"><strong>Change your secret word</strong><span>Your other computers will ask for the new one</span></button><button class="big pick" data-a="out"><strong>Sign out</strong><span>Your games stay safe online</span></button></div><div class="row"><button class="big go" data-a="back">Back</button></div></div>`,
      () => this.ui.title(),
    );
    s.onclick = async (e) => {
      const b = e.target.closest('button'),
        a = b?.dataset.a;
      if (!b) return;
      if (b.dataset.older) return this.older(+b.dataset.older);
      if (a === 'back') this.ui.title();
      else if (a === 'bring') this.bring();
      else if (a === 'word') this.word();
      else if (a === 'out') {
        this.ui.loading('Saving your games…');
        if (await cloud.signOut()) this.ui.title();
        else this.stillIn();
      }
    };
  }
  word() {
    this.form(
      `<h1>New secret word</h1><input name="name" type="text" autocomplete="username" value="${esc(cloud.player().name)}" hidden readonly>${field('old', 'Your secret word now', 'password', 'data-word autocomplete="current-password"')}${field('word', 'Your new secret word (6 letters or more)', 'password', 'data-word minlength="6" autocomplete="new-password"')}${SHOW}`,
      {
        say: 'Change it',
        act: async (d) => {
          await cloud.newWord(d.old, d.word);
          this.menu();
        },
      },
      () => this.menu(),
    );
  }
  async older(i) {
    if (cloud.cloud.clash[i])
      return this.choose(i, 'Choose one of these first. After that you can look through the older saves.');
    this.ui.loading('Looking for older saves…');
    let was;
    try {
      was = await cloud.older(i);
    } catch (e) {
      return this.ui.title(cloud.sayWhy(e));
    }
    const s = this.ui.show(
      `<div class="card"><h1>Older saves</h1><p class="lead">${was.length ? 'Pick one to go back to. The game you have now joins this list, so you can change your mind.' : 'There aren’t any older saves of this game yet.'}</p><div class="slots older">${was.map((h) => `<button class="big pick" data-rev="${h.rev}"><strong>${ago(h.at)}</strong><span>${esc(h.name)}. ${about(h)}</span></button>`).join('')}</div><div class="row"><button class="link" data-a="back">Back</button></div></div>`,
      () => this.menu(),
    );
    s.onclick = async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.a) return this.menu();
      this.ui.loading('Turning back the tide…');
      try {
        await cloud.goBack(i, +b.dataset.rev);
        this.ui.title();
      } catch (err) {
        if (cloud.cloud.clash[i]) this.choose(i);
        else this.ui.title(cloud.sayWhy(err));
      }
    };
  }
}
