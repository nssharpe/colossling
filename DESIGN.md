# Colossling: design

An original, stand-alone god game for kids and grown-ups. You are a giant hand over an
island. Villagers' belief is your power, and you raise a creature that learns from you.
It's inspired by the god-game genre; every name, creature, place, picture and sound is its own.

## Goals

- A kid can open it and play alone, with a save slot each.
- The creature really learns: from watching you, and from praise and scolding.
- The creature's **alignment** is its own, driven only by its own deeds, and it shows in its
  silhouette, posture, walk, coat, eyes and glow, not only its color.
- Kind and cruel play both work, and lead to visibly different creatures and islands.

## Not in this version

Shared worlds and rival gods. The rules live apart from the graphics (`js/sim`), so either could be
added later.

## Must not happen

- Learning that looks random. Every praise or scold says what it was about and what changed.
- Gore. The cruel side is cartoonish (gulp, yelp, puff of smoke).
- Needing to read a lot or type. Naming the creature is optional.

## The game

- **Place:** one island of coral-colored woods and gourd houses, with a shell tower, the
  **Spire**, as your seat. Three villages: Cocklebay (yours), Reedmere and Highcairn.
- **Belief:** each village has love and fear. Together they make belief. At 60 the village is
  yours. Repeating a trick impresses people less each time.
- **Reach:** the hand works near the Spire, near your villages, and **near your creature**. Bringing
  the creature somewhere is how you get there.
- **Miracles:** drawn as shapes. You know Bounty and Rain; carved stones around the island teach
  Mend, Grove, Fireball and Lightning.
- **Creatures:** Brambuck, Puddlefin and Owlmoth, hatched by rubbing an egg.
- **Winning an island:** all its villages believe, and its giant (if it has one) is settled. An ending
  describes the god and creature you became, and play continues.

## The wider sea

Finishing an island opens more of the sea chart. The creature wades there, bringing everything it has
learned. Only one island is awake at a time; the others wait exactly as they were left.

| Island | Opens after | Giant | Trouble | New miracles |
|---|---|---|---|---|
| Hearthshell | start | none | none | Mend, Grove, Fireball, Lightning |
| Cinderwick | 1 | Old Grumble | cinders | Ward, Gust |
| Mittenfell | 1 | Drumlin | blizzards | Lantern, Frost |
| Lowwater | 2 | Barnacle Nan | high tides | Bubble, Slumber |
| Amberglass | 2 | Skitterglass | sandstorms | Mighty, Quake |
| Dusktangle | 4 | The Lampeater | murks | Flock, Echo |
| The Quiet Isle | 6 | The Unsung | silences | Dawn, Skyfall |

- **Giants** wake once a village believes. Soothe one with what it likes, or beat it. Either way counts,
  each leaves a line of an old song, and the last ending depends on how you settled all six.
- **Trouble** gives a warning, then runs its course unless the right miracle stops it.
- **Stories** can be settled more than one way, including badly.
- **Challenges** sit at rings of standing stones: thirteen, each with bronze, silver and gold.
- **Growing:** a knack to choose at each growth spurt, things to wear from shells and medals, three more
  kinds of egg from the far islands, and village buildings paid for in wood.

## Approaches considered

| Approach | Trade-off |
|---|---|
| **Browser game with three.js (chosen)** | Runs on any laptop with nothing to install, and can be hosted like the kids' other games. Needs care on integrated graphics. |
| Godot or Unity | Better tools for big worlds, but something to install and export for every computer. |
| 2D game | Quick to build, but loses the sense of a huge creature in a real place. |
