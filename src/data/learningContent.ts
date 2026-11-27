export type LearnCategory = 'pollutants' | 'sources' | 'health' | 'solutions';

export interface PollutantLearnEntry {
  slug: string;
  formula: string;
  name: string;
  unit: string;
  cpcbGuideline: string;
  whoGuideline: string;
  whatItIs: string;
  formation: string;
  commonSources: string;
  exposureRoutes: string;
  healthEffects: string;
  environmentalEffects: string;
  exposureReduction: string;
  readingInterpretation: string;
  relatedSlugs: string[];
}

export interface SourceLearnEntry {
  slug: string;
  title: string;
  scope: string;
  howGenerated: string;
  keyPollutants: string[];
  whyItMatters: string;
  preventionMeasures: string;
  caveat: string;
  relatedSlugs: string[];
}

export interface HealthImpactEntry {
  slug: string;
  title: string;
  horizon: 'Short-term & Acute' | 'Long-term & Cumulative' | 'Systemic & Vulnerable Groups';
  summary: string;
  details: string;
  practicalTakeaway: string;
}

export interface SolutionLayerEntry {
  slug: string;
  layer: 'Personal Actions' | 'Community Actions' | 'Systemic Actions';
  tagline: string;
  description: string;
  actions: Array<{ title: string; impact: string }>;
}

