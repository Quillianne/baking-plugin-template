# My plugin

A plugin for [BakingCore](https://github.com/Quillianne/BakingCore) that shows
the score with a message of your choice.

## Make it yours

The fastest way is `baking create my-plugin`, which asks for nothing else and
fills everything in. If you copy this repository instead, replace:

| | With |
| --- | --- |
| `author.my-plugin` | The identifier of your plugin, which is definitive |
| `my-plugin`, `My plugin` | Its name |
| `Author Name` | Your name or pseudonym |
| `LICENSE`, and `license` in `baking.json` | The licence that you choose |

Then remove this part.

## Develop

You need Node.js 22 or later and the `baking` tool. The game is not needed:
`baking dev` simulates a match.

```sh
npm install
npm run watch
```

In another terminal:

```sh
baking dev .
```

This prints the address of each page. The scene goes in OBS as a browser source.
When you save a file, the plugin starts again and its pages reload.

| File | |
| --- | --- |
| `baking.json` | What the plugin is, shown to users |
| `src/main.ts` | The process, with access to the whole computer |
| `src/pages` | The pages: `settings` in the app, `score` in OBS or above the game |
| `contracts` | What the process offers to the pages and to other plugins |
| `vendor` | The SDK, until it is on npm |

Remove what you do not need, from `baking.json` too: every part is optional.
[Write a plugin](https://github.com/Quillianne/BakingCore/blob/main/docs/plugins.md)
explains the rest.

## Publish

```sh
npm run check
baking check .
baking pack .
```

The last one writes a `.baking` file, which can be installed from the app. To
offer the plugin to everyone, propose it to the
[catalogue](https://github.com/Quillianne/baking-catalog).

## Licence

MIT, see [LICENSE](LICENSE).
