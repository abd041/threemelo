# Mug artwork and rendering assets

The six samples (Slow mornings, Geometry, Coffee club, Botanical, Monogram, Sunrise) are original procedural Canvas 2D drawings in `lib/mug/artwork.ts`. No third-party imagery, logo or artwork is used. They may be used in exported mockups, including commercial presentations. This permission does not extend to user uploads or create rights in third-party trademarks.

`npm run assets:mug` captures the actual local 3D scene into `public/examples/mug/default.webp`, writes six local sample PNGs, and composes the 1200 × 630 social image. The social image contains an actual rendered mug, not a promised or simulated tool result.

Environment lighting uses Three.js `RoomEnvironment` generated locally with the installed MIT-licensed Three.js dependency. No remote HDR, font or texture request is added. Sample text uses browser serif/sans-serif fonts. ZIP storage is implemented locally without an added dependency.