export const POLLUTANT_LEARNING_TOPICS: PollutantLearnEntry[] = [
  {
    slug: 'pm2_5',
    formula: 'PM2.5',
    name: 'Fine Particulate Matter (<= 2.5 µm)',
    unit: 'µg/m³',
    cpcbGuideline: 'CPCB 24h Satisfactory: 60 µg/m³ (Annual: 40 µg/m³)',
    whoGuideline: 'WHO 24h Guideline: 15 µg/m³ (Annual: 5 µg/m³)',
    whatItIs:
      'Microscopic solid particles and liquid droplets 2.5 micrometres or smaller in diameter—roughly 30 times narrower than a single human hair.',
    formation:
      'Emitted directly from incomplete combustion (primary PM2.5) and formed chemically in the atmosphere when gases such as NOx, SO2, NH3, and VOCs react in sunlight and humidity (secondary aerosols).',
    commonSources:
      'Vehicle tailpipe exhaust, coal and biomass burning, agricultural residue burning, brick kilns, industrial boilers, and urban residential cooking/heating.',
    exposureRoutes:
      'Deep inhalation past nasal hairs and upper bronchi directly into lung alveoli, where ultrafine fractions can trigger inflammation and cross into the bloodstream.',
    healthEffects:
      'Short-term spikes provoke coughing, wheezing, asthma flare-ups, and vascular strain. Long-term elevated exposure raises risks of heart disease, stroke, COPD, and impaired lung growth in children.',
    environmentalEffects:
      'Primary cause of persistent urban haze, reduced daylight visibility, altered monsoon cloud microphysics, and nutrient/acid deposition on soils and crops.',
    exposureReduction:
      'Check hourly trajectories before vigorous exercise, shift outdoor workouts to breezier afternoon windows, wear a snug N95/FFP2 respirator during Poor/Very Poor episodes, and run HEPA filtration indoors.',
    readingInterpretation:
      'Concentrations above 15 µg/m³ exceed WHO 24-hour health guidelines; levels above 60 µg/m³ exceed India’s CPCB 24-hour Satisfactory ceiling. Modeled grid figures reflect regional cell averages rather than roadside hotspots.',
    relatedSlugs: ['vehicle-exhaust', 'crop-residue', 'cardiovascular-impact'],
  },
  {
    slug: 'pm10',
    formula: 'PM10',
    name: 'Coarse Particulate Matter (<= 10 µm)',
    unit: 'µg/m³',
    cpcbGuideline: 'CPCB 24h Satisfactory: 100 µg/m³',
    whoGuideline: 'WHO 24h Guideline: 45 µg/m³',
    whatItIs:
      'Inhalable dust, pollen fragments, and mineral aerosols up to 10 micrometres wide (which numerically encompasses PM2.5 plus the coarse fraction from 2.5 to 10 µm).',
    formation:
      'Predominantly generated mechanically by crushing, grinding, sweeping, wind shear over dry soil, and tire/brake friction rather than chemical gas conversion.',
    commonSources:
      'Unpaved or dusty roads, building construction and demolition, quarrying, desert windstorms, agricultural tilling, and tire/road wear.',
    exposureRoutes:
      'Inhaled through nose and mouth, depositing mainly in the upper respiratory tract, trachea, and large bronchi, plus direct contact with eyes.',
    healthEffects:
      'Causes nasal irritation, throat scratchiness, eye watering, bronchitis symptoms, and worsens asthma and allergy episodes—especially during dry windy spells.',
    environmentalEffects:
      'Settles onto plant leaves (blocking sunlight and photosynthesis), accelerates building surface soiling, and reduces local visibility during dust storms.',
    exposureReduction:
      'Avoid jogging immediately alongside dusty arterial roads or active demolition sites; wear wraparound glasses and a fitted mask during dry dust events.',
    readingInterpretation:
      'When PM10 spikes while PM2.5 stays moderate, pollution is usually dominated by mechanical dust and wind rather than combustion smoke.',
    relatedSlugs: ['construction-dust', 'road-dust', 'respiratory-impact'],
  },
  {
    slug: 'no2',
    formula: 'NO2',
    name: 'Nitrogen Dioxide',
    unit: 'µg/m³',
    cpcbGuideline: 'CPCB 24h Satisfactory: 80 µg/m³',
    whoGuideline: 'WHO 24h Guideline: 25 µg/m³',
    whatItIs:
      'A reddish-brown reactive combustion gas belonging to the nitrogen oxides (NOx) family, tightly concentrated along dense traffic corridors.',
    formation:
      'High temperatures inside engines and industrial burners oxidize atmospheric nitrogen into nitric oxide (NO), which rapidly reacts with ambient ozone or oxygen to form NO2.',
    commonSources:
      'Diesel trucks, buses, older two- and four-wheelers, congested urban intersections, diesel backup generators, and power plants.',
    exposureRoutes:
      'Inhalation into the conducting airways and bronchioles; concentration drops rapidly just 100–200 metres away from busy highways.',
    healthEffects:
      'Inflames airway linings, lowers resistance to respiratory infections, amplifies allergen sensitivity, and increases asthma emergency visits in children.',
    environmentalEffects:
      'Major chemical precursor to both ground-level ozone (O3) and secondary nitrate PM2.5 aerosols, and contributes to acid rain.',
    exposureReduction:
      'Select park paths or quiet side streets instead of running or cycling next to bumper-to-bumper diesel traffic; avoid idling vehicles in enclosed basements.',
    readingInterpretation:
      'Regional grid NO2 estimates smooth across a multi-kilometre square; actual street-canyon kerbside concentrations during peak traffic can be substantially higher.',
    relatedSlugs: ['vehicle-exhaust', 'o3', 'respiratory-impact'],
  },
  {
    slug: 'o3',
    formula: 'O3',
    name: 'Ground-Level Ozone',
    unit: 'µg/m³',
    cpcbGuideline: 'CPCB 8h Satisfactory: 100 µg/m³',
    whoGuideline: 'WHO 8h Peak Guideline: 100 µg/m³',
    whatItIs:
      'A highly reactive oxidant gas at breathing height—chemically identical to stratospheric ozone high above Earth, but harmful when inhaled at the surface.',
    formation:
      'Not emitted directly from tailpipes; instead formed photochemically when nitrogen oxides (NOx) and volatile organic compounds (VOCs) react in bright sunlight and warm air.',
    commonSources:
      'Downwind transformation of urban vehicle exhaust, solvent vapors, fuel evaporation, industrial emissions, and biogenic heat emissions.',
    exposureRoutes:
      'Deep inhalation during afternoon outdoor exertion, when breathing volume increases several-fold.',
    healthEffects:
      'Causes chest tightness, throat pain, coughing, temporary drop in lung capacity, and heightened airway inflammation—often peaking mid-afternoon on clear sunny days.',
    environmentalEffects:
      'Oxidizes leaf tissue in wheat, rice, soybeans, and urban trees, visibly reducing crop yields and forest carbon uptake.',
    exposureReduction:
      'On bright, hot days with rising afternoon O3, schedule intense outdoor runs in the early morning when sunlight chemistry is inactive (provided morning particle haze has cleared).',
    readingInterpretation:
      'Measured and modeled over 8-hour rolling peaks; low early-morning ozone does not guarantee low afternoon ozone on sunny days.',
    relatedSlugs: ['no2', 'vehicle-exhaust', 'short-vs-long-term'],
  },
  {
    slug: 'co',
    formula: 'CO',
    name: 'Carbon Monoxide',
    unit: 'mg/m³',
    cpcbGuideline: 'CPCB 8h Satisfactory: 2.0 mg/m³',
    whoGuideline: 'WHO 24h Guideline: 4.0 mg/m³',
    whatItIs:
      'A colorless, odorless gas produced whenever carbon-containing fuel burns with insufficient oxygen.',
    formation:
      'Incomplete combustion in cold-start engines, idling traffic, faulty gas appliances, or smoldering solid-fuel stoves.',
    commonSources:
      'Congested traffic corridors, enclosed parking structures, poorly tuned vehicles, unvented biomass stoves, and tobacco smoke.',
    exposureRoutes:
      'Inhaled across the lung membrane into the bloodstream, where it binds to hemoglobin ~200x more tightly than oxygen.',
    healthEffects:
      'Reduces oxygen delivery to heart muscle and brain tissue, causing headaches, fatigue, dizziness, and elevated angina risk in people with heart disease.',
    environmentalEffects:
      'Slows the breakdown of methane in the lower atmosphere and participates weakly in ground-level ozone formation.',
    exposureReduction:
      'Never run vehicles or fuel generators inside garages or enclosed courtyards; ensure proper exhaust venting for indoor gas or biomass cooking.',
    readingInterpretation:
      'Ambient city grid readings are typically reported in mg/m³ (or µg/m³ / 1000). Acute hazards occur primarily in enclosed or poorly ventilated micro-environments.',
    relatedSlugs: ['household-fuel', 'tobacco-smoke', 'cardiovascular-impact'],
  },
  {
    slug: 'so2',
    formula: 'SO2',
    name: 'Sulfur Dioxide',
    unit: 'µg/m³',
    cpcbGuideline: 'CPCB 24h Satisfactory: 80 µg/m³',
    whoGuideline: 'WHO 24h Guideline: 40 µg/m³',
    whatItIs:
      'A sharp-smelling acidic gas emitted predominantly when fuels containing trace sulfur are burned.',
    formation:
      'Direct oxidation of sulfur impurities inside coal boilers, smelters, refineries, and bunker-fuel marine or heavy diesel engines.',
    commonSources:
      'Coal-fired power stations, metal smelting, brick and ceramic kilns, petroleum refineries, and high-sulfur industrial fuels.',
    exposureRoutes:
      'Rapidly dissolves in the moist lining of the nose, throat, and upper airways during inhalation.',
    healthEffects:
      'Triggers swift airway constriction (bronchospasm), wheezing, and shortness of breath—people with asthma are particularly sensitive even to brief peaks.',
    environmentalEffects:
      'Converts in humid air into sulfuric acid and sulfate PM2.5 haze, driving acid rain that damages soils, freshwater lakes, and stone monuments.',
    exposureReduction:
      'People with asthma in industrial or thermal-power corridors should keep quick-relief inhalers accessible and avoid vigorous exertion downwind during stagnant inversions.',
    readingInterpretation:
      'Desulfurization controls (FGD) and ultra-low-sulfur fuels strongly curb ambient SO2; plumes remain localized downwind of uncontrolled industrial stacks.',
    relatedSlugs: ['industrial-emissions', 'power-generation', 'pm2_5'],
  },
  {
    slug: 'nh3',
    formula: 'NH3',
    name: 'Ammonia',
    unit: 'µg/m³',
    cpcbGuideline: 'CPCB 24h Satisfactory: 400 µg/m³ (Annual: 100 µg/m³)',
    whoGuideline: 'WHO: No standalone ambient 24h guideline established',
    whatItIs:
      'A colorless alkaline precursor gas present at low trace levels in ambient air that rapidly neutralizes acidic emissions to create fine secondary particles.',
    formation:
      'Volatilizes directly from nitrogen-rich fertilizers, livestock waste, sewage decomposition, and specific industrial synthesis plants rather than combustion.',
    commonSources:
      'Agricultural fertilizer application, dairy and poultry farming, decomposing organic waste, wastewater treatment, and chemical/fertilizer manufacturing.',
    exposureRoutes:
      'Upper respiratory and eye irritation at high occupational or accidental concentrations; at typical city levels its main pathway is indirect secondary PM2.5 formation.',
    healthEffects:
      'Ambient urban concentrations rarely cause acute toxicity on their own, but ammonia-driven ammonium nitrate and ammonium sulfate aerosols contribute substantially to winter PM2.5 health burden.',
    environmentalEffects:
      'Eutrophication of rivers and wetlands through excess nitrogen deposition, soil acidification, and regional haze formation downwind of farming belts.',
    exposureReduction:
      'Follow general PM2.5 protection guidance when secondary winter haze builds; avoid stagnant downwind agricultural or waste-processing plumes during calm mornings.',
    readingInterpretation:
      'Data limitation: The modeled Open-Meteo / Copernicus CAMS atmospheric feed used by BreatheCity does not supply surface NH3 concentrations, so NH3 reads as Unavailable unless supported by a ground monitoring feed.',
    relatedSlugs: ['pm2_5', 'crop-residue', 'respiratory-impact'],
  },
];

