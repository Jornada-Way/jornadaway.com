/* App settings. apiBase: the Jornada server (Cloudflare Worker). supabaseUrl and supabaseKey are the
   public (publishable) project settings for sign-in. They are safe to publish. Secret keys never go here. */
window.JORNADA_CONFIG = {
  apiBase: "https://jornada-ask.gen-04c.workers.dev",
  supabaseUrl: "https://qywovenzjzdxoaucegse.supabase.co",
  supabaseKey: "sb_publishable_X3NMZm6ry6z4ORPoaHwOGg_DFUx9MLl",
  apiBaseTest: "https://jornada-ask-test.gen-04c.workers.dev",   // test server (Stripe test mode). Open the app with ?api=test to use it, ?api=live to go back.
  rewardfulKey: "8d872a",                                        // Rewardful public API key (safe to publish)
  googleSignIn: false,
  rachelBooking: "https://cal.com/jornada-rachel"
};
(function () {
  try {
    const c = window.JORNADA_CONFIG, q = new URLSearchParams(location.search).get("api");
    if (q === "test") localStorage.setItem("jornada.api", "test");
    if (q === "live") localStorage.removeItem("jornada.api");
    if (localStorage.getItem("jornada.api") === "test" && c.apiBaseTest) { c.apiBase = c.apiBaseTest; c.testServer = true; }
  } catch (e) {}
})();

/* Jornada content library: curated, editable copy that the app combines into daily guidance.
   Edit freely. Keep the voice warm, plain and grounded. */
