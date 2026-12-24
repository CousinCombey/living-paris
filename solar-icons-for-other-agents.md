# Solar icons: a prompt for another agent

John's apps use one icon set, the way Orbiters does. Paste the prompt below into the other agent.

---

Use one icon family for every UI glyph in this app: **Solar Icons by 480 Design, outline style**. No SF Symbols, no other icon set, no icons you draw yourself.

**Where to get them** (free, no account):
- Browse: https://icones.js.org/collection/solar
- Search by meaning: `https://api.iconify.design/search?query=<word>&prefix=solar&limit=64`. It returns names like `solar:arrow-up-outline`.
- Download one SVG: `https://api.iconify.design/solar/<name>.svg`, for example `https://api.iconify.design/solar/arrow-up-outline.svg`. It is 24x24 and drawn in `currentColor`.
- Whole set as JSON: https://raw.githubusercontent.com/iconify/icon-sets/master/json/solar.json

**Style rules:**
- Outline only: take names ending in `-outline`.
- Skip `-linear`, `-broken`, `-line-duotone` and `-bold-duotone`.
- Use `-bold` (filled) only where tapping fills the icon (like, share, a pin) or where John asks for filled.
- One colour per icon, taking the colour of the text or control it sits in. No two-tone, no gradients, and never on a tinted badge or container.

**How to pick:**
1. List what each icon must mean (send, settings, delete, back).
2. Search by meaning, not by the name you expect. Try two or three words, for example "send", "arrow up" and "plain" for a send button.
3. Open the SVG of each candidate and choose by what it shows and what it is for, not by its name.
4. Prefer the plainest shape that reads at 16 to 20 pt.
5. Keep the same idea for the same action everywhere.
6. Before adding a new icon, reuse the one the app already has for that meaning.

Give John a short table (role, Solar name, why) before adding them, so he can swap any.

**Adding them on iOS and macOS (SwiftUI):**
1. Download the SVG.
2. In Xcode, Assets.xcassets, add an Image Set named after its role (for example `icon.send`) and drop the SVG in.
3. In the Attributes inspector, tick Preserve Vector Data and set Render As to Template Image.
4. Use it as `Image("icon.send")`. Colour it with `.foregroundStyle(...)` and size it with `.resizable().frame(...)` or `.font(...)` on a symbol.
5. Keep a list of role, Solar name and file in one place in the repo, so later icons follow it.

On the web, inline the SVG and let `currentColor` follow the text.

**Licence:** CC BY 4.0, free for commercial use with credit. Put this line in the app's Acknowledgements or About screen: "Solar Icons by 480 Design, licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)". Source: https://www.figma.com/community/file/1166831539721848736

---