export const POLLUTION_SOURCE_TOPICS: SourceLearnEntry[] = [
  {
    slug: 'vehicle-exhaust',
    title: 'Vehicle Exhaust',
    scope: 'Urban Transport & Congestion',
    howGenerated:
      'Internal combustion engines burn petrol, diesel, or CNG to power movement. Incomplete fuel mixing, cold starts, stop-and-go congestion, and worn emission controls create high-temperature combustion byproducts.',
    keyPollutants: ['NO2', 'PM2.5', 'CO', 'VOCs (O3 precursors)'],
    whyItMatters:
      'Because exhaust is released right at breathing height along dense streets and schools, human intake per tonne emitted is disproportionately high.',
    preventionMeasures:
      'Public transit adoption, walking/cycling for short trips, Bharat Stage VI / Euro 6 emissions enforcement, zero-emission fleet electrification, and anti-idling rules.',
    caveat:
      'Emissions vary dramatically with fuel quality, diesel vs. petrol vs. CNG technology, engine maintenance, and catalytic converter/DPF upkeep.',
    relatedSlugs: ['pm2_5', 'no2', 'road-dust'],
  },
  {
    slug: 'industrial-emissions',
    title: 'Industrial Emissions',
    scope: 'Manufacturing, Kilns & Refineries',
    howGenerated:
      'High-heat processes in steel, cement, brick kilns, chemical plants, and textile boilers burn coal, petcoke, biomass, or heavy fuel oil and vent process gases.',
    keyPollutants: ['SO2', 'PM2.5', 'PM10', 'NOx', 'Heavy Metals'],
    whyItMatters:
      'Continuous 24-hour stack plumes travel tens of kilometres downwind, elevating baseline regional haze across surrounding towns and cities.',
    preventionMeasures:
      'Transitioning brick kilns to zig-zag or cleaner technologies, flue-gas desulfurization, baghouse particulate filters, cleaner process fuels, and continuous emissions monitoring.',
    caveat:
      'Well-scrubbed modern facilities with bag filters emit far less than uncontrolled kilns or legacy coal boilers.',
    relatedSlugs: ['so2', 'power-generation', 'pm2_5'],
  },
  {
    slug: 'open-waste-burning',
    title: 'Open Waste Burning',
    scope: 'Municipal, Garden & Plastic Refuse',
    howGenerated:
      'Burning mixed household trash, dry leaves, plastics, rubber, or packaging in open piles at low, smoldering temperatures without oxygen control or filtration.',
    keyPollutants: ['PM2.5', 'CO', 'Dioxins & PAHs', 'HCl / Toxic Organics'],
    whyItMatters:
      'Uncontrolled low-temperature smoldering emits dense plumes full of fine particles and irritating organic compounds right inside residential neighborhoods.',
    preventionMeasures:
      'Source-segregated waste collection, municipal composting of leaf litter, reliable landfill/MRF recovery, and strict community enforcement against trash fires.',
    caveat:
      'Plastics, painted wood, and rubber release disproportionately hazardous chemical fumes compared with dry garden waste, though all open burning degrades local air.',
    relatedSlugs: ['pm2_5', 'co'],
  },
  {
    slug: 'tobacco-smoke',
    title: 'Cigarette & Tobacco Smoke',
    scope: 'Localized Micro-Environments & Indoors',
    howGenerated:
      'Smoldering tobacco and paper burn at 600–900°C during puffs and lower smoldering temperatures between puffs (sidestream smoke), generating concentrated ultrafine aerosols.',
    keyPollutants: ['PM2.5', 'CO', 'NOx', 'Acrolein & Aldehydes'],
    whyItMatters:
      'In enclosed rooms or semi-covered seating, tobacco smoke creates localized PM2.5 concentrations many times higher than severe outdoor smog—posing direct secondhand smoke risks to children and non-smokers.',
    preventionMeasures:
      'Smoke-free homes, vehicles, and public spaces, smoking cessation support, and maintaining complete separation from child play and sleeping zones.',
    caveat:
      'Because smoke accumulates rapidly indoors, opening a single window does not reliably eliminate secondhand exposure.',
    relatedSlugs: ['pm2_5', 'co', 'respiratory-impact'],
  },
  {
    slug: 'construction-dust',
    title: 'Construction & Demolition Dust',
    scope: 'Urban Infrastructure & Real Estate',
    howGenerated:
      'Excavation, concrete mixing, stone cutting, demolition, and uncovered sand/cement stockpiles loft mineral particles directly into urban airflow.',
    keyPollutants: ['PM10', 'Coarse Silica Dust', 'PM2.5 fraction'],
    whyItMatters:
      'Rapidly expanding cities often experience persistent localized dust plumes around building corridors that aggravate eyes, throat, and chronic bronchitis.',
    preventionMeasures:
      'Wind-barrier netting, wet misting during cutting/demolition, covered haul trucks, wheel-washing stations, and covered material stockpiles.',
    caveat:
      'Dry windy seasons amplify dust transport, whereas disciplined wet-suppression practices cut coarse emissions substantially.',
    relatedSlugs: ['pm10', 'road-dust'],
  },
  {
    slug: 'road-dust',
    title: 'Resuspended Road Dust',
    scope: 'Arterial Highways & Unpaved Shoulders',
    howGenerated:
      'Passing vehicle tires crush settled soil, brake/tire wear debris, and windblown silt and kick it back into suspension continuously throughout the day.',
    keyPollutants: ['PM10', 'PM2.5 (trace)', 'Brake/Tire Wear Particles'],
    whyItMatters:
      'In many South Asian and dry-climate cities, resuspended road dust is one of the largest seasonal contributors to elevated PM10 readings.',
    preventionMeasures:
      'End-to-end paved road shoulders, mechanized vacuum sweeping (rather than dry hand brooming), and roadside vegetative ground cover.',
    caveat:
      'Dry manual sweeping lifts fine dust back into breathing space; vacuum or damp sweeping prevents resuspension.',
    relatedSlugs: ['pm10', 'construction-dust', 'vehicle-exhaust'],
  },
  {
    slug: 'household-fuel',
    title: 'Household Solid-Fuel Combustion',
    scope: 'Indoor Cooking & Winter Heating',
    howGenerated:
      'Burning firewood, dung cakes, crop stalks, charcoal, or coal in traditional mud stoves or poorly vented heaters creates thick smoke at low thermal efficiency.',
    keyPollutants: ['PM2.5', 'CO', 'Black Carbon', 'PAHs'],
    whyItMatters:
      'Exposes household members—especially women and young children—to extreme indoor concentrations while also escaping outdoors as a top regional PM2.5 source.',
    preventionMeasures:
      'Affordable sustained LPG, electric induction, or piped clean gas access, combined with ventilated chimneys where transition is underway.',
    caveat:
      'Actual emissions depend heavily on moisture content of fuel, stove airflow design, and hood ventilation.',
    relatedSlugs: ['pm2_5', 'co', 'vulnerable-groups'],
  },
  {
    slug: 'power-generation',
    title: 'Thermal Power Generation',
    scope: 'Regional Electricity & Backup Generators',
    howGenerated:
      'Central coal/gas power stations and localized diesel backup generators burn fossil fuels to supply electricity demand.',
    keyPollutants: ['SO2', 'NOx', 'PM2.5 (fly ash & sulfates)', 'CO2'],
    whyItMatters:
      'Gases from tall power stacks transform downwind over 50–300 km into secondary sulfate and nitrate PM2.5 that blankets entire airsheds.',
    preventionMeasures:
      'Grid transition to solar, wind, and storage, strict stack FGD/SCR emission controls, reliable grid power to displace noisy diesel gensets.',
    caveat:
      'Diesel backup generators in dense neighborhoods release unfiltered exhaust close to ground level compared with tall scrubbed utility stacks.',
    relatedSlugs: ['so2', 'industrial-emissions', 'pm2_5'],
  },
  {
    slug: 'crop-residue',
    title: 'Agricultural Residue Burning',
    scope: 'Seasonal Post-Harvest Plumes',
    howGenerated:
      'Open-field burning of leftover rice or wheat straw to rapidly clear fields between tight planting cycles generates vast smoke plumes.',
    keyPollutants: ['PM2.5', 'CO', 'Black Carbon', 'Organic Aerosols'],
    whyItMatters:
      'When synchronized with calm autumn/winter winds and shallow atmospheric boundary layers, regional smoke plumes travel hundreds of kilometres into downwind metros.',
    preventionMeasures:
      'In-situ straw incorporation (Happy Seeder / Super SMS), ex-situ bioenergy/pelletization markets, and farmer support for residue machinery access.',
    caveat:
      'Seasonal impact varies strongly by wind trajectory, harvest timing, and atmospheric mixing height on a given week.',
    relatedSlugs: ['pm2_5', 'solutions-systemic'],
  },
];

