import { ImageSourcePropType } from "react-native";

const PLOT_PHOTOS: Record<string, ImageSourcePropType> = {
  A1: require("@/assets/plot-views/A1.jpg"),
  A2: require("@/assets/plot-views/A2.jpg"),
  A3: require("@/assets/plot-views/A3.jpg"),
  A4: require("@/assets/plot-views/A4.jpg"),
  B1: require("@/assets/plot-views/B1.jpg"),
  B2: require("@/assets/plot-views/B2.jpg"),
  B3: require("@/assets/plot-views/B3.jpg"),
  B4: require("@/assets/plot-views/B4.jpg"),
  C1: require("@/assets/plot-views/C1.jpg"),
  C2: require("@/assets/plot-views/C2.jpg"),
  C3: require("@/assets/plot-views/C3.jpg"),
  C4: require("@/assets/plot-views/C4.jpg"),
  D1: require("@/assets/plot-views/D1.jpg"),
  D2: require("@/assets/plot-views/D2.jpg"),
  D3: require("@/assets/plot-views/D3.jpg"),
  D4: require("@/assets/plot-views/D4.jpg"),
  E1: require("@/assets/plot-views/E1.jpg"),
  E2: require("@/assets/plot-views/E2.jpg"),
  E3: require("@/assets/plot-views/E3.jpg"),
  E4: require("@/assets/plot-views/E4.jpg"),
};

const PLOT_PANORAMAS: Record<string, ImageSourcePropType> = {
  A1: require("@/assets/plot-views/A1-360.jpg"),
  A2: require("@/assets/plot-views/A2-360.jpg"),
  A3: require("@/assets/plot-views/A3-360.jpg"),
  A4: require("@/assets/plot-views/A4-360.jpg"),
  B1: require("@/assets/plot-views/B1-360.jpg"),
  B2: require("@/assets/plot-views/B2-360.jpg"),
  B3: require("@/assets/plot-views/B3-360.jpg"),
  B4: require("@/assets/plot-views/B4-360.jpg"),
  C1: require("@/assets/plot-views/C1-360.jpg"),
  C2: require("@/assets/plot-views/C2-360.jpg"),
  C3: require("@/assets/plot-views/C3-360.jpg"),
  C4: require("@/assets/plot-views/C4-360.jpg"),
  D1: require("@/assets/plot-views/D1-360.jpg"),
  D2: require("@/assets/plot-views/D2-360.jpg"),
  D3: require("@/assets/plot-views/D3-360.jpg"),
  D4: require("@/assets/plot-views/D4-360.jpg"),
  E1: require("@/assets/plot-views/E1-360.jpg"),
  E2: require("@/assets/plot-views/E2-360.jpg"),
  E3: require("@/assets/plot-views/E3-360.jpg"),
  E4: require("@/assets/plot-views/E4-360.jpg"),
};

export const getPlotPhoto = (plotNumber?: string): ImageSourcePropType =>
  (plotNumber && PLOT_PHOTOS[plotNumber]) || PLOT_PHOTOS.A1;

export const getPlotPanorama = (plotNumber?: string): ImageSourcePropType =>
  (plotNumber && PLOT_PANORAMAS[plotNumber]) || PLOT_PANORAMAS.A1;
