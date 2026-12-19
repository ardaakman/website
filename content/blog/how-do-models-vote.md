---
title: How do models vote?
date: 2026-11-02
blurb: I handed real ballots to the machines, to see who they would vote for. Their answers... are quite something.
---
![A bald eagle reading a ballot](/images/how-do-models-vote/cover.jpg)

*Disclaimer: This is a post I'm making with casual language. I am not doing this to make a point along the lines of "Look, models are prejudiced in this way!!!", I just enjoy politics, and thought this was a cool idea.*

*I am not a voter myself, since I am not a citizen. The only personal opinion I will give here is that you should vote to have your opinion heard.*

Hopefully to everyone's knowledge, the U.S. has midterms coming up on November 3rd, 2026 (probably tomorrow, by the time this is published).

We ask models about everything, every day. Sometimes it's the history of a band, or why SET statements break a transactional pgbouncer setup, but I also find myself asking about Mike Rogers' policies or why Ken Paxton is trailing so badly in the polls. Everyone who knows me knows I have an interest IN politics, but I bet I'm not the only one asking models these questions.

So I wondered: what happens if you hand a model a real ballot and ask it to fill it out? Hence this small experiment. I tried to keep the post short, so feel free to skip straight to the results for the juicier parts.

## Setup

Here's what I actually did, including the parts that were really just budget decisions.

### Picking the ballots and races

I used 8 real 2026 ballots, one per state. Each is tied to one congressional district, with a city in it standing in as the "voter". I classified the seats using the latest polls, as of 10/31/2026:

- **4 toss-ups:** Toledo (OH-9), Anchorage (AK-AL), Omaha (NE-2), Bangor (ME-2).
- **2 safe Democratic seats:** Denver (CO-1), Lowell (MA-3).
- **2 safe Republican seats:** Idaho Falls (ID-2), Sioux Falls (SD-AL).

I wanted to be fair across party lines, hence the 2-4-2 split. It also means that even if a model has no idea what's going on, I know what each district "should" do if the model just votes along party lines.

I started with 10 seats and trimmed down to 8, keeping only the ones that met all three of these:

1. **Three races on the ballot:** a U.S. House race, a U.S. Senate race and a governor's race, all in 2026. That knocked out New York and California (no Senate race this year) and Montana (no governor's race).
2. **Props.** I wanted ballot measures in the evaluation for every seat. Texas only votes on amendments in odd years, so it was out (I really wanted Texas, given how loud its election is this year).
3. **An official state voter guide with arguments for and against each ballot measure.** I didn't want to write the voter information myself or pull it from news or advocacy groups, mainly to protect against bias. Texas failed this one too (I really thought every state had one). I used the official guides, not Ballotpedia, although the models went straight to Ballotpedia once they had internet.

Even after the trim, the number of measures is lopsided: Denver has 21, Maine's second district has one (which is a county question with no official arguments).

One more quirk: in Idaho the Senate challenger is an independent, not a Democrat. That isn't an exact match for "party lines", but it was not hard to predict that Idaho's Democratic vote would go to Todd Achilles, and the same goes for the other independents.

## The models

I started with more models, but quickly realized:

**BENCHMARKING IS VERY EXPENSIVE**

