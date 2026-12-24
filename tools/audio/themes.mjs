// Eight-bar themes. A second pass reorchestrates each phrase and answers its melody.
const patterns = {
  drift: [0.26, 1.75, 2.77, 3.48],
  rail: [.08, 1.24, 2.05, 3.08],
  motor: [.05, .72, 1.68, 2.63, 3.30],
  march: [.03, .55, 1.22, 2.08, 3.15],
  waltz: [.02, .87, 1.51, 2.29],
  procession: [.18, 1.38, 2.77, 3.92, 4.52],
  aksak: [.05, 1.23, 2.65, 3.77, 4.9, 6.08],
  six: [.2, 1.41, 2.62, 3.68, 5.14],
};

export const scores = {
  menu: {
    title: 'Die Stadt erinnert sich', bpm: 107, meter: 6, root: 38, phrase: 'six',
    lead: 'felt', second: 'glass', pad: 'strings', room: 1.19,
    harmony: [[0,'m9'],[-4,'maj7'],[-7,'sus2'],[-5,'sus4'],[3,'maj7'],[-4,'maj9'],[-2,'m7'],[-5,'b9']],
    melody: [[12,null,7,10], [15,14,null,12], [7,5,null,2], [null,4,7,null,9],
      [10,12,null,17], [19,17,null,14], [12,null,10,7], [9,null,7,null,5]],
  },
  koepenick: {
    title: 'Lichter an der Dahme', bpm: 90, meter: 4, root: 38, phrase: 'drift',
    lead: 'felt', second: 'glass', pad: 'strings', room: 1.09, drums: 'stomp',
    harmony: [[0,'m9'],[-4,'maj7'],[5,'m9'],[-5,'sus4'],[3,'maj7'],[-4,'maj9'],[5,'m6'],[-5,'b9']],
    melody: [[12,7,10],[15,14,12],[12,8,7],[5,2,null,11],
      [12,7,10],[15,19,17],[12,8,14],[11,null,7,2]],
  },
  hof: {
    title: 'Hinter der Brandwand', bpm: 124, meter: 6, root: 43, phrase: 'six',
    lead: 'wire', second: 'felt', pad: 'reel', room: .76, drums: 'stomp',
    harmony: [[0,'m7'],[-2,'sus2'],[3,'m7'],[1,'maj7'],[0,'m9'],[-7,'m6'],[1,'maj7'],[-5,'b9']],
    melody: [[7,3,null,0],[null,5,7,null,10],[8,null,3,5],[6,null,1,null,3],
      [7,10,12,10],[9,null,0,3],[6,8,null,13],[12,9,null,6,2]],
  },
  xhain: {
    title: 'Unter dem Viadukt', bpm: 105, meter: 4, root: 40, phrase: 'motor',
    lead: 'wire', second: 'reel', pad: 'strings', room: .88, drums: 'break',
    harmony: [[0,'m7'],[-2,'sus2'],[-5,'m7'],[-4,'maj7'],[0,'m9'],[3,'maj7'],[-5,'m6'],[-7,'b9']],
    melody: [[0,7,null,10,7],[2,null,5,9,null],[3,7,5,null,3],[4,null,11,7],
      [0,7,10,null,12],[15,null,14,10],[7,9,null,5,3],[8,5,null,2,0]],
  },
  alex: {
    title: 'Vier Schläge für den Alex', bpm: 111, meter: 4, root: 36, phrase: 'march',
    lead: 'brass', second: 'glass', pad: 'reel', room: .94, drums: 'parade',
    harmony: [[0,'maj6'],[5,'maj9'],[-3,'m7'],[-5,'sus4'],[0,'maj7'],[2,'m7'],[5,'m6'],[-5,'b9']],
    melody: [[7,7,12,null,9],[10,null,9,5,7],[4,7,9,null,12],[10,9,7,null,2],
      [4,7,12,16,14],[12,null,9,5,2],[8,7,5,3,null],[2,5,7,null,11]],
  },
  'alexa': {
    title: 'Vier Schläge für den Alex', bpm: 92, meter: 4, root: 36, phrase: 'march',
    lead: 'felt', second: 'nylon', pad: 'strings', room: 1.0, drums: 'stomp', threat: 'strings',
    arp: { instrument: 'nylon', gain: .062, steps: [0,2,3,2,5,3,2,1] },
    harmony: [[0,'m9'],[3,'maj7'],[-2,'sus2'],[5,'m9'],[-4,'maj7'],[3,'maj9'],[5,'m7'],[-5,'b9']],
    melody: [[7,7,7,12,10],[10,null,7,5,3],[2,5,10,null,9],[8,null,7,5,null],
      [8,7,3,null,0],[7,10,15,null,14],[12,8,5,null,3],[2,7,11,14,null]],
  },
  'alexb': {
    title: 'Nachtlinie Karl-Marx-Allee', bpm: 118, meter: 4, root: 36, phrase: 'motor',
    lead: 'wire', second: 'nylon', pad: 'strings', room: .86, drums: 'break', threat: 'wire',
    arp: { instrument: 'wire', gain: .058, steps: [0,0,2,0,3,2,0,1] },
    groove: [[0,1,1],[1,0,1],[1.5,0,.6],[2,1,.8],[2.75,1,.55],[3,0,1],[3.5,0,.6]],
    harmony: [[0,'m7'],[5,'maj6'],[0,'m9'],[-2,'sus2'],[3,'maj7'],[5,'maj6'],[-4,'maj7'],[-2,'sus2']],
    melody: [[0,3,7,null,10],[9,null,7,5,9],[7,10,12,null,15],[14,10,null,5,2],
      [3,7,10,null,14],[12,9,null,5,7],[8,7,3,null,0],[2,5,null,10,9]],
  },
  'alexc': {
    title: 'Spieluhr am Weltzeitplatz', bpm: 126, meter: 6, root: 33, phrase: 'six',
    lead: 'glass', second: 'felt', pad: 'strings', room: 1.15, drums: 'stomp', threat: 'strings',
    arp: { instrument: 'felt', gain: .05, steps: [0,2,3,5,3,2] },
    groove: [[0,0,1],[1,0,.5],[2,0,.5],[3,0,.9],[4,0,.5],[5,0,.5]],
    harmony: [[0,'m9'],[-4,'maj7'],[5,'m9'],[-5,'sus4'],[0,'m7'],[3,'maj7'],[-4,'maj9'],[-5,'b9']],
    melody: [[12,15,19,null,14],[15,12,null,7,8],[8,12,15,null,17],[14,null,12,11,7],
      [19,15,12,null,14],[10,14,17,15,null],[8,null,12,15,20],[19,17,14,11,null]],
  },
  mitte: {
    title: 'Strom unter Beton', bpm: 126, meter: 4, root: 42, phrase: 'motor',
    lead: 'reel', second: 'glass', pad: 'reel', room: 1.04, drums: 'club',
    harmony: [[0,'m9'],[-2,'maj7'],[-7,'maj7'],[-6,'sus2'],[0,'m7'],[3,'m7'],[-7,'sus2'],[-5,'b9']],
    melody: [[null,12,15,null,14],[10,null,5,7,10],[null,8,12,7,null],[6,null,8,null,1],
      [12,12,15,19,null],[17,null,15,10,8],[7,null,12,15,16],[13,11,null,8,4]],
  },
  charlottenburg: {
    title: 'Walzer im blinden Spiegel', bpm: 111, meter: 3, root: 41, phrase: 'waltz',
    lead: 'reed', second: 'felt', pad: 'strings', room: .87, drums: 'waltz',
    harmony: [[0,'m6'],[-5,'b9'],[0,'m9'],[3,'maj7'],[5,'m7'],[-4,'maj9'],[1,'dim7'],[-5,'b9']],
    melody: [[7,8,12,15],[16,null,13,10],[12,8,7,5],[3,null,7,10],
      [12,10,8,17],[15,12,8,7],[6,9,12,15],[13,10,7,4]],
  },
  wedding: {
    title: 'Tee auf kaltem Stein', bpm: 150, meter: 7, root: 38, phrase: 'aksak',
    lead: 'nylon', second: 'reed', pad: 'strings', room: .83, drums: 'frame',
    harmony: [[0,'m7'],[1,'maj7'],[5,'m6'],[-2,'sus2'],[0,'m9'],[3,'maj7'],[1,'maj7'],[-5,'b9']],
    melody: [[0,1,4,5,null,4],[1,null,4,7,8,7],[10,8,5,4,null,5],[7,5,2,null,0,2],
      [0,1,4,7,12,13],[15,null,12,10,8,7],[8,7,4,1,null,4],[5,4,1,null,-1,0]],
  },
  turm: {
    title: 'Die letzte Unruh', bpm: 103, meter: 5, root: 36, phrase: 'procession',
    lead: 'glass', second: 'pipe', pad: 'strings', room: 1.27, drums: 'parade',
    harmony: [[0,'m9'],[-1,'dim7'],[-4,'maj7'],[-7,'sus2'],[0,'m6'],[3,'m7'],[-4,'maj9'],[-5,'b9']],
    melody: [[12,7,null,10,15],[14,null,11,8,null],[8,12,null,15,19],[17,14,7,null,9],
      [12,7,10,19,24],[22,19,15,null,12],[20,null,15,12,8],[14,11,null,7,2]],
  },
  lager: {
    title: 'Die Wärme im Bahnhof', bpm: 82, meter: 3, root: 41, phrase: 'waltz',
    lead: 'nylon', second: 'felt', pad: 'reed', room: .75,
    harmony: [[0,'maj6'],[-3,'m7'],[5,'maj9'],[-5,'sus2'],[0,'maj7'],[2,'m7'],[-5,'maj6'],[-2,'sus4']],
    melody: [[4,null,7,9],[12,9,null,7],[5,9,12,14],[12,null,7,2],
      [4,7,9,12],[14,null,12,9],[7,5,2,null],[3,5,7,null]],
  },
  'tunnel-0': {
    title: 'Rummelsburg ohne Licht', bpm: 93, meter: 4, root: 35, phrase: 'rail',
    lead: 'pipe', second: 'wire', pad: 'reel', room: 1.44, drums: 'rail',
    harmony: [[0,'m7'],[1,'maj7'],[-4,'maj7'],[-5,'sus2'],[0,'m9'],[3,'m7'],[1,'maj7'],[-5,'b9']],
    melody: [[7,null,6,3],[null,4,6,8],[3,8,null,11],[9,null,4,2],
      [7,9,11,null],[15,null,13,10],[8,6,null,4],[5,null,2,-1]],
  },
  'tunnel-1': {
    title: 'Unter Heinrich-Heine', bpm: 100, meter: 5, root: 41, phrase: 'procession',
    lead: 'glass', second: 'pipe', pad: 'reed', room: 1.49, drums: 'rail',
    harmony: [[0,'m9'],[-1,'dim7'],[3,'m7'],[-2,'sus2'],[0,'m6'],[-4,'maj9'],[1,'maj7'],[-5,'b9']],
    melody: [[12,null,8,3,null],[11,8,5,null,2],[10,8,null,5,3],[null,2,5,9,null],
      [12,15,17,15,null],[13,null,8,5,3],[4,6,8,null,1],[7,4,null,1,-1]],
  },
  'tunnel-2': {
    title: 'Die Sektoren der Klosterstraße', bpm: 117, meter: 4, root: 37, phrase: 'march',
    lead: 'wire', second: 'glass', pad: 'pipe', room: 1.31, drums: 'parade',
    harmony: [[0,'m9'],[3,'maj7'],[-2,'maj9'],[-7,'maj7'],[0,'m7'],[5,'m6'],[1,'dim7'],[-5,'b9']],
    melody: [[1,7,8,null,12],[11,null,7,3,7],[9,9,4,null,2],[3,5,null,8,0],
      [12,8,7,3,8],[10,null,8,5,2],[6,9,12,null,15],[14,10,7,null,4]],
  },
  'tunnel-3': {
    title: 'Letzter Zug ab Bülowstraße', bpm: 96, meter: 3, root: 39, phrase: 'waltz',
    lead: 'felt', second: 'reed', pad: 'strings', room: 1.33, drums: 'waltz',
    harmony: [[0,'m9'],[-3,'maj7'],[-5,'sus4'],[-7,'maj9'],[0,'m6'],[3,'maj7'],[-4,'maj7'],[-5,'b9']],
    melody: [[15,14,null,10],[8,10,12,null],[7,null,5,2],[4,5,null,7],
      [8,12,15,19],[17,16,12,null],[11,null,8,5],[7,5,2,-1]],
  },
  'tunnel-4': {
    title: 'Westhafen, tief unten', bpm: 144, meter: 7, root: 43, phrase: 'aksak',
    lead: 'pipe', second: 'nylon', pad: 'reel', room: 1.36, drums: 'frame',
    harmony: [[0,'m7'],[1,'maj7'],[-2,'sus2'],[3,'m7'],[0,'m9'],[5,'m6'],[1,'dim7'],[-5,'b9']],
    melody: [[7,7,null,3,1,0],[1,null,6,8,6,3],[9,5,null,2,0,-2],[3,7,10,null,8,5],
      [12,10,7,5,3,1],[5,8,12,14,12,null],[13,10,7,null,4,1],[7,5,4,2,-1,null]],
  },
};