export const HEALTH_IMPACT_TOPICS: HealthImpactEntry[] = [
  {
    slug: 'respiratory-impact',
    title: 'Respiratory System & Airways',
    horizon: 'Short-term & Acute',
    summary:
      'Airborne particles and reactive gases irritate and inflame airways from the nostrils down to the smallest alveolar sacs.',
    details:
      'Coarse PM10 and soluble SO2 predominantly irritate the upper nose and throat, whereas fine PM2.5, NO2, and O3 penetrate deeper bronchioles—triggering mucus hypersecretion, bronchial constriction, reduced lung function, and asthma or COPD exacerbations.',
    practicalTakeaway:
      'Because vigorous exercise raises breathing volume 4–10x (and shifts breathing from nose to mouth), moderating exertion during high-AQI hours sharply limits inhaled dose.',
  },
  {
    slug: 'cardiovascular-impact',
    title: 'Cardiovascular & Systemic Pathways',
    horizon: 'Long-term & Cumulative',
    summary:
      'Air pollution is not solely a lung issue—fine PM2.5 exposure is closely associated with cardiovascular strain.',
    details:
      'When PM2.5 deposits in deep lung alveoli, localized inflammation releases signaling molecules into the bloodstream and stimulates autonomic nerves—raising blood pressure, stiffening blood vessels, and increasing risk of heart attacks and strokes over time.',
    practicalTakeaway:
      'People managing hypertension or heart disease benefit from avoiding severe outdoor haze and staying indoors during stagnant peak mornings.',
  },
  {
    slug: 'sensory-irritation',
    title: 'Eye, Nose & Throat Irritation',
    horizon: 'Short-term & Acute',
    summary:
      'Immediate discomfort signals high dust, smoke, or photochemical oxidant levels at breathing height.',
    details:
      'Watery stinging eyes, dry throat, and sneezing during dusty commutes or high afternoon ozone often warn of elevated PM10, smoke aldehydes, or O3 before longer-term fatigue sets in.',
    practicalTakeaway:
      'Wraparound eyewear, indoor hydration, and shifting away from smoky roadsides provide practical relief.',
  },
  {
    slug: 'short-vs-long-term',
    title: 'Short-Term Spikes vs. Long-Term Exposure',
    horizon: 'Long-term & Cumulative',
    summary:
      'Acute pollution episodes trigger immediate symptoms; multi-year baseline exposure shapes chronic health burden.',
    details:
      'Short-term spikes (such as stagnant winter nights or festival/crop-smoke episodes) trigger sudden asthma flares and eye irritation. However, WHO assessments emphasize that chronic year-round exposure even at moderate levels drives most long-term cardiopulmonary risk.',
    practicalTakeaway:
      'Use BreatheCity both day-to-day (avoiding acute peaks) and to understand chronic annual pollution levels across neighborhoods.',
  },
  {
    slug: 'vulnerable-groups',
    title: 'Who Faces Higher Sensitivity?',
    horizon: 'Systemic & Vulnerable Groups',
    summary:
      'Biological vulnerability varies substantially across age, life stage, and pre-existing health.',
    details:
      'Children breathe faster per kilogram of body weight while their lungs are still developing. Older adults carry reduced cardiopulmonary reserve. Pregnant individuals and people living with asthma, COPD, or cardiovascular conditions react at lower AQI thresholds than the general population.',
    practicalTakeaway:
      'Switching the Sensitivity selector in BreatheCity tightens decision thresholds automatically for children, older adults, and sensitive respiratory/heart groups.',
  },
];

