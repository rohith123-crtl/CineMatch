# CineMatch
Extract the folder. Install Python 3.10+ and double-click Start.bat on Windows or run python server.py. Keep the console open. If the browser does not open, copy its printed URL. Ctrl+C stops the server.

The web folder contains the browser UI. server.py serves the local app, stores a single profile in cinematch-browser.sqlite in your home folder and fetches Variety headlines on demand. News requires internet. The 250-entry catalogue is a fixed snapshot through 2024. Quiz format and language filter candidates. Mood and genre add ranking bonuses. model.py fits ridge regression to stars centered at 3 using genre, mood, director, language and format. Catalogue ratings help break ties. Search spans all titles including watched entries.
