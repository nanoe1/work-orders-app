# Releasing an update

Every update must bump the same number in three places so phones load the new code and styling together:

1. `index.html`: `app.css?v=N` and `app.js?v=N`
2. `sw.js`: `VERSION = 'wo-vN'` and the `app.css?v=N`, `app.js?v=N` entries in `SHELL`
