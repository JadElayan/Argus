# Run your own Argus

Argus works without any keys: the map, the 7-day outlook, official NWS alerts, USGS earthquakes and the
replays of past disasters all use free public data. Two features need keys of your own:

| Feature | Needs | Without it |
|---|---|---|
| **What people are saying**: public posts and local news about hazards near the address | Tavily key (required) | The panel says live posts aren't switched on. Argus never shows made-up posts. |
| **Local news and official updates** | Tavily key | The panel says live search isn't switched on. |
| Short, readable post summaries (what, where, when) | Anthropic key (optional) | Posts show the search result's own title instead. |

This repo contains **no keys**. You bring your own, and you pay for (or stay within the free tier of) your own usage.

## 1. Get your keys

**Tavily** (web search built for AI apps)
1. Sign up at [app.tavily.com](https://app.tavily.com). The free plan includes 1,000 search credits a month.
2. Copy your API key from the dashboard. It starts with `tvly-`.
3. Leave pay-as-you-go **off** while you try things out: then the free plan's limit is a hard cap and you can't be charged.

**Anthropic** (Claude), optional
1. Sign in at [console.anthropic.com](https://console.anthropic.com) and add a little credit under Billing.
2. Create a key under API Keys. It starts with `sk-ant-`.
3. Set a **monthly spend limit** under your organization's limits. That cap is what protects you if anything goes wrong.

**Keep keys secret.** Don't paste them into chats, screenshots, issues or code. If one leaks, delete it in the dashboard and make a new one.

## 2. Run it on your computer

You need [Node.js](https://nodejs.org) 18 or newer.

```sh
git clone <your fork's URL> argus && cd argus
cp .env.example .env.local      # then open .env.local and paste your keys after the = signs
node tools/keys-check.js        # checks both keys; free, uses no search credits
node tools/dev.js               # open http://localhost:3000
```

`keys-check` should print `WORKS` for each key you set. `.env.local` is git-ignored, so `git add .` will never pick it up.

To see exactly what Tavily finds for one place (costs 2 to 3 credits):

```sh
node tools/people-check.js "Irvine, CA" 33.684 -117.826
```

## 3. Put it online with Vercel (free)

1. Fork this repo on GitHub.
2. In [Vercel](https://vercel.com), choose **Add New > Project** and import your fork.
   Framework preset: **Other**. Leave the build command and output directory empty.
   Vercel serves the site as static files and turns each file in `api/` into a serverless function.
3. In the project, open **Settings > Environment Variables** and add `TAVILY_API_KEY`, and if you like
   `ANTHROPIC_API_KEY` (and `CLAUDE_MODEL`). Add them for Production and Preview.
4. **Redeploy** (Deployments > the latest one > Redeploy). New variables only reach new deployments.
5. Open your site, search a town, and look at **What people are saying**: it should say
   "Public posts and local news found by Tavily".

## What it costs, and how your keys are protected

- One live lookup = 2 Tavily searches, a 3rd only when the first two find little, plus one small Claude
  call if that key is set. Local news uses up to 7 searches per place.
- Answers are cached for 15 minutes per town, so repeat lookups of the same place cost nothing.
- The live endpoints answer **only your Argus page**: another website or a bare script gets refused.
  Live lookups are also rate-limited (40 per visitor per 10 minutes, 300 per hour); past that, the
  panel says "Too many searches". See `lib/guard.js`.
- Those limits are best-effort. Your real caps are the ones in step 1: Tavily's plan limit and the
  Anthropic spend limit. Set them.
- Nothing is stored: no addresses, no searches, no keys in logs. The address goes to OpenStreetMap
  only as a point rounded to about 1 km.

## If something looks wrong

| The panel says | Meaning | Fix |
|---|---|---|
| "Live posts aren't switched on yet" | No Tavily key reached the server | Add `TAVILY_API_KEY` and redeploy (Vercel) or restart `tools/dev.js` |
| "Couldn't reach the search right now" | Tavily didn't answer, or the key is wrong or out of credits | Run `node tools/keys-check.js`; check credits in the Tavily dashboard |
| "Too many searches from here just now" | The rate limit above | Wait a few minutes |
| "Search a town or address" | The map point isn't in a town | Search a town or street address |
| Posts show raw titles, no place names | No Anthropic key, or Claude didn't answer in time | Add `ANTHROPIC_API_KEY`; check `keys-check` |

## Rules Argus keeps

- **Evacuate** appears only when an official order (a county order or an NWS "Evacuation Immediate"
  alert) covers the address, with a link to it. Argus's own scores top out at Prepare.
- Posts from the public are shown as what people are saying, with their source, and never change the verdict.
- Right now never shows invented posts. Replays of past disasters use clearly labelled samples.
