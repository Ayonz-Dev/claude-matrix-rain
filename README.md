# matrix-rain

A Claude theme with green digital rain behind the conversation. The rain follows the context window: as it fills, more columns fall, each trail grows longer and the rain falls faster. The climb is gentle up to 70% full, then steep over the last 30%.

- Dark green surfaces, white message text, monospace type.
- Rain glyphs drawn in Courier New: bright green phosphor trails with a glowing, near-white head.
- Semi-transparent, blurred panels behind the text.
- Retro terminal screen: scanlines, a slow rolling refresh band and a dark vignette over the rain; square message boxes with green phosphor edges, glow and faint scanlines.
- Terminal behaviour: the working line reads `> COMPUTING █`, `> EXECUTING █` and so on, with a blinking block cursor; the terminal's empty prompt reads `> READY. TYPE A COMMAND_`; square-wave beeps on send, tool calls, finish and errors (turn on with the speaker button in the desktop app's title bar).
- Status line shows the rain level and context fill, for example `▒ rain 15/20 · context 75%`.

The theme and rain draw in the Claude desktop and mobile apps. The terminal shows the status line only.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install matrix-rain --marketplace Ayonz-Dev/claude-matrix-rain
```

From a shell:

```bash
claude plugin install matrix-rain --marketplace Ayonz-Dev/claude-matrix-rain
```

In the desktop app: click + next to the prompt box, then Plugins, Add marketplace with `Ayonz-Dev/claude-matrix-rain`, then Add plugin.

This repository is private: installing needs read access on GitHub and a git credential for github.com on your machine (an SSH key, or `gh auth login` then `gh auth setup-git`).

## Tuning

`shape()` and `intensity()` in `hooks/register.tsx` set the column count, trail length and speed for each level.
