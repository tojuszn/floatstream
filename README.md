# FloatStream

**Float any stream into a picture-in-picture mini player — stays on top as you browse.**

By [tojuszn](https://github.com/tojuszn)

---

## Features

- **One keybind** — `Alt+Shift+F` to float / restore
- **Twitch** — uses native PiP, stays on top of every window. Your account, subs, and Turbo carry over automatically
- **YouTube** — browser PiP API, works on any video
- **Kick, Vimeo, and more** — automatic video detection
- **Right-click** any page → "Float this video"
- **Resizable** mini player window
- No tracking, no analytics, no ads

## Install

### From source (Brave / Chrome)
1. Download and extract the zip
2. Go to `brave://extensions/` or `chrome://extensions/`
3. Enable **Developer mode**
4. Click **Load unpacked** → select the `floatstream/` folder

### Keybind
Default: `Alt+Shift+F`

To change it: go to `brave://extensions/shortcuts`

## How it works

FloatStream detects the video element on whatever tab you're on and triggers the browser's native Picture-in-Picture API which is the same technology browsers use for their own PiP buttons. For Twitch specifically it directly invokes PiP on the authenticated video element, so your login session, Turbo status, and zero-ad experience carry over.

## License

MIT © 2026 tojuszn
