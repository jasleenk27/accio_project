# Twiggy Genie · Night Kitchen

This revision builds on Twiggy UI Step 2. It keeps the 23 chapters and connects both chat layouts, the menu, the cart and checkout to one set of ordering rules. The menu contains 31 example dishes from seven fictional kitchens.

## Open the prototype

Open **Twiggy-Night-Kitchen.html** in a current desktop browser. Scroll, swipe, use the arrow keys, or choose a chapter. **Start ordering** on the first screen opens Genie on chapter 20. Use Home and End to jump to the first or last chapter. The header menu opens the full workspace.

Use the prefilled demo login **demo@twiggy.example** and **Kitchen1**, or sign up with fictional details. Guests can build a cart. Checkout needs a demo profile. There are no real accounts, orders, payments, restaurant connections or deliveries.

## Try the changes

1. Send “Noodles under ₹350”, then “Under ₹250”. The dish stays selected. Send “Add noodles in 30 minutes” for one ₹229 serving. “Make it two” is held at the current limit. Send “Under ₹500” and repeat “Make it two” for ₹458. “Remove one serving of noodles” leaves ₹229. “Replace noodles with dosa” changes the dish, art and total to ₹169.
2. Send “I can’t have dairy”. The existing dosa needs attention. Remove or replace it before review. Try “No peanuts and mustard”. Mustard has no reliable tag in this catalogue, so Genie pauses ordering. Resetting price and time retains dietary requests. **Chat settings → Diet, allergens & limits** separates profile requirements from the current request. Clearing request restrictions requires a separate action and leaves profile rules in place.
3. Explore restaurants and filter by price, rating, ETA, cuisine, open status or diet. Open a dish to see its description and sample allergen tags. Buttons remain blocked when a rule conflicts. Closed kitchens and missing allergen lists also block additions.
4. On a phone, open the sticky cart summary from Genie. In the cart, use **Test availability** to mark a dish sold out, then replace it or restore it. Quantity changes invalidate review. A search spending limit blocks a higher total. A saved profile budget is advisory and requires acknowledgement when exceeded.
5. **Review order** shows the latest details. “Confirm order” in chat opens review. Only explicit approval at checkout creates a simulated order. Try ten ₹219 burgers to see the extra approval above ₹2,000. The rider waits for confirmation. Status advances about every nine seconds, or use the demo controls. Try cancelling early, then place a second demo order and follow it to delivery.

## Chat, groups and privacy

- The menu parser and streaming effect run locally. Genie uses preset rules for common English and Hinglish requests. Use the profile controls to specify supported restrictions and check the displayed filters. Unrecognised phrasing can be missed. Sample labels cannot verify ingredients or cross-contact. Never use this prototype for real allergy decisions.
- Chat settings offers history, language, an ordering theme, profile editing and demo states. Full chat adds suggested meals based on Indian local time and selectable example weather. Speech input depends on browser support, microphone permission and possibly an online speech service. Use the editable sample or type instead. The prototype never starts listening automatically.
- The group screen supports participant badges and local tabs through BroadcastChannel. Keep the host screen open and use **Open guest tab** in the same browser. A copied cart snapshot carries menu IDs and counts. Opening the HTML from disk on a different device cannot start a live session. No remote group server is included.
- **Remember me on this browser** is optional. It saves the demo profile including address, current request, chat language and up to 30 turns locally. Switching it off erases that copy. Favourites are stored separately. The landing page’s safety panel can clear saved demo data. The cart, inventory changes and orders are session-only.

## Source and build

Use Node.js 22.12 or newer, preferably 24, with npm. From the extracted **twiggy-night** directory run

    npm ci
    npm test
    npm run dev

For the production build and portable offline export run

    npm run portable

This runs strict TypeScript checking, builds with Vite, embeds the artwork, fonts, JavaScript and CSS, and verifies the embedded assets. It writes **Twiggy-Night-Kitchen.html** one folder above this directory. Serve **dist** from the root of a web server for a hosted build. The HTML embeds every resolution up front, so its download is approximately 24 MB. The production bundle includes React, Three.js and GSAP in one script for portability.

