# NUV Hair Restoration: design notes

- **Idea:** every line on the site is a hairline. Dividers are made of hairs that grow in, and they get fuller down the page.
- **Signature moment:** the home page opens in the clinic at night. A head changes as the page scrolls, and the visitor puts the hair back at the end. The man loses his hair; the woman's parting widens (Ludwig pattern). Everything else stays quiet.
- **Colour:** ink `#150f22`, lilac paper `#f5f3f8`, sand `#e7e2ef`, muted `#5f586e`, glow `#c9b8f2`. Copper `#e0a070` marks planned grafts only.
- **Type:** JetBrains Mono and IBM Plex Sans Arabic. Arabic has no letter spacing and is never split into letters.
- **Motion:** hair falls, sways and grows. With reduced motion the page shows finished states.
- **3D:** `components/three/story.ts` is the shared scene, `manScene.ts` and `womanScene.ts` the two stories. Models are in `public/models`.
