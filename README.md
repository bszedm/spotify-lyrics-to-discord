# Spotify Lyrics to Discord · Sorjel

**English** · [Magyar](README.hu.md) · [Download ZIP](https://github.com/bszedm/spotify-lyrics-to-discord/archive/refs/heads/main.zip)

Sorjel shows the current line of a song on your Discord profile alongside the title, album art and playback progress. It runs on Windows and uses the desktop Discord client’s local Rich Presence connection.

| When you… | Sorjel… |
| --- | --- |
| Open Lyrics Plus in synced mode | Reads the active line when a timed local copy is unavailable |
| Minimize Spotify | Follows timed lyrics saved in Lyrics Plus, including after seeking |
| Switch tracks | Follows the next track until you select **Stop** |
| Pause playback | Requests removal of the activity within the update budget |

### First run

1. Install [Node.js 22+](https://nodejs.org/) and the desktop apps for [Discord](https://discord.com/download) and [Spotify](https://www.spotify.com/download/windows/). Use [Spicetify](https://spicetify.app/) with Lyrics Plus enabled. The installer expects the default Windows Spicetify folders.
2. Extract the ZIP to a writable folder. Run **Start.cmd → 1** without administrator rights. This installs the extension, restarts Spotify and opens a local preview. The launcher and extension use Hungarian for Hungarian locales and English otherwise.
3. Play a track you may share. Open **Lyrics Plus → Synced**. Use **Sorjel · Share** if sharing is paused. Check the preview and close it with Ctrl+C.
4. Create your own app in the [Discord Developer Portal](https://discord.com/developers/applications). Choose **Start.cmd → 3** and enter its numeric **Application ID** once. Never enter a token or client secret. Enable activity sharing in Discord and leave the console running.

**Sharing starts automatically** when the bridge and extension are active unless paused. Select **Sorjel · Stop** to pause across restarts. Discord controls who can see your activity.

### Background mode

Save the timed lyrics in Lyrics Plus once per track (look for “Lyrics cached”). Unsaved songs need the synced view open. The bridge looks up to 20.2 seconds ahead and budgets five updates per window. Fast lines may be skipped. A one-second lead compensates for display latency.

For optional automatic startup, run **Build.cmd** with the Windows .NET Framework 4.x C# compiler installed. Put a shortcut to **SorjelAuto.exe** in **Win+R → shell:startup** named **Sorjel Auto**. Start the shortcut once. The watcher runs the bridge while Spotify and Discord are open. It expects Node in the default Program Files folder. Avoid running two bridges.

### Privacy and troubleshooting

- The bridge listens on `127.0.0.1:38764`. Keep `pair.txt` and the installed extension private. The public source contains a placeholder. Sorjel requests no Spotify or Discord user token. Other Spicetify extensions operate independently.
- If only the title appears, verify that the track has timed lyrics. If nothing appears, check Discord activity privacy, the saved ID in `application-id.txt` and whether another bridge owns the port.
- Use **Start.cmd → 4** to uninstall. Close the bridge first. Delete the extracted folder to remove remaining local settings.
- Run `node test.cjs` for simulated checks and `node timing-test.cjs` for timing comparisons. No npm dependencies are required.

Independent project. Client modifications and lyric sharing may be subject to [Spotify’s rules](https://www.spotify.com/legal/user-guidelines/), [Discord’s terms](https://discord.com/terms) and copyright. Share only material you are authorized to display. No lyrics or recordings are bundled.
