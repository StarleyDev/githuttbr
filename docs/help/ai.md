---
title: AI features
category: AI
order: 80
summary: Optional, provider-agnostic, and grounded in your actual code.
keywords: ai draft unsaved changes test and save status ready no key not checked not responding openai anthropic gemini google ollama local llm accounts api key subscription cli claude codex devin commit message explain review wiki grounded model picker slow timeout taking longer keep waiting cancel not responding ollama closed switch account fallback writing preferences commit style extra rules for commits custom instructions preview co-author hover explain own ai general ai bar in use popover profile follows plan limits 5 hours week weekly pace ring title bar pay with
---

# AI features

Every AI feature is **optional** and off until you configure an account.
Nothing is sent anywhere until you ask for something specific.

## Getting started

You do not need to know what a provider or an endpoint is to begin. In
**Settings → AI**, **Start** opens a setup that asks one question — *How do you want
to use AI?* — and each answer asks only for what it needs. If your AI already
works, you never need it: the page opens on your providers.

| Choose | When | What it asks for | Cost |
|---|---|---|---|
| **I have a subscription** | You already pay for Claude, ChatGPT or Gemini | The plan's program, installed and signed in on this computer. No key | Nothing extra, within your plan |
| **I have an API key** | You have a key from OpenAI, Anthropic, Google, Grok and others | The provider and the key, with a link to get one | You pay for what you use |
| **I want it on my computer** | Your code must not leave this machine | [Ollama](https://ollama.com), installed and open, and a model | Free |

![The setup behind Start: three ways to use AI](../screenshots/ai-start.webp)

**Test and use** checks the choice before it is put in use, and says what the
test does: at most one short question, never with your code. Once it works, the
last step says what is in use and lets you turn the chat and the explanations on
hover on or off. **Cancel** goes back to the providers and changes nothing.

An AI you already had stays in the list, no longer the one in use.

**The limits:** the setup covers one AI at a time. A custom server, or a different
AI per profile, is set up on the page itself. For Gemini it only checks that the
program is installed, not that it is signed in, and a program at a path you typed
is not tested.

![AI settings](../screenshots/settings-ai.webp)

## One AI for every profile

The AI is set up once, in **Settings → AI**, and every [profile](profiles.md)
uses it: a profile you create later already has the AI, with no account to add
again. The page lists each profile and whether it follows this **general AI**.

A profile can use **its own AI** instead — a work profile that must go through
the company's account, for cost or data policy, or that writes its commits
another way. On that profile's **Profile** page, under *AI of this profile*,
switch **General** to **Own**: it starts as a copy of the whole general AI —
accounts, keys and preferences — and from then on all of it is its alone.
Switching back to **General** removes it, after a confirmation, and leaves the
general AI as it was.

A profile uses one AI **whole**: the general one, or its own, never a mix. The
accounts and models *and* how the AI writes and what the chat may do come from
the same place, so changing the commit style on the general AI changes it for
every profile that follows it.

Every AI is set up on this one page. The **Editing** bar at the top picks whose:
the general AI, or a profile's own (*Own AI of Work*). **Set up its own AI** on
the Profile & identity page, or **Edit its own AI** in the list of profiles, opens the page
on that one. The Profile & identity page itself only shows which AI the profile uses and
what answers — it never hosts the editor, and holds no AI option of its own.

![A profile's AI on its Profile & identity page: General or Own, what answers, and the way to set it up](../screenshots/settings-profile-ai.webp)

Below the accounts, the same page holds how that AI **writes** and what it may
do, in sections:

| Section | Holds |
|---|---|
| **Commit messages** | The commit style — Conventional, Gitmoji and Ticket as cards with a sample line, the rest under *More styles* — *Generate commit description*, the co-author line, **Extra rules for commits**, and a preview |
| **Explain & hover** | The explanation style, one button per tone, and *Explain on hover while holding* a key you pick |
| **Conflicts & branches** | Conflict resolution style and branch naming style, each with an example of the result |
| **Repository chat** | Whether chat is on, what it may do, how its proposals run, what it reads — see [Repository chat](repo-chat.md#settings) |

A line above the sections says whose AI you are editing and who it reaches:
*General AI · applies to Work and Personal*, or one profile's own.

**Extra rules for commits** — *Custom instructions* until 4.60 — are added to
commit message generation only. Chat, explanations, reviews and branch names do
not read them, so a rule like "write in Spanish" there changes commits and
nothing else. The setting search still finds it by its old name.

**The preview is a fixed sample**, not a model call: it shows the shape of the
chosen style, with a body when *Generate commit description* is on and the
co-author line when that is on. What the AI writes for your change depends on
the diff and on your extra rules, which the preview does not apply.

**The co-author line is off by default** and can be turned on. It adds a
`Co-authored-by:` line to commits made in GitHuttBr, and the **Co-author** field
says who: any `Name <email>`. A value in another form adds nothing and the
field says so.

![Commit messages: style cards, extra rules and the preview](../screenshots/settings-ai-commits.webp)

The composer's style switch and the chat's model and approval pickers write to
the same AI the profile reads: the general one, or the profile's own.

Upgrading from a version where each profile had its own AI loses nothing: the
AI of the profile in use becomes the general AI, and any other profile whose AI
was different keeps it as its own.

**Upgrading from 4.59 or earlier**, where the writing preferences lived on each
profile: once, the preferences of the profile in use (or, if that one has its
own AI, of the first profile on the general AI) move onto the general AI.
Profiles with their own AI keep theirs. **The limit:** if two profiles on the
general AI wrote differently — a `ticket` work profile and a `conventional`
personal one — both now write like the one that was moved. To keep the
difference, give one of them its own AI and set its style again there.

## Providers

An **account** is one way of reaching a model: a provider, where to reach it,
and how it authenticates. You can configure several and they coexist — a work
key, a personal key, a local model, a CLI you are already signed into.

Presets cover **OpenAI, Anthropic, Google Gemini, Grok (xAI), OpenRouter, Groq,
Mistral** and **Ollama** (entirely local), plus any OpenAI-compatible endpoint.

**A key never travels unencrypted off this machine.** An account with a key
reaches its endpoint over `https://`, or over plain `http://` only on this
computer (`localhost`, `127.x`, `::1`). A call that would send the key over
`http://` to another host is refused before anything leaves, and says so. An
endpoint without a key — Ollama on another machine of your network — keeps
working over `http://`.

Anthropic uses its own `/v1/messages` API rather than an OpenAI-shaped call, so
Claude models work directly instead of only appearing to. Gemini is reached
through Google's OpenAI-compatible endpoint.

### The provider list

Each saved provider is a card: a letter for its provider, its name, and under
the name what it actually uses — so two accounts of the same provider can be
told apart without opening either.

| Provider type | Second line |
| --- | --- |
| Subscription or local CLI | `CLI claude · sonnet` — the command, then the model |
| Ollama or a custom server | `http://localhost:11434 · qwen3:8b` — the address, then the model |
| Hosted API | `gpt-4o-mini · 41 models` — the model, and how many the provider listed |

The model count appears only once the provider has listed its models; the
bundled list GitHuttBr falls back on is a guess, not a count. Its status badge
sits at the right. The card you are editing has an accent edge; one that is not
responding has a red edge and its reason under the name, ending in **Test
again**. Click a card to open it in the editor below the list.

### Adding and editing a provider

A provider that was saved half-filled used to be a quiet trap: an empty key
could end up in use, and nothing answered. So nothing on this card is
saved as you type.

**Add provider** opens the **New provider** editor, marked **Draft · not
saved**, with a dashed edge. Pick the provider and a name, then the API key —
or, for Ollama and a custom server, the address — and the model, then choose
**Test and save**. GitHuttBr first lists the provider's models with that key —
the same request the refresh button beside **Model** makes — and only saves
when it answers. You see
**Connected · N models**, and the provider joins the list as **Ready**.

When the test fails, the card says **Could not connect** with the provider's
reason (a refused key, `401`; a server that is not running), the key or address
field gets a red edge, and the footer says **Nothing was saved. Fix it and try
again, or save anyway.** Fix the field and test again, choose **Save anyway**
to keep it as it is — it then shows as **Not responding** — or **Cancel**,
which leaves no trace.

Editing a saved provider works the same way. The editor's title is the
provider's name with its status beside it. Once you change something the card
gets an amber edge, a banner says **Unsaved changes — nothing changes until you
save**, and each field you touched is marked **· changed**. **Delete provider**
sits apart at the left; **Discard changes** puts the saved values back; **Test and save** tests
and saves. Picking another provider, adding one or opening **Use my
subscription** with changes pending asks **Save changes to …?** — **Save**,
**Discard** or **Keep editing**. Closing Settings keeps the draft in memory, so
it is still there when you come back; it is never written to disk.

Keys are saved exactly as before, to your keychain, and only at save time. A
provider's error is shown with the key and anything shaped like a token
masked.

![A new provider whose test failed: the reason, Save anyway and Test and save](../screenshots/ai-provider-draft.webp)

![Editing a saved provider: the address changed and not saved yet](../screenshots/ai-provider-editing.webp)

Ollama needs no key, so its card shows the address instead of a key field; an
Ollama account that already holds a key keeps the field, so the key stays
editable.

| Provider type | What **Test and save** checks |
| --- | --- |
| API key or local server (Ollama, custom endpoint) | Lists the models; success means the endpoint answered with this key |
| Subscription (Codex, Claude Code) | Sends the short test prompt described below, from your plan allowance |
| Local CLI | Looks for the command on your `PATH`; a typed path is saved without a check |

### Status badges

Every provider in the list carries one badge, worked out from what the page
already knows — the last test, or the model list it fetched anyway. Nothing is
polled in the background.

| Badge | Meaning |
| --- | --- |
| **Ready** | The last test or model listing succeeded |
| **Not responding** | The last attempt failed; the reason is on the line below, with **Test again** |
| **No key** | The provider needs an API key and has none |
| **Not checked** | Nothing has asked it yet — a subscription until it is tested, or a list not fetched |

**The limit:** a badge is only as fresh as its last check. A provider that
stopped answering an hour ago still reads **Ready** until something asks it
again — choose **Test connection** on its card to be sure. A **Local CLI**
with a typed path stays **Not checked**, since proving it works would cost a
prompt.

### The provider in use

One provider answers every task that has no provider of its own under
**Model per task**. Its card ends with a green **In use**, where the other cards have **Use**, and
stays where it is in the list. Green means in use only: a provider that answers
but is not in use says **Ready** in a quiet grey-blue. The general AI and a profile with its
own AI each have their own provider in use; the list changes the one you are
editing.

Every other saved provider has a **Use** button at the right of its row, next
to its badge. One click puts it in use and saves at once: which provider
answers is a choice, not an edit, so it never waits for **Test and save**. It
does not open that provider's card, and a card with unsaved changes keeps them.

**The limit:** **Use** tests nothing. A provider marked **No key** or **Not
responding** can be put in use — on purpose, before fixing its key — and its
badge keeps saying so; the next AI task fails with that provider's reason. A
draft has no **Use**: it is not a provider until it is saved.

### The AI in use, from the status bar

A profile with its own AI ignores the general AI's provider in use: putting
another provider in use on the general AI changes nothing for that profile, and
outside Settings nothing said so. The status bar at the bottom of a repository
now does. Its **AI:** _provider_ button names the provider that answers for
the profile in use, with a dot for its status — green **Ready**, red **Not
responding**, amber **No key**, grey **Not checked**. When the provider is **Ready** the whole
button turns green, so a working AI does not read as switched off.

Clicking it opens a small panel:

| Part | What it shows |
| --- | --- |
| Header | The profile in use, and whether it **follows the general AI** or **has its own AI** |
| One row per provider | Every saved provider of that AI, with its model and status; a provider that is not responding shows why on a second line |
| **In use** / **Use** | The provider answering now, and a one-click switch on every other one |
| **Configure AI** | Opens **Settings → AI** |
| **Usage and cost** | Opens the *Metrics* page of the repository settings |

**Use** writes where the profile reads its AI. On a profile that follows the
general AI it changes the general AI — and so every profile that follows it; on
a profile with its own AI it changes that one only. Tasks that have a provider of
their own keep it. **Esc** closes the panel, and the
button is hidden while AI is turned off.

![The AI in use from the status bar: the profile, its AI, and every provider with its status](../screenshots/statusbar-ai.webp)

**The limits:** the dot is worked out from the model list the app fetched
anyway (kept for up to a day) and never tests anything, so a provider that
stopped answering can still read **Ready** — testing the connection in Settings
is the way to be sure. Until Settings has been opened, the window does not hold
the keys themselves, so a provider with no key can read **Not checked** or **Not
responding** there instead of **No key**. Like **Use** in Settings, the switch
does not test the provider it puts in use.

### Using a subscription instead of an API key

In **Settings → AI**, choose **Use my subscription**. On [first run](first-run.md), the AI step's **My subscription** card finds Claude Code or Codex and tests it in one step, and falls back to this same setup when neither is found.
Select the plan you use, then open **Documentation** for the provider's installation instructions.
Once installed, choose **Connect ChatGPT (Codex)** or **Connect Claude (Claude Code)**.
The provider's CLI opens its sign-in page in your browser and stores its own session.
An existing subscription session is reused. **Cancel** stops a pending connection.
A sign-in that takes more than three minutes stops and can be retried.

| Plan | Required CLI | Sign in from a terminal |
| --- | --- | --- |
| ChatGPT with Codex access | Codex CLI | `codex login` and choose ChatGPT |
| Claude with Claude Code access | Claude Code | `claude auth login` and choose your subscription account |

Connecting also tests the session. If you signed in from a terminal, choose **Test connection**. GitHuttBr checks the CLI’s sign-in method and sends a short test
prompt from an empty temporary directory. The request counts toward your provider’s allowance.
After **Connected**, choose **Add account**. The first account of the general AI is put **In use**.
For an existing setup, choose **Use** on its row or assign individual features below.
To skip setup on first run, choose **Skip, no AI** and return to Settings when ready.

If GitHuttBr cannot find the CLI, install it or enter its full executable path and test again.
If sign-in has expired or the CLI is using an API key, sign in with the subscription account.
If you reach a usage limit, wait for the provider’s quota to reset.

![Connecting a subscription from AI settings](../screenshots/ai-subscription.webp)

For manual setup, pick the **Local CLI** provider to answer with an agent CLI already installed
and signed in on this machine — `claude`, `gemini`, `codex` or `devin`. GitHuttBr runs the
binary with your prompt and reads its reply; there is no API key to paste and no
token is stored.

GitHuttBr only ever runs a command you configured as an account, always with an
argument list rather than a shell, so nothing in a diff or a branch name can be
interpreted as a command.

Each call starts the CLI with the repository as its working directory, so
agent CLIs like Devin can open the files you are asking about instead of
answering blind. Features that have no repository (theme generation) run it from the app's own directory.

> **This is not more private than an API key.** Your prompts still reach the
> same vendor, under your own account, exactly as they would with a key. What
> changes is billing and setup, not where the text goes.

If the command is not on your `PATH`, type its full path on the account.

### Model per task

Under **Model per task**, each feature — commit messages, chat,
explain, PR review, conflict resolution, wiki, themes — can point at its own
account and model. Leave a row on **Provider in use** to follow the provider
marked **In use**.
Cheap model for commit messages, strong one for chat, is the common setup.

### Upgrade notice

Upgrading from a version before accounts shows this once. The provider and key you had become the first account; nothing is reconfigured by hand.

![Upgrade notice](../screenshots/ai-accounts-notice.webp)

## Models

Model lists come from the provider itself and are cached for a day; the refresh button next to
**Model** refreshes one immediately. Under the list GitHuttBr says where it came
from — live, cached (with when), or the built-in fallback and why.

The list is filtered to models that can answer a chat request, so embeddings,
speech and image models stay out of it. Every model box also accepts free text,
so a preview model, a private deployment or a freshly pulled Ollama tag is
always usable even when the provider does not list it.

A provider you have not given a key to yet, or one that is unreachable, falls
back to a small built-in list rather than an empty dropdown.

No provider publishes a ranked or curated list, so the shaping is GitHuttBr's: dated snapshots collapse into the model they are a snapshot of (`gpt-4o` covers `gpt-4o-2024-08-06`), and what remains is ordered newest first rather than alphabetically. **Show all models** at the bottom of the list brings back everything the provider returned.

## What it can do

| Feature | What you get |
|---|---|
| **Commit message** | Summary (and optional body) from your staged diff, in your chosen style |
| **Explain this file** | Plain-language explanation in a side panel — Normal, Concise, ELI5… even Pirate |
| **Hover to explain** | Hold <kbd>⇧</kbd> and point at an identifier for a one-line explanation, plus the lines it drew on |
| **AI edit selection** | Select lines in a file, describe the change, and the model rewrites just those lines into the editor draft |
| **Conflict resolution** | Proposes a merge into the editable output — never auto-applies |
| **[AI reviews](ai-reviews.md)** | Reviews a pull request, a branch or uncommitted changes in the background, keeps every round, and publishes what you agree with as comments |
| **Explain a commit or branch** | Right-click a commit → **Explain with AI**, or a branch → **Explain branch with AI**: what the change does and where a reviewer should look, from its messages and diff |
| **PR description** · **branch names** | Drafted from the branch's commits and diff |
| **Themes** · **graph palettes** | Generated from a prompt |
| **Smart staging** | Suggestions for what belongs in this commit |
| **[Repository chat](repo-chat.md)** | Grounded questions plus reviewed file changes followed by validated Git actions |
| **AI config wizard** | Generates assistant configuration files (instructions, agents, hooks) for the repository — the wand button in the chat panel header |

### Edit just the lines you select

In the file view, drag across the lines you want changed and press **AI edit…**
(or right-click a line and pick it from the menu). A bar at the bottom shows the
selected range and takes your instruction — "rename this variable", "add null
checks", "translate these strings". The model sees the selected lines plus a
little surrounding context and returns only the replacement for that range,
which lands in the **editor draft** rather than on disk. You review it there and
save or discard through the normal editing flow, so nothing is written until you
say so. It works on every configured backend, not just agent CLIs, because the
answer is text, not a tool call. The limits: it rewrites one contiguous range at
a time, it cannot create or delete whole files, and a selection that crosses
diff hunks is refused — select inside the file view instead.

## Grounded, not guessing

The review sees the diff as **labelled hunks** and may only cite those labels;
GitHuttBr then resolves each label to a real file and line. A model that invents a
location is **rejected and asked again**, so findings always point at code that
exists.

Hover-to-explain reads only a numbered window around the token — in a diff, only
the hunks visible on screen — so when a definition lives elsewhere it says so
instead of inventing it. Answers are cached per file version.

[Repository chat](repo-chat.md) works the same way: it may cite only the
excerpts it was handed, and the two-pass request picks those from Git's own
tracked-file list rather than from anything the model writes. When it proposes
a change, GitHuttBr validates exact file actions, computes their diffs locally,
then runs any following Git actions under the configured approval policy.

**A file that looks like it holds secrets is named, never read.** In a commit
message, a pull request description, an explained change or commits put together
by the AI, a `.env` and [the like](security.md) appear by name with their content
left out. The chat refuses one you pin by hand and says why. The rule goes by the
file's name: a password written in an ordinary file is not noticed.

What you hand over yourself is sent as it is: code you select to explain or edit, a conflict
you ask the AI to resolve, and the file or diff on screen when you press
**Explain** with nothing selected. While a file's values are masked, Explain and
Edit are not offered on it. And a command-line account may open files in the
repository by itself, as said above.

The chat and the [wiki](repo-wiki.md) also leave out what an ignore rule covers,
even when git still tracks it.

## When a model is slow, or stops answering

A local model on a laptop can take a minute for a commit message, and a model
that "thinks" before it answers takes longer still — but a server that was
closed mid-request should not leave you staring at a spinner.

| What happens | What you see |
|--------------|--------------|
| No answer after 30 seconds | *"{account} is taking longer than expected"*, with **Keep waiting**, **Use {another account}** and **Cancel**. Keep waiting asks again a minute later if it is still running |
| A local server (Ollama, LM Studio, llama.cpp…) is closed while it works | Within a few seconds: *"{account} is not responding"*, with a button for each other account that is ready to use, and **Cancel** |
| The server was already closed when you asked | The same, straight away |

**Use {another account}** cancels the request and sends the same one to that
account, with its default model — the commit message, the review or the chat
answer arrives as if you had asked it there. It does not change your settings:
the next request goes to the account you chose for that task again.

This covers every AI feature — commit messages, chat, review, explain,
conflicts, themes, the wiki — because they all go through the same call.

## Usage and limits

### What is left of your plan

With an account that uses Claude Code or Codex, the title bar shows a small ring:
the outer line is the 5-hour window, the next one the week. A plan that also limits a
model gets a third, for the model limit closest to its end. Click it for the
numbers. The same bars are in **Settings → AI → Usage & limits** and on the
account itself. The ring shows the account in use, or the first one with a plan
when that one has none.

![Plan limits, opened from the title bar](../screenshots/plan-limits.webp)

| You see | It means |
|---|---|
| **13%** | The share of the plan already used, by any app and not only this one |
| The colour of a ring or a bar | How much is used: green, blue from 30%, then yellow from 55%, turning orange and red as it nears 100%. A warning from Claude itself can bring orange or red sooner |
| The mark on the bar | How much of the window has gone by |
| **Under pace** / **Over pace** | You are before or past that mark. Past it, the plan runs out before it resets if you keep going like this |
| **in 3 h 37 min** | When that window starts over |

The numbers come from the CLI you signed in to. GitHuttBr asks it when the app
starts, when you come back to the window (at most every 10 minutes) and when you
open one of these views. **Try again**, a
passed connection test and a window that resets on screen ask too. No model is called, so asking does not use the plan, and
the app never reads the CLI's credentials. An account with an API key has no plan:
it follows the monthly limit below.

On a Claude or OpenAI account, **Pay with** switches between the subscription and
an API key. Saving the switch clears the models chosen for that account under
**Model per task**, since the other side may not know them.

![A Claude account paying with the subscription](../screenshots/ai-pay-with.webp)

### What the app consumed

**Settings → AI → Usage & limits** answers how much the AI features consumed, for
today, the last 7 days or the last 30: requests, tokens and estimated cost **by
account**, and tokens **by task**.

![AI usage: the month against its limit, then accounts and tasks](../screenshots/settings-ai-usage.webp)

| Billing | What the cost column says |
|---|---|
| **Per use** — an API key | An estimate from the provider's public list price |
| **Subscription** — a signed-in CLI | *In the plan*: those calls are already paid for |
| **Local** — a model on this machine | *Free* |

A **monthly limit** in dollars covers the accounts billed per use. You are told
once at 80% and once at 100%. With **Pause at the limit** on, new requests to
those accounts stop until next month or until you raise it; subscriptions and
local models keep working. Without it, the limit only warns.

What it cannot tell you:

- **A plan its CLI does not report.** An out-of-date or signed-out CLI, or one
  other than Claude Code and Codex, has no plan limits to show.
- **What you spent elsewhere.** Only this app's calls on this computer count, so
  the provider's own spending cap is still the one that binds.
- **The price of a model it does not know.** It says *No known price* rather
  than guessing, and those calls do not count toward the limit.
- **A request already on its way.** The limit is checked before each request, so
  the last one, or several running at once, can pass it. A request you cancel is
  not counted, though the provider may still charge for it.
- **Who really bills a custom address.** Any address on this machine counts as
  *Local*, even a gateway there that forwards to a paid provider, and any other
  address counts as *Per use*.
- **Days before this page existed.** Older usage was not kept per account; the
  lifetime totals are still in the repository's history view.

## Limits

- **Only local servers are watched for being closed.** A cloud provider that
  goes down fails with its own error; a cloud call that is merely slow gets the
  *taking longer* prompt like any other. A local server that is busy rather
  than closed counts as alive: only a refused or dropped connection ends the
  call early.

- The bundled fallback model lists go stale between releases. That is what the
  live fetch is for; the fallback only covers the case where fetching cannot
  happen.
- Filtering a provider's list to chat-capable models is done by name, so an
  unusually named chat model can be filtered out. Type it in instead.
- A CLI account cannot report token usage unless the CLI does, so its tokens can
  read *Not reported* on Usage & limits.
- CLI replies are slower than a direct API call: the binary starts a whole
  session per request.
- Keys are stored per account in your OS keychain. Deleting an account deletes
  its key — it asks first, and there is no undo.
- The **only** account can be deleted too — a provider that stopped answering
  should not need a second one invented first. A blank account takes its place
  until you set one up, and the confirm says so. Only that untouched blank
  account has nothing to delete.
- Going back to a version from before the general AI loses the general AI's keys:
  that version does not know where they are kept and drops them when it saves.
  The accounts stay; type the keys again. A profile's own AI is not affected.

**See also:** [Repository chat](repo-chat.md) · [Repo wiki](repo-wiki.md) ·
[Security & secrets](security.md)
