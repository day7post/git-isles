# GitIsles snapshot v1

A `.isles.json` file is UTF-8 JSON. Time runs from the first frame to the last. Each frame is a complete tree.

```json
{
  "v": 1,
  "name": "harbour",
  "frames": [
    { "files": [["app/main.ts", 960], ["notes/雨.md", 0]] },
    { "files": [["app/main.ts", 1213], ["icon.svg", 705]] }
  ]
}
```

| Field | Contract |
| --- | --- |
| `v` | The number 1 |
| `name` | A nonblank label of up to 160 UTF-16 units |
| `frames` | 1–64 snapshots, oldest to newest in the chosen order |
| `files` | Up to 60,000 distinct relative paths per frame, each paired with a whole number of bytes from 0 through 2³⁶ |
| `id` | Optional lowercase Git object ID of 40 or 64 hex digits |
| `at` | Optional integer Unix time in seconds, 0–253402300799. Dates are displayed in UTC |

The reader allows empty frames if the voyage has at least one file. There is a 300,000-record budget across frames and a 32 MiB limit on JSON input and export, measured in UTF-8 bytes. Larger folder listings remain browsable. Open a smaller folder directly to export a smaller snapshot. Unknown keys are discarded. An import cannot change the remote repository links by claiming a particular name. JSON, directories and ZIP files always open as local.

## Paths

Use forward slashes and no leading slash. The validator rejects empty components, `.`, `..`, backslashes, colons, control characters, bidi overrides and unpaired surrogates. A path can be up to 768 UTF-16 units. Identity is exact, case-sensitive string equality. A rename therefore appears as one disappearance and one arrival.

The source readers skip dependency folders, some generated output and common credential filenames. [The filter](../atlas/voyage.ts) is the canonical list. A path excluded by the filter is invalid in a v1 JSON import. Filtering cannot guarantee that filenames contain no private information.

## Reading Git

```sh
node tools/snapshot.mjs /path/to/repository harbour.isles.json 32
```

The CLI uses the first-parent chain from HEAD and samples equally spaced commit indices. With one sample it takes the tip. With two or more it includes both endpoints. For very large histories it can reduce the number of frames to obey the record and byte limits. It reads tree metadata via `git ls-tree`. Staged and working-copy changes do not appear. A shallow clone only has its local history.

Use `-` as the output to print JSON to standard output. An existing output file is left untouched. Review paths and the repository name before sharing.

## Browser imports

A public GitHub import requests the [recursive Git tree](https://docs.github.com/en/rest/git/trees#get-a-tree). Partial responses are rejected. Optional history requests a page of up to 100 [commits](https://docs.github.com/en/rest/commits/commits#list-commits), follows the first parents present on that page, and selects up to eight frames. GitHub's response may include other commit metadata. Only IDs, times, paths and byte counts are kept. This is a window onto recent history. For a longer time span, use the CLI.

A ZIP import reads the end record and central directory described by [APPNOTE 4.3.12 and 4.3.16](https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT). It accepts ordinary single-volume ZIPs with UTF-8 names and a central directory no larger than 32 MiB. ZIP64, encrypted entries, legacy non-UTF-8 names and split archives are unsupported. It never extracts files. The display trusts the declared uncompressed lengths. A common top-level wrapper directory is stripped.
