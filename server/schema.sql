-- Players, the devices they're signed in on, their saves, and invitations.
CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, shown TEXT NOT NULL, auth TEXT NOT NULL, eggs TEXT NOT NULL DEFAULT '[]', made INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS tokens (hash TEXT PRIMARY KEY, player TEXT NOT NULL, made INTEGER NOT NULL);
-- Every upload is a new row. The highest rev in a slot is the current one; a few older ones are kept to go back to.
CREATE TABLE IF NOT EXISTS saves (player TEXT NOT NULL, slot INTEGER NOT NULL, rev INTEGER NOT NULL, at INTEGER NOT NULL, v INTEGER NOT NULL, day INTEGER NOT NULL, info TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY (player, slot, rev)) WITHOUT ROWID;
-- Wrong secret words for a name, whoever is trying: after a few, that name has to wait before the next try.
CREATE TABLE IF NOT EXISTS fails (name TEXT PRIMARY KEY, n INTEGER NOT NULL, at INTEGER NOT NULL, until INTEGER NOT NULL);
-- left: how many more people can use it. player: set when it's for somebody who forgot their secret word.
CREATE TABLE IF NOT EXISTS invites (hash TEXT PRIMARY KEY, left INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '', info TEXT, body TEXT, v INTEGER, player TEXT, made INTEGER NOT NULL);
