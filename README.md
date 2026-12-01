# FloatStream

**Float any stream into a picture-in-picture mini player**

By [tojuszn](https://github.com/tojuszn)

---

## Features

- **Keyboard shortcut** - Float or restore the current video with `Shift + Command + F` on Mac or `Alt + Shift + F` on Windows and Linux.
- **Twitch**: uses native PiP, stays on top of every window. Your account, subs, and Turbo carry over automatically
- **YouTube**: browser PiP API, works on any video
- **Kick, Vimeo, and more**: automatic video detection
- **Right-click** any page → "Float this video"
- **Resizable** mini player window
- No tracking, no analytics.

## Install

### From source (Brave / Chrome)

1. Download and extract the zip
2. Go to `brave://extensions` or `chrome://extensions`
3. Enable **Developer mode**
4. Click **Load unpacked** → select the `floatstream` folder

### Keyboard shortcuts

| Platform | Default shortcut |
| --- | --- |
| Mac | `Shift + Command + F` |
| Windows and Linux | `Alt + Shift + F` |

## How it works

FloatStream detects the video element on whatever tab you're on and triggers the browser's native Picture-in-Picture API which is the same technology browsers use for their own PiP buttons. For Twitch specifically it directly invokes PiP on the authenticated video element, so your login session, Turbo status, and zero-ad experience carry over.

## License

MIT © 2026 tojuszn
