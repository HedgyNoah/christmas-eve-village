/**
 * Christmas Eve Village (Friends Edition) - Central Content & World Registry
 *
 * Edit `GIFTS` below to customize the notes revealed when a viewer opens
 * each gift box under the central Christmas tree.
 */

export const WORLD_CONFIG = {
  villageRadius: 24.0,
  plazaRadius: 8.6,
  treeCollisionRadius: 2.9,
  houseCollisionRadius: 3.55,
  spawn: {
    x: 0,
    y: 1.72,
    z: 15.8,
    yaw: 0,
    pitch: 0.04,
  },
  walkSpeed: 5.4,
  autoWalkSpeed: 6.2,
  villagerInteractRange: 5.2,
  giftInteractRange: 4.8,
  remoteClickInteractRange: 9.5,
  maxDoorTaps: 3,
};

/**
 * Five Friends-themed cottages surrounding the village square.
 * Apartment 20 is home to both Monica and Chandler; the other four houses
 * belong to Rachel, Joey, Phoebe, and Ross.
 */
export const HOUSES_AND_VILLAGERS = [
  {
    id: 'house-apt20',
    houseName: 'Apartment 20',
    position: { x: -12.2, z: 10.6 },
    rotationY: Math.atan2(12.2, -10.6),
    roofColor: 0x4f356b,
    wallColor: 0x876ca6,
    trimColor: 0x472e61,
    themeFeature: 'yellow-frame',
    villagers: [
      {
        id: 'villager-monica',
        name: 'Monica',
        role: 'Head Chef',
        coatColor: 0xb82e3b,
        scarfColor: 0xf7e6c4,
        hatColor: 0x8c1f2a,
        hairColor: 0x241714,
        greeting:
          'Welcome to Apartment 20! I color-coded the ornaments and swept the porch three times before the snow settled.',
        treeHint:
          'Go check the big Christmas tree in the center of the square. Every gift box under it has a note tucked neatly inside.',
      },
      {
        id: 'villager-chandler',
        name: 'Chandler',
        role: 'Sarcastic Neighbor',
        coatColor: 0x324158,
        scarfColor: 0xd9a84e,
        hatColor: 0x243042,
        hairColor: 0x4a3324,
        greeting:
          'Could this Christmas Eve be any snowier? Monica made me shovel the walkway twice, so please appreciate the symmetry.',
        treeHint:
          'Head over to the giant tree in the middle and try opening the gift boxes. I promise none of them are my old sweater vests.',
      },
    ],
  },
  {
    id: 'house-central-perk',
    houseName: 'Central Perk',
    position: { x: 12.2, z: 10.6 },
    rotationY: Math.atan2(-12.2, -10.6),
    roofColor: 0x1c5940,
    wallColor: 0xc27c5e,
    trimColor: 0x4a2f22,
    themeFeature: 'central-perk',
    villagers: [
      {
        id: 'villager-rachel',
        name: 'Rachel',
        role: 'Fashion Buyer',
        coatColor: 0x7d354f,
        scarfColor: 0xf2dfc4,
        hatColor: 0x5c2338,
        hairColor: 0x9c6b3b,
        greeting:
          'Merry Christmas Eve! Grab a warm mug by the orange couch in the square whenever you need a break from the cold.',
        treeHint:
          'Walk over to the decorated Christmas tree in the center and tap the gift boxes underneath. There are notes waiting inside for you.',
      },
    ],
  },
  {
    id: 'house-apt19',
    houseName: 'Apartment 19',
    position: { x: -16.0, z: -6.4 },
    rotationY: Math.atan2(16.0, 6.4),
    roofColor: 0x633827,
    wallColor: 0xd6b08c,
    trimColor: 0x4d2e20,
    themeFeature: 'apt19',
    villagers: [
      {
        id: 'villager-joey',
        name: 'Joey',
        role: 'Actor & Sandwich Fan',
        coatColor: 0x8f2d2d,
        scarfColor: 0x3b6e9c,
        hatColor: 0x2a2d36,
        hairColor: 0x1c1716,
        greeting:
          'How you doin’? Welcome to the snowy village! I already checked if the presents under the tree were meatball subs.',
        treeHint:
          'They are not sandwiches, so they are all yours. Walk up to the big Christmas tree and tap the gift boxes to read the notes inside.',
      },
    ],
  },
  {
    id: 'house-phoebe',
    houseName: 'Phoebe’s Music Cottage',
    position: { x: 16.0, z: -6.4 },
    rotationY: Math.atan2(-16.0, 6.4),
    roofColor: 0x6b3a59,
    wallColor: 0xd8e0d8,
    trimColor: 0x3b5954,
    themeFeature: 'guitar',
    villagers: [
      {
        id: 'villager-phoebe',
        name: 'Phoebe',
        role: 'Acoustic Songwriter',
        coatColor: 0x6e4282,
        scarfColor: 0xf2c14e,
        hatColor: 0x2d6e66,
        hairColor: 0xe6c86e,
        greeting:
          'Oh, hi! I wrote a brand new Christmas Eve song on my guitar out here. It is much cheerier than Smelly Cat.',
        treeHint:
          'The gift boxes under the central Christmas tree have really good energy tonight. Go tap them open and see what notes are inside.',
      },
    ],
  },
  {
    id: 'house-ross',
    houseName: 'The Paleontology Study',
    position: { x: 0, z: -17.6 },
    rotationY: 0,
    roofColor: 0x2b4863,
    wallColor: 0xe6dac6,
    trimColor: 0x4d3829,
    themeFeature: 'study',
    villagers: [
      {
        id: 'villager-ross',
        name: 'Ross',
        role: 'Paleontologist',
        coatColor: 0x5c4734,
        scarfColor: 0xb83737,
        hatColor: 0x3d3024,
        hairColor: 0x161418,
        greeting:
          'Happy Christmas Eve! Between you and me, this snowy village square beats my Holiday Armadillo costume by a mile.',
        treeHint:
          'Before you leave, walk back to the giant Christmas tree in the center and open the gift boxes around the base to read each note.',
      },
    ],
  },
];

