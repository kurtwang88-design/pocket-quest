# Pocket Quest pq-v4 art batch brief (shared by every art batch)

Project root: `/Users/kurtwang/Downloads/Kid Education/DND/Trial 1/pocket-quest`.
Full rules: `/Users/kurtwang/Downloads/Kid Education/DND/update-spec.md` §7 (read §7.2 and §7.5).
Gate A was approved by Kurt. These batches are the bulk generation.

## Tools
Use the Recraft MCP tools named `mcp__c3e2d3ff-3d69-4e7e-ac36-207702b8a773__*`. If they're deferred, load them with ToolSearch. Don't use any other Recraft server.
- `generate_image`, model `recraftv4_1_raster` (~2 credits). Use it for every new non-recurring image.
- `image_edit`, model `nano_banana_2p1` (~7 credits). Use it only where an image must match a reference: recurring characters and real places. Pass the reference images by URL (`input_image_urls`).
- `remove_background` (1 credit). Run it on every cut-out (characters, monsters, NPCs, icons, stickers) and keep the transparent result.
- `request_upload_url` + `curl -X PUT --data-binary @file '<url>'` uploads a local file, e.g. a photo, so it can be used as a reference.

## Reference image URLs (already approved)
- Tutu sheet: https://img.recraft.ai/yo5ZDQTitVsRzDQIqqY03AkKPoeDnygAuInPZKK9B4g/raw:1/plain/abs://prod/images/21034c04-a425-4513-af9e-14c94c3d450f
- Tutu master: https://img.recraft.ai/PRObQkjXuVu10UxodNyDP5VLw58Zse9EK0Gh8g_STXw/raw:1/plain/abs://prod/images/1091a408-fe8f-4d4c-b6f0-69c72d2dd6bb
- Tutu approved pose (brave): https://img.recraft.ai/BK8qsqhWaAifauAhPusY0CfOcEd9__BpAdbKJ4aZt5E/raw:1/plain/abs://prod/images/7a131da2-7f91-4321-8198-dc0b7f39b141
- Hero lineup look A (knight, archer, healer, wizard): https://img.recraft.ai/dz__9O6Y2uKZlMuMZvkeJUMBSMmY9n6Gl3NyyAKvkrw/raw:1/plain/abs://prod/images/b618dd48-3384-48b9-a18b-491a003f0add
- Hero lineup look B: https://img.recraft.ai/ZxkGkchR4wURazJtqUPBgkkupWDzCKdlhEbaanRzJk8/raw:1/plain/abs://prod/images/e2fa9e32-7465-47b9-ab30-7cda31f65625
- Kim sheet: https://img.recraft.ai/MbQFtdoLnaK0Nx8Vxdvm3zrm1CA75fDhE9vtRCmNIjs/raw:1/plain/abs://prod/images/1120bc5e-e634-46ea-82c7-16e80a2f60fc
- Pip sheet: https://img.recraft.ai/gMQGNFw2QR1Kv2ZQy172d2uER-TeL8ZUXNZZVxcfbn0/raw:1/plain/abs://prod/images/ad025bae-ac26-4979-b9e1-9fbf9c8155e7
- Pepper sheet: https://img.recraft.ai/cFbqNSyyHITr_AVyGikObkFOjCvdbzNq70YgfjubqxQ/raw:1/plain/abs://prod/images/006f271c-d7e2-42fb-ad10-c592fbc78651
- Approved style samples, for the look: hero knight A https://img.recraft.ai/__dkjGs7ePwpOiElUFjHztnP2ckn8OUuIz0MPu2oRL4/raw:1/plain/abs://prod/images/3437e1b0-0b18-49b2-a0d3-d94d5363f41e · Fog Knight monster https://img.recraft.ai/1Q0aPBvR7-72Tm1IECwq5TcrlnVPHpFHhRNRHs8tPk4/raw:1/plain/abs://prod/images/b5afbcec-cef3-45a3-9790-b6c3aaaf1e2a

## Prompt rules (hard)
1. **Never write the word "Tutu" in any prompt.** For the dog, paste this canonical description: *a fluffy medium-size mixed-breed dog with a long glossy jet-black coat; warm tan-brown markings ONLY on two small round eyebrow dots, the muzzle and lower cheeks, a fluffy tan chest ruff, and the lower legs and paws; SMALL soft folded-over ears set high on the head, mostly hidden in the fluffy black cheek fur (NOT long hanging ears); long feathery black tail; big brown eyes; happy open-mouth smile with pink tongue; no collar, no clothing*
2. Character prefix: "Stylised 3D animated feature-film character render, cute appealing cartoon proportions, very big expressive glossy eyes, smooth soft shading, warm bright lighting, friendly and never scary, no text, no watermark."
3. Cut-out suffix: "Full body, centred, isolated on a plain light-grey background, soft contact shadow." (Hero portraits are waist-up instead of full body.)
4. Scene pictures (covers, facts, level-ups): "Stylised 3D animated feature-film scene, warm cinematic light, soft depth of field, no text, no watermark", plus the subject.
5. No text, letters or numbers in any image. Never name a film studio or an existing character. Heroes are ~6-year-old cartoon kids, not gender-coded. Kid colours are bright, never pink-dominated. Monsters are cute-grumpy, never scary or gory.
6. **Check each result yourself** before saving it. Tutu needs small folded ears, tan only in the right spots, and a black head and back. Characters must match their sheet. Images must have no text. Redo a wrong result at most twice, and note the redo.

## Save, log, convert
For each final image (after background removal, for cut-outs):
```
node tools/art-fetch.mjs <id> '<final image url>' <credits for this asset incl. redos and bg removal> <model or model+remove_background> <subdir> --note "<short note>"
node tools/art-convert.mjs <id>
```
`subdir` sets the output size: `cut` (512² cut-out), `icon` (256² icons and stickers), `fact`, `cover` or `lvl` (1200×900). The convert step prints the size and a ✓ when the file fits its budget. The manifest is lock-protected, so other batches may run at the same time.

## Budget
Run `get_user` before you start and when you finish. **Stop and report** if the account balance drops below 500 credits. (The hard cap is 1,400 credits spent in total. About 95 were spent before these batches.)

## Report back (briefly)
List each id with its credits and whether it needed a redo, the credits at start and end, and anything you were unsure about (with the art/<id>.webp path so it can be reviewed). Don't edit js/, data/ or css files.
