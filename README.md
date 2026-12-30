# Lossy Memory

![Lossy Memory in grainy red lettering on an off-white background](lossy-memory.png)

[Lossy Memory](https://lossy.problem-industries.com/) is a free generative typography tool by [Problem Industries](https://problem-industries.com/). Type something, change the seed and export your lettering as PNG, SVG or an animated GIF. The models run in the browser.

The public app counts pageviews in Problem Industries' self-hosted Umami instance. It sends a fixed website ID, hostname, path and title once per page load. The reporting path `/lossy-memory/` distinguishes the app from the main site's homepage (`/`) and article (`/projects/lossy-memory/`). Text, artwork, settings, exports, referrers and URL parameters stay out of analytics. The app respects Do Not Track and Global Privacy Control. Local copies and the standalone HTML file send no analytics.

## Embed in a website

[Try the browser library and copy the HTML](https://lossy.problem-industries.com/developers/). The studio and the library share the same renderer. No API key, analytics or text uploads. A model downloads on first use and stays in memory for the page.

```html
<script src="https://lossy.problem-industries.com/lossy-memory.js" crossorigin="anonymous" referrerpolicy="no-referrer"></script>
<canvas id="title" width="1440" height="440" role="img" aria-label="HOUSE MUSIC"></canvas>
<script>
  LossyMemory.render('#title', {
    text: 'HOUSE MUSIC', model: 'original', texture: 'grain', color: '#121212', seed: 1842
  })
</script>
```

The standard script follows new releases on reload. Use [the v1.1.0 script](https://lossy.problem-industries.com/v1.1.0/lossy-memory.js) to keep a fixed version. Both fetch matching model files from the script's origin. If your site uses a content security policy, allow that origin for scripts and connections and put the render call in an approved script.

Pass a canvas or selector. Await the returned promise before using the canvas as a transparent layer or saving it. The optional `background` and `color` take six-digit hex values. Use `LossyMemory.models` for model IDs and `LossyMemory.preload('mixed')` to warm up a model. See [model credits and licenses](#license-and-credits).

## Run locally

Open `index.html` directly or run `python3 bundle.py` to create the standalone **Lossy Memory.html**. Run `python3 preview.py` to serve the bundle at http://127.0.0.1:8096/. The bundle contains the whole studio, including eight trained models and training previews. No server, network connection or API key is needed.

Try typing `OOOOOO` or `808080`. Shuffle the seed to redraw every instance. Hover over any character to see its steps and the current model prediction. Click or tap to inspect the whole trajectory and see six training samples for that character. Scrubbing in this inspector leaves the artwork unchanged. Replay reconstructs the whole composition. You can scrub to a half-formed frame and export it, too.

- **Play beside Shuffle** picks a new seed every 0.2 seconds. Pause to keep the current seed. Opening the inspector or exporting also pauses the animation.
- **Model compression** discards higher spatial frequencies and lower-ranked principal components as you drag right. This applies to classification, generation, the model picker and exports. The seed retains the same noise for shared frequencies. Return the slider to the left to restore the full model.
- **Random early stop** sets the maximum number of steps to skip. At 0, all characters finish at step 24. At 12, each stops at a step between 12 and 24. At 24, every stage including pure noise is possible. Each occurrence gets one seeded number *u* in [0, 1). Its stop is `24 − floor(u × (maximum + 1))`. The draw stays fixed as you drag, so a higher maximum can only move letters earlier. The playback slider advances all letters until their individual stops. Shuffle changes both the shapes and the stops.
- **Variation** scales differences from the learned average. At zero, two instances of a letter that reach step 24 converge to the same shape. Their grain is still independent. At high values, strokes can break apart.
- **Weight** changes the ink threshold. **Spacing** adjusts the layout. **Keep words together** is on by default. Lines wrap at spaces, and long words scale down to fit. Turn it off to allow breaks inside words. Manual line breaks always stay in place. The image follows the preview’s aspect ratio.


## Choose a model

Click **Model** below the text box. The picker compares `AaGgR8` (capitals only for A–Z) with the same seed, weight, texture and variation in black at the final step. Selecting a model preserves the text, settings and playback position. Reset restores Original.

![Eight model previews](model-comparison.png)

- **Original** uses the project's single-stroke drawings and synthetic distortions.
- **Mixed Sans** uses a single fitted distribution per character. Each training set has 32 drawings from each of 12 families in shuffled order. The model learns their shared shapes and differences. The inspector identifies the sources of six actual training inputs, in order. A generated letter can combine features of several families.
- **Inter**, **Oswald** and **Nunito** each use one family, sampled across its weight axis with changes to width, slant, scale and alignment. Try them with Variation at 20% for a closer look at each average, then at 75% to amplify the differences.

Original and the four sans models cover 83 characters with 384 training examples per character. Browser rendering uses fitted parameters and runs independently of the original font files. The generated artwork uses trained models. Interface fonts are separate.

## License and credits

The original software is available under the [MIT License](LICENSE). Use your exported artwork for free, including commercially. No credit to Problem Industries is required for exports. Third-party fonts and datasets retain the terms below.

The interface uses [Redaction by MCKL](fonts/Redaction-OFL.txt) and [Inter by the Inter Project Authors](fonts/Inter-OFL.txt) under the SIL Open Font License 1.1. Problem Industries supplied the mark and the Original model’s stroke drawings.

### Training fonts

The [Google Fonts collection](https://github.com/google/fonts/tree/main/ofl) provided the upright variable faces for Inter, Oswald, Nunito, Montserrat, Open Sans, Roboto, Work Sans, Source Sans 3, Space Grotesk, DM Sans, Manrope and Archivo. All 12 downloaded faces carry the SIL Open Font License 1.1. [The training manifest](training/sources.json) records author notices, source URLs and file hashes. The fetch script saves the original licenses next to the fonts. Training rasterizes letters after sampling weights and varying scale, slant and position.

### Dataset models and attribution

- **ISGL** learns from all 7,985 labeled tablet character images (122 to 135 samples per letter or digit). The trainer reads the three online character image archives, inverts the ink, crops, thickens and aligns the strokes. Symbols use Original. Data from Ibrahim Adeyanju, Elijah Omidiora, Olusayo Fenwa, Omodolapo Babalola and Opeyemi Durodola (2019), [ISGL Online and Offline Character Recognition Dataset, V1](https://doi.org/10.17632/n7kmd7t7yx.1), Mendeley Data, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **A–Z** learns from a seeded random sample of 1,024 examples for each of the 26 letters (26,624 total). The CSV has 372,451 rows and is present twice in the ZIP. Only one copy is read. The app maps typed lowercase to capitals without editing the text field. Digits and symbols use Original. Data from Sachin Patel, [A–Z Handwritten Alphabets](https://www.kaggle.com/datasets/sachinpatel21/az-handwritten-alphabets-in-csv-format), listed on Kaggle as [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Patel credits [NIST Special Database 19](https://www.nist.gov/srd/nist-special-database-19), a dataset named “NMIST” in the listing and other unspecified sources. The full upstream provenance is unavailable.
- **UCI Fonts** uses 50,666 scans and rendered glyphs, sampling up to four of each type per font file and character. This limits the influence of families with thousands of similar scans. The trainer filters to the 83 supported characters, restores proportions from the original width and height, aligns baselines and reinforces thin strokes. Click any character to see six examples and their source labels. Data from Richard Lyman (2016), [Character Font Images](https://doi.org/10.24432/C5X61Q), UCI Machine Learning Repository, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

All three use cropped and rescaled 24 × 32 ink fields. The inspector identifies fallback characters, shows the actual per-class counts and displays the training images after preprocessing. Artistically, real samples vary more than the studio’s synthetic examples. Lower Variation if you want a clearer average shape.

## Export

Use **Font color** and **Background** to open native pickers or type three or six hex digits with an optional #. The arrows swap the colors. PNG, SVG and GIF all use the current pair. Select **Transparent background** in Export to omit the background. The inspection overlays and controls stay out of the files.

- **PNG** saves the displayed composition at 4096 pixels on the long side.
- **SVG** uses editable vector paths grouped by character. Solid uses traced contours, Dots uses arcs, and Pixel and Grain use horizontal runs. Grain keeps the same speckle positions with averaged ink opacity, which can produce large SVGs. Solid gives the simplest outlines.
- **GIF** previews and saves a four-second shuffle loop at 1200 pixels on the long side. It starts with the displayed seed and generates 19 further seeds deterministically. Each of the 20 frames lasts 200 ms. The generation step and early-stop setting remain fixed, with new stopping points per seed. Choosing Export during auto-shuffle selects GIF automatically. Transparent GIF uses a binary ink mask because GIF cannot represent partial transparency.

This is a typing system for short pieces of text, up to 160 UTF-16 code units. It supports A–Z, a–z, 0–9 and 21 punctuation marks and symbols. Unsupported characters leave gaps and trigger a warning. A character’s seed depends on its identity, position and the main seed. Inserting a character changes all subsequent positions.

## Reading the byte counter

The counter measures the packed binary parameters used per character class. Repeated letters share one record. At each setting the engine repacks the trained data and runs on the retained frequencies. Each mean shape and component stores one signed byte per frequency and a four-byte scale. Each component also stores a four-byte variance. With F frequencies and R components the record size in bytes is `(F + 4) × (R + 1) + 4 × R`.

| Slider position | Frequencies | Components | Bytes per character |
| --- | ---: | ---: | ---: |
| Left | 192 | 12 | 2,596 |
| Middle | 82 | 4 | 446 |
| Four fifths | 35 | 1 | 82 |
| Right | 12 | 0 | 16 |

At maximum compression, only the coarsest frequencies of the average shape remain in each record. Seeded noise and ink texture still vary. Small marks can fade away. Slider position controls the amount of compression on a nonlinear scale. The displayed bytes exclude shared code, lookup tables, previews, working memory and the full source models kept in the HTML for restoring detail. The file size stays fixed.

## How the models work

[Miles Cranmer’s digit classifier](https://x.com/MilesCranmer/status/2137236204248764563) inspired the experiment. Lossy Memory uses an independent statistical model. Browser rendering uses only the trained parameters and seeded noise.

1. For Original, the source drawings in `training/hand.py` define centerlines. The trainer samples 384 variations per class with changes to width, slant, scale and local curvature. For the sans models, the trainer aligns capital heights and baselines before applying small transformations. Each 24 × 32 image becomes 192 low-frequency discrete cosine coefficients.
2. Each class gets a Gaussian density with a learned mean, 12 principal directions and a shared residual variance. The same density defines both a sampler and a Bayesian classifier with uniform class priors. Quantized model parameters live in `model.js`, `sans.js` and `datasets.js` alongside a preview of the first six training images for each class. The scripts recreate the samples in memory with NumPy seed 719 for Original and seeds 2310–2313 for the sans models.
3. Starting with seeded Gaussian noise, `engine.js` transports each component from noise to its target distribution over 24 steps. At five intermediate steps it also moves up the gradient of the target class’s log posterior against the other active classes. The sampler uses the requested label throughout. This is guided synthesis, not a unique inverse of a classifier.
4. `renderer.js` adjusts variation, reconstructs the field with an inverse cosine transform and applies ink and texture. The inspector compares the field’s coefficients under all classes at the current noise level. Its percentages are internal model probabilities. They do not measure human legibility or real-world handwriting accuracy.

Supplemental characters use a separate classifier per model, fitted to 384 variants per character of original drawings in `training/train_symbols.py`. They are independent of the external datasets. Keeping the two classifiers separate preserves the existing seeded artwork. The inspector compares a supplemental character with the other characters in that group.

## Editing the project

Run `node build-library.cjs` and `node library-test.cjs` to build and check the browser library. The release workflow passes the release tag and `--history` to include earlier pinned versions from Git. The Docker image expects these files under `dist/`. To refit only the extra characters, run `python3 training/train_symbols.py` with NumPy and Pillow installed.

Run `node test.cjs` to check seed behavior and sample all classes. After edits, run `python3 bundle.py` to regenerate the portable HTML file.

To train a new hand, edit `training/hand.py` and run `python3 training/train.py` with NumPy and Pillow installed, then rebuild the bundle. This edition used Python 3.13, NumPy 2.3.4 and Pillow 11.3.0. Use the included trained weights to reproduce the original edition since numerical libraries may assign different signs to principal directions.


To rebuild the font models, install NumPy, Pillow and requests. Run `python3 training/fetch_fonts.py` to populate the local font cache, then `python3 training/train_sans.py`, `node test.cjs` and `python3 bundle.py`. The fetch script checks the hashes against the training manifest. Google Fonts tracks the latest releases on its main branch, so an upstream change requires a deliberate source update or a matching cached file. Only the download step needs a network connection.


To rebuild the three dataset models, install NumPy, Pillow and requests and ensure `bsdtar` with RAR support is available. Run `python3 training/fetch_datasets.py`, then `python3 training/train_datasets.py`, `python3 bundle.py` and `node test.cjs`. Downloads and per-model caches stay under `training/data/` and are excluded from Git. The fetch and dataset training scripts accept the IDs `isgl`, `az` or `uci` as arguments for partial rebuilds. The combined file is written once all three records exist.