window.JORNADA_CONTENT = {

  // Enneagram: area of focus, rotating daily tips and check-in affirmations, per type.
  types: {
    1: {
      focus: "Softening the inner critic",
      tips: [
        "Notice the first \"should\" you think today. Ask whose voice it really is.",
        "Leave one small thing imperfect on purpose and let it be.",
        "Name one thing you did well today without adding \"but.\"",
        "When irritation rises, breathe before you correct. Is it urgent or just familiar?",
        "Schedule twenty minutes of pure play. No improving allowed.",
        "Thank someone for doing something their way, not yours.",
        "Your body knows rest is right. Let that be enough reason."
      ],
      affirmations: ["I am already good enough to rest.", "Progress counts. Perfection is optional.", "I can hold high standards and a soft heart.", "Today I choose kindness over correctness."]
    },
    2: {
      focus: "Receiving as freely as giving",
      tips: [
        "Before you offer help today, check in: what do I need right now?",
        "Ask for one thing directly, with no hint and no trade.",
        "Let someone take care of a task you would usually grab.",
        "Notice when you say yes before you have actually decided.",
        "Spend time on something that is just for you.",
        "Say \"I'd love that\" when someone offers you care.",
        "Your worth is not measured by how needed you are."
      ],
      affirmations: ["My needs matter too.", "I am loved for who I am, not what I give.", "Receiving is a gift I give others.", "I can care for myself first."]
    },
    3: {
      focus: "Being, not just doing",
      tips: [
        "Do one thing today with no audience and no result to show.",
        "Notice when you shape your story to look better. Tell the plain truth instead.",
        "Ask yourself: what do I feel, separate from what I am achieving?",
        "Take a full break between tasks. Five minutes, eyes up, no phone.",
        "Share a struggle with someone you trust.",
        "Let a good-enough result be good enough.",
        "Your value is not your output."
      ],
      affirmations: ["I am worthy when I am still.", "Being real matters more than looking good.", "I can slow down and still arrive.", "My heart counts as much as my results."]
    },
    4: {
      focus: "Finding beauty in the ordinary",
      tips: [
        "Find one ordinary thing today that is quietly beautiful.",
        "When longing comes, notice what is already here.",
        "Do one small routine task with full presence.",
        "Let a feeling move through you without building a story around it.",
        "Make something today, even something small.",
        "Notice what you have in common with someone, not just how you differ.",
        "You are not missing anything essential."
      ],
      affirmations: ["I am whole as I am.", "My feelings are real, and they pass.", "There is beauty in the everyday.", "I belong here."]
    },
    5: {
      focus: "Coming out of the head and into the body",
      tips: [
        "Move your body before you research anything today.",
        "Share one idea before it feels finished.",
        "Notice where you are holding back energy. Spend a little of it.",
        "Ask for help with something you could figure out alone.",
        "Spend ten minutes outside with no input, just sensing.",
        "Tell someone how you feel, not only what you think.",
        "You have enough. You know enough to begin."
      ],
      affirmations: ["I have enough to share.", "I can know through my body, not just my mind.", "Connection fills me up.", "I am capable and I am not alone."]
    },
    6: {
      focus: "Trusting your inner authority",
      tips: [
        "Notice one worst-case thought today and ask: what else could be true?",
        "Make one small decision without asking anyone else.",
        "Put your feet on the ground and take three slow breaths before reacting.",
        "Name one thing you trust about yourself.",
        "Let a plan be loose. See what happens when you don't prepare for everything.",
        "Notice where you feel safe in your body right now.",
        "Courage is feeling the fear and moving anyway."
      ],
      affirmations: ["I can trust myself.", "I am safe in this moment.", "I have handled hard things before.", "My inner guidance is reliable."]
    },
    7: {
      focus: "Staying with what is here",
      tips: [
        "Finish one thing before starting the next.",
        "When you want to escape a feeling, stay with it for one minute.",
        "Savor one simple pleasure slowly today.",
        "Notice the urge to plan the next fun thing. Come back to now.",
        "Have one conversation without changing the subject.",
        "Write down one thing that is hard right now, and leave it there without fixing it.",
        "Joy deepens when you stop chasing it."
      ],
      affirmations: ["This moment is enough.", "I can feel it all and be okay.", "Depth brings its own joy.", "I am fully here."]
    },
    8: {
      focus: "Letting strength include softness",
      tips: [
        "Let someone else lead one thing today.",
        "Notice the feeling under your anger. Name it, even just to yourself.",
        "Share something tender with a person you trust.",
        "Pause before pushing. Ask: does this need force?",
        "Rest without earning it.",
        "Ask a question you don't already know the answer to.",
        "Real power can afford to be gentle."
      ],
      affirmations: ["I am strong enough to be soft.", "I can let others in.", "I don't have to carry it all.", "Gentleness is a form of power."]
    },
    9: {
      focus: "Showing up for your own life",
      tips: [
        "When asked what you want, pause and give a real answer.",
        "Do the most important thing first today, before the easy ones.",
        "Notice one place you go numb or zone out. Gently come back.",
        "Say a small no today.",
        "Name one opinion you hold and say it out loud.",
        "Move your body to wake up your energy.",
        "Your presence matters. The room changes when you are fully in it."
      ],
      affirmations: ["My voice matters.", "I can stay present and stay at peace.", "I am allowed to take up space.", "Showing up is how I find peace."]
    }
  },

  // Astrology signs: element, quality, keywords, and short readings for Sun, Moon and Rising.
  signs: {
    Aries: { element: "Fire", mode: "Cardinal", key: "courage, initiative, fresh starts",
      sun: "You are here to begin things. Your spirit lights up when you lead, act and blaze a new trail.",
      moon: "You feel things fast and honestly. Movement and action help you process emotion.",
      rising: "You meet the world directly, with energy that reads as bold and alive." },
    Taurus: { element: "Earth", mode: "Fixed", key: "steadiness, senses, worth",
      sun: "You are here to build what lasts. You thrive through patience, beauty and loyalty.",
      moon: "You find comfort in the body, in nature and in routine. Security soothes you.",
      rising: "You come across as calm and grounded, someone others feel steady around." },
    Gemini: { element: "Air", mode: "Mutable", key: "curiosity, words, connection",
      sun: "You are here to learn and connect. Ideas and conversation feed your spirit.",
      moon: "You process feelings by talking and thinking them through. Variety keeps you light.",
      rising: "You meet the world with curiosity and quick wit. People find you easy to talk to." },
    Cancer: { element: "Water", mode: "Cardinal", key: "care, home, belonging",
      sun: "You are here to nurture. You shine when you create safety and belonging for others.",
      moon: "You feel deeply and remember everything. Home and close bonds restore you.",
      rising: "You come across as warm and protective, with a gentle, intuitive presence." },
    Leo: { element: "Fire", mode: "Fixed", key: "heart, creativity, expression",
      sun: "You are here to shine and create. Generosity and self-expression are your gifts.",
      moon: "You need to feel seen and appreciated. Play and warmth fill your cup.",
      rising: "You meet the world with warmth and presence. People notice when you walk in." },
    Virgo: { element: "Earth", mode: "Mutable", key: "devotion, craft, healing",
      sun: "You are here to serve and refine. You find meaning in useful, careful work.",
      moon: "You feel calmer when life is in order. Small acts of care settle your heart.",
      rising: "You come across as thoughtful, capable and attentive to detail." },
    Libra: { element: "Air", mode: "Cardinal", key: "harmony, beauty, partnership",
      sun: "You are here to create balance and beauty. Relationship is your great teacher.",
      moon: "You feel best in peaceful, lovely surroundings. Conflict unsettles you deeply.",
      rising: "You meet the world with grace and charm, and a gift for putting others at ease." },
    Scorpio: { element: "Water", mode: "Fixed", key: "depth, transformation, truth",
      sun: "You are here to go deep. You are drawn to truth, intimacy and rebirth.",
      moon: "Your feelings run intense and private. Trust is everything to you.",
      rising: "You come across as magnetic and perceptive, with a quiet intensity." },
    Sagittarius: { element: "Fire", mode: "Mutable", key: "freedom, meaning, adventure",
      sun: "You are here to explore and seek meaning. Travel, learning and faith call to you.",
      moon: "You need space and freedom. Optimism and adventure lift your mood.",
      rising: "You meet the world with openness and enthusiasm, ready for what is next." },
    Capricorn: { element: "Earth", mode: "Cardinal", key: "mastery, structure, legacy",
      sun: "You are here to build and master. You thrive with purpose, discipline and time.",
      moon: "You hold your feelings with reserve. Achievement and respect help you feel secure.",
      rising: "You come across as composed and capable, someone who can be counted on." },
    Aquarius: { element: "Air", mode: "Fixed", key: "vision, freedom, community",
      sun: "You are here to innovate and awaken. You see the future and serve the collective.",
      moon: "You process feelings with some distance. Friendship and freedom matter deeply.",
      rising: "You meet the world as an original, curious and a little unconventional." },
    Pisces: { element: "Water", mode: "Mutable", key: "intuition, compassion, dreams",
      sun: "You are here to feel, imagine and heal. Compassion and spirit guide you.",
      moon: "You absorb the moods around you. Solitude, art and water restore you.",
      rising: "You come across as gentle, dreamy and deeply empathic." }
  },

  // Today's Moon: the collective emotional weather as the Moon moves through each sign.
  moonThemes: {
    Aries: "Energy runs hot today. Start the thing you have been putting off, and move your body.",
    Taurus: "A day to slow down and enjoy your senses. Good food, nature and steady progress.",
    Gemini: "Minds are busy and conversations flow. Write, talk and stay curious.",
    Cancer: "Feelings sit close to the surface. Tend to home, family and your own heart.",
    Leo: "A day to be seen. Create, celebrate and lead with warmth.",
    Virgo: "Good energy for order and care. Tidy one corner of your life.",
    Libra: "Relationships take focus. Seek balance, beauty and fair exchange.",
    Scorpio: "Emotions run deep. Be honest with yourself about what you really feel.",
    Sagittarius: "Spirits lift and horizons widen. Learn something, or get outside.",
    Capricorn: "A grounded day for serious work. Take one real step toward a long-term goal.",
    Aquarius: "Fresh ideas and new perspectives. Connect with your people and your vision.",
    Pisces: "Intuition is strong and boundaries are soft. Rest, dream and protect your energy."
  },

  phases: {
    "New Moon": "Plant a seed. Set one clear intention.",
    "Waxing Crescent": "Take a first small step toward what you intended.",
    "First Quarter": "Push through resistance. Make a decision.",
    "Waxing Gibbous": "Refine and adjust. Keep going.",
    "Full Moon": "Notice what has come to light. Celebrate and release.",
    "Waning Gibbous": "Share what you have learned. Practice gratitude.",
    "Last Quarter": "Let go of what is no longer working.",
    "Waning Crescent": "Rest and reflect before the next cycle."
  },

  // Element pairings used in the combined reflection.
  elements: {
    Fire: "spark and courage",
    Earth: "patience and grounding",
    Air: "clarity and connection",
    Water: "feeling and intuition"
  },

  // Tarot: the Major Arcana (22). Original Jornada wording.
  tarot: [
    { n: "0", name: "The Fool", key: "beginnings, trust, a leap", meaning: "A new chapter opens. You don't need the whole map to take the first step.", prompt: "Where in my life am I being invited to begin again?" },
    { n: "I", name: "The Magician", key: "will, skill, focus", meaning: "You have what you need. Gather your tools and point them at one clear aim.", prompt: "What could I create if I trusted the resources I already have?" },
    { n: "II", name: "The High Priestess", key: "intuition, mystery, inner knowing", meaning: "The answer is quieter than your thinking mind. Listen beneath the noise.", prompt: "What do I already know that I haven't let myself admit?" },
    { n: "III", name: "The Empress", key: "abundance, nurture, the senses", meaning: "Tend what is growing. Let beauty, rest and the body lead today.", prompt: "How can I nourish myself the way I nourish others?" },
    { n: "IV", name: "The Emperor", key: "structure, authority, boundaries", meaning: "Order creates freedom. A clear boundary or plan will steady you.", prompt: "Where do I need stronger structure or a firmer boundary?" },
    { n: "V", name: "The Hierophant", key: "tradition, teaching, belonging", meaning: "Wisdom passed down has something for you. Learn from a teacher or a practice.", prompt: "Which traditions support me, and which have I outgrown?" },
    { n: "VI", name: "The Lovers", key: "choice, union, alignment", meaning: "A choice of the heart. Choose what aligns with your values, not just your wants.", prompt: "What choice would honor who I am becoming?" },
    { n: "VII", name: "The Chariot", key: "drive, direction, willpower", meaning: "Move forward with focus. Hold opposing forces steady and keep going.", prompt: "What am I ready to move toward with my full will?" },
    { n: "VIII", name: "Strength", key: "courage, gentleness, self-mastery", meaning: "True strength is soft. Meet what is wild in you with patience, not force.", prompt: "Where can gentleness be braver than control?" },
    { n: "IX", name: "The Hermit", key: "solitude, reflection, inner light", meaning: "Step back to see clearly. Time alone will show you the next step.", prompt: "What would I hear if I gave myself an hour of silence?" },
    { n: "X", name: "Wheel of Fortune", key: "cycles, change, timing", meaning: "The wheel is turning. Trust the season you are in and stay open to change.", prompt: "What cycle in my life is ending or beginning?" },
    { n: "XI", name: "Justice", key: "truth, fairness, consequence", meaning: "Clarity and honesty matter now. Weigh things fairly, including yourself.", prompt: "Where do I need to tell the truth, or set something right?" },
    { n: "XII", name: "The Hanged One", key: "surrender, pause, new perspective", meaning: "Stop pushing. Seeing from a new angle will move things more than effort.", prompt: "What happens if I let go instead of trying harder?" },
    { n: "XIII", name: "Death", key: "endings, release, transformation", meaning: "Something is ending so something truer can live. Let it go with grace.", prompt: "What part of me is ready to die so I can become whole?" },
    { n: "XIV", name: "Temperance", key: "balance, healing, integration", meaning: "Blend and soften. Moderation and patience bring healing.", prompt: "Where can I find the middle path?" },
    { n: "XV", name: "The Devil", key: "attachment, shadow, liberation", meaning: "Notice what has a hold on you. The chains are looser than they seem.", prompt: "What pattern keeps me stuck, and what does it give me?" },
    { n: "XVI", name: "The Tower", key: "upheaval, revelation, breakthrough", meaning: "What was built on false ground falls away. It clears space for truth.", prompt: "What structure in my life is asking to be rebuilt?" },
    { n: "XVII", name: "The Star", key: "hope, renewal, guidance", meaning: "After the storm, hope returns. You are being guided. Keep faith.", prompt: "What gives me hope right now?" },
    { n: "XVIII", name: "The Moon", key: "dreams, uncertainty, the unconscious", meaning: "Not everything is clear yet. Pay attention to dreams, fears and feelings.", prompt: "What is my unconscious trying to show me?" },
    { n: "XIX", name: "The Sun", key: "joy, vitality, clarity", meaning: "Warmth and clarity shine on you. Celebrate and let yourself be seen.", prompt: "What brings me pure, uncomplicated joy?" },
    { n: "XX", name: "Judgement", key: "awakening, calling, reckoning", meaning: "A call to rise. Review your path honestly and answer what is calling you.", prompt: "What is my life asking of me now?" },
    { n: "XXI", name: "The World", key: "completion, wholeness, arrival", meaning: "A cycle completes. Honor how far you have come before the next journey.", prompt: "What have I completed, and how can I celebrate it?" }
  ],

  // Daily journal prompts when no card is drawn.
  journalPrompts: [
    "What am I grateful for today, and why?",
    "Where did I feel most like myself this week?",
    "What am I avoiding, and what would happen if I faced it?",
    "What does my body need that I have been ignoring?",
    "Who helped me recently, and how can I thank them?",
    "What story am I telling myself that might not be true?",
    "If I trusted myself completely, what would I do next?"
  ],

  // Compatibility by element pairing (order-free key, alphabetical).
  elementPairs: {
    "Fire-Fire": "Two fires make a big flame. Lots of passion and momentum; take turns leading.",
    "Earth-Earth": "Steady and loyal. You build well together; make room for spontaneity.",
    "Air-Air": "Endless conversation and shared ideas. Remember to come back to feelings.",
    "Water-Water": "Deep emotional understanding. Protect each other's sensitivity and keep your own shores.",
    "Air-Fire": "Air feeds fire. Inspiring, playful and full of ideas in motion.",
    "Earth-Water": "Water nourishes earth. Tender, grounded and good at building a home.",
    "Earth-Fire": "Vision meets follow-through. Respect each other's pace.",
    "Fire-Water": "Steam. Strong chemistry and strong feelings; patience helps.",
    "Air-Earth": "Ideas meet practicality. Each offers what the other lacks.",
    "Air-Water": "Head meets heart. Learn each other's language for feelings."
  },

  // Enneagram pairing by center.
  centerPairs: {
    "Gut-Gut": "Two instinctive types. Directness comes easily; practice slowing down together.",
    "Heart-Heart": "Two heart types. Warm and attuned; be careful not to perform for each other.",
    "Head-Head": "Two head types. Great thinking partners; help each other get into the body.",
    "Gut-Heart": "Instinct meets feeling. One brings grounding, the other brings warmth.",
    "Gut-Head": "Action meets analysis. One moves, one plans; trust both.",
    "Head-Heart": "Thinking meets feeling. A rich balance when you honor each other's way."
  },

  // "Ask Jornada": guided answers by life area.
  askAreas: {
    love: { label: "Love and relationships", words: ["love","partner","relationship","dating","marriage","husband","wife","boyfriend","girlfriend","crush","heart","romance","intimacy","divorce","breakup","family","friend"] },
    work: { label: "Work and money", words: ["work","job","career","boss","business","money","company","promotion","salary","team","client","fund","startup","quit","hire","colleague","raise"] },
    stress: { label: "Stress and emotions", words: ["stress","anxious","anxiety","overwhelm","tired","sad","angry","afraid","fear","worry","burnout","exhausted","lonely","grief","upset","depressed","calm"] },
    purpose: { label: "Purpose and path", words: ["purpose","meaning","calling","path","soul","destiny","passion","direction","life","spiritual","become"] },
    decision: { label: "A decision", words: ["should","decide","decision","choose","choice","option","whether","move","commit","take"] }
  },

  typeLens: {
    love: {
      1: "You love by improving and doing things right. Let your partner see you off duty, imperfect and playful.",
      2: "You love by giving. The real intimacy comes when you let yourself receive and say what you need.",
      3: "You may show love through effort and success. Your people want you, not your highlights reel.",
      4: "You long for deep, true connection. Notice when longing for what is missing hides what is already here.",
      5: "You love through loyalty and quiet presence. Share your inner world before you feel fully ready.",
      6: "You are a devoted partner who scans for what could go wrong. Trust is built by small risks, not guarantees.",
      7: "You bring joy and adventure. Love deepens when you stay through the boring and the hard parts too.",
      8: "You protect fiercely. The bravest move for you is letting someone see you soft.",
      9: "You create harmony and ease. Your partner needs your real preferences, even when they cause a ripple."
    },
    work: {
      1: "You bring integrity and high standards. Watch for doing everyone's work because no one does it right.",
      2: "You lift the people around you. Make sure your own goals get the same care you give others'.",
      3: "You are built to achieve. Ask whether this goal is yours or just impressive.",
      4: "You need work with meaning and beauty. Your originality is an asset; consistency makes it land.",
      5: "You bring depth and expertise. Share your knowledge sooner; the world needs your thinking.",
      6: "You are reliable and see risks others miss. Back your own judgment instead of waiting for permission.",
      7: "You generate ideas and energy. Pick the one that matters most and finish it before the next shiny thing.",
      8: "You lead and make things happen. Let others carry real responsibility so your strength builds strength.",
      9: "You bring calm and see every side. Name your priority and give it your energy first."
    },
    stress: {
      1: "Under stress you tighten and criticize, yourself most of all. Loosen one standard today on purpose.",
      2: "Under stress you over-give and then feel unseen. Pause and ask what you need before you help.",
      3: "Under stress you push harder and feel less. Stop, breathe, and let yourself feel what is underneath.",
      4: "Under stress you sink into the feeling. Move your body and do one small, concrete thing.",
      5: "Under stress you withdraw to conserve energy. Reach out to one safe person instead of retreating.",
      6: "Under stress your mind races through worst cases. Ground in your body and ask what is actually true now.",
      7: "Under stress you get busy and distracted. Sit with the uncomfortable feeling for five minutes.",
      8: "Under stress you get louder and more controlling. Notice the hurt or fear beneath the force.",
      9: "Under stress you go numb and put things off. Take one small action to wake up your energy."
    },
    purpose: {
      1: "Your purpose grows from your sense of what is right. It asks you to serve with joy, not obligation.",
      2: "Your purpose lives in genuine care. It ripens when you include yourself in the circle of love.",
      3: "Your purpose is to show what is possible. It becomes real when it reflects who you are, not what sells.",
      4: "Your purpose is to bring depth and beauty to the world. Your wounds are part of your gift.",
      5: "Your purpose is to understand and share wisdom. Let your knowledge become lived experience.",
      6: "Your purpose is to build trust and belonging. It begins with trusting yourself.",
      7: "Your purpose is to bring joy and possibility. It deepens when you commit to one path.",
      8: "Your purpose is to protect and empower. It is fulfilled when your power serves the vulnerable.",
      9: "Your purpose is to bring wholeness and peace. It starts with showing up fully for your own life."
    },
    decision: {
      1: "Check whether you are choosing what is right or just what is safe from criticism.",
      2: "Ask what you want, separate from what would please or help others.",
      3: "Ask which option you would choose if no one would ever know.",
      4: "Notice if you are drawn to the option that feels special. Ask which is truly nourishing.",
      5: "You may want more information. You probably have enough to choose.",
      6: "Your doubt is not a no. Ask what your gut says before your mind starts its list.",
      7: "Ask which option you would choose if you could not keep the other open.",
      8: "Pause before you push. Ask what you would choose if you did not need to be in control.",
      9: "Your preference matters. Notice which option your body leans toward."
    }
  },

  // How each element meets each area.
  elementLens: {
    love: { Fire: "You need passion, play and freedom in love.", Earth: "You need loyalty, touch and steady presence.", Air: "You need conversation, friendship and space.", Water: "You need emotional depth, safety and tenderness." },
    work: { Fire: "You do your best work leading, starting and inspiring.", Earth: "You do your best work building, refining and seeing things through.", Air: "You do your best work connecting, communicating and designing ideas.", Water: "You do your best work through empathy, intuition and care." },
    stress: { Fire: "Move it out: walk, dance, sweat.", Earth: "Get grounded: nature, food, routine, sleep.", Air: "Talk it through or write it down to clear your mind.", Water: "Let yourself feel and rest: water, music, solitude." },
    purpose: { Fire: "You are here to spark and lead.", Earth: "You are here to build what lasts.", Air: "You are here to connect and awaken minds.", Water: "You are here to heal and feel deeply." },
    decision: { Fire: "Trust your first instinct, then check it isn't impatience.", Earth: "Choose what you can sustain over time.", Air: "Talk it through with someone you trust, then decide.", Water: "Notice how each option feels in your body." }
  },

  // Mood check-in scale.
  moods: [
    { id: 1, label: "Heavy", note: "Be gentle with yourself today." },
    { id: 2, label: "Low", note: "Small steps count." },
    { id: 3, label: "Steady", note: "Steady is a good place to build from." },
    { id: 4, label: "Bright", note: "Let that brightness reach someone else." },
    { id: 5, label: "Radiant", note: "Notice what helped you feel this way." }
  ],

  // Quotes shown after a check-in.
  quotes: [
    "The privilege of a lifetime is to become who you truly are. (C.G. Jung)",
    "What you seek is seeking you. (Rumi)",
    "Be patient toward all that is unsolved in your heart. (Rainer Maria Rilke)",
    "The wound is the place where the light enters you. (Rumi)",
    "Until you make the unconscious conscious, it will direct your life and you will call it fate. (C.G. Jung)",
    "Nature does not hurry, yet everything is accomplished. (Lao Tzu)",
    "The cave you fear to enter holds the treasure you seek. (Joseph Campbell)"
  ]
};
