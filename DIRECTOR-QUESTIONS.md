# Questions for the director

Open questions for the Hacklahoma 2027 page, written down 2026-12-01. Mark each one answered (and what was decided) as answers come in, so the page can be updated.

## Needed before launch

1. **Sponsors.** Do we have 2027 sponsors and logos yet? Should the section be tiered or one logo wall, and should it have a "Sponsor us" link (to a contact or a sponsorship packet)? Where on the page should it go?
2. **Register and "Get event updates".** Register already points at the Hacksy application (`hacksy.app/events/hack-ou/hacklahoma-2027/apply`). Is that the right link, and is the event published and reliably up? Do the two "Get event updates" buttons (hero and closing) go to the same place, or somewhere else, like a mailing list or Discord?
3. **Going live.** When should the new site replace the current "Hacklahoma 2027 will be held on…" page, and the preview password come off?
4. **MLH.** Is Hacklahoma 2027 confirmed as an official MLH member event? The MLH badge in the top-right corner requires it.
5. **FAQ facts for 2027.** The answers are from 2026: free, 18+, teams of up to 4, no travel reimbursement, new projects only, you can come and go. Do they all still hold? The Figma shows 4 questions and the page has 9: keep all 9?
6. **AI-generated art.** The hero figure and the city painting at the end are AI-generated. Is that approved by Hacklahoma and OU? Where did the Figma's city image come from, and are we clear to use it?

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
