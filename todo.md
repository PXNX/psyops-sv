# TODO

- [x] Make the state and bloc pages feel more powerful
- [x] Make population growth/shrinking work properly
- [ ] When PsyOps is no longer deployed on Vercel, restore the tight schedules in `vercel.json`: 15-minute runs for premium, proposals, travels and fleet; 6-hourly trade; daily bloc-elections, world-snapshot, diseases, energy, away, decorations, field-events and seasons; weekly earnings, population, migration, workforce, strikes and salaries. The `cronSlot` / `cronEveryHours` guards in those cron routes were only added to survive the hourly Vercel schedule and can then be removed.
