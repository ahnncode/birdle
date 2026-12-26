# Needs Paul

Open questions that block work. Answer here or in chat.

- [ ] **Hosting:** which Netlify site should the app deploy to? Deploys need a site and a token you create.
- [ ] **Realtime backend for live races and friend groups:** this needs a hosted service with an account in your name. Candidates will be compared in `docs/` before week 4.
- [ ] **Name:** "Birdle" is used by several existing games. Pick a public name before launch.
- [ ] **Visibility:** the repo is public already. Say so if you would rather develop in private.

Added 2026-12-23:

- [ ] **Song source (xeno-canto):** its terms, API and credits pages block automated reading, so I could not review it and will not use it. Please read its FAQ (https://www.xeno-canto.org/help/FAQ) and API page (https://www.xeno-canto.org/explore/api) and tell me: which licences recordings carry, and whether the API needs a key. If it does, the key is yours to create. Until then the song clue (Week 2) is blocked; photos are not.
- [ ] **Plumage colour data:** the only open dataset covering all 677 species is on Dryad (https://doi.org/10.5061/dryad.70rxwdc6s, CC0). Two things need you. (1) Dryad would not let me download it; if you download `Data_S1.zip` and attach it or put it in `pipeline/.cache/raw/`, I can use it. (2) Its numbers were measured from Birds of the World illustrations, and the page points to Cornell's usage guidelines. The data contain no images, and the registered licence is CC0, but say if you would rather avoid it. The fallback is an open passerine-only file, leaving about 370 species without a colour clue or with hand-entered colours.
- [ ] **Which birds are in the game:** the dataset is the 677 species that breed in the US and Canada (the Breeding Bird Survey list). Birds that only winter here, most seabirds and rare visitors are missing, because the full AOS checklist has no licence. Is that scope right for you? If you want the rest, the route is asking AOS for permission, which is yours to do.
- [ ] **Size clue:** done on body mass on 2026-12-24 ("heavier / lighter"), since no open source has body length. Say so if you would rather have length; it would mean hand-entering 677 values.

Added 2026-12-24:

- [ ] **Fifth clue:** colour is still blocked (question above), so I added bill length as the fifth tile. It is measured data, it is a real field mark, and without it four birds need all six guesses. When colour arrives, do you want six tiles (bill and colour), or colour in place of bill?
- [ ] **Which birds can be the daily bird:** I set the daily draw to the backyard and regional tiers (374 birds) and left the 303 expert birds guessable but never the answer. Expert birds include some recorded on no survey route at all. Say so if you want every bird in the draw, or backyard only to start with.

Added 2026-12-25:

- [ ] **Photos, where the images live:** the game now shows a photo when a round ends. Only the photo's address, licence and credit are in the repo; the image itself loads from iNaturalist's public image store. That is fine for running it locally. For a public site, choose: (a) keep linking, which costs nothing but sends each player's browser to Amazon's servers and breaks if a photographer deletes a photo, or (b) serve our own copies (about 20 MB, allowed by the licences, all CC0, CC BY or CC BY-SA). I would pick (b) once there is hosting. I could not find or re-read an iNaturalist statement on linking to its image store, so (b) is also the cautious choice.
- [ ] **Photos, the 217 birds without one:** 107 of the 374 possible daily birds (Bald Eagle and Cooper's Hawk among them) have no openly licensed photo on their iNaturalist species page, so their reveal has no picture. Wikimedia Commons is the obvious place to fill the gaps, but it turned away requests from my workspace ("too many requests") and I did not work around that. Options: you approve a short list by hand (I can prepare the list of birds), or I try Commons again another day. Say which.
- [ ] **Deploy preview:** still waiting on the hosting answer at the top of this file. CI now attaches the built site (`web-dist`) to every run, which you can download and open, but there is no link to share.

Added 2026-12-26:

- [ ] **Which birds go to review:** only birds you fail to name in six guesses get a review card. Say so if a bird you needed five or six guesses for, or took more than par for, should go to review too.
- [ ] **English family names:** the progress page lists families by scientific name ("Anatidae", with Mallard as an example), because the data has no English family names. I can write the 81 names by hand ("Ducks, geese and swans") from general knowledge, or look for an open source. Say which, or leave it as it is.
- [ ] **"Nearest relatives" in the lesson:** they are chosen by family, size and bill, because there is no plumage data. That misses some pairs birders mix up by eye (Cooper's and Sharp-shinned Hawk, Downy and Hairy Woodpecker). The colour data in the question above would improve this. Until then, would you like a short hand-made list of classic confusion pairs added on top? If so, send the pairs or tell me to draft a list for you to check.
