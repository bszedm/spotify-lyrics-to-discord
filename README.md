# Spotify Lyrics to Discord · Sorjel

**English** · [Magyar](README.hu.md) · [Download ZIP](https://github.com/bszedm/spotify-lyrics-to-discord/archive/refs/heads/main.zip)

Sorjel shows the current line of a song on your Discord profile alongside the title, album art and playback progress. It runs on Windows and uses the desktop Discord client’s local Rich Presence connection.

| When you… | Sorjel… |
| --- | --- |
| Open Lyrics Plus in synced mode | Reads the active line when a timed local copy is unavailable |
| Minimize Spotify | Follows timed lyrics saved in Lyrics Plus, including after seeking |
| Switch tracks | Follows the next track until you select **Stop** |
| Pause playback | Requests removal of the activity within the update budget |

### Sorjel v1.7.0 · Timing

Open **Sorjel · Sync offset** in the Spotify profile menu. Adjust all timed lyrics from −5000 to +5000 ms. Try −250 if lyrics appear late or +250 if early. Zero restores default timing. This adjustment adds to existing timing settings. Live lines without timestamps cannot be advanced.

Sorjel plans up to 30 seconds and 32 lines ahead. During fast passages, a second short line can appear alongside the cover before it is sung. Some Discord views may truncate it. The update budget can still cause skipped lines. The local clock ignores small jitter, corrects moderate drift after two samples and follows large jumps immediately.

Sorjel keeps the current file timeline in memory. When Web Crypto is available, startup compares checksums for existing Lyrics Plus saves in batches of 16 and transfers only missing or differing entries in full. Current-track saves can run alongside the background check.

### Choose the Discord activity type

Open the Spotify profile menu → **Sorjel · Activity type** and choose **Playing**, **Listening** (default) or **Watching**. The check mark indicates your selection. Sorjel remembers it on this device and sends it with the next permitted Discord update. After updating, restart Spotify once if the menu is missing.

The time bar may look different or disappear in Playing mode.

#### How to show Sorjel first while gaming

If you want Sorjel to be your primary activity, **start Sorjel before launching your game**.

1. Open Discord and Spotify, then play a song.
2. If Sorjel doesn't start automatically, launch it manually. Wait until it appears on your Discord profile.
3. Now launch your game.

This order has worked in Playing mode, but Discord controls the order of activities, so Sorjel may not always appear first.

### When lyrics are missing

Sorjel keeps the title, artist, album, artwork and progress when those fields are available. It checks timed Lyrics Plus saves, the active Lyrics Plus line and then the highlighted line in Spotify’s own open lyrics view. It keeps checking during playback. Native detection depends on the Spotify version. No private lyrics API, token extraction or remote lyrics download is used. Without a local timed copy, keep one synced lyrics view open.

### Windows x64 installer

**[Download Sorjel-Setup.exe](https://github.com/bszedm/spotify-lyrics-to-discord/releases/latest/download/Sorjel-Setup.exe)** · [Releases and SHA-256](https://github.com/bszedm/spotify-lyrics-to-discord/releases/latest)

1. Run the installer as your regular Windows user. It needs internet access and .NET Framework 4.8. The EXE is unsigned. Compare `Get-FileHash .\Sorjel-Setup.exe` with the published checksum before running it.
2. Follow the link to the [Discord Developer Portal](https://discord.com/developers/applications). Choose **New Application**, enter a name, then copy **General Information → Application ID**. Paste only the numeric ID. No password, bot token or client secret is needed.
3. Choose whether to start at login and click **Install / Update**. Setup tries WinGet for missing desktop clients. If that fails, install [Spotify desktop](https://www.spotify.com/download/windows/) and [Discord](https://discord.com/download), sign in and retry. Open Spotify once before setup. Use the regular desktop build.
4. Setup downloads a private Node.js runtime and, if absent, Spicetify. It verifies both downloads, enables Lyrics Plus and Sorjel, applies the changes and starts the watcher. Spotify may restart. Enable activity sharing in Discord. Sharing continues until you select **Sorjel · Stop**.

To update, rerun the EXE. If migrating from a ZIP, close the old SorjelAuto.exe and its bridge first. Setup can reuse the ID from the old startup shortcut. To uninstall, run `%LOCALAPPDATA%\Sorjel\Start.cmd` and choose **4**. Remove the remaining Sorjel folder after the watcher exits. Shared dependencies and Lyrics Plus are left in place.

### Enable Lyrics Plus manually

[Lyrics Plus ships with Spicetify](https://spicetify.app/docs/customization/custom-apps). If the sidebar entry is missing, install [Spicetify CLI](https://spicetify.app/docs/getting-started/) first. Open PowerShell as your regular user. On a fresh installation only, run `& "$env:LOCALAPPDATA\spicetify\spicetify.exe" backup` before the following commands.

```powershell
$cli = "$env:LOCALAPPDATA\spicetify\spicetify.exe"
& $cli config custom_apps lyrics-plus
& $cli apply
```

Open **Lyrics Plus → Synced** in Spotify. Wait for timed lines. The Lyrics Plus cache indicator only shows its own saves.

### File cache · 500 MB

In the Spotify profile menu, **Sorjel · Auto-save lyrics** defaults to on independently of sharing. **Sorjel · Cache size** shows the track count and combined file size. Keep the local bridge and Discord desktop running. Leave Lyrics Plus open for new tracks. You can minimize Spotify. Saved timed lyrics work on later plays without opening that view.

With auto-save enabled, Sorjel copies saved Spotify tracks from Lyrics Plus at startup and verifies the files. It keeps both the originals and any conflicting existing files. Untimed lyrics are copied but cannot drive synchronized lines. This leaves the original storage usage unchanged. Clearing Lyrics Plus does not clear Sorjel files.

Plain-text JSON files live in Lyrics/Cache beside bridge.cjs (%LOCALAPPDATA%\Sorjel\Lyrics\Cache with the installer). The 500,000,000-byte limit excludes custom .lrc files. Sorjel warns and skips a save that would exceed the limit. To free space, disable auto-save, back up the folder and move selected JSON files out. Entries still in Lyrics Plus may be imported again. Only save content you may store and share.

### Alternative · Install from source

Skip this section if you used the EXE. Run `Package.cmd` from the source folder to build the installer yourself.

1. Install [Node.js 22+](https://nodejs.org/) and the desktop apps for [Discord](https://discord.com/download) and [Spotify](https://www.spotify.com/download/windows/). Use [Spicetify](https://spicetify.app/) with Lyrics Plus enabled. The installer expects the default Windows Spicetify folders.
2. Extract the ZIP to a writable folder. Run **Start.cmd → 1** without administrator rights. This installs the extension, restarts Spotify and opens a local preview. The launcher and extension use Hungarian for Hungarian locales and English otherwise.
3. Play a track you may share. Open **Lyrics Plus → Synced**. Use **Sorjel · Share** if sharing is paused. Check the preview and close it with Ctrl+C.
4. Create your own app in the [Discord Developer Portal](https://discord.com/developers/applications). Choose **Start.cmd → 3** and enter its numeric **Application ID** once. Never enter a token or client secret. Enable activity sharing in Discord and leave the console running.

**Sharing starts automatically** when the bridge and extension are active unless paused. Select **Sorjel · Stop** to pause across restarts. Discord controls who can see your activity.

### Background mode

Keep Spotify running. You can minimize it without keeping the lyrics page open if either of these sources is available:

1. **Your own timed files.** Press Win+R and open `%LOCALAPPDATA%\Sorjel\Lyrics` after installing the EXE. For a source install, create `Lyrics` beside `bridge.cjs`. Save a UTF-8 file of up to 512 KiB as `Artist - Title.lrc` or `<Spotify track ID>.lrc` (22 characters). Replace invalid Windows filename characters with underscores. A matching track ID takes precedence. Timestamps use `[mm:ss.xx]`. Back up your files before removing the installation folder.
2. **Lyrics Plus.** Timed lyrics are saved automatically when loaded. Without either local source, keep a synced lyrics view open for live lines. Otherwise Sorjel shows the available track information.

Sorjel loads all timed lines of the current track into local memory. Its independent clock uses the last known playback position and corrects it when Spotify reports a seek or progress. With a known duration the card can stay active until the track ends without another update. With no timing data the timeout is 15 seconds. If a pause or skip never reaches the bridge, the old track can remain visible until its expected end. A new track requires a fresh Spotify event. Keep Spotify running. Only the current displayed text goes to Discord. The bridge budgets five updates per 20.2 seconds, so fast lines can be skipped.

For optional automatic startup, run **Build.cmd** with the Windows .NET Framework 4.x C# compiler installed. Put a shortcut to **SorjelAuto.exe** in **Win+R → shell:startup** named **Sorjel Auto**. Start the shortcut once. The watcher runs the bridge while Spotify and Discord are open. It expects Node in the default Program Files folder. Avoid running two bridges.

### Privacy and troubleshooting

- The bridge listens on `127.0.0.1:38764`. Keep `pair.txt` and the installed extension private. The public source contains a placeholder. Sorjel requests no Spotify or Discord user token. Other Spicetify extensions operate independently.
- If only the title appears, verify that the track has timed lyrics. If nothing appears, check Discord activity privacy, the saved ID in `application-id.txt` and whether another bridge owns the port.
- Use **Start.cmd → 4** to uninstall. Close the bridge first. Delete the extracted folder to remove remaining local settings.
- Run `node test.cjs` for simulated checks and `node timing-test.cjs` for timing comparisons. No npm dependencies are required.

Independent project. Client modifications and lyric sharing may be subject to [Spotify’s rules](https://www.spotify.com/legal/user-guidelines/), [Discord’s terms](https://discord.com/terms) and copyright. Share only material you are authorized to display. No lyrics or recordings are bundled.
