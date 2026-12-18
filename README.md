# Planner 2027

A personal planner that runs as an installable web app (Add to Home Screen) with sync through Supabase.

- `index.html` is the whole app. `config.js` points at the Supabase project (the publishable key is public by design; row-level security keeps each account's data private).
- `extras/setup.sql` creates the `planner_docs` table, its policy and realtime.
- `extras/widget.js` is a Scriptable widget for the iPhone Home Screen.