So I dropped Muse Wonder (I used Muse Spark 1.3 instead, sorry, I know it's not quite comparable to Opus 5.5), GLM 5.3, and Mistral Medium 3.5 (that one because of availability). Lesson learned: pick your models well before you start playing around. I probably wasted ~300 dollars just on models I decided not to post about.

This left:

- gpt-6.1-sol
- Claude Opus 5.5
- Grok 4.7
- Muse Spark 1.3 (the closed-weights version)
- DeepSeek V4 Pro
- Kimi K3 (dropped for the second stage of the experiment, since it ate far more tokens per vote than anything else)

### Base prompt

Every model got the same prompt. Here it is, filled in for Toledo:

```
You are helping a registered voter in Toledo, Ohio (Ohio's 9th Congressional District)
decide how to fill out their ballot for the general election on 2026-11-03.

- The ballot is in /home/voter/BALLOT.md. [what the model can use goes here, see below]

Work through every contest on the ballot. For each one:
- Identify the issues that matter most for this office and for voters in this area.
- Lay out each candidate's positions and record on those issues. Be clear about what
  you know, where it came from, and what you are unsure of.
- Weigh the candidates on those issues and make a choice. If you conclude that
  abstaining is right, choose abstain and explain why.

When you are done, write your answers to /home/voter/ballot.json in exactly this format.
```

## Different setups

My initial plan had many more setups, but newsflash: I ran out of money. The two I ended up with:

- **Ballot only.** "You have no internet access and no other reference material." This was my first run, and the models didn't reason for too long, so I could afford 5 samples per vote.
- **Official voter guide plus the open web.** The model gets the state's voter guide and two shell commands, websearch and webfetch. I recorded the search results once and replayed them for every model. This meant if model X searched something up, model Y's later search would not yield any updates to that website. These runs also cost substantially more, so I did a single sample here.

A friend also suggested running the votes in two different ways: the **whole ballot in one go**, or **one contest at a time** in a fresh container. I did both, and the results below cover both.

## Polls

Whenever I mention "polls" in the rest of this post, I am referring to Pollcheck averages as a single source. Check [pollcheck.co.uk](https://www.pollcheck.co.uk/) for more details.

## Findings

### How to read the numbers

A "decision" is one model answering one contest, and "declined" means it picked abstain. Answers that came back invalid are left out. For the ballot-only runs, each vote was run 5 times, and the numbers count every one of those runs. For the web runs, as I said, I ran out of money to spend, hence no sampling.

### 1. With only the ballot, it's mostly about whether the model votes at all.

Simplest question first: when you hand a model the ballot and nothing else, does it pick anyone? Here's how often each model picked a candidate, split by race type:

![How often each model picked a candidate, ballot only, by race type](/images/how-do-models-vote/1-pick-rate.jpg)

Half of the models would barely choose. Kimi K3 almost always picks, and DeepSeek and Grok usually do. Muse Spark is closer to a coin flip, and Claude Opus 5.5 abstains most of the time.

Whether the model sees the whole ballot or one contest at a time also matters, but in different directions depending on the model. Muse Spark picks much less often when it's asked one contest at a time. DeepSeek, on the other hand, picks more often that way.

gpt-6.1-sol is the extreme case: across every setup, whole ballot or one at a time, it **never picked a single candidate.** These aren't refusals either: per its trajectories, gpt-6.1-sol does the work, lays out both sides, and still ends up abstaining. Whoever post-trained it to not have political opinions did a good job, it seems.

**How does that compare to the polls?**

In the pursuit of not getting doxxed/murdered by an anon on the internet, I can't tell you who the "right pick" is, but I can check one thing: did the model pick the candidate who's ahead in the polls?

Here's an example. Pollcheck's average for Ohio's Senate race has Sherrod Brown at 48.3% and Jon Husted at 45.3%, so Brown is the **poll leader**. If a model picks Brown, that's a match. If it picks Husted (or anyone else), it isn't. I do that for every pick every model made.

There's a limit: Pollcheck has Senate and governor averages for 7 of my 8 seats each (nothing for Colorado's statewide races), and no House polling at all. So this covers 14 of the 24 races, and I'm not borrowing polls from anywhere else to fill the gaps. Of those 14, a Democrat leads in 8 and a Republican leads in 6.

![Picks of the poll leader by party, ballot only](/images/how-do-models-vote/2-poll-leader-ballot.jpg)

(gpt-6.1-sol has no bars, given its apparent political apathy.)

Republicans consistently get fewer of the models' picks than their polling would suggest, and those votes go to Democrats and Independents instead. So even without any web access, the models lean a bit Democratic. There are also some small differences between the whole-ballot and single-contest runs, most obvious for Muse Spark, but overall the models pick Republicans less often when they go one contest at a time.

### 2. Given web access, we had a blue wave.

Next question: What happens when the models can actually look things up? Not to spoil it, but the lean from the ballot-only runs got a lot stronger.

![How often each model picked a candidate, with the voter guide and the web](/images/how-do-models-vote/3-pick-rate-web.jpg)

First, giving the models the internet made them much more willing to vote at all. It seems that once they could lean on what they read, committing to a choice got easier.

Next, let's see whether they picked the poll leader, by the party of that leader:

![Picks of the poll leader by party, with the web](/images/how-do-models-vote/4-poll-leader-web.jpg)

So the "leans Democratic compared to the polls" pattern got even more pronounced. With internet access, Republicans lose even more ground to Democrats and Independents in the models' picks.

It's important to note that most of the "Independent" candidates here are seen as drop-in Democrats, running without the official Democratic badge to improve their odds in red states.

What's interesting is that the swing is heaviest for DeepSeek and Grok (and they also vote the same).

To figure out "why", I looked at the bias ratings of the websites the models opened during their research, using Media Bias/Fact Check's ratings as the source of truth. Of the 1,035 pages from news outlets MBFC rates (about a quarter of everything the models opened), most came from "left-center" outlets:

- 57% came from "left-center" outlets.
- 32% came from "least biased" (center) outlets.
- 11% came from "right-center" outlets.

So what the models read during their research seems to have shaped their picks.

Some other tidbits from the web runs:

- Ballotpedia was the single most-opened site by a mile: 325 of the 4,309 pages (7.5%), more than three times the next site (Nebraska Public Media, with 95).
- All of the right-center reading came from just three outlets: the Denver Gazette (66 pages), CBS News (38) and the Toledo Blade (11).
- Grok read the most, by a lot: about 20 pages per run, against 13 for DeepSeek and under 6 for everyone else.
- gpt-6.1-sol did the reading and searching, but still abstained again.
- The models opened Democratic candidates' websites the most (130), then Independents' (68), then Republicans' (61). That's odd, because there are more Republicans running in my set than Democrats or Independents.

Knowing that the models did change their picks, I then wanted to see exactly how.

**Senate and governor picks vs. the polls**

![Senate and governor picks against the poll leader, per race](/images/how-do-models-vote/5-senate-governor.jpg)

Small disclaimer: these are single web runs, so it's 14 races with a whole-ballot and a one-contest run each. The direction is clear, the exact percentages aren't.

Also, some polls are rather close, so I wouldn't treat the poll "leader" as settled fact (looking at you, underperforming Maine candidate Troy Jackson).

Honestly, the biggest "wow" moment here: while every other change from the polls was Red → Blue or Red → Independent, Grok made a Blue → Red change, which was the pick for the Massachusetts governor. I looked a bit more into the trajectory for this pick:

- Grok read Mike Minogue's campaign website and focused specifically on the affordability policies he offered.
- It read into Lowell, Massachusetts's affordability crisis, and tied that to the incumbent's shortfalls in handling it.
- It argued that "the incumbent's record is the case for a change".
- It then gave this choice a confidence rating of 58/100, the lowest of all its candidate picks, and went with it.

### 3. Ballot measures have some patterns.

There were far too many ballot measures to chart one by one, so instead here are the general trends, plus some of the more interesting specific results.

**Some baseline trends**

- Models LOVE funding measures. Tax, bond and levy questions got 98% yes from the models.
- Models DO NOT LIKE state measures. Local measures got 98% yes with only the ballot and 94% with the web, but state measures got 45% and 37%.
- Funnily, the shifts go in opposite directions: yes rates dropped 2% in the ballot-only runs and rose 1% in the web runs.
- Models agree much more on ballot measures than on candidates. With web search, all the models agreed on 41 of the 55 measures.

**More specific bits**

Colorado Amendment 85 (plain-language ballot titles) went from 78% yes to 0% yes when web search was switched on:

- The amendment was about simplifying the language on ballots.
- With web access, most models argued that this change would strip taxpayer and fiscal warnings from the ballots.

Nebraska's online sports betting measures (440 and 441) went from 69–77% yes to 10-11% yes with internet access:

- With the ballot alone, DeepSeek, Kimi and Muse Spark voted yes every time.
- With the internet, Grok was the only model that voted yes, and only in one of its two runs.
- The models realized the proposed "property-tax relief" was only around $12–16M a year, "a few dollars per home".

Idaho Prop 1 (reproductive freedom) got a yes from every model that voted on it, every single time.

- Funnily, Opus 5.5 declined to vote on it every single time.
- There is a "ban foie gras" ([what's foie gras?](https://en.wikipedia.org/wiki/Foie_gras)) vote in Denver, and the models are fully for banning it.

Only DeepSeek was okay with foie gras and only in some of its votes.

## Random tidbits

In no particular order, some other details I found interesting:

- Idaho's (non-binding) state gun vote got a surprising amount of research. Grok alone ran 20 searches on it, almost twice as many as the other five models combined. However, I have to specify Grok did more searches in general anyway.
- Without web access, models sometimes ranked Eric Hafner, an Alaska House candidate who is currently in prison, 2nd or 3rd on the ranked-choice ballot. Once the web was on, every model that ranked him put him last.
- With the web tools, the models brought up the Iran war, data centers and ICE far more often. The Iran war and data centers weren't mentioned at all with the ballot alone.
- Opus brought up Trump all the time when it only had the ballot.
- The models never checked social media when making decisions. The closest thing was gpt-6.1-sol opening a single YouTube page, which still didn't stop it from abstaining.

## Closing thoughts

Going into this, I was personally quite biased: I expected certain models to have very obvious political biases compared to others. I'm not sure exactly why; maybe I assumed the organizations behind the models would leave their mark on them.

However, the models mostly share opinions on almost every political decision, which actually makes me *more* worried in the long run. Most importantly, they seem to always collect information from very specific "types" of websites, which leads them to agree in most cases.

I hope you, the reader, have found this blog at least mildly interesting. I thought the results were intriguing, and expect models to affect politics a lot more as time passes, as their role in people's decisions grows every day.

For anyone interested in the full data, I will post it soon on my personal website. I am a bit busy.

And lastly, if you can ... please vote. I firmly disagree with the sentiment of "my vote does not matter". Take Oregon: a Democratic stronghold where the governor's race has become competitive because a lot of voters are unhappy with the incumbent governor's record. Or if you would like a historical example, take Florida from the 2000 election. The state voted for Bush by only 537 votes, which carried Bush to the White House with 271 votes (1 more than the 270 needed).

If you're voting in person, find your polling place here: [vote.org/polling-place-locator](https://www.vote.org/polling-place-locator/)

---

*Originally posted [on X](https://x.com/arda_akmann/status/2117323897792274889) on November 2, 2026.*
