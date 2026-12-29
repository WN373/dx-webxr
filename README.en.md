# dx-webxr

[中文](README.md)

> An unofficial fan project, not affiliated with SEGA or Wahlap. It ships no official songs or charts. Only use music and charts you have the right to use.

A round-screen VR rhythm game player that runs in the browser. A life-size two-seat cabinet with 33 touch areas and 8 buttons stands in front of you; play on the 1P or 2P side. Import your own charts and play.

![Feature tour](docs/images/preview.webp)

- **Nothing to install.** Open the page in a headset browser and enter VR. Without a headset, play on the page with a keyboard, mouse or touch screen.
- **Controllers or bare hands.** The cabinet moves to fit you when you sit or stand. Switch the background between an arcade, dimmed passthrough and your own room.
- **Play on a real wall** (experimental). Touch a wall with both index fingers and the disc is placed on it.
- **Adjustable feel.** Align sound with picture, tune judgment in steps of 0.1 frame, and set different sounds and vibration for buttons and screen. The result screen tells you how each note was missed, and every round is kept in your browser.
- **Your own charts.** Import a simai `maidata.txt` or an ADX / zip pack. Packs stay in your browser and are never uploaded.
- **Chart preview.** Play, pause and scrub through a chart, on the page or in the headset.

The interface is in Chinese only for now.

## Run it locally

You need [Node.js](https://nodejs.org) 22.15 or newer. There is no build step.

```sh
npm run dev
```

Then open <http://localhost:8932/>.

To try your local copy in a headset, forward the port over USB:

```sh
adb reverse tcp:8932 tcp:8932
```

and open `http://localhost:8932/` in the headset browser. Your computer's LAN address will not work, because WebXR needs HTTPS or localhost.

## How to play

On the page, the eight buttons are `I` `O` `L` `.` `X` `S` `W` `E`, clockwise from the upper right, or `1`–`8`. `D` or `K` is the center.

In VR, hit the buttons and screen with your hands or controllers. Hold the center of the screen for about a second to start. Hold `B` for one second to pause. Outside a song, press `B` to bring up the menu.

## Test

```sh
npm ci
npm run setup      # installs the test browser; on Linux add -- --with-deps if libraries are missing
npm test
```

The tests use a simulated headset and hand motion. They don't replace a real headset.

## Known limits

- Mostly used on Quest. PICO and other headsets are not confirmed yet.
- Wall mode is experimental. It needs bare hands, passthrough and hand tracking.
- Charts that write note divisions in seconds (`{#0.5}`) are rejected with a message. A few slides and holds with a custom BPM in their length are timed wrong.
- You can't pick files inside a headset session. Leave VR to import a pack.

## License

Our own code and assets are under the [MIT License](LICENSE). The song and chart shown in the animation are not; they belong to their owners (プリズム△▽リズム / Shoichiro Hirata feat.Sana, chart by みそかつ侍). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for third-party code and sources.

- **Unofficial.** Made by fans. Not affiliated with, authorized or endorsed by SEGA, Wahlap or any other arcade company.
- **Trademarks.** maimai and other product names belong to their respective owners. They appear here only to describe compatible gameplay and chart formats.
- **No official song packs.** Neither the repository nor the page ships or links to official songs, charts or artwork. The hit sounds come from a third-party open-source project; the origin of the recordings is not confirmed, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Please don't submit any in issues or pull requests.
- **What you import.** Chart packs are read in your browser and never uploaded. Rights stay with their owners; make sure you may use them.
- **Rights concerns.** If you hold rights to something here, open an issue. We will look into it and act on it.
