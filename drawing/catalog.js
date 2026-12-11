import { circle, label, polyline, rectangle } from './primitives.js';

const LAYERS = [
  { id: 'datum', title: '纸框与轴网', ink: '#6e8290' },
  { id: 'structure', title: '主体轮廓', ink: '#26343b' },
  { id: 'routes', title: '工艺管线', ink: '#007c83' },
  { id: 'review', title: '核样线', ink: '#b64a27' }
];

function datumMarks(objects, width, height, prefix) {
  objects.push(rectangle('border', 'datum', 32, 32, width - 64, height - 64, { width: 7 }));
  objects.push(rectangle('trim', 'datum', 64, 64, width - 128, height - 128, { width: 3 }));
  for (let x = 256; x < width - 160; x += 512) {
    objects.push(polyline('axis-x' + x, 'datum', [[x, 94], [x, height - 115]], {
      width: 3,
      dash: [29, 17],
      ink: '#a6b2b7'
    }));
    objects.push(label('axis-x-label' + x, 'datum', x + 14, 130, prefix + (x / 256), { fontSize: 32 }));
  }
  for (let y = 256; y < height - 160; y += 512) {
    objects.push(polyline('axis-y' + y, 'datum', [[98, y], [width - 96, y]], {
      width: 3,
      dash: [23, 23],
      ink: '#a6b2b7'
    }));
    objects.push(label('axis-y-label' + y, 'datum', 114, y - 9, 'Y' + (y / 256), { fontSize: 32 }));
  }
  objects.push(rectangle('title-frame', 'datum', width - 920, height - 282, 792, 174, { width: 5 }));
  objects.push(label('title-top', 'datum', width - 892, height - 222, 'RASTER TILE PRESS', { fontSize: 36 }));
  objects.push(label('title-bottom', 'datum', width - 892, height - 160, 'SYNTHETIC FIELD SHEET / ' + prefix, { fontSize: 26 }));
}

function beamBay(objects, x, y, size, id) {
  const { width, height } = size;
  const lineStyle = { width: 6 };
  const right = x + width;
  const bottom = y + height;
  objects.push(rectangle(id + '-outline', 'structure', x, y, width, height, lineStyle));
  objects.push(rectangle(id + '-inner', 'structure', x + 22, y + 22, width - 44, height - 44, { width: 2 }));
  for (let off = 42; off < width - 20; off += 62) {
    objects.push(circle(id + '-fastener-a' + off, 'structure', x + off, y + 35, 8, { width: 2 }));
    objects.push(circle(id + '-fastener-b' + off, 'structure', x + off, bottom - 35, 8, { width: 2 }));
  }
  objects.push(polyline(id + '-brace-a', 'structure', [[x + 52, y + 52], [right - 52, bottom - 52]], { width: 3 }));
  objects.push(polyline(id + '-brace-b', 'structure', [[right - 52, y + 52], [x + 52, bottom - 52]], { width: 3 }));
  objects.push(label(id + '-mark', 'structure', x + 60, y + height / 2 - 8, id.toUpperCase(), { fontSize: 24 }));
}

function transferRoutes(objects, width, height) {
  const routeCount = Math.floor((height - 265) / 330);
  for (let row = 0; row < routeCount; row += 1) {
    const y = 310 + row * 330;
    const bend = 370 + (row % 4) * 94;
    const route = 'header-' + (row + 1);
    objects.push(polyline(route, 'routes', [
      [150, y],
      [bend, y],
      [bend + 86, y - 77],
      [width - bend, y - 77],
      [width - bend + 86, y]
    ], { width: row % 3 === 0 ? 11 : 7, title: '支架管线 ' + (row + 1) }));
    for (let x = 620; x < width - 760; x += 512) {
      objects.push(circle(route + '-coupler-' + x, 'routes', x, y - 77, 17, { width: 4, fill: '#faf8ef' }));
      objects.push(polyline(route + '-branch-' + x, 'routes', [
        [x, y - 60],
        [x, y + 48],
        [x + (row % 2 === 0 ? 63 : -63), y + 111]
      ], { width: 6 }));
    }
  }
}

