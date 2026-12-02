# Questions for the director

Open questions for the Hacklahoma 2027 page, written down 2026-12-01. Mark each one answered (and what was decided) as answers come in, so the page can be updated.

## Needed before launch

1. **Sponsors.** Confirmed so far (2026-12-01): **Silver**: Boeing, Alias Cybersecurity. **Bronze**: Coca-Cola. No Gold yet; others are possible but not confirmed, so they stay off the page until they are. The sponsors' logos now sit in the air in the underwater city ("Lighting the way."), fading in once the city is built, then still. As the sponsor team asked, they're shown plainly in white (no glow, no motion); there's room for five as laid out. Still needed:
   - **Alias Cybersecurity's logo file** (SVG, or a transparent PNG) and the link it should go to. Boeing's and Coca-Cola's logos and links are already in, taken from the 2026 site; swap in newer official files if the sponsors send them.
   - Can each sponsor send a **white ("reversed") version of their logo** for dark backgrounds? We show their current files in white; their own approved white files would be the least altered.
   - Logos link to each sponsor's site (as on the 2026 page). Is that wanted?
   - Should there be a **"Become a sponsor"** link somewhere (it was on the old sponsor wall, emailing hacklahoma@ou.edu)?
2. ~~**Register and "Get event updates".**~~ **Decided 2026-12-01:** there's one action, Register, everywhere (hero, closing, and the nav once you're past the hero's button), all pointing at the Hacksy application (`src/links.js`). Still to confirm: is that the right link, and is the event published and reliably up?
3. **Going live.** When should the new site replace the current "Hacklahoma 2027 will be held on…" page, and the preview password come off?
4. **MLH.** Is Hacklahoma 2027 confirmed as an official MLH member event? The MLH badge in the top-right corner requires it.
5. **FAQ facts for 2027.** The answers are from 2026: free, 18+, teams of up to 4, no travel reimbursement, new projects only, you can come and go. Do they all still hold? The Figma shows 4 questions and the page has 9: keep all 9?
6. ~~**AI-generated art.**~~ **Answered 2026-12-01:** approved, as long as it doesn't look AI-generated. The Figma's city image is likely from the internet, so the ending gets a new painting of our own in the hero's style (layered, so the buildings slide in from the sides; prompts in `explorations/art-prompts.md` section 2).

## Design decisions

7. **Hero figure.** The lead asked for it to be more gender-neutral and smaller. It's smaller now; a gender-neutral repaint was tried and not kept. Is the smaller original OK, or should we find a different figure?
8. **Wording that differs from the Figma.** Which version should we keep?
   - Hero top line: page "February 6–7, 2027 / University of Oklahoma", Figma "University of Oklahoma / Norman, OK".
   - Hero bottom-left corner: page "01 / Where worlds meet", Figma "01 / A new adventure".
   - Footer tagline: page "Where worlds meet.", Figma "A little spark. An ocean of possibility."
9. **Opening animation.** The "spark into moon" intro (with the bee) is finished but switched off. Use it or drop it?
10. **Sky style.** Keep the current cool constellations, or switch to the gold "gilded" version that was explored?
11. **The ending.** Is the living underwater city right (slow camera drift, water light, lanterns, fish beyond the glass), or would they prefer something calmer?

## Content that isn't in the Figma (only if they want it)

12. Should the page have a **schedule**, **prizes or tracks**, the **venue** on campus, an **organizer team**, or **social links** (Instagram, Discord, LinkedIn)?

## For Tyler ("Find your current" cards)

- Which branch and component is he building, and can his section use `id="experience"`? The nav's "The Experience" and the footer's "Experience" links appear on their own as soon as a section with that id is on the page. It goes between "The spirit of Hacklahoma" and "Your journey" (there's a marker in `src/App.jsx`).

## Not for the director (whoever has Netlify and Namecheap access)

- **hacklahoma.org** shows a "connection not private" warning: its HTTPS certificate expired on 2026-11-11 and Netlify hasn't renewed it. Renew it in Netlify (the `hacklahoma` site → Domain management → HTTPS). If that fails, point `www` at Netlify instead of Namecheap's redirect.
