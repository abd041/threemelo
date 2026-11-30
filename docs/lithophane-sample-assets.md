# Lithophane sample image assets

Created 2026-11-30 for the ThreeMelo lithophane maker using the built-in `image_gen` tool. These are original AI-generated demonstration images, not uploaded visitor photographs, stock photographs, or images of an identified real person. The portrait depicts a fictional adult; the animal and landscape are synthetic scenes. No hotlinks or external image-processing service are needed by the shipped application.

## Project files

| File | Dimensions | Encoded size |
|---|---:|---:|
| `public/lithophane-samples/portrait.webp` | 960 × 1200 | 106,572 bytes |
| `public/lithophane-samples/landscape.webp` | 1200 × 800 | 176,190 bytes |
| `public/lithophane-samples/pet.webp` | 1200 × 1200 | 225,502 bytes |

The generated images were inspected for subject clarity, tonal separation, lack of text/watermarks and usable framing. Sharp was used only to resize proportionally to a maximum 1200-pixel edge and encode WebP at quality 88. There was no content editing, cropping, compositing or generative retouching after generation. Original tool outputs remain at the tool's default generated-images location; the app references only the bundled project files.

## Exact generation prompts

### Portrait

Create an original photorealistic photographic sample for a browser lithophane maker. A fictional adult woman with short curly dark hair and a warm natural expression, head-and-shoulders portrait, looking toward camera, clear eyes and facial features, soft directional window light producing readable midtones and gentle shadows, simple light gray uncluttered studio backdrop, plain dark clothing, centered composition with comfortable margins around the head, 4:5 vertical framing. Natural skin texture, restrained color, strong tonal separation that remains attractive in grayscale. This is a synthetic demonstration portrait, not a real identifiable person. No text, no logo, no watermark, no decorative border.

### Landscape

Create an original photorealistic landscape photograph to be bundled as a sample in a browser lithophane maker. Calm alpine lake reflecting a dramatic mountain ridge, layered foothills and a small group of dark evergreen trees near one shoreline, softly textured clouds in a bright sky. Clear compositional bands and tonal separation: bright sky and snow highlights, medium-gray mountain slopes, dark foreground trees, reflective water. Natural believable outdoor photography, restrained color, detailed yet uncluttered, readable when converted to grayscale. Wide 3:2 landscape framing. No people, buildings, text, logos, watermark or border. Fictional scenery rather than reproducing any existing photograph.

### Pet

Create an original photorealistic pet photograph for a browser lithophane maker sample. A friendly short-haired tabby cat with a white muzzle and chest, centered head-and-shoulders portrait, both ears visible with comfortable margins, looking at the camera. Clear bright eyes, crisp facial markings and whiskers, soft directional daylight, simple pale uncluttered background with gentle blur. Natural fur detail, readable face, balanced highlights and shadows, strong tonal separation that works well in grayscale. Square 1:1 framing. No collar tags, text, logo, watermark, border or people. An original synthetic animal photograph, not a reproduction of any existing image.

## Method and disclosure

One built-in generation call was used per image, with `transparent_background: false` and no reference-image input. No paid API CLI, API key, remote stock download or external storage was used. The UI should identify these as built-in synthetic samples where relevant; they are suitable for testing the image-to-mesh pipeline, not evidence of a physical print. They contain no visitor image data or personal filename metadata. WebP encoding strips the source metadata by default.

