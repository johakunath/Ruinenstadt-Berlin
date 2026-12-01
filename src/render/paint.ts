// Painted-look textures, generated on 2D canvases at start (style bible: painterly fills with visible
// texture, wear at stress points, Köpenick palette). No image files: everything here is code.

export { canvas, flatten, mottle, PALETTE, shade, strokes, toTexture } from './paint/base';
export type { Ctx, PaintOptions, Surface } from './paint/base';
export { paintBrick, paintCobbles, paintPlaster, paintStucco } from './paint/walls';
export { GRAIN_TONE, grainReady, paintAwning, paintCloth, paintGrain, paintMetal, paintMetalAtlas, paintWood } from './paint/props';
export { paintDoor, paintShopWindow, paintSign, paintWindows } from './paint/windows';
export type { EmissiveSurface } from './paint/windows';
export { paintCarPaint, paintCorrugated, paintGraffiti, paintLattice, paintTarp, paintVan } from './paint/urban';
export { paintBark, paintFern, paintFoliage, paintGlow, paintIvy, paintPlants, PLANT_CELL } from './paint/plants';
export { paintAsphalt, paintConcrete, paintDirt, paintGrass, paintGround, paintLeafLitter, paintLitter, paintPaving, paintRoofTiles, paintTextSign } from './paint/map-ground';
export { MARKET_TILES, paintMarket, paintStallTarp } from './paint/market';
export { paintClock, paintLettering, paintSlate, paintSRoundel, paintStationSign, paintWaterNormal } from './paint/landmarks';
export { paintCampAtlas, paintChainLink } from './paint/camp';
export type { AtlasCell } from './paint/camp';
