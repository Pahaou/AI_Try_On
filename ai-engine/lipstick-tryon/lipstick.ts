import type { Pigment } from '../utils/pigment';

export const LIPSTICK: Pigment = {
  // Cao hơn bóng giữa hai môi hay cả một môi nằm trong bóng, nhưng thấp hơn các đốm phản sáng
  percentile: 0.7,
  highlight: { MATTE: 0.6, SATIN: 1, SHIMMER: 1.15, GLOSS: 1.3 },
  body: 1
};