export const SOLUTIONS_LAYERS: SolutionLayerEntry[] = [
  {
    slug: 'solutions-personal',
    layer: 'Personal Actions',
    tagline: 'Protecting your own daily exposure based on real-time air conditions',
    description:
      'Individual choices cannot clean an entire city’s airshed alone, but smart daily timing and filtration significantly reduce how much pollution enters your lungs.',
    actions: [
      {
        title: 'Match exertion to cleaner hours',
        impact: 'Shift outdoor runs, cycling, or sports into lower-AQI afternoon or post-rain windows.',
      },
      {
        title: 'Select quieter green routes',
        impact: 'Stepping even one block off dense diesel corridors lowers immediate NO2 and soot intake.',
      },
      {
        title: 'Use certified N95 / FFP2 masks when needed',
        impact: 'Cloth or surgical masks leak fine PM2.5; a snug-fitting N95/FFP2 filters >=94–95% of particles.',
      },
      {
        title: 'Time window ventilation & indoor air cleaning',
        impact: 'Open windows during cleaner daytime hours; seal gaps and run HEPA filtration during severe haze.',
      },
    ],
  },
  {
    slug: 'solutions-community',
    layer: 'Community Actions',
    tagline: 'Neighborhood practices that remove immediate local hotspots',
    description:
      'Many acute street-level pollution spikes stem from preventable neighborhood practices that schools, resident associations, and workplaces can stop locally.',
    actions: [
      {
        title: 'Zero open waste & leaf burning',
        impact: 'Compost dry leaves and insist on segregated municipal collection rather than smoldering piles.',
      },
      {
        title: 'Enforce construction dust controls',
        impact: 'Require green screening, wet misting, and covered sand/debris haulage at nearby sites.',
      },
      {
        title: 'Car-free school drop-off & shared commutes',
        impact: 'Eliminating idling queues outside school gates protects children’s peak morning breathing.',
      },
      {
        title: 'Vegetative buffers & unpaved shoulder stabilization',
        impact: 'Paving or planting dusty road verges cuts local PM10 resuspension year-round.',
      },
    ],
  },
  {
    slug: 'solutions-systemic',
    layer: 'Systemic Actions',
    tagline: 'Clean-airshed transformations that solve pollution at its source',
    description:
      'Lasting clean air across Indian and global cities depends on coordinated policy, infrastructure, clean energy, and regional airshed enforcement.',
    actions: [
      {
        title: 'Mass transit, walking & EV infrastructure',
        impact: 'Buses, metro rail, safe cycling lanes, and electrified freight shrink urban NOx and exhaust PM.',
      },
      {
        title: 'Industrial stack scrubbing & clean kilns',
        impact: 'Continuous stack monitoring, FGD units, and zig-zag kiln upgrades cut regional SO2 and soot.',
      },
      {
        title: 'Sustained clean household cooking & heating',
        impact: 'Universal access to clean gas or electric cooking removes major indoor and regional smoke.',
      },
      {
        title: 'Renewable grid power & crop-residue economics',
        impact: 'Displacing coal & diesel gensets and valuing agricultural straw eliminates seasonal regional smog.',
      },
    ],
  },
];

