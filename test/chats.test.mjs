import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chatFor } from '../site/game/chats.js';
import { roomLayout } from '../site/game/rooms.js';
import { content } from '../site/game/content.js';

const POSTS = [{ title: 'How do models vote?', date: '2026-11-02', url: '/blog/how-do-models-vote.html', blurb: 'Ballots for machines.' }];
const people = (room, items) => {
  let n = 0;
  return roomLayout(room, items).things.filter((t) => t.person || t.creature).map((t) => ({ ...t, index: n++ }));
};
const shape = (c, where) => {
  assert.ok(c, `${where}: has a chat`);
  assert.ok(c.title && c.intro, `${where}: title and greeting`);
  assert.ok(c.choices.length >= 2, `${where}: at least a main choice and goodbye`);
  assert.equal(c.choices.at(-1).close, true, `${where}: the last choice says goodbye`);
  for (const ch of c.choices) {
    assert.ok(ch.label, `${where}: every choice has a label`);
    assert.equal([ch.reply, ch.act, ch.close].filter(Boolean).length, 1, `${where}/${ch.id}: exactly one of reply, act, close`);
  }
  assert.equal(new Set(c.choices.map((ch) => ch.id)).size, c.choices.length, `${where}: choice ids differ`);
};

test('every person in the about room chats, and the first choice tells their part of the story', () => {
  const things = people('about', content.bio);
  assert.equal(things.length, content.bio.length);
  for (const t of things) {
    const c = chatFor(t, 'about');
    shape(c, `about ${t.person}`);
    assert.equal(c.choices[0].reply, `<p>${content.bio[t.index]}</p>`);
  }
  const titles = things.map((t) => chatFor(t, 'about').title);
  assert.equal(new Set(titles).size, titles.length, 'each tells a different part');
});

test('every person in the blog room chats: read the post first, or ask what it is about', () => {
  for (const t of people('blog', POSTS)) {
    const c = chatFor(t, 'blog');
    shape(c, `blog ${t.person}`);
    assert.equal(c.choices[0].act, 'post');
    assert.match(c.intro, /How do models vote\?/);
    assert.ok(c.choices.find((ch) => ch.id === 'what').reply);
  }
});

test('every animal in the socials room speaks animal and points at a sign: follow the link, or goodbye', () => {
  const things = people('socials', content.links);
  assert.equal(things.length, content.links.length);
  for (const t of things) {
    const c = chatFor(t, 'socials');
    shape(c, `socials ${t.creature}`);
    assert.equal(c.choices[0].act, 'link');
    assert.match(c.choices[0].label, new RegExp(t.link));
    assert.equal(c.choices.length, 2, `${t.link}: follow the link, or goodbye`);
    const said = [...c.intro.matchAll(/<p class="say">([^<]*)<\/p>/g)].map((m) => m[1]).join(' ');
    assert.ok(said, `${t.creature} makes a sound`);
    assert.doesNotMatch(said, /\b(I|Arda|the|his|my|you|hello)\b/i, `${t.creature} speaks animal, not English`);
    assert.match(c.intro, new RegExp(`<em>${t.link}</em>: Arda's`), `${t.link}: the sign says what is there`);
  }
});

test('the wolf keeps her own chat; things that are not characters have none', () => {
  assert.equal(chatFor({ kind: 'wolf', chat: content.wolf }, 'blog'), content.wolf);
  assert.equal(chatFor({ kind: 'bench' }, 'hub'), null);
  assert.equal(chatFor({ kind: 'shrine', item: content.projects[0] }, 'projects'), null);
});

test('chat text holds no unclosed tags', () => {
  const all = [
    ...people('about', content.bio).map((t) => chatFor(t, 'about')),
    ...people('blog', POSTS).map((t) => chatFor(t, 'blog')),
    ...people('socials', content.links).map((t) => chatFor(t, 'socials')),
  ];
  for (const c of all) {
    for (const html of [c.intro, ...c.choices.map((ch) => ch.reply ?? '')]) {
      const open = (html.match(/<(p|em|strong|a)\b/g) ?? []).length;
      const shut = (html.match(/<\/(p|em|strong|a)>/g) ?? []).length;
      assert.equal(open, shut, html);
    }
  }
});

test('the blog room\'s first figure is the veiled one, who offers the secrets of how the world works', () => {
  const [t] = people('blog', POSTS);
  assert.equal(t.person, 'scholar');
  const c = chatFor(t, 'blog');
  assert.match(c.intro, /veiled figure/i);
  assert.match(c.intro, /secrets/i);
  assert.match(c.intro, /how the world works/i);
  assert.match(c.choices.find((ch) => ch.id === 'what').reply, /Ballots for machines\./, 'the post\'s blurb');
});

test('each chat opens with a little scene, then the character speaks', () => {
  const all = [
    ...people('about', content.bio).map((t) => chatFor(t, 'about')),
    ...people('blog', [...POSTS, { title: 'B', date: '', url: '/b' }, { title: 'C', date: '', url: '/c' }, { title: 'D', date: '', url: '/d' }]).map((t) => chatFor(t, 'blog')),
    ...people('socials', content.links).map((t) => chatFor(t, 'socials')),
    content.wolf,
  ];
  for (const c of all) {
    assert.match(c.intro, /<p class="scene">[^<]+<\/p>/, c.title);
    assert.match(c.intro, /<p class="say">/, c.title);
  }
  const scenes = all.map((c) => c.intro.match(/<p class="scene">([^<]+)/)[1]);
  assert.ok(new Set(scenes).size >= 8, 'the scenes are not all the same');
});
