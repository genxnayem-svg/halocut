# Troubleshooting

## The wheel doesn't open

1. Is HaloCut in the menu bar, and not paused?
2. **Settings › Devices** should say "Listening to every mouse and keyboard".
3. In **System Settings › Privacy & Security**, HaloCut must be on under **Accessibility** and **Input Monitoring**. Restart HaloCut after changing either.
4. Check the trigger in Settings. Record it again if it is empty.

## Devices says "Listening, limited"

Input Monitoring is on but Accessibility isn't counted. The wheel opens, but the trigger also reaches the app.
Turn HaloCut on under Accessibility and restart it.

## The Accessibility switch is on but HaloCut still says it's off

This happens when macOS holds a stale record for the app.

- Use a build signed with the **HaloCut Local Signing** certificate. See [Build and release](BUILD.md).
- Remove the HaloCut entry, let HaloCut ask again, and switch on the entry it creates. Don't add it by hand with **+**.
- Reopen System Settings after HaloCut asks: the list doesn't refresh while open.
- Keep one copy of HaloCut, in Applications. Old copies elsewhere confuse macOS.

For developers: check the helper with `pgrep -x ew-input`. One steady process id means it is running.
A new id every few seconds means macOS is refusing it.

## A side mouse button does nothing

The mouse maker's software (Logi Options+ and similar) may take the button first.
There, set the button to its plain default (Back / Forward, or a generic button), then record it in HaloCut.

## The wheel opens but a tool does nothing

- The HaloCut panel must be open in Premiere Pro or After Effects.
- Select a clip or put the playhead where the tool should act.
- The panel shows a message when a tool fails. Read it there.
- After installing a new version, close and reopen the panel, or restart the Adobe app.

## A tool says "Open a sequence first" while a sequence is open

Two releases of Premiere installed, both open at once (2026 and 2027, say). There is one CEP folder, so both load
the same HaloCut panel and both announce themselves as "Premiere Pro".

HaloCut now sends each tool to the Premiere that is **in front**, and **Settings › Setup & help › Connections** says where a
tool would land when more than one is open ("Tools go to 27.0.1 · also open: 26.5.4"). Before 0.2.17 it kept one
Premiere only — whichever connected last — so a click in 2027 could run in 2026, where nothing was open.

If it still happens: check that line in Settings, and that the sequence is open in the Premiere it names. On Windows
HaloCut cannot read the release from the app in front, so it uses the Premiere whose panel connected last; close the
one you are not using.

## The panel is blank or missing

- **Settings › Setup & help › Install**, then restart the Adobe app.
- Look under **Window › Extensions › HaloCut**.

## A trigger or an added app disappeared from Settings

Use **Restore** in Settings to bring back a saved copy. HaloCut keeps one automatic copy a day.

## Quick search doesn't open

It works only when Premiere Pro or After Effects is in front. Another app may also be using **⌥ Space**: change the trigger in Settings.

## No update notice

The notice comes from the latest GitHub release. Until a release is published there is nothing to find.
