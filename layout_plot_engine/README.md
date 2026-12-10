# `layout_plot_engine`

Reusable, UI-free TypeScript module for client-side CAD layout plot detection and overlay mapping.

## Quick Usage
```ts
import {
  cropLayoutImage,
  cleanLayoutBlueprint,
  detectLayoutPlots,
  detectPlotInBox,
  deletePlotAndRenumber,
  mapPlotsToOriginalImage,
} from '../layout_plot_engine';

// 1. Crop blueprint to the plot diagram
const cropped = await cropLayoutImage(rawBlueprintUri, { x: 4, y: 4, w: 56, h: 92 });

// 2. Clean: 2x Connect Dash-Dot-Dash (9px) + Spur Peel + Wall Subtraction
const cleaned = await cleanLayoutBlueprint(cropped.uri);

// 3. Detect all plots (with Remove Text + 5px Dash Seal + PCA Tilted Fit)
const { plots, tiltDeg } = await detectLayoutPlots(cleaned.uri);

// 4. Optional: Detect a missed plot inside a dragged box (with 18px fallback)
const extra = await detectPlotInBox(cleaned.uri, { x: 10, y: 45, w: 12, h: 8 }, tiltDeg);

// 5. Map polygons back onto the original uncropped blueprint for rendering
const overlayPlots = mapPlotsToOriginalImage(plots, cropped.appliedCropRect);
```