The shared parser, diet rules, availability checks and cart edits live in **src/genie.ts**. The catalogue and dish aliases are in **src/menu.ts**. **src/App.tsx** owns the shared state, full chat, discovery, profile, order history and review. **src/Service.tsx** handles the six ordering chapters and their sheets. The interactive graphics are local Three.js, WebGL, Canvas and SVG. No Spline file or hosted Spline runtime is required.

## Regression checks

Build the portable file first. The JavaScript checks use Playwright Core with Chrome. The Python checks require Python Playwright and Chromium. Set **CHROMIUM_PATH** to the Chromium executable to override the defaults. The layout check also covers short viewports with WebGL disabled.

    python -m pip install playwright
    python -m playwright install chromium
    node tests/genie.mjs
    node tests/plates.mjs
    python tests/layout.py
    python tests/biryani.py
    python tests/discovery.py
    python tests/extended.py
    python tests/flow.py

The exported file and browser checks expect the directory structure above. Browser simulations do not measure physical phone frame rates or actual microphone recognition. The dependency lockfile preserves the supplied version of Playwright Core. The local browser runs used the available Playwright Core 1.62.1.

Font licences are in **public/type**. Package notices are in **licenses**.

## How the motion works

| Chapters | Scene | Source |
| --- | --- | --- |
| 1 | Lifted pizza, ember field and individual herbs with pointer parallax | src/Tour.tsx, src/tour.css |
| 2–7 | Six textured Three.js wedges rotate, lift and flip. The reverse has a printed ingredient and a matching accessible caption. CSS wedges handle browsers without WebGL 2. | src/Pizza.tsx |
| 8 | Noodle bowl with steam and floating aromatics | src/Tour.tsx |
| 9 | Rotatable 3D paneer biryani, animated Genie and a separate photo view | src/Biryani.tsx |
| 10–13 | Dosa swirl, browning, roll and plated result | src/FoodMotion.tsx |
| 14–17 | The burger opens into layers and reassembles with the selected quantity of cheddar | src/FoodMotion.tsx |
| 18–19 | Macaroni welcome and grilled sandwich sign-up scenes | src/Service.tsx, src/PlatedDish.tsx |
| 20 | Momos hero, current dish recommendations and animated depth relief | src/Service.tsx, src/PlatedDish.tsx |
| 21–22 | Spring roll cart and paneer skewer review scenes | src/Service.tsx, src/PlatedDish.tsx |
| 23 | Strawberry waffle tracking scene and simulated delivery | src/Journey.tsx, src/Service.tsx, src/PlatedDish.tsx |

The kitchen styles are in src/tour.css. The six ordering chapters use src/service.css and src/ordering.css. The full menu, full chat workspace, profile and order history share the cart and order state with the tour.

GSAP Observer combines wheel deltas. Buttons, keys and snapped native scrolling share a single playhead. Distant jumps fade straight to the chosen dish. MotionPathPlugin carries the selected dish to the cart. The pizza renderer prepares during idle time and only draws when its pose, canvas or texture changes. The animated delivery illustration lives in src/Journey.tsx.

Slides 18–23 use six photorealistic transparent dish illustrations with matching colour-matched menu thumbnails. The detail art is stored at 3840 × 2160 in public/detail. It was enlarged from generated 1672 × 941 artwork with Lanczos resampling, alpha preservation and a small sharpening pass. This provides native 4K output dimensions while limiting the true fine detail to the source resolution. Each featured dish has an estimated front depth map in public/depth. Three.js reprojects that surface for shallow perspective, pointer tilt and scroll motion, with animated garnish and steam. It is a single-view relief and does not provide a complete 360-degree food model. A still-image fallback remains for reduced-motion mode and browsers without WebGL.


Chapter 9 uses a 3D bowl with a curved rice surface, rounded paneer pieces, mint, onion, chilli and a blinking Genie. Drag to rotate or tilt. With the canvas focused, use the arrow keys, or press Home to reset. Choose Show photo for the transparent food portrait, exported at 3840 × 3072 from the newly generated 1402 × 1122 artwork. Mobile touch screens start in photo mode. Reduced motion and WebGL fallback use the still image. The chapter slider and arrows remain available throughout the tour without a visible numerical counter.
