import type { AnatomyStructure } from "../types.ts";

/**
 * Digestive & Urinary Systems — Full GI Tract, Hepatobiliary/Pancreatic/Splenic
 * Accessory Organs, Adrenals, Ureters, Bladder, and Urethra (26 standard adult structures).
 *
 * Coordinate convention (Adult 1.75 m human standing upright, facing +Z):
 *   - Y: 0.00 (soles) to 1.75 (crown)
 *   - X: anatomical RIGHT = -X (viewer's left), anatomical LEFT = +X (viewer's right)
 *   - Z: anterior = +Z, posterior = -Z
 *
 * Avoids all existing IDs in `organs.ts` (`organ-liver`, `organ-stomach`,
 * `organ-kidney-left`, `organ-kidney-right`) and links cleanly to them.
 * Pure TypeScript data module — zero DOM, window, or Three.js imports.
 */
export const DIGESTIVE_URINARY_STRUCTURES: AnatomyStructure[] = [
  {
    id: "dig-oral-cavity",
    name: "Oral Cavity & Tongue",
    latinName: "Cavitas oris et lingua",
    system: "organ",
    subsystem: "Upper Digestive Tract",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#fb923c",
    radiusMm: 13.0,
    points: [
      [0.0, 1.564, 0.072],
      [0.0, 1.566, 0.056],
      [0.0, 1.565, 0.038],
      [0.0, 1.558, 0.022],
      [0.0, 1.548, 0.010],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Mechanical chewing & amylase digestion; swallow bolus launch in ~1 s",
    whatItDoes:
      "Starts digestion both physically and chemically: teeth shear and grind food into tiny particles while the muscular tongue mixes bites with saliva, detects sweet, salty, sour, bitter, and umami tastes, and shapes a smooth moist bolus launched safely into the throat.",
    pathwaySummary:
      "Spans horizontally from the lips and dental arches beneath the hard and soft palates back to the oropharyngeal isthmus where the tongue base meets the oropharynx.",
    connectedTo: [
      "dig-salivary-parotid-left",
      "dig-salivary-parotid-right",
      "resp-pharynx",
      "lymph-tonsils-waldeyer",
      "cns-cn5-trigeminal",
      "cns-cn7-facial",
    ],
    clinicalRelevance:
      "Oral mucosal tissues heal faster than almost any skin on the body thanks to dense blood flow and salivary growth factors, yet dental infections or tongue swelling can quickly impair chewing, speech, or airway clearance.",
    clinicalImpact:
      "Jaw trauma, tongue swelling, or cranial nerve weakness disrupts chewing, speech articulation, and swallow safety—increasing choking risk and preventing normal food intake.",
    funFact:
      "Your tongue is not one single muscle—it is an interlocking hydrostat of eight paired muscles working together with no internal bones, much like an elephant's trunk.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "23.3 The Mouth, Pharynx, and Esophagus",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-3-the-mouth-pharynx-and-esophagus",
        note: "Covers teeth, tongue musculature, taste, and bolus formation.",
      },
      {
        title: "Digestive System",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/digestivesystem.html",
        note: "Plain-English overview of digestion starting in the mouth.",
      },
    ],
  },
  {
    id: "dig-salivary-parotid-left",
    name: "Left Parotid & Submandibular Salivary Glands",
    latinName: "Glandula parotidea et submandibularis sinistra",
    system: "organ",
    subsystem: "Salivary Accessory Glands",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#fdba74",
    radiusMm: 8.5,
    points: [
      [0.064, 1.582, 0.008],
      [0.066, 1.564, 0.018],
      [0.058, 1.546, 0.028],
      [0.044, 1.552, 0.042],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "~0.5–1.5 L total daily saliva output across all major pairs",
    whatItDoes:
      "Produces watery, enzyme-rich saliva packed with salivary amylase (which starts breaking down starches on the very first chew), lubricating mucins, tooth-protecting buffers, and germ-fighting antibodies.",
    pathwaySummary:
      "The left parotid gland sits directly in front of and below the left ear wrapping the jaw ramus (sending Stensen's duct forward across the cheek muscle into the upper mouth), paired below the jawline with the submandibular gland.",
    connectedTo: [
      "dig-oral-cavity",
      "cns-cn7-facial",
      "lymph-cervical-left",
    ],
    clinicalRelevance:
      "The facial nerve (CN VII) tunnels straight through the substance of the parotid gland on its way to facial expression muscles, so parotid surgery requires delicate nerve preservation. Tiny calcium stones (sialolithiasis) can plug salivary ducts and trigger sharp cheek swelling during meals.",
    clinicalImpact:
      "Duct stones, infection, or gland radiation damage reduces saliva flow, causing painful mealtime swelling, dry mouth, rapid tooth decay, and difficulty swallowing dry foods.",
    funFact:
      "Simply smelling freshly baked bread or slicing a sour lemon triggers an autonomic reflex that boosts saliva flow from these glands up to tenfold before a single bite enters your mouth.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "23.3 The Mouth, Pharynx, and Esophagus",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-3-the-mouth-pharynx-and-esophagus",
        note: "Details parotid, submandibular, and sublingual salivary glands.",
      },
      {
        title: "Salivary Gland Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/salivaryglanddisorders.html",
        note: "Clinical guide to salivary duct stones, swelling, and dry mouth.",
      },
    ],
  },
  {
    id: "dig-salivary-parotid-right",
    name: "Right Parotid & Submandibular Salivary Glands",
    latinName: "Glandula parotidea et submandibularis dextra",
    system: "organ",
    subsystem: "Salivary Accessory Glands",
    region: "head_neck",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#fdba74",
    radiusMm: 8.5,
    points: [
      [-0.064, 1.582, 0.008],
      [-0.066, 1.564, 0.018],
      [-0.058, 1.546, 0.028],
      [-0.044, 1.552, 0.042],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "~0.5–1.5 L total daily saliva output across all major pairs",
    whatItDoes:
      "Works symmetrically with the left salivary glands to bathe the right oral cavity in watery serous and mucous secretions—dissolving flavor molecules so taste buds can read them, moistening food for effortless swallowing, and washing away oral bacteria.",
    pathwaySummary:
      "Nestled over the right posterior jaw below the ear (parotid) and tucked inside the lower right mandibular angle (submandibular), emptying through slender ducts beside the right upper second molar and beneath the tongue.",
    connectedTo: [
      "dig-oral-cavity",
      "cns-cn7-facial",
      "lymph-cervical-right",
    ],
    clinicalRelevance:
      "Viral infections like mumps classically inflame both parotid glands into tender cheek swelling, while chronic dehydration can thicken secretions and allow bacterial parotitis.",
    clinicalImpact:
      "Obstruction or inflammation produces throbbing jaw pain when eating, visibly swollen cheeks, dry mouth, and impaired early starch digestion.",
    funFact:
      "Over an average human lifetime, your paired salivary glands manufacture enough saliva to fill two full-sized backyard swimming pools.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "23.3 The Mouth, Pharynx, and Esophagus",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-3-the-mouth-pharynx-and-esophagus",
        note: "Covers serous vs. mucous salivary secretion and autonomic regulation.",
      },
      {
        title: "Salivary Gland Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/salivaryglanddisorders.html",
        note: "Overview of parotitis, sialolithiasis, and duct anatomy.",
      },
    ],
  },
  {
    id: "dig-esophagus",
    name: "Esophagus",
    latinName: "Oesophagus",
    system: "organ",
    subsystem: "Upper Digestive Tract",
    region: "thorax",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#f97316",
    radiusMm: 8.0,
    points: [
      [0.0, 1.515, -0.012],
      [0.0, 1.462, -0.016],
      [-0.002, 1.402, -0.018],
      [0.0, 1.340, -0.020],
      [0.004, 1.275, -0.016],
      [0.012, 1.212, -0.008],
      [0.024, 1.168, 0.010],
      [0.034, 1.148, 0.024],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peristaltic wave ~2–4 cm/s (food reaches stomach in ~6–9 seconds)",
    whatItDoes:
      "Propels swallowed food and liquids down a 25 cm collapsible muscular tube from the throat straight into the stomach using coordinated ring-like peristaltic waves—guarded at both ends by muscular sphincters that keep air out and corrosive stomach acid from splashing upward.",
    pathwaySummary:
      "Begins at C6 directly behind the larynx and trachea, descends down the posterior mediastinum just anterior to the thoracic spine and behind the left atrium of the heart, passes through the diaphragm's esophageal hiatus at T10, and curves slightly leftward into the gastric cardia.",
    connectedTo: [
      "resp-pharynx",
      "resp-trachea",
      "resp-diaphragm",
      "dig-stomach-cardia-fundus",
      "organ-stomach",
      "cns-cn10-vagus",
      "art-aorta-thoracic",
    ],
    clinicalRelevance:
      "Weakness of the lower esophageal sphincter lets stomach acid wash upward into the delicate lining, causing heartburn (GERD) and chronic inflammation. Because lower esophageal veins connect to the portal system, liver cirrhosis can puff them into fragile bleeding esophageal varices.",
    clinicalImpact:
      "Motility failure, stricture scarring, or a tear (perforation) causes painful difficulty swallowing (dysphagia), acid chest burning, or severe mediastinal infection if swallowed contents leak into the chest.",
    funFact:
      "Esophageal peristalsis is so strong and directional that it pushes food cleanly into your stomach even if you were floating weightless in space—or swallowing a sip of water upside down.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "The Oesophagus",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/thorax/organs/oesophagus/",
        note: "Covers posterior mediastinal course, sphincters, and T10 diaphragmatic hiatus.",
      },
      {
        title: "Esophagus Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/esophagusdisorders.html",
        note: "Plain-language reference on reflux, dysphagia, and esophageal motility.",
      },
    ],
  },
  {
    id: "dig-stomach-cardia-fundus",
    name: "Stomach Cardia & Fundus Dome",
    latinName: "Cardia et fundus gastricus",
    system: "organ",
    subsystem: "Gastric Regions",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#ea580c",
    radiusMm: 16.0,
    points: [
      [0.034, 1.148, 0.024],
      [0.056, 1.154, 0.028],
      [0.076, 1.148, 0.036],
      [0.078, 1.124, 0.044],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Receptive relaxation expands pouch smoothly as meals arrive",
    whatItDoes:
      "Forms the upper entry vestibule (cardia) and domed storage ceiling (fundus) of the stomach. As soon as you swallow, vagal reflexes relax the fundus like a soft balloon so the stomach welcomes a full meal without spiking internal pressure while parietal cells begin bathing food in hydrochloric acid and intrinsic factor for vitamin B12 absorption.",
    pathwaySummary:
      "Arches upward beneath the left dome of the diaphragm and behind the lower left ribs, directly medial to the spleen and continuous below with the main body of the stomach.",
    connectedTo: [
      "dig-esophagus",
      "organ-stomach",
      "dig-stomach-pylorus",
      "dig-spleen",
      "resp-diaphragm",
      "art-celiac-trunk",
      "cns-cn10-vagus",
    ],
    clinicalRelevance:
      "Swallowed air naturally floats into this dome, creating the familiar dark 'gastric air bubble' doctors see underneath the left diaphragm on an upright chest X-ray. A hiatal hernia occurs when the cardia and part of the fundus slide upward through the diaphragm.",
    clinicalImpact:
      "Irritation or upward sliding causes chronic acid reflux, early fullness, bloating, or loss of intrinsic factor production—which over time leads to vitamin B12 deficiency anemia.",
    funFact:
      "Cells in your stomach fundus also release ghrelin—the 'hunger hormone' that signals your brain's hypothalamus when the stomach sits empty.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "23.4 The Stomach",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-4-the-stomach",
        note: "Details gastric cardia, fundus, body, rugae, and gastric gland cells.",
      },
      {
        title: "The Stomach",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/gi-tract/stomach/",
        note: "Covers anatomical relations to the diaphragm, spleen, and esophagus.",
      },
    ],
  },
  {
    id: "dig-stomach-pylorus",
    name: "Stomach Antrum & Pyloric Sphincter",
    latinName: "Antrum pyloricum et sphincter pylori",
    system: "organ",
    subsystem: "Gastric Regions",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#ea580c",
    radiusMm: 13.5,
    points: [
      [0.068, 1.104, 0.046],
      [0.048, 1.088, 0.042],
      [0.020, 1.086, 0.034],
      [-0.002, 1.092, 0.026],
      [-0.016, 1.096, 0.020],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Meters ~3 mL jets of liquefied chyme into the duodenum per contraction",
    whatItDoes:
      "Acts as the stomach's muscular grinder and precision exit valve. Strong churning waves smash softened food particles backward against the thickened pyloric sphincter ring until they are smaller than 2 millimeters, then release tiny measured squirts of acidic chyme into the duodenum so intestinal enzymes are never overwhelmed.",
    pathwaySummary:
      "Curves rightward and slightly upward from the lower stomach body across the L1 midline beneath the liver's quadrate region to join the superior bulb of the duodenum.",
    connectedTo: [
      "organ-stomach",
      "dig-stomach-cardia-fundus",
      "dig-duodenum",
      "art-celiac-trunk",
      "ans-celiac-enteric-plexus",
    ],
    clinicalRelevance:
      "Chronic inflammation or deep peptic ulcers right beside the pyloric ring can cause scarring and swelling that narrows the exit (gastric outlet obstruction), leading to severe nausea and vomiting of undigested meals.",
    clinicalImpact:
      "Spasm, scarring, or delayed opening traps meals inside the stomach (causing bloating, nausea, and malnutrition), whereas surgical loss of valve metering dumps food too rapidly into the small intestine.",
    funFact:
      "The pyloric sphincter is so picky about particle size that a steak dinner can spend 3 to 4 hours tumbling back and forth in the antrum while clear water slips straight through in minutes.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "23.4 The Stomach",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-4-the-stomach",
        note: "Explains gastric emptying, antral propulsion, and pyloric sphincter regulation.",
      },
      {
        title: "Stomach Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/stomachdisorders.html",
        note: "Overview of ulcers, gastroparesis, and outlet narrowing.",
      },
    ],
  },
  {
    id: "dig-liver-right-lobe",
    name: "Liver Right Lobe",
    latinName: "Lobus hepatis dexter",
    system: "organ",
    subsystem: "Hepatobiliary System",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#b45309",
    radiusMm: 18.0,
    points: [
      [-0.124, 1.150, 0.018],
      [-0.106, 1.148, 0.044],
      [-0.080, 1.138, 0.056],
      [-0.054, 1.124, 0.046],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Processes ~65% of hepatic blood flow across hexagonal liver lobules",
    whatItDoes:
      "Makes up roughly two-thirds of total liver mass—serving as the body's main metabolic powerhouse that buffers blood glucose, synthesizes albumin and clotting factors, breaks down alcohol and medicines, recycles iron, and secretes golden-green bile.",
    pathwaySummary:
      "Fills the right upper quadrant directly beneath the right hemidiaphragm and protected by ribs 7–11, sitting directly above the right kidney, gallbladder fossa, and hepatic flexure of the colon.",
    connectedTo: [
      "organ-liver",
      "dig-liver-left-lobe",
      "dig-gallbladder-bile-duct",
      "vein-hepatic-portal",
      "vein-hepatic",
      "art-celiac-trunk",
      "organ-kidney-right",
      "resp-diaphragm",
    ],
    clinicalRelevance:
      "Because it occupies a large exposed zone just behind the lower right ribs, high-impact blunt trauma or rib fractures on the right side can lacerate the liver capsule and cause serious internal bleeding.",
    clinicalImpact:
      "Extensive cell injury or scarring impairs blood clotting, causes yellow jaundice from rising bilirubin, lets toxins accumulate in the brain, and risks heavy internal bleeding after trauma.",
    funFact:
      "Surgeons map the liver into eight completely self-contained Couinaud vascular segments—so they can safely split one donor liver into two working grafts for two separate recipients.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "23.6 Accessory Organs in Digestion: The Liver, Pancreas, and Gallbladder",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-6-accessory-organs-in-digestion-the-liver-pancreas-and-gallbladder",
        note: "Covers liver lobes, lobules, bile synthesis, and portal triad flow.",
      },
      {
        title: "The Liver",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/viscera/liver/",
        note: "Details right vs. left anatomical lobes and visceral surface impressions.",
      },
    ],
  },
  {
    id: "dig-liver-left-lobe",
    name: "Liver Left Lobe & Falciform Landmark",
    latinName: "Lobus hepatis sinister et ligamentum falciforme",
    system: "organ",
    subsystem: "Hepatobiliary System",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#c2410c",
    radiusMm: 14.0,
    points: [
      [-0.044, 1.148, 0.056],
      [-0.020, 1.144, 0.062],
      [0.006, 1.138, 0.056],
      [0.028, 1.132, 0.044],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Processes ~35% of hepatic blood flow; falciform sheet anchors anterior liver",
    whatItDoes:
      "Performs the same vital detoxifying, protein-building, and bile-producing chemistry as the right lobe while tapering neatly across the upper midline; its sickle-shaped falciform ligament anchors the front liver face to the abdominal wall and diaphragm.",
    pathwaySummary:
      "Extends leftward from the falciform ligament seam across the epigastric midline directly in front of the upper stomach and below the heart's central diaphragmatic floor.",
    connectedTo: [
      "organ-liver",
      "dig-liver-right-lobe",
      "dig-stomach-cardia-fundus",
      "vein-hepatic",
      "vein-hepatic-portal",
      "art-celiac-trunk",
    ],
    clinicalRelevance:
      "The lower edge of the falciform ligament carries the round ligament (ligamentum teres)—the closed remnant of the fetal umbilical vein—which can reopen under severe portal hypertension to shunt blood toward abdominal wall veins.",
    clinicalImpact:
      "Enlargement of the left lobe from fatty buildup, congestion, or inflammation produces noticeable tenderness right below the breastbone and can press against the adjacent stomach.",
    funFact:
      "Anatomists distinguish the visible falciform dividing line from the true functional left-right vascular border (Cantlie's line), which actually runs slightly farther right through the gallbladder bed.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "The Liver",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/viscera/liver/",
        note: "Explains the falciform ligament, ligamentum teres, and left hepatic lobe.",
      },
      {
        title: "Liver Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/liverdiseases.html",
        note: "Overview of liver metabolic roles and hepatomegaly.",
      },
    ],
  },
  {
    id: "dig-gallbladder-bile-duct",
    name: "Gallbladder & Common Bile Duct",
    latinName: "Vesica biliaris et ductus choledochus",
    system: "organ",
    subsystem: "Hepatobiliary System",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#16a34a",
    radiusMm: 9.0,
    points: [
      [-0.064, 1.092, 0.054],
      [-0.052, 1.104, 0.044],
      [-0.038, 1.106, 0.032],
      [-0.030, 1.094, 0.020],
      [-0.026, 1.076, 0.008],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Stores ~30–50 mL concentrated bile; contracts within minutes of fatty meals",
    whatItDoes:
      "Concentrates liver-made bile up to tenfold between meals inside a small pear-shaped pouch, then squeezes that bile down the cystic and common bile ducts into the duodenum whenever fatty food arrives—emulsifying large oil droplets into tiny micelles so digestive enzymes can absorb fats and fat-soluble vitamins (A, D, E, K).",
    pathwaySummary:
      "Tucked snugly into a shallow groove under the right lobe of the liver; its spiral cystic duct merges with the hepatic duct to form the common bile duct, which descends behind the first duodenum and through the pancreatic head to open at the major duodenal papilla.",
    connectedTo: [
      "organ-liver",
      "dig-liver-right-lobe",
      "dig-duodenum",
      "dig-pancreas",
      "art-celiac-trunk",
    ],
    clinicalRelevance:
      "Hardened cholesterol or pigment gallstones blocking the cystic duct cause sharp upper-right abdominal colic after rich meals and gallbladder inflammation (cholecystitis); a stone stuck lower in the common bile duct backs bile into the blood (jaundice) and can inflame the pancreas.",
    clinicalImpact:
      "Duct obstruction produces severe right-upper-quadrant pain, yellowing of skin and eyes (jaundice), pale stools, and risk of dangerous bile-duct infection; if surgically removed, the liver still drips bile directly into the gut.",
    funFact:
      "The gallbladder doesn't actually manufacture a single drop of bile—your liver makes all ~800 mL per day, while the gallbladder works strictly as an on-demand storage and concentration tank.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "23.6 Accessory Organs in Digestion: The Liver, Pancreas, and Gallbladder",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-6-accessory-organs-in-digestion-the-liver-pancreas-and-gallbladder",
        note: "Covers bile concentration, CCK contraction reflex, and common bile duct.",
      },
      {
        title: "Gallbladder Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/gallbladderdiseases.html",
        note: "Plain-English reference on gallstones, cholecystitis, and biliary blockage.",
      },
    ],
    organShape: {
      kind: "gallbladder",
      center: [-0.056, 1.096, 0.048],
      scale: [0.016, 0.024, 0.016],
    },
  },
  {
    id: "dig-pancreas",
    name: "Pancreas (Head, Body & Tail)",
    latinName: "Pancreas",
    system: "organ",
    subsystem: "Exocrine & Endocrine Digestive Organ",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#d97706",
    radiusMm: 12.0,
    points: [
      [-0.022, 1.074, 0.002],
      [-0.004, 1.082, 0.006],
      [0.022, 1.092, 0.004],
      [0.052, 1.102, -0.002],
      [0.080, 1.110, -0.010],
      [0.098, 1.116, -0.014],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "~1.2–1.5 L/day bicarbonate-rich enzyme juice + continuous insulin/glucagon",
    whatItDoes:
      "Pulls double duty as both an exocrine digestive factory and an endocrine blood-sugar controller. Over 98% of its tissue pours alkaline bicarbonate and protein-, fat-, and starch-splitting enzymes into the duodenum, while scattered microscopic islets of Langerhans release insulin and glucagon straight into the bloodstream to keep blood sugar steady.",
    pathwaySummary:
      "Lies deep across the posterior abdominal wall (retroperitoneal) behind the stomach at L1–L2: its broad head nestles inside the C-curve of the duodenum, its neck bridges the portal vein and SMA, its body crosses the aorta, and its slender tail reaches the hilum of the spleen.",
    connectedTo: [
      "dig-duodenum",
      "dig-gallbladder-bile-duct",
      "dig-spleen",
      "art-celiac-trunk",
      "art-mesenteric-superior",
      "vein-hepatic-portal",
      "ans-celiac-enteric-plexus",
    ],
    clinicalRelevance:
      "When digestive enzymes accidentally activate inside the gland instead of the intestine (acute pancreatitis, commonly triggered by gallstones or heavy alcohol), they trigger intense mid-abdominal pain boring through to the back. Loss of islet beta cells or insulin signaling drives diabetes mellitus.",
    clinicalImpact:
      "Inflammation or tissue destruction causes severe deep abdominal pain, inability to digest dietary fats and proteins, and dangerous blood-sugar swings requiring insulin or enzyme replacement.",
    funFact:
      "To keep from digesting itself from the inside out, the pancreas ships its fiercest protein-cutting enzymes in locked 'safety-off' precursor packages that only unlock once they touch the duodenal wall.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "The Pancreas",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/viscera/pancreas/",
        note: "Covers head, neck, body, tail, main pancreatic duct, and blood supply.",
      },
      {
        title: "Pancreatic Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/pancreaticdiseases.html",
        note: "Plain-language guide to pancreatitis, digestive insufficiency, and islets.",
      },
    ],
    organShape: {
      kind: "pancreas",
      center: [0.032, 1.094, -0.002],
      scale: [0.062, 0.020, 0.018],
    },
  },
  {
    id: "dig-spleen",
    name: "Spleen",
    latinName: "Splen (Lien)",
    system: "organ",
    subsystem: "Blood Filter & Secondary Immune Organ",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#9f1239",
    radiusMm: 16.0,
    points: [
      [0.104, 1.148, -0.014],
      [0.118, 1.126, -0.022],
      [0.114, 1.104, -0.020],
      [0.102, 1.094, -0.014],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "~250–300 mL/min blood filtered (~5% of total cardiac output)",
    whatItDoes:
      "Acts as the bloodstream's quality-control filter and largest secondary immune organ. Its red pulp catches aging, rigid red blood cells after their 120-day lifespan and recycles their iron while storing reserve platelets, while its white pulp monitors blood continuously for encapsulated bacteria and mounts rapid antibody defenses.",
    pathwaySummary:
      "Tucked high in the left upper quadrant beneath the left diaphragm and shielded by ribs 9–11, resting posterior-lateral to the stomach fundus, above the left kidney and splenic flexure, and touching the pancreatic tail at its hilum.",
    connectedTo: [
      "art-celiac-trunk",
      "vein-hepatic-portal",
      "dig-pancreas",
      "dig-stomach-cardia-fundus",
      "organ-kidney-left",
      "lymph-para-aortic",
    ],
    clinicalRelevance:
      "Because it is soft, blood-packed, and hugged by the lower left ribs, the spleen is the most frequently injured abdominal organ in blunt crashes or sports impacts—and a ruptured spleen can bleed rapidly into the belly. People living without a spleen stay healthy but need extra vaccines against encapsulated bacteria.",
    clinicalImpact:
      "Blunt rupture causes rapid internal hemorrhage and shock (often referring sharp pain to the left shoulder tip via diaphragm irritation); losing the spleen weakens defense against certain fast-moving bloodstream infections.",
    funFact:
      "Every single red blood cell in your body has to squeeze through microscopic slits inside the spleen to prove it is still flexible—worn-out, stiff cells get caught and recycled on the spot.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "The Spleen",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/viscera/spleen/",
        note: "Covers left upper quadrant rib 9–11 protection, red/white pulp, and splenic vessels.",
      },
      {
        title: "Spleen Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/spleendiseases.html",
        note: "Plain-English guide to splenomegaly, splenic trauma, and immune protection.",
      },
    ],
    organShape: {
      kind: "spleen",
      center: [0.112, 1.122, -0.018],
      scale: [0.024, 0.036, 0.022],
    },
  },
  {
    id: "dig-duodenum",
    name: "Duodenum (C-Loop)",
    latinName: "Duodenum",
    system: "organ",
    subsystem: "Small Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#f97316",
    radiusMm: 12.5,
    points: [
      [-0.016, 1.096, 0.020],
      [-0.034, 1.088, 0.014],
      [-0.036, 1.066, 0.008],
      [-0.014, 1.052, 0.008],
      [0.012, 1.056, 0.012],
      [0.030, 1.072, 0.020],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Rapid acid neutralization & enzyme mixing across ~25 cm C-loop",
    whatItDoes:
      "Serves as the body's main chemical mixing bowl: receives fiercely acidic chyme from the stomach, neutralizes it immediately with alkaline Brunner's gland mucus and pancreatic bicarbonate, blends in gallbladder bile and pancreatic enzymes, and absorbs iron and key minerals before passing food to the jejunum.",
    pathwaySummary:
      "Forms a 25 cm C-shaped horseshoe mostly pinned behind the peritoneum (retroperitoneal) wrapping snugly around the head of the pancreas—descending beside the right kidney, crossing anterior to the IVC and aorta, and rising to the suspensory ligament of Treitz where the jejunum begins.",
    connectedTo: [
      "dig-stomach-pylorus",
      "dig-gallbladder-bile-duct",
      "dig-pancreas",
      "dig-jejunum",
      "art-celiac-trunk",
      "art-mesenteric-superior",
    ],
    clinicalRelevance:
      "The first inch (duodenal bulb) takes the brunt of incoming stomach acid and is the single most common location for peptic ulcers—which can bleed heavily if they erode backward into the gastroduodenal artery.",
    clinicalImpact:
      "Ulceration or obstruction causes burning upper-belly pain, dark bleeding stools, or persistent bilious vomiting; disrupting bile and pancreatic entry here cripples fat and protein breakdown downstream.",
    funFact:
      "Its name comes from the Latin 'duodeni' (twelve each), because ancient anatomists measured its length as roughly equal to the width of twelve human fingers placed side by side.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "The Duodenum",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/gi-tract/duodenum/",
        note: "Covers all four C-loop parts, major duodenal papilla, and suspensory ligament.",
      },
      {
        title: "23.5 The Small and Large Intestines",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
        note: "Explains duodenal neutralization and enzymatic digestion.",
      },
    ],
  },
  {
    id: "dig-jejunum",
    name: "Jejunum (Upper Small Intestine Coils)",
    latinName: "Jejunum",
    system: "organ",
    subsystem: "Small Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#fb7185",
    radiusMm: 13.0,
    points: [
      [0.030, 1.072, 0.020],
      [0.062, 1.062, 0.044],
      [0.018, 1.044, 0.058],
      [0.058, 1.024, 0.052],
      [-0.010, 1.010, 0.060],
      [0.042, 0.994, 0.054],
      [-0.018, 0.986, 0.046],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Segmentation & peristalsis; ~2–3 hours transit absorbing ~80% of nutrients",
    whatItDoes:
      "Does the heavy lifting of nutrient absorption across the human body. Its deeply pleated circular folds, finger-like villi, and microscopic brush-border microvilli soak up digested sugars, amino acids, fatty acids, water, and most vitamins—sending sugars and amino acids straight into portal blood and fats into lymphatic lacteals.",
    pathwaySummary:
      "Spans roughly 2.5 meters of mobile, richly vascularized loops suspended by the fan-shaped mesentery across the upper-left and central umbilical abdomen from the duodenojejunal flexure into the ileum.",
    connectedTo: [
      "dig-duodenum",
      "dig-ileum",
      "art-mesenteric-superior",
      "vein-hepatic-portal",
      "lymph-mesenteric",
      "ans-celiac-enteric-plexus",
    ],
    clinicalRelevance:
      "Autoimmune flattening of jejunal villi in celiac disease dramatically shrinks its absorptive surface, causing weight loss, bloating, iron deficiency, and fatigue until gluten is removed.",
    clinicalImpact:
      "Bowel obstruction, twisted loops, or loss of blood flow causes intense crampy abdominal pain, vomiting, and rapid dehydration; losing extensive jejunum causes severe nutrient malabsorption.",
    funFact:
      "Its tall folds, velvety villi, and tiny microvilli amplify the small intestine's internal surface area to roughly the size of a studio apartment floor—all neatly coiled inside a compact belly.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "23.5 The Small and Large Intestines",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
        note: "Covers plicae circulares, villi, microvilli, and nutrient transport.",
      },
      {
        title: "Small Intestine Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/smallintestinedisorders.html",
        note: "Overview of obstruction, malabsorption, and celiac inflammation.",
      },
    ],
  },
  {
    id: "dig-ileum",
    name: "Ileum (Lower Small Intestine Coils)",
    latinName: "Ileum",
    system: "organ",
    subsystem: "Small Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#f43f5e",
    radiusMm: 12.0,
    points: [
      [-0.018, 0.986, 0.046],
      [0.036, 0.972, 0.056],
      [-0.034, 0.960, 0.056],
      [0.022, 0.944, 0.050],
      [-0.042, 0.934, 0.044],
      [-0.072, 0.952, 0.038],
      [-0.090, 0.964, 0.034],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Steady motility finishing ~3–5 h small-bowel transit to ileocecal valve",
    whatItDoes:
      "Completes small-intestinal absorption with two irreplaceable specialties: its terminal stretch is the ONLY part of the gut that absorbs vitamin B12 (bound to gastric intrinsic factor) and recycles over 95% of bile salts back to the liver, while built-in Peyer's patch immune nodules stand guard against invading gut microbes.",
    pathwaySummary:
      "Coils roughly 3.5 meters through the central lower abdomen, pelvis, and right iliac fossa before joining the medial wall of the cecum at the one-way ileocecal valve.",
    connectedTo: [
      "dig-jejunum",
      "dig-cecum-appendix",
      "art-mesenteric-superior",
      "vein-hepatic-portal",
      "lymph-mesenteric",
      "ans-celiac-enteric-plexus",
    ],
    clinicalRelevance:
      "The terminal ileum is the classic target site of Crohn's disease (chronic patchy gut wall inflammation), which can cause right-lower-quadrant pain, diarrhea, narrowing, and vitamin B12 or bile-acid malabsorption.",
    clinicalImpact:
      "Blockage or inflammation here halts intestinal transit with severe cramping and distension; removing or damaging the terminal ileum impairs vitamin B12 uptake and bile recycling.",
    funFact:
      "Between meals, a housekeeping wave called the migrating motor complex sweeps slowly down your jejunum and ileum every 90 minutes to clear out leftover crumbs and bacteria—the real source of stomach growling.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "The Small Intestine",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/gi-tract/small-intestine/",
        note: "Contrasts jejunum vs. ileum, Peyer's patches, and ileocecal junction.",
      },
      {
        title: "23.5 The Small and Large Intestines",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
        note: "Covers vitamin B12 uptake, bile salt reabsorption, and ileocecal sphincter.",
      },
    ],
  },
  {
    id: "dig-cecum-appendix",
    name: "Cecum & Vermiform Appendix",
    latinName: "Caecum et appendix vermiformis",
    system: "organ",
    subsystem: "Large Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#d97706",
    radiusMm: 14.5,
    points: [
      [-0.092, 0.968, 0.034],
      [-0.094, 0.946, 0.036],
      [-0.086, 0.928, 0.034],
      [-0.072, 0.918, 0.030],
      [-0.064, 0.910, 0.024],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Receives ~1.5 L/day liquid chyme; slows transit for water & salt recovery",
    whatItDoes:
      "Serves as the wide opening pouch of the large intestine where water and electrolytes begin getting reclaimed and trillions of helpful gut bacteria ferment remaining plant fiber. Its slender finger-like offshoot—the appendix—houses dense lymphoid immune tissue and acts as a safe-house reservoir to repopulate healthy gut flora after stomach bugs.",
    pathwaySummary:
      "Rests in the right lower quadrant (right iliac fossa) right below the ileocecal valve and above the right hip bone, with the narrow 7–9 cm vermiform appendix dangling from its posteromedial tip.",
    connectedTo: [
      "dig-ileum",
      "dig-colon-ascending",
      "art-mesenteric-superior",
      "lymph-mesenteric",
      "lymph-iliac-right",
    ],
    clinicalRelevance:
      "When a tiny hardened stool plug or swollen lymphoid follicle blocks the narrow appendix opening, bacteria multiply inside and cause acute appendicitis—classic pain starting around the belly button before sharpening over the right lower quadrant (McBurney's point).",
    clinicalImpact:
      "An obstructed, inflamed appendix can swell and burst within 24–48 hours, spilling bacteria into the abdominal cavity (peritonitis) unless promptly treated; people live normally after surgical removal.",
    funFact:
      "Far from being a useless evolutionary leftover, modern immunology shows the appendix shelters biofilms of beneficial gut bacteria ready to reseed your colon after severe intestinal infections.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "23.5 The Small and Large Intestines",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
        note: "Covers cecal pouch, ileocecal valve, and lymphoid-rich appendix.",
      },
      {
        title: "Appendicitis",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/appendicitis.html",
        note: "Plain-English guide to appendicitis symptoms and surgical care.",
      },
    ],
  },
  {
    id: "dig-colon-ascending",
    name: "Ascending Colon & Hepatic Flexure",
    latinName: "Colon ascendens et flexura coli dextra",
    system: "organ",
    subsystem: "Large Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#c2410c",
    radiusMm: 16.0,
    points: [
      [-0.092, 0.968, 0.034],
      [-0.100, 1.000, 0.030],
      [-0.104, 1.036, 0.028],
      [-0.104, 1.068, 0.026],
      [-0.100, 1.084, 0.024],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Slow haustral churning (~12–24 h across full colon) reclaiming water",
    whatItDoes:
      "Pushes semi-liquid digestive residue steadily upward against gravity while absorbing sodium, chloride, and massive volumes of water—plus vitamins K and B-complex synthesized by beneficial resident gut bacteria.",
    pathwaySummary:
      "Climbs retroperitoneally up the right flank from the cecum anterior to the right kidney until it meets the underside of the right liver lobe, where it makes a sharp leftward turn called the right colic (hepatic) flexure.",
    connectedTo: [
      "dig-cecum-appendix",
      "dig-colon-transverse",
      "organ-liver",
      "organ-kidney-right",
      "art-mesenteric-superior",
      "vein-hepatic-portal",
    ],
    clinicalRelevance:
      "Because the ascending colon is wide and its contents stay fairly liquid, slow-growing right-sided colon polyps or tumors often cause silent chronic blood loss (iron-deficiency anemia) before causing blockage—a major reason routine colon screening saves lives.",
    clinicalImpact:
      "Inflammation, poor blood supply, or obstruction causes right-flank pain, diarrhea or constipation, fluid/electrolyte losses, and risk of dangerous colonic distension.",
    funFact:
      "Three flat ribbon-like muscle bands (teniae coli) run shorter than the colon wall itself, gathering the large intestine into its signature beaded pockets called haustra.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "The Large Intestine",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/gi-tract/large-intestine/",
        note: "Details haustra, teniae coli, ascending colon, and hepatic flexure.",
      },
      {
        title: "Colonic Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/colonicdiseases.html",
        note: "Plain-English guide to polyps, colitis, and large-bowel health.",
      },
    ],
  },
  {
    id: "dig-colon-transverse",
    name: "Transverse Colon & Splenic Flexure",
    latinName: "Colon transversum et flexura coli sinistra",
    system: "organ",
    subsystem: "Large Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#c2410c",
    radiusMm: 15.5,
    points: [
      [-0.100, 1.084, 0.024],
      [-0.064, 1.064, 0.052],
      [-0.020, 1.048, 0.064],
      [0.024, 1.050, 0.064],
      [0.068, 1.070, 0.048],
      [0.104, 1.096, 0.018],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Haustral mixing & occasional mass movements (~3–4 times/day)",
    whatItDoes:
      "Forms the long mobile bridge across the upper-mid abdomen where gut flora continue fermenting fiber into colon-nourishing short-chain fatty acids while steadily thickening intestinal contents by drawing water back into the bloodstream.",
    pathwaySummary:
      "Hangs intraperitoneally across the front of the belly suspended by the transverse mesocolon from the right hepatic flexure beneath the liver, draping below the stomach and climbing slightly higher on the left to the splenic flexure beneath the spleen.",
    connectedTo: [
      "dig-colon-ascending",
      "dig-colon-descending",
      "organ-stomach",
      "dig-spleen",
      "art-mesenteric-superior",
      "art-mesenteric-inferior",
    ],
    clinicalRelevance:
      "The splenic flexure marks the exact boundary between embryonic midgut (SMA supply) and hindgut (IMA supply)—making it a delicate 'watershed' corner vulnerable to ischemic colitis if systemic blood pressure drops sharply.",
    clinicalImpact:
      "Reduced arterial blood flow at the splenic flexure causes crampy left-sided pain and bloody diarrhea, while trapped gas at the high bend can feel surprisingly similar to left chest or rib pain.",
    funFact:
      "Immediately after you eat breakfast, a built-in neural shortcut called the gastrocolic reflex fires sweeping 'mass movements' across your transverse colon to clear space downstream.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "The Large Intestine",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/gi-tract/large-intestine/",
        note: "Covers transverse mesocolon, splenic flexure, and SMA/IMA arterial transition.",
      },
      {
        title: "23.5 The Small and Large Intestines",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
        note: "Explains haustral contractions, mass movements, and bacterial fermentation.",
      },
    ],
  },
  {
    id: "dig-colon-descending",
    name: "Descending Colon",
    latinName: "Colon descendens",
    system: "organ",
    subsystem: "Large Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#b45309",
    radiusMm: 14.5,
    points: [
      [0.104, 1.096, 0.018],
      [0.106, 1.062, 0.020],
      [0.104, 1.026, 0.022],
      [0.100, 0.990, 0.024],
      [0.096, 0.958, 0.024],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Consolidates formed stool while finishing salt & water absorption",
    whatItDoes:
      "Channels progressively firmer, water-depleted residue smoothly down the left side of the abdomen toward the pelvic storage loop, lubricated generously by goblet-cell mucus so waste glides along without abrading the bowel wall.",
    pathwaySummary:
      "Runs retroperitoneally down the left flank from the high splenic flexure anterior to the lower lateral pole of the left kidney to the left pelvic brim, transitioning into the S-shaped sigmoid colon.",
    connectedTo: [
      "dig-colon-transverse",
      "dig-colon-sigmoid",
      "organ-kidney-left",
      "art-mesenteric-inferior",
      "vein-hepatic-portal",
    ],
    clinicalRelevance:
      "Because stool is drier and luminal pressures are higher in the left colon than the right, small outpouchings (diverticula) and narrowing obstructive lesions develop more commonly on this left side.",
    clinicalImpact:
      "Inflammation, narrowing, or impaired blood flow produces left-flank cramping, altered bowel habits, constipation, or bowel blockage requiring decompression.",
    funFact:
      "Roughly one-third to half of the dry weight of normal stool exiting your descending colon isn't leftover food at all—it is spent beneficial bacteria that continuously turn over inside your gut microbiome.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "The Large Intestine",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/gi-tract/large-intestine/",
        note: "Covers descending colon retroperitoneal course and IMA blood supply.",
      },
      {
        title: "Colonic Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/colonicdiseases.html",
        note: "Overview of diverticulosis, colitis, and left-colon motility.",
      },
    ],
  },
  {
    id: "dig-colon-sigmoid",
    name: "Sigmoid Colon",
    latinName: "Colon sigmoideum",
    system: "organ",
    subsystem: "Large Intestine",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#a16207",
    radiusMm: 14.0,
    points: [
      [0.096, 0.958, 0.024],
      [0.072, 0.934, 0.032],
      [0.042, 0.938, 0.022],
      [0.018, 0.930, 0.004],
      [0.004, 0.916, -0.012],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "High-pressure muscular S-loop holding stool until ready for rectum",
    whatItDoes:
      "Acts as a flexible S-shaped holding chamber above the pelvis whose thick muscular walls build the strongest squeezing pressure in the colon to move formed stool forward into the rectum during mass peristalsis.",
    pathwaySummary:
      "Loops intraperitoneally on its own fan-like sigmoid mesocolon from the left pelvic inlet across the left external iliac vessels and ureter, dipping medially and posteriorly to join the rectum in front of the third sacral vertebra (S3).",
    connectedTo: [
      "dig-colon-descending",
      "dig-rectum",
      "art-mesenteric-inferior",
      "art-iliac-left",
      "lymph-iliac-left",
    ],
    clinicalRelevance:
      "Because it generates the highest intraluminal pressure in the digestive tract, the sigmoid colon is the #1 site for diverticulitis (inflamed wall pouches causing tender left-lower-quadrant pain and fever). Its mobile loop can also occasionally twist on itself (sigmoid volvulus).",
    clinicalImpact:
      "Diverticulitis or twisting causes sharp left-lower-belly pain, fever, and acute bowel obstruction; a perforation leaks stool into the pelvis and demands urgent surgical or antibiotic care.",
    funFact:
      "Its name comes from the Greek letter sigma—describing its graceful S-curve that lets a generous length of mobile bowel tuck comfortably inside the left pelvis.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "The Large Intestine",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/gi-tract/large-intestine/",
        note: "Details sigmoid mesocolon mobility and S3 rectosigmoid junction.",
      },
      {
        title: "Colonic Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/colonicdiseases.html",
        note: "Covers diverticular disease and lower-colon symptoms.",
      },
    ],
  },
  {
    id: "dig-rectum",
    name: "Rectum & Anal Canal",
    latinName: "Rectum et canalis analis",
    system: "organ",
    subsystem: "Lower Digestive Tract",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#92400e",
    radiusMm: 14.0,
    points: [
      [0.004, 0.916, -0.012],
      [0.002, 0.896, -0.022],
      [0.0, 0.876, -0.022],
      [0.0, 0.858, -0.014],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Stretch-sensing reservoir with dual involuntary & voluntary sphincter control",
    whatItDoes:
      "Stores waste temporarily until a convenient moment and distinguishes between gas, liquid, and solid using sensitive mucosal nerve endings. An automatic internal smooth-muscle sphincter plus a voluntary skeletal external sphincter and pelvic-floor sling (puborectalis) maintain airtight continence.",
    pathwaySummary:
      "Follows the smooth forward concavity of the sacrum and coccyx straight down the midline behind the urinary bladder from S3 (Y=0.916 m) through the pelvic floor diaphragm to the anal canal.",
    connectedTo: [
      "dig-colon-sigmoid",
      "urin-bladder",
      "art-mesenteric-inferior",
      "art-iliac-left",
      "art-iliac-right",
      "cns-cauda-equina",
    ],
    clinicalRelevance:
      "Swollen vascular cushions around the anal canal form hemorrhoids, while lower spinal nerve injury (cauda equina syndrome) or pelvic-floor weakening can disrupt rectal sensation and continence.",
    clinicalImpact:
      "Nerve damage to sacral roots or sphincter muscles causes bowel incontinence or severe retention, while inflammation or vascular swelling leads to bleeding and pain.",
    funFact:
      "The puborectalis muscle loops around the rectosigmoid exit like a U-shaped rubber band, keeping a sharp kinked angle while you stand and straightening cleanly when you sit or squat.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "23.5 The Small and Large Intestines",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
        note: "Covers rectal valves, defecation reflex, and internal/external sphincters.",
      },
      {
        title: "Rectal Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/rectaldisorders.html",
        note: "Plain-English overview of hemorrhoids, continence, and rectal health.",
      },
    ],
  },
  {
    id: "urin-adrenal-left",
    name: "Left Adrenal (Suprarenal) Gland",
    latinName: "Glandula suprarenalis sinistra",
    system: "organ",
    subsystem: "Endocrine & Renal Cap",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#f59e0b",
    radiusMm: 9.0,
    points: [
      [0.044, 1.148, -0.028],
      [0.056, 1.152, -0.032],
      [0.068, 1.144, -0.032],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Rapid adrenaline surge (<2 s) + steady cortisol & aldosterone hormones",
    whatItDoes:
      "Packs two distinct endocrine glands inside one crescent-shaped cap sitting atop the left kidney: the outer cortex produces cortisol (stress metabolism), aldosterone (salt and blood-pressure balance), and mild androgens, while the inner medulla acts like a specialized sympathetic hub firing adrenaline (epinephrine) into the blood during emergencies.",
    pathwaySummary:
      "Rests retroperitoneally against the upper-medial cap of the left kidney behind the stomach and pancreas tail, richly supplied by three arterial sources and drained directly downward into the left renal vein.",
    connectedTo: [
      "organ-kidney-left",
      "art-aorta-abdominal",
      "vein-renal-left",
      "ans-sympathetic-chain-left",
      "ans-celiac-enteric-plexus",
    ],
    clinicalRelevance:
      "Because it receives one of the richest blood flows per gram of any organ, sudden hormone overproduction (Cushing syndrome or pheochromocytoma) or hormone failure (Addison disease) rapidly alters blood pressure, salt balance, and stress resilience.",
    clinicalImpact:
      "Loss of adrenal hormone output causes dangerous drops in blood pressure, severe fatigue, and sodium collapse during illness (adrenal crisis), while excess adrenaline causes racing heartbeats and severe blood-pressure spikes.",
    funFact:
      "Your adrenal medulla is literally wired directly by preganglionic sympathetic nerves from the spinal cord—meaning it broadcasts adrenaline straight into the bloodstream faster than almost any other hormone gland.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "17.6 The Adrenal Glands",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/17-6-the-adrenal-glands",
        note: "Covers cortex zones (mineralocorticoids, glucocorticoids) and medulla catecholamines.",
      },
      {
        title: "Adrenal Gland Disorders",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/adrenalglanddisorders.html",
        note: "Plain-English overview of cortisol, aldosterone, and adrenal health.",
      },
    ],
  },
  {
    id: "urin-adrenal-right",
    name: "Right Adrenal (Suprarenal) Gland",
    latinName: "Glandula suprarenalis dextra",
    system: "organ",
    subsystem: "Endocrine & Renal Cap",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#f59e0b",
    radiusMm: 9.0,
    points: [
      [-0.044, 1.132, -0.028],
      [-0.056, 1.136, -0.032],
      [-0.068, 1.128, -0.032],
    ],
    flowDirection: 0,
    signalOrFlowSpeed: "Rapid adrenaline surge (<2 s) + steady cortisol & aldosterone hormones",
    whatItDoes:
      "Partners with the left adrenal gland to keep blood pressure, electrolytes, blood sugar, and fight-or-flight readiness tuned moment by moment—releasing aldosterone to tell the kidneys when to conserve sodium and cortisol to mobilize fuel during physical stress.",
    pathwaySummary:
      "Forms a compact pyramidal cap perched directly atop the upper pole of the right kidney tucked behind the right lobe of the liver and immediately beside the inferior vena cava, into which its very short right adrenal vein empties directly.",
    connectedTo: [
      "organ-kidney-right",
      "art-aorta-abdominal",
      "vein-ivc",
      "ans-sympathetic-chain-right",
      "ans-celiac-enteric-plexus",
    ],
    clinicalRelevance:
      "Notice the subtle natural asymmetry: the right gland sits slightly lower beneath the liver and is shaped like a small pyramid draining straight into the IVC, whereas the left gland is crescent-shaped and drains into the left renal vein.",
    clinicalImpact:
      "Hemorrhage, autoimmune destruction, or hormone-secreting nodules disrupt salt retention, blood-sugar control, and vascular tone—causing either fainting low blood pressure or stubborn hypertension.",
    funFact:
      "Even though both adrenal glands together weigh less than a single AA battery (~8–10 grams total), they orchestrate your entire daily wake-up cortisol curve and split-second adrenaline surge.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "The Suprarenal Glands",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/viscera/suprarenal-glands/",
        note: "Compares right pyramidal vs. left crescent adrenal shapes and IVC drainage.",
      },
      {
        title: "17.6 The Adrenal Glands",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/17-6-the-adrenal-glands",
        note: "Details stress-response physiology and electrolyte control.",
      },
    ],
  },
  {
    id: "urin-ureter-left",
    name: "Left Ureter",
    latinName: "Ureter sinister",
    system: "organ",
    subsystem: "Urinary Transport Tract",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#eab308",
    radiusMm: 3.8,
    points: [
      [0.048, 1.090, -0.028],
      [0.044, 1.046, -0.024],
      [0.042, 0.996, -0.016],
      [0.044, 0.950, -0.002],
      [0.036, 0.916, 0.014],
      [0.020, 0.896, 0.026],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peristaltic urine pulses every 10–20 seconds (~0.5–1.0 mL/min per side)",
    whatItDoes:
      "Actively pumps freshly filtered urine downward from the left kidney's funnel-like renal pelvis into the urinary bladder via rhythmic smooth-muscle peristalsis—never relying on gravity alone—and pierces the bladder wall at an oblique angle that acts as a one-way flap valve preventing urine from backing up toward the kidney.",
    pathwaySummary:
      "Runs roughly 25–30 cm retroperitoneally down the front of the left psoas muscle, crosses right over the bifurcation of the left common iliac artery at the pelvic brim, and sweeps anteromedially into the posterior base of the bladder.",
    connectedTo: [
      "organ-kidney-left",
      "urin-bladder",
      "art-iliac-left",
      "vein-iliac-left",
    ],
    clinicalRelevance:
      "Three natural narrow pinch-points—where the ureter leaves the kidney, where it crosses the iliac artery, and where it enters the bladder wall—are the exact spots where mineral kidney stones lodge, triggering waves of intense flank-to-groin pain (renal colic).",
    clinicalImpact:
      "A lodged stone or kinking backs urine up into the left kidney (hydronephrosis), causing severe colicky back-to-groin pain, nausea, and risk of declining kidney function or severe infection if left blocked.",
    funFact:
      "Your ureters fire gentle muscular ripples several times every minute—so even when you are fast asleep lying flat on your back, urine still marches steadily one-way into the bladder.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "25.2 Gross Anatomy of Urine Transport",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-2-gross-anatomy-of-urine-transport",
        note: "Covers ureteral peristalsis, transitional epithelium, and physiological flap valve.",
      },
      {
        title: "Kidney Stones",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/kidneystones.html",
        note: "Plain-language reference on ureteral stones and obstruction symptoms.",
      },
    ],
  },
  {
    id: "urin-ureter-right",
    name: "Right Ureter",
    latinName: "Ureter dexter",
    system: "organ",
    subsystem: "Urinary Transport Tract",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#eab308",
    radiusMm: 3.8,
    points: [
      [-0.048, 1.074, -0.028],
      [-0.044, 1.036, -0.024],
      [-0.042, 0.992, -0.016],
      [-0.044, 0.948, -0.002],
      [-0.036, 0.914, 0.014],
      [-0.020, 0.896, 0.026],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peristaltic urine pulses every 10–20 seconds (~0.5–1.0 mL/min per side)",
    whatItDoes:
      "Transports continuous waves of urine from the right renal pelvis down into the right posterolateral base of the bladder using smooth-muscle peristalsis lined by stretchy, waterproof transitional epithelium (urothelium) that shields surrounding tissues from concentrated urinary wastes.",
    pathwaySummary:
      "Descends retroperitoneally slightly shorter than the left ureter (starting just behind the descending duodenum on the lower right kidney), tracks down the right psoas muscle across the right common iliac bifurcation, and tunnels obliquely into the bladder trigone.",
    connectedTo: [
      "organ-kidney-right",
      "urin-bladder",
      "art-iliac-right",
      "vein-iliac-right",
    ],
    clinicalRelevance:
      "Because it passes near the cecum, appendix, and right pelvic vessels, a right-sided ureteral stone can closely mimic acute appendicitis on initial exam until imaging or urinalysis confirms the source.",
    clinicalImpact:
      "Obstruction by a stone or external compression causes intense waves of right flank and lower-abdominal pain, blood in the urine, and pressure backup into the right kidney if unblocked.",
    funFact:
      "Surgeons identify the ureter inside the pelvis during abdominal procedures by gently nudging it—a living ureter instantly responds with a tiny visible ripple of peristalsis ('Kelly's sign').",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "The Ureters",
        publisher: "TeachMeAnatomy",
        url: "https://teachmeanatomy.info/abdomen/viscera/ureters/",
        note: "Details three anatomical constrictions and pelvic-brim crossing.",
      },
      {
        title: "25.2 Gross Anatomy of Urine Transport",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-2-gross-anatomy-of-urine-transport",
        note: "Explains ureteral histology and anti-reflux bladder entry.",
      },
    ],
  },
  {
    id: "urin-bladder",
    name: "Urinary Bladder",
    latinName: "Vesica urinaria",
    system: "organ",
    subsystem: "Urinary Reservoir",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "organ",
    color: "#f59e0b",
    radiusMm: 16.5,
    points: [
      [-0.024, 0.898, 0.032],
      [-0.014, 0.916, 0.044],
      [0.0, 0.922, 0.048],
      [0.014, 0.916, 0.044],
      [0.024, 0.898, 0.032],
      [0.0, 0.882, 0.036],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Stores ~300–500 mL comfortably; empties smoothly via detrusor contraction",
    whatItDoes:
      "Functions as a collapsible, low-pressure muscular storage sac that quietly expands as urine trickles in from both ureters—thanks to its accordion-like urothelial lining and relaxing detrusor muscle—until stretch signals trigger coordinated voluntary emptying.",
    pathwaySummary:
      "Sits deep in the anterior true pelvis directly behind the protective pubic symphysis and immediately in front of the rectum, rising slightly above the pelvic brim only when quite full and tapering downward into the bladder neck and urethra.",
    connectedTo: [
      "urin-ureter-left",
      "urin-ureter-right",
      "urin-urethra",
      "dig-rectum",
      "art-iliac-left",
      "art-iliac-right",
      "cns-cauda-equina",
    ],
    clinicalRelevance:
      "Stretch sensors in the bladder wall alert the brain around 200–300 mL; sacral nerve root injury (cauda equina syndrome) or outlet obstruction can cause painful urinary retention, while bacterial overgrowth along the mucosa causes common bladder infections (cystitis).",
    clinicalImpact:
      "Nerve disruption, pelvic fracture rupture, or severe outlet blockage causes painful inability to urinate, leakage, blood in the urine, or dangerous back-pressure upward into both kidneys.",
    funFact:
      "Its waterproof transitional lining cells physically change shape from plump domes when empty to flattened pancake tiles when full—letting the bladder stretch smoothly without leaking a single molecule of urine.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "25.2 Gross Anatomy of Urine Transport",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-2-gross-anatomy-of-urine-transport",
        note: "Covers detrusor muscle, trigone landmarks, and micturition reflex.",
      },
      {
        title: "Bladder Diseases",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/bladderdiseases.html",
        note: "Plain-English guide to cystitis, overactive bladder, and urinary retention.",
      },
    ],
    organShape: {
      kind: "bladder",
      center: [0.0, 0.902, 0.038],
      scale: [0.032, 0.026, 0.028],
    },
  },
  {
    id: "urin-urethra",
    name: "Urethra & Urinary Sphincters",
    latinName: "Urethra et sphincter urethrae",
    system: "organ",
    subsystem: "Urinary Outflow Tract",
    region: "abdomen_pelvis",
    layerDepth: 3,
    shapeKind: "tube",
    color: "#d97706",
    radiusMm: 5.5,
    points: [
      [0.0, 0.882, 0.036],
      [0.0, 0.868, 0.034],
      [0.0, 0.854, 0.030],
    ],
    flowDirection: 1,
    signalOrFlowSpeed: "Peak voiding flow ~15–25 mL/s under coordinated sphincter relaxation",
    whatItDoes:
      "Carries urine safely out of the body from the bladder neck through the muscular pelvic floor, sealed shut at rest by an involuntary smooth-muscle internal sphincter and a consciously controlled skeletal external sphincter that holds tight even during coughing, laughing, or jumping.",
    pathwaySummary:
      "Exits the inferior midline apex of the urinary bladder trigone behind the lower pubic arch and passes straight through the urogenital diaphragm of the pelvic floor.",
    connectedTo: [
      "urin-bladder",
      "cns-cauda-equina",
      "art-iliac-left",
      "art-iliac-right",
    ],
    clinicalRelevance:
      "Bacterial entry along the urethral mucosa is the primary route for urinary tract infections (UTIs), while weakening of pelvic-floor support muscles can cause stress leakage and scarring (stricture) can slow urine flow.",
    clinicalImpact:
      "Sphincter weakening or pelvic nerve injury produces urinary leakage or incomplete emptying, whereas trauma, swelling, or blockage prevents the bladder from emptying and requires prompt catheter drainage.",
    funFact:
      "To let you urinate smoothly, the brainstem's pontine micturition center synchronizes two opposite commands at the exact same millisecond: squeezing the bladder wall while unlocking both urethral sphincters.",
    researchSectionId: "abdominal-circulation",
    sources: [
      {
        title: "25.2 Gross Anatomy of Urine Transport",
        publisher: "OpenStax Anatomy and Physiology 2e",
        url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-2-gross-anatomy-of-urine-transport",
        note: "Covers internal vs. external urethral sphincters and somatic pudendal control.",
      },
      {
        title: "Urinary Tract Infections",
        publisher: "MedlinePlus (NIH)",
        url: "https://medlineplus.gov/urinarytractinfections.html",
        note: "Plain-English reference on urethral and bladder infection pathways.",
      },
    ],
  },
];