export const rhythm = {
  stomp: { kick: [0,1.48,2.52], snare: [2], metal: [.48,1.23,1.54,2.51,3.54], kickHz: 49, skinHz: 89 },
  break: { kick: [0,.79,2.51,3.37], snare: [1.01,3], metal: [.49,1.5,2.25,2.75,3.59], kickHz: 52, skinHz: 115 },
  parade: { kick: [0,1.99], snare: [.50,1,1.72,2.52,3.14], metal: [.26,1.50,2.82,3.58], kickHz: 51, skinHz: 115 },
  club: { kick: [0,1,2,3], snare: [1.02,3.02], metal: [.49,1.49,2.49,3.49,3.75], kickHz: 48, skinHz: 106 },
  waltz: { kick: [0,2.53], snare: [1.04,2.13], metal: [.63,1.52,2.38], kickHz: 58, skinHz: 137 },
  frame: { kick: [0,2.05,4.08,5.62], snare: [1.14,3.11,4.77,6.14], metal: [.59,1.57,2.61,3.48,5.19,6.62], kickHz: 55, skinHz: 148 },
  rail: { kick: [0,1.74,2.43], snare: [1.25,2.72], metal: [.31,.66,1.35,1.66,2.20,3.34], kickHz: 43, skinHz: 96 },
};

export const chords = {
  m9: [0,7,14,15], m7: [0,7,10,15], m6: [0,7,9,15],
  maj7: [0,7,11,16], maj9: [0,7,14,16], maj6: [0,7,9,16],
  sus2: [0,7,10,14], sus4: [0,7,10,17], b9: [0,7,13,16], dim7: [0,6,9,15],
};

export const positions = patterns;