export const LEARNING_REFERENCES = [
  {
    title: 'Central Pollution Control Board (CPCB) — India National Air Quality Index',
    detail: 'Official 6-band NAQI standards and 24h / 8h pollutant thresholds.',
  },
  {
    title: 'World Health Organization (WHO) — Global Air Quality Guidelines (2021)',
    detail: 'Evidence-based health guideline values for PM2.5, PM10, NO2, O3, SO2, and CO.',
  },
  {
    title: 'US EPA AirNow & Copernicus CAMS Atmospheric Monitoring Service',
    detail: 'Global particulate/gas AQI breakpoints and regional atmospheric chemistry modeling.',
  },
];

const POLLUTANT_TAG_LABELS: Record<string, string> = {
  pm2_5: 'PM2.5',
  pm10: 'PM10',
  no2: 'NO2',
  o3: 'O3',
  co: 'CO',
  so2: 'SO2',
  nh3: 'NH3',
};

/**
 * Formats internal topic slugs (e.g. 'pm2_5', 'crop-residue', 'respiratory-impact')
 * into clean human-readable labels for related-topic pills.
 */
export function formatLearnTopicLabel(slug: string): string {
  const mappedPollutant = POLLUTANT_TAG_LABELS[slug.toLowerCase()];
  if (mappedPollutant) return mappedPollutant;

  const sourceMatch = POLLUTION_SOURCE_TOPICS.find((s) => s.slug === slug);
  if (sourceMatch) return sourceMatch.title;

  const healthMatch = HEALTH_IMPACT_TOPICS.find((h) => h.slug === slug);
  if (healthMatch) return healthMatch.title;

  const solMatch = SOLUTIONS_LAYERS.find((sol) => sol.slug === slug);
  if (solMatch) return solMatch.layer;

  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
