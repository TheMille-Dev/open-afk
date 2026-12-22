# Open AFK

A local dashboard for managing multiple Minecraft Java accounts from one browser. Connect each account to a server, follow its chat and run slash commands manually or on a daily schedule. The interface is in German.

[Deutsche Anleitung](docs/DE.md) · [Download ZIP](https://github.com/TheMille-Dev/open-afk/archive/refs/heads/main.zip) · [Troubleshooting](#troubleshooting)

![Open AFK showing six fictional profiles in demo mode](docs/dashboard.png)

## Try it locally

Install [Node.js 24](https://nodejs.org/) with npm. Extract the ZIP before launching, or clone the project.

```sh
git clone https://github.com/TheMille-Dev/open-afk.git
cd open-afk
npm start
```

Open [127.0.0.1:3210](http://127.0.0.1:3210). The default demo uses simulated connections and needs no Microsoft account or npm install. Stop it with **Ctrl+C** before switching modes.

| System | Demo launcher | Live launcher |
| --- | --- | --- |
| Windows | Start.cmd | Live.cmd |
| macOS / Linux | sh Start.command | sh Live.command |

The launchers open your browser and install missing live dependencies on first use. Keep the terminal running. Closing the browser leaves the bots running while the computer is awake and Node is active.

### Live mode from a terminal

Run `npm ci` in the project folder, then use the command for your shell.

| Shell | Command |
| --- | --- |
| PowerShell | `$env:LIVE="1"; npm start` |
| Command Prompt | `set "LIVE=1" && npm start` |
| Bash / Zsh | `LIVE=1 npm start` |

In PowerShell or Command Prompt, open a fresh shell to return to the default demo environment.

## Connect an account

1. Select **Konto hinzufügen** and **Gerätecode anfordern**. Only use a code that you requested yourself. Never share it.
2. Select **Microsoft öffnen** and confirm the code on Microsoft's site with an account that owns Minecraft Java. Check the requested access before approving. **Abbrechen** cancels the local sign-in.
3. Once the profile appears, choose **Dashboard**. Enter a hostname or IPv4 address, optionally with a port, and select **Beitreten**. The default port is 25565.
4. Type a Minecraft command such as `/help` and press Enter. Each terminal shows up to 40 recent entries. It accepts slash commands only. **Trennen** disconnects the bot.

Use only authorized accounts on servers that permit bots and multiple accounts. Open AFK does not bypass idle kicks or automatically reconnect after a disconnect.

### Reading the terminal

Each line has a timestamp and a source label. **Open AFK** (blue) shows local status messages. **Minecraft** (green) shows incoming chat and server messages. **Befehl** (orange) records outgoing commands, including routines. **Archiv** (gray) marks older entries without source information.

### Sneak and inventory

Open a connected profile. **Sneak** holds or releases the sneak control for that bot. Disconnecting resets it. The switch reflects the client input. Server rules can affect how the character moves.

**Live-Inventar** refreshes every two seconds. Inspect the 27 storage slots, nine hotbar slots, armor and offhand. The highlighted slot is selected. Hover, focus or tap an item to see its quantity, enchantments and durability when available. Enchanted items shimmer unless reduced motion is enabled. Inventory snapshots stay in memory.

The server fetches 64px PNG icons on demand from [Rendermite](https://rendermite.dev/) (Minecraft 26.3) and caches them under `.private/icons/`. No Minecraft installation is needed. The CDN receives the server IP and requested item IDs. Keep this folder across deployments to reuse icons offline. If an icon is unavailable, the slot shows initials. Artwork is not covered by the project's MIT license.

### Daily routines

Connect once to select a server. Under **Routinen**, enter a time and command, then select **Routine hinzufügen**. Click **Aktiv** to pause or **Pausiert** to resume.

- Times follow Europe/Berlin, including daylight saving changes. The scheduler checks every five seconds and attempts each routine once per local date.
- An offline bot tries to join the last selected server. Changing that server changes where the next routine runs.
- Missed or failed runs are skipped. Space routines apart so a second command does not arrive during login.

## Privacy and account removal

> Run this on a trusted single-user computer. Anyone with local access to the dashboard can control the bots. Keep it on loopback. Do not forward the port or expose it through a public proxy.

The ignored `.private/` directory holds local sessions, commands, logs and settings. Do not upload it, share device codes or enter passwords in the terminal. Live mode contacts Microsoft, Xbox, Minecraft services and the game servers you choose. Player heads use the face and overlay from Minecraft textures.

To remove a profile, use its trash icon or **Entfernen**, then confirm **Konto löschen**. This disconnects the bot and removes its local session cache, routines and logs. Review any remaining grants in [Microsoft account permissions](https://account.live.com/consent/Manage). Removing a profile does not delete the Microsoft account or revoke remote permissions.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Fictional accounts appear | Stop the demo and use the live launcher. |
| Port 3210 is busy | Check for an existing instance before starting another. |
| Code expires or profile is missing | Request a fresh code and verify Java ownership. Check whether the account is already listed. |
| Connection fails | Check the address, server version, allowlist and server rules. Check the account terminal for details. |
| Initial instead of skin | The texture request failed or no custom skin was available. Retry later. |

## Development

Run `npm ci` and `npm test` with Chrome or Chromium installed. Set `CHROMIUM` to the browser executable if needed. The tests use temporary data, local port 31678 and simulated authentication. They cover desktop and mobile layouts, sign-in cancellation, account removal, persistence and scheduling. Set `SCREENSHOT=1` for the test run to regenerate the demo screenshot.

| File | Responsibility |
| --- | --- |
| [server.js](server.js) | Local HTTP API, Mineflayer connections, skin requests, scheduling and storage |
| [items.js](items.js) | Inventory details, enchantments and server-side icon cache |
| [login.js](login.js) | Cancellable Microsoft sign-in worker using prismarine-auth |
| [public/app.js](public/app.js) | Account cards, device-code dialog, terminal and routines |
| [test.cjs](test.cjs) | Node and Playwright tests |

## Licensing

Open AFK is released under the [MIT License](LICENSE). You can self-host, modify and redistribute it. Keep the copyright and license notice with copies or substantial portions. Bundled assets retain their respective licenses for [Inter](INTER-LICENSE) and [Lucide](LUCIDE-LICENSE). This is an independent project unaffiliated with Microsoft or Mojang.