function reviewArea(objects) {
  objects.push(rectangle('review-frame', 'review', 2610, 1630, 1080, 760, { width: 8 }));
  objects.push(label('review-note', 'review', 2660, 1724, 'SHOP PROOF / J-04', { fontSize: 60 }));
  objects.push(polyline('move-joint', 'review', [[2780, 1830], [3080, 1830]], {
    width: 21,
    title: '活动接缝 J-04',
    editable: true
  }));
  objects.push(polyline('cross-1', 'review', [[2820, 2000], [3294, 2000]], { width: 39 }));
  objects.push(polyline('cross-2', 'review', [[3050, 1920], [3050, 2190]], { width: 39 }));
  objects.push(polyline('edge-ink', 'review', [[3321, 2090], [3321, 2300]], { width: 28, title: '接边线 E-07' }));
  objects.push(polyline('interrupted', 'review', [[3395, 2140], [3640, 2140]], {
    width: 9,
    dash: [28, 30],
    title: '测位虚线 D-03'
  }));
  objects.push(circle('hub-center', 'review', 3198, 1875, 29, { width: 10, title: '工位中心' }));
}

function exchangeHall() {
  const width = 6656;
  const height = 4096;
  const objects = [];
  datumMarks(objects, width, height, 'HX');
  for (let row = 0; row < 10; row += 1) {
    for (let col = 0; col < 13; col += 1) {
      const id = 'h' + (row + 1) + '-' + (col + 1);
      beamBay(objects, 130 + col * 476, 158 + row * 364, { width: 354, height: 190 }, id);
    }
  }
  transferRoutes(objects, width, height);
  reviewArea(objects);
  return {
    id: 'exchange',
    title: '换热站总图',
    description: '管架、支路、紧固件及接缝核样区',
    width,
    height,
    millimeters: { width: 832, height: 512 },
    objects,
    layers: LAYERS,
    stations: [
      { id: 'west', title: '西侧支路', x: 848, y: 816 },
      { id: 'joint', title: '接缝工位', x: 3198, y: 2000 },
      { id: 'east', title: '东侧端部', x: 5600, y: 3220 }
    ],
    primaryObject: 'move-joint'
  };
}

function valveBank(objects, row, col) {
  const x = 190 + col * 404;
  const y = 215 + row * 351;
  const id = 'v' + (row + 1) + '-' + (col + 1);
  objects.push(rectangle(id + '-room', 'structure', x - 61, y - 81, 287, 271, { width: 5 }));
  objects.push(circle(id + '-valve-body', 'routes', x + 66, y + 42, 51, { width: 8 }));
  objects.push(circle(id + '-valve-cap', 'routes', x + 66, y + 42, 23, { width: 4 }));
  objects.push(polyline(id + '-entry', 'routes', [[x - 57, y + 42], [x + 15, y + 42]], { width: 10 }));
  objects.push(polyline(id + '-outlet', 'routes', [
    [x + 118, y + 42], [x + 160, y + 42], [x + 207, y + 91], [x + 207, y + 173]
  ], { width: 10 }));
  for (const dy of [-54, 83]) {
    objects.push(polyline(id + '-rail-' + dy, 'structure', [[x - 15, y + dy], [x + 114, y + dy]], { width: 4 }));
  }
  objects.push(label(id + '-label', 'datum', x, y + 142, id.toUpperCase()));
}

function supplyGallery() {
  const width = 5632;
  const height = 4608;
  const objects = [];
  datumMarks(objects, width, height, 'PG');
  for (let row = 0; row < 12; row += 1) {
    for (let col = 0; col < 13; col += 1) {
      valveBank(objects, row, col);
    }
  }
  const id = 'inspection-gate';
  objects.push(polyline(id, 'review', [[2090, 2330], [2340, 2330], [2450, 2435]], {
    width: 16,
    title: '活动引流段 G-02',
    editable: true
  }));
  return {
    id: 'gallery',
    title: '供水廊阀组图',
    description: '带检修隔间和引流支段的阀组排列',
    width,
    height,
    millimeters: { width: 704, height: 576 },
    objects,
    layers: LAYERS,
    stations: [
      { id: 'north', title: '北侧隔间', x: 1120, y: 675 },
      { id: 'valve', title: '引流工位', x: 2265, y: 2345 },
      { id: 'south', title: '南侧隔间', x: 4230, y: 3798 }
    ],
    primaryObject: id
  };
}

export const SPECIMENS = [
  { id: 'exchange', title: '换热站总图', create: exchangeHall },
  { id: 'gallery', title: '供水廊阀组图', create: supplyGallery }
];

export function createSpecimen(id) {
  const entry = SPECIMENS.find(candidate => candidate.id === id);
  if (!entry) {
    throw new Error('Unknown specimen: ' + id);
  }
  return entry.create();
}
