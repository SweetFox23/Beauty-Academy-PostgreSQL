const categories = [
  ["all", "All Courses"],
  ["makeup", "Makeup"],
  ["skincare", "Skincare"],
  ["nails", "Nail Care"],
  ["hair", "Hairdressing"],
  ["cosmetics", "Cosmetology"],
];

const courses = [
  {
    id: "makeup",
    category: "makeup",
    name: "Professional Makeup Artist",
    card: "Professional<br>Makeup Artist",
    weeks: 4,
    rating: 4.8,
    intro:
      "A complete makeup course, from the fundamentals to polished evening looks.",
    modules: [
      ["Makeup Fundamentals", [0, 1, 2]],
      ["Tools and Cosmetics", [7, 8]],
      ["Skin Preparation", [3, 4]],
      ["Daytime Makeup", [5, 9]],
      ["Evening Makeup", [6, 10, 11]],
    ],
    lessons: [
      [
        "History of Makeup",
        "Explore how beauty ideals and makeup techniques have changed over time.",
      ],
      [
        "Types of Makeup",
        "Compare the techniques used for daytime, evening, and on-camera makeup.",
      ],
      [
        "Makeup Tools",
        "Learn which brushes, sponges, and other tools you need to create a makeup look.",
      ],
      [
        "Skin Types",
        "Identify common skin types and adjust your preparation to suit the skin.",
      ],
      [
        "Skincare Steps",
        "Work through cleansing, moisturising, and preparing the skin for makeup.",
      ],
      [
        "Daytime Look",
        "Create a lightweight base and choose soft accents for a daytime look.",
      ],
      [
        "Evening Look",
        "Build contrast and use well-placed accents to create a more defined look.",
      ],
      [
        "Choosing a Foundation",
        "Compare foundation shades along the jawline in natural light and check the finish after it dries.",
      ],
      [
        "Brush Care",
        "Remove product residue, rinse the bristles, and allow brushes to dry flat.",
      ],
      [
        "Brows and Lashes",
        "Brush brows in the direction of growth and choose a subtle lash accent.",
      ],
      [
        "Blending Eyeshadow",
        "Apply colour in small amounts and soften the edges with a clean, fluffy brush.",
      ],
      [
        "Setting Your Makeup",
        "Check the edges and set the areas where makeup wears away fastest.",
      ],
    ],
  },
  {
    id: "advanced",
    category: "skincare",
    name: "Advanced Skincare Techniques",
    card: "Advanced Skincare<br>Techniques",
    weeks: 3,
    rating: 4.9,
    intro:
      "Build a skincare routine around the skin’s needs and learn how to introduce new products.",
    topics: [
      "Skin Typing",
      "Skin Barrier",
      "Gentle Cleansing",
      "Hydration",
      "Moisturisers",
      "Product Textures",
      "Introducing New Products",
      "Daytime Care",
      "Evening Care",
      "Building a Routine",
    ],
  },
  {
    id: "nails",
    category: "nails",
    name: "Manicure from Scratch",
    card: "Manicure from<br>Scratch",
    weeks: 2,
    rating: 4.8,
    intro:
      "Learn how to prepare and shape nails and apply an even polish finish.",
    topics: [
      "Tools and Hygiene",
      "Nail Preparation",
      "Choosing a Shape",
      "Filing",
      "Base Coat",
      "Applying Colour",
      "Top Coat",
      "Aftercare",
    ],
  },
  {
    id: "hair",
    category: "hair",
    name: "Hairdressing Basics",
    card: "Hairdressing<br>Basics",
    weeks: 3,
    rating: 4.8,
    intro:
      "Learn basic hair preparation and styling techniques for everyday looks.",
    topics: [
      "Hair Textures",
      "Tools and Products",
      "Sectioning",
      "Heat Protection",
      "Blow-drying",
      "Creating Volume",
      "Soft Waves",
      "Simple Braids",
      "The Low Bun",
      "Finishing a Style",
    ],
  },
  {
    id: "cosmetics",
    category: "cosmetics",
    name: "Cosmetology Course",
    weeks: 6,
    rating: 4.9,
    intro:
      "Explore cosmetic products, textures, and the fundamentals of routine planning.",
    topics: [
      "Skin Anatomy",
      "Common Skin Types",
      "Cleansers",
      "Toners",
      "Serums",
      "Moisturisers",
      "Facial Masks",
      "Reading Product Labels",
      "Product Layering",
      "Hygiene",
      "Sun Protection",
      "Client Consultation",
      "Routine Planning",
      "Practical Review",
    ],
  },
  {
    id: "skin",
    category: "skincare",
    name: "Skin Care Routine",
    weeks: 2,
    rating: 4.8,
    intro:
      "Put together a simple, consistent skincare routine for everyday use.",
    topics: [
      "Assessing Your Skin",
      "Cleansing",
      "Moisturising",
      "Sun Protection",
      "Evening Routine",
      "Tracking Your Routine",
    ],
  },
];

const reviews = [
  [
    "Alina Ivanova",
    "Makeup artist",
    "The courses exceeded my expectations. The material was excellent, and the tutors were very supportive.",
  ],
  [
    "Ekaterina Smirnova",
    "Cosmetologist",
    "Beauty Academy helped me improve my skills and find more clients.",
  ],
  [
    "Maria Petrova",
    "Nail technician",
    "A convenient format, clear lessons, and useful advice. I recommend it!",
  ],
];

function lessonsFor(course) {
  return course.lessons ?? course.topics.map((title) => [title, course.intro]);
}

function weeksLabel(weeks) {
  return `${weeks} ${weeks === 1 ? "week" : "weeks"}`;
}
