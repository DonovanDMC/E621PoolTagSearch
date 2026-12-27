# E621 Pool Tag Search

This userscript adds a tag search to https://e621.net/pools, fully featured with autocomplete, alias resolution, or/not searching (~/-), and pagination.

To install this script, install a userscript manager, then click [here](https://github.com/DonovanDMC/E621PoolTagSearch/releases/latest/download/script.user.js).

## Usage

1. Go to https://e621.net/pools or https://e621.net/pools/gallery (e926 works too).
2. Open the search options. The "Search pools" box in the header doesn't search tags.
3. Enter tags in the Tags field, below Creator, and press Search.

Tags work like they do in a post search: `wolf fox` finds pools with both, `~wolf ~fox` finds pools with either, and `wolf -fox` excludes `fox`.

### The Tags field isn't showing

* Refresh the page, tabs that were open before installing won't have it.
* In Chrome and other Chromium browsers, open the userscript manager's extension details and turn on "Allow User Scripts" (or Developer Mode on older versions).
* In incognito, also turn on "Allow in Incognito" there.
* Check that the script is enabled in the userscript manager.

## API

The default api url is https://e621-pools.furry.cool/json, and the source for that api can be found [here](https://git.furry.cool/Donovan_DMC/Websites/commit/77733772b34051a160939a68111d03470cb87651)
