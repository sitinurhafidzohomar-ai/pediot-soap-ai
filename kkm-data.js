/**
 * PediOT SOAP AI — Clinical Configuration & KKM School Readiness Data
 * 7 Components = 70 Total Assessment Items (8 + 2 + 12 + 7 + 27 + 9 + 5)
 */

window.PEDIOT_DATA = {
  defaultConfig: {
    unitName: 'Pediatric Occupational Therapy Unit',
    hospitalName: 'District Hospital / Health Clinic',
    geminiApiKey: '',
    geminiModel: 'gemini-2.5-flash',
    therapists: [
      { id: 't1', name: 'Hafidzoh', role: 'Pediatric OT', avatar: '👩‍⚕️' },
      { id: 't2', name: 'Amirah', role: 'Pediatric OT', avatar: '👩‍⚕️' }
    ]
  },

  programs: [
    { id: 'physical', name: 'Paediatric Physical', icon: '🤸', active: false, status: 'Coming Soon' },
    { id: 'eip', name: 'Early Intervention Program', icon: '🧸', active: false, status: 'Coming Soon' },
    { id: 'school_readiness', name: 'School Readiness', icon: '🎒', active: true, status: 'Active Module' },
    { id: 'sld', name: 'Specific Learning Disorder', icon: '📚', active: false, status: 'Coming Soon' }
  ],

  sessionFocusOptions: [
    'School Readiness Intervention',
    'Initial Assessment (School Readiness)',
    'Re-assessment / Progress Review',
    'Fine Motor & Pre-Writing Skills',
    'ADL & Self-Care Independence',
    'Sensory Regulation & Attention',
    'Caregiver Education & Home Program'
  ],

  clinicalObservations: [
    'Accompanied by caregiver',
    'Cooperative',
    'Good engagement',
    'Easily distracted',
    'Required frequent redirection',
    'Limited eye contact',
    'Limited verbal communication',
    'Poor frustration tolerance',
    'Difficulty with transitions',
    'Fatigued easily'
  ],

  parentConcerns: [
    'No new concerns reported',
    'Poor attention span',
    'Difficulty following instructions',
    'Learning difficulties',
    'Handwriting difficulties',
    'Behavioural difficulties',
    'Sensory difficulties',
    'Poor social interaction',
    'Dependent in self-care'
  ],

  kkmComponents: [
    {
      id: 'gross_motor',
      number: 1,
      title: '1. Gross Motor Skills',
      icon: '🤸',
      theme: 'kkm-blue',
      items: [
        'Walks smoothly and alternates feet when ascending/descending stairs',
        'Runs with coordinated arm-leg movement and stops/turns safely',
        'Jumps forward with both feet together',
        'Hops on one foot (3-5 consecutive hops)',
        'Throws a ball overhead with target direction',
        'Catches a tossed/bounced ball using both hands',
        'Kicks a stationary or rolling ball forward with balance',
        'Climbs playground or therapy equipment safely'
      ]
    },
    {
      id: 'postural_balance',
      number: 2,
      title: '2. Postural Control & Balance',
      icon: '🧍',
      theme: 'kkm-yellow',
      items: [
        'Maintains upright sitting posture at table without slumping or leaning',
        'Stands on one foot independently for at least 5 seconds'
      ]
    },
    {
      id: 'fine_motor',
      number: 3,
      title: '3. Fine Motor Skills',
      icon: '✍️',
      theme: 'kkm-purple',
      items: [
        'Demonstrates consistent hand dominance during tabletop tasks',
        'Holds pencil with functional tripod / dynamic grasp',
        'Uses non-dominant hand effectively to stabilize paper/object',
        'Traces straight, curved, and zig-zag lines accurately',
        'Copies basic pre-writing shapes (circle, cross, square, triangle)',
        'Colours within boundaries with controlled pencil pressure',
        'Cuts along straight and curved lines using scissors safely',
        'Strings medium/small beads smoothly using bilateral coordination',
        'Manipulates small objects (pegs, coins, buttons) with pincer grasp',
        'Builds tower or simple structures with blocks accurately',
        'Writes own first name legibly',
        'Copies letters and numbers with appropriate sizing and spacing'
      ]
    },
    {
      id: 'sensory_integration',
      number: 4,
      title: '4. Sensory Integration',
      icon: '🌈',
      theme: 'kkm-pink',
      items: [
        'Tolerates varied tactile textures (playdough, sand, glue, paint)',
        'Demonstrates appropriate response to auditory stimuli / classroom noise',
        'Tolerates movement / vestibular activities without fear or over-seeking',
        'Regulates proprioceptive force (appropriate pencil and object pressure)',
        'Maintains visual attention and tracks moving/stationary targets',
        'Sustains calm alert state suitable for seated tabletop tasks',
        'Transitions between sensory environments without distress'
      ]
    },
    {
      id: 'adl',
      number: 5,
      title: '5. Activities of Daily Living',
      icon: '👕',
      theme: 'kkm-teal',
      items: [
        'Puts on T-shirt / school uniform top independently',
        'Takes off T-shirt / school uniform top independently',
        'Puts on trousers / skirt independently',
        'Takes off trousers / skirt independently',
        'Fastens and unfastens large/medium buttons',
        'Zips and unzips zippers on bag or clothing',
        'Puts on socks correctly (heel positioned properly)',
        'Puts on school shoes on correct left/right feet',
        'Fastens shoe Velcro straps or ties shoelaces',
        'Uses spoon and fork cleanly without excessive spilling',
        'Drinks from an open cup or water bottle cleanly',
        'Opens and closes lunchbox / food containers independently',
        'Opens water bottle cap independently',
        'Indicates toileting needs in time before accidents',
        'Manages clothing (pulling down/up) during toileting',
        'Completes wiping / washing after toileting',
        'Flushes toilet after use',
        'Washes and dries hands with soap properly',
        'Brushes teeth with minimal supervision or independently',
        'Wipes nose / uses tissue appropriately',
        'Combs hair and tidies personal appearance',
        'Packs and zips school bag independently',
        'Unpacks books and stationery from school bag',
        'Opens and closes pencil case',
        'Keeps personal belongings in designated place',
        'Follows classroom hygiene and snack-time routines',
        'Recognizes and looks after own personal belongings'
      ]
    },
    {
      id: 'cognitive',
      number: 6,
      title: '6. Cognitive Skills',
      icon: '🧠',
      theme: 'kkm-orange',
      items: [
        'Matches and sorts objects by colour, shape, and size',
        'Identifies basic colours and geometric shapes accurately',
        'Counts objects with 1-to-1 correspondence (up to 10+)',
        'Recognizes letters of the alphabet and own printed name',
        'Completes age-appropriate puzzles (8-12+ pieces)',
        'Follows 2- to 3-step sequential instructions',
        'Demonstrates basic problem-solving during play and tasks',
        'Sustains attention on structured tabletop task for 10-15 minutes',
        'Understands basic spatial/time concepts (in/on/under, before/after)'
      ]
    },
    {
      id: 'behaviour',
      number: 7,
      title: '7. Behaviour',
      icon: '🤝',
      theme: 'kkm-green',
      spanFull: true,
      items: [
        'Separates from caregiver appropriately at start of session',
        'Follows therapist instructions and structured session rules',
        'Takes turns and shares therapy materials appropriately',
        'Manages frustration and accepts redirection/correction calmly',
        'Completes assigned task before moving to preferred activity'
      ]
    }
  ]
};
