---
title: Insights
category: Repository & history
order: 12
summary: What your history says about the project: churn, contributors, hotspots.
keywords: insights stats statistics churn contributors hotspots dashboard analytics
---

# Insights

A dashboard built from your Git history — no service, no account, just `git log`
read locally. Open it from the repo-settings gear next to the toolbar tools.

![The insights dashboard](../screenshots/insights.webp)

| Panel | What it tells you |
|---|---|
| **Summary cards** | Commits per day, contributors, files touched, lines changed |
| **Weekly churn** | Additions against deletions, week by week |
| **Top contributors** | By commits and by lines |
| **Where change concentrates** | A treemap: each folder a box sized by the commits that touched it, redder the busier. Click a folder to go into it, a file to open its history; the path above it walks back up |
| **File hotspots** | The most-changed files — click one to jump into its history |

Filter the whole thing by **30 days / 90 days / 1 year / all time**.

Hotspots are the interesting panel: a file at the top of that list, week after
week, is usually telling you something about the design rather than about the
people editing it.

The treemap counts the 4,000 busiest files of the range and shows the 60
biggest boxes of a level; a rename counts under the new name.

For the same history as a moving picture, see [timelapse](timelapse.md).

**See also:** [Timelapse](timelapse.md) · [Blame & file history](blame.md)