/**
 * The Google Form that collects the dinner pick. The `choices` in GIFTS must match the options in
 * the form letter for letter, or Google drops the answer without an error the page can see.
 */
export const PICK_FORM = {
  url: 'https://docs.google.com/forms/d/e/1FAIpQLSfy2c522tNH8rlO2MGtlMXv0JE1HlITR8p1tdEwsle55bLl-g/formResponse',
  field: 'entry.1681519539',
};

/**
 * Five gift boxes around the central Christmas tree, in the order they should be opened.
 * The order starts on the left of the entrance and goes around the tree.
 * Each `angle` points at one house, and the gift's bow faces that house.
 *
 * A note shows `noteBody`, then `choices` (date buttons, with `choiceMessage` to share if sending fails), then `noteAfter`, then `link`
 * (a button that opens a new tab). Leave out the parts a gift does not need.
 */
export const GIFTS = [
  {
    id: 'gift-purple',
    label: 'Present 1',
    boxColor: 0x7b5c9e,
    ribbonColor: 0xf5d167,
    accentHex: '#7b5c9e',
    size: { w: 0.94, h: 0.74, d: 0.88 },
    angle: Math.atan2(-12.2, 10.6), // faces Apartment 20
    radius: 3.6,
    noteTag: 'The One With Present 1',
    noteTitle: 'Merry Christmas',
    noteBody:
      'Merry Christmas my dear! Can’t believe this is the second time we can celebrate Christmas together already. I’ve built this small town which is inspired by our favorite tv show Friends please enjoy it.\n\nPS: You can hit Ross as many times as you want here.',
  },
  {
    id: 'gift-gold',
    label: 'Present 2',
    boxColor: 0xd49b35,
    ribbonColor: 0x9e232e,
    accentHex: '#c78c24',
    size: { w: 0.82, h: 0.78, d: 0.82 },
    angle: Math.atan2(-16.0, -6.4), // faces Apartment 19
    radius: 3.65,
    noteTag: 'The One With Present 2',
    noteTitle: 'Look Up at the Sky',
    noteBody:
      'You said you wanted to watch Milky Way and shooting stars together but we haven’t got the chance to go and see them ourselves so i’ve built one for us in here, look up in the sky and wait till the shooting stars cross by and make a wish. I know it’s not real but I hope whatever you wish for will come true part is real. Also there’s Santa Claus cause why not.',
  },
  {
    id: 'gift-ruby',
    label: 'Present 3',
    boxColor: 0xb82934,
    ribbonColor: 0xf3ca62,
    accentHex: '#c4313d',
    size: { w: 0.92, h: 0.72, d: 0.92 },
    angle: Math.PI, // faces Ross
    radius: 3.55,
    noteTag: 'The One With Present 3',
    noteTitle: 'Dinner at 4P Âu Cơ',
    noteBody:
      'I know you wanted a dinner date at 4P Âu Cơ so here’s a couple options please pick one honey:',
    choices: ['16:00 25/12 Friday', '16:30 26/12 Saturday', '17:45 27/12 Sunday'],
    choiceMessage: 'I pick {choice} for our dinner date at 4P Âu Cơ',
    noteAfter:
      'Also I prepare 2 little mini games for you to play in the next 2 presents, open them and try them out, I’ve made them specially for you. Don’t worry this is not all, you still have a lot of presents waiting for you at home. I hope you have the best Christmas ever and I hope these efforts of mine contribute to it. I love you dear more than I could put into words. Happy Christmas!',
  },
  {
    id: 'gift-sapphire',
    label: 'Present 4',
    boxColor: 0x264c82,
    ribbonColor: 0xe9eef5,
    accentHex: '#2f5c9c',
    size: { w: 1.0, h: 0.66, d: 0.84 },
    angle: Math.atan2(16.0, -6.4), // faces Phoebe
    radius: 3.7,
    noteTag: 'The One With Present 4',
    noteTitle: 'Tidy Nest',
    link: { label: 'Play Tidy Nest', url: 'https://hedgynoah.github.io/tidy-nest/' },
  },
  {
    id: 'gift-emerald',
    label: 'Present 5',
    boxColor: 0x1f6f54,
    ribbonColor: 0xf5d67b,
    accentHex: '#237a5c',
    size: { w: 0.86, h: 0.82, d: 0.86 },
    angle: Math.atan2(12.2, 10.6), // faces Central Perk
    radius: 3.65,
    noteTag: 'The One With Present 5',
    noteTitle: 'Twinkle Twine',
    link: { label: 'Play Twinkle Twine', url: 'https://hedgynoah.github.io/twinkle-twine/' },
  },
];
