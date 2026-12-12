/* Argus scenarios. Owner: Data track.
   Event fields: n name, t short tag, k main hazard, c [lat,lon] or tr (track, one point per day),
   r radius km (number or per-day array), p 7-day intensity profile, hz hazard weights,
   m extra marker points [[lat,lon,label]], roads closures, dest safe destinations.
   Replay facts (feed) are real, from public reports; scores are modeled. */
window.A = window.A || {};
(function () {
  const W = (u, n) => ({ u, n });
  const WIKI = s => W('https://en.wikipedia.org/wiki/' + s, 'Wikipedia');
  const NHC = W('https://www.nhc.noaa.gov/data/tcr/AL142024_Milton.pdf', 'NHC report');
  const CALF = W('https://www.fire.ca.gov/incidents/2024/9/9/airport-fire', 'CAL FIRE');
  const today = new Date(); today.setHours(12, 0, 0, 0);

  A.SC = [
    {
      id: 'week', n: 'This week', kind: 'sim', d0: today, m: today.getMonth(), start: 'Irvine, CA', zoom: 5,
      banner: null,
      ev: [
        { n: 'Santa Ana wind event', t: 'Santa Ana winds', k: 'fire', c: [33.95, -117.55], r: 150, p: [.55, 1, .9, .45, .15, .05, .03], hz: { fire: .93, smoke: .7, power: .68 },
          roads: ['SR-74 Ortega Hwy: high-wind restrictions', 'SR-241 toll road: possible closure if fire starts'], dest: 'toward the coast, away from canyons and foothills' },
        { n: 'Atmospheric river', t: 'Atmospheric river', k: 'flood', c: [46.6, -123.1], r: 250, p: [.1, .4, .95, 1, .6, .2, .1], hz: { flood: .86, power: .5 },
          roads: ['US-101 coastal stretches: flooding likely', 'I-5 near Chehalis: watch for closures'], dest: 'to higher ground, away from rivers' },
        { n: 'Sierra snowstorm', t: 'Sierra snow', k: 'winter', c: [39.0, -120.2], r: 140, p: [.2, .6, 1, .8, .3, .1, .05], hz: { winter: .9, power: .4 },
          roads: ['I-80 Donner Pass: chain controls', 'US-50 Echo Summit: closures likely'], dest: 'to lower elevations' },
        { n: "Nor'easter", t: "Nor'easter", k: 'winter', c: [41.6, -70.8], r: 330, p: [.05, .2, .8, 1, .5, .15, .05], hz: { winter: .82, flood: .5, power: .62 },
          roads: ['I-95 Boston to Providence: slow, possible closures', 'Coastal roads on Cape Cod: flooding at high tide'], dest: 'inland, away from the shoreline' },
        { n: 'Lake-effect snow band', t: 'Lake-effect snow', k: 'winter', c: [42.75, -78.6], r: 130, p: [1, .9, .5, .2, .1, .05, .05], hz: { winter: .9, power: .35 },
          roads: ['I-90 Thruway south of Buffalo: travel ban possible'], dest: 'north of the snow band' },
        { n: 'Severe storm system', t: 'Severe storms', k: 'severe', c: [32.6, -90.6], r: 290, p: [.05, .1, .5, 1, .4, .1, .05], hz: { severe: .76, flood: .42, power: .45 },
          roads: ['I-20 Jackson to Vicksburg: storm debris possible'], dest: 'to a sturdy building, lowest floor' },
        { n: 'King tide coastal flooding', t: 'King tides', k: 'flood', c: [25.85, -80.15], r: 80, p: [.4, .8, .7, .3, .1, .05, .05], hz: { flood: .55 },
          roads: ['Miami Beach: Alton Rd and low streets flood at high tide'], dest: 'to streets away from the bay' },
        { n: 'Arctic blast', t: 'Arctic cold', k: 'winter', c: [46.5, -97.5], r: 380, p: [.2, .5, .9, 1, .8, .4, .2], hz: { winter: .6, power: .3 },
          roads: ['I-94 Fargo area: blowing snow'], dest: 'indoors, somewhere heated' },
        { n: 'Alaska coastal storm', t: 'Coastal storm', k: 'winter', c: [60.8, -150.5], r: 260, p: [.3, .8, 1, .6, .2, .1, .05], hz: { winter: .72, power: .4 },
          roads: ['Seward Hwy: avalanche control closures'], dest: 'indoors' },
        { n: 'High surf', t: 'High surf', k: 'flood', c: [21.6, -158.1], r: 90, p: [.3, .7, 1, .7, .3, .1, .05], hz: { flood: .45 },
          roads: ['Kamehameha Hwy, North Shore: overwash possible'], dest: 'away from the shoreline' }
      ],
      facts: null
    },
    {
      id: 'airport', n: 'Airport Fire 2024', kind: 'replay', d0: new Date(2024, 8, 8, 12), m: 8, start: 'Rancho Santa Margarita, CA', zoom: 8,
      banner: 'Replay of real events, Sept 8 to 14, 2024. Facts and links are real; risk scores are modeled.',
      ev: [
        { n: 'Airport Fire', t: 'Airport Fire', k: 'fire', c: [33.67, -117.52], r: 32, p: [.35, .97, 1, .92, .6, .4, .3], hz: { fire: .97, smoke: .85, power: .55 },
          m: [[33.705, -117.57, 'Ignition, Trabuco Canyon']],
          roads: ['SR-74 Ortega Hwy closed between San Juan Capistrano and Lake Elsinore', 'Trabuco Canyon Rd and Live Oak Canyon Rd closed', 'Santiago Canyon Rd: closures at times'],
          dest: 'west toward Mission Viejo and the coast' },
        { n: 'Bridge Fire', t: 'Bridge Fire', k: 'fire', c: [34.3, -117.68], r: 30, p: [.9, 1, 1, .9, .6, .4, .3], hz: { fire: .9, smoke: .8 }, roads: ['SR-2 Angeles Crest Hwy closed', 'Wrightwood area roads closed'], dest: 'south toward the valley' },
        { n: 'Line Fire', t: 'Line Fire', k: 'fire', c: [34.17, -117.12], r: 28, p: [1, 1, .9, .8, .6, .4, .3], hz: { fire: .88, smoke: .8 }, roads: ['SR-330 and SR-38 closed into the mountains'], dest: 'south toward Redlands' },
        { n: 'Wildfire smoke over the Inland Empire and OC', t: 'Smoke plume', k: 'smoke', quiet: 1, c: [33.85, -117.45], r: 110, p: [.5, .8, 1, .9, .6, .4, .3], hz: { smoke: .78 } },
        { n: 'September heat wave', t: 'Heat wave', k: 'heat', quiet: 1, c: [34.0, -117.3], r: 240, p: [1, .9, .7, .35, .2, .1, .1], hz: { heat: .9, power: .35 } }
      ],
      /* Official evacuation orders. Only these may trigger Evacuate. */
      orders: [
        { s: 'Orange County Sheriff', area: 'Trabuco Canyon, Rose Canyon and nearby canyon communities', t: new Date(2024, 8, 9, 15, 0), when: 'Sep 9, afternoon', c: [33.672, -117.565], r: 4.5, l: CALF, hz: 'fire' },
        { s: 'Riverside County', area: 'El Cariso Village and areas near Lake Elsinore', t: new Date(2024, 8, 10, 14, 0), when: 'Sep 10', c: [33.655, -117.41], r: 8, l: CALF, hz: 'fire' }
      ],
      people: [
        { t: 1.15, text: 'Huge smoke column over Trabuco Canyon, ash falling in RSM', source: 'Reddit', kind: 'fire', la: 33.645, lo: -117.6, yes: 31, no: 2, sample: true },
        { t: 1.3, text: 'Ortega Hwy blocked at the county line, turning everyone around', source: 'X', kind: 'roads', la: 33.6, lo: -117.45, yes: 18, no: 1, sample: true },
        { t: 2.2, text: 'Air smells like smoke all the way to Irvine', source: 'Instagram', kind: 'smoke', la: 33.684, lo: -117.826, yes: 44, no: 6, sample: true }
      ],
      facts: [
        { d: 'Sep 5-10', s: 'NWS San Diego', t: 'Excessive heat warnings across inland Southern California', b: 'A long September heat wave dries out brush across the region.', l: W('https://www.weather.gov/sgx/', 'NWS San Diego'), k: 'heat' },
        { d: 'Sep 8', s: 'Angeles National Forest', t: 'Bridge Fire starts, later spreads into Wrightwood', b: 'One of three large fires burning around the LA basin at once.', l: WIKI('Bridge_Fire'), k: 'fire' },
        { d: 'Sep 9, 1:21 PM', s: 'CAL FIRE', t: 'Airport Fire starts in Trabuco Canyon', b: 'The fire grows fast in steep, dry terrain in the Cleveland National Forest.', l: CALF, k: 'fire' },
        { d: 'Sep 9', s: 'OC Sheriff', t: 'Evacuation orders for Trabuco Canyon communities', b: 'Orders and warnings expand as the fire moves toward Riverside County.', l: WIKI('Airport_Fire'), k: 'fire' },
        { d: 'Sep 9', s: 'Caltrans', t: 'Ortega Highway (SR-74) closed', b: 'The main route between south OC and Lake Elsinore shuts down.', l: W('https://quickmap.dot.ca.gov', 'Caltrans QuickMap'), k: 'roads' },
        { d: 'Sep 10', s: 'Riverside County', t: 'Fire crosses into Riverside County; evacuations near Lake Elsinore and El Cariso', b: 'The Airport Fire passes 20,000 acres.', l: WIKI('Airport_Fire'), k: 'fire' },
        { d: 'Sep 10', s: 'OC Public Works', t: 'County says its crew’s equipment likely sparked the fire', b: 'Workers moving boulders near Trabuco Creek Road. CAL FIRE lists the cause as equipment.', l: CALF, k: 'fire' },
        { d: 'Sep 10-11', s: 'South Coast AQMD', t: 'Smoke advisory across Orange and Riverside counties', b: 'Unhealthy air downwind of the fires; ash falls across south OC.', l: W('https://www.aqmd.gov', 'South Coast AQMD'), k: 'smoke' },
        { d: 'Sep 11', s: 'NWS San Diego', t: 'Cooler, more humid air helps crews', b: 'Containment begins to grow. Final size 23,526 acres; 160 structures destroyed and 34 damaged.', l: CALF, k: 'fire' }
      ]
    },
    {
      id: 'milton', n: 'Milton 2024', kind: 'replay', d0: new Date(2024, 9, 6, 12), m: 9, start: 'Tampa, FL', zoom: 2.6,
      banner: 'Replay of real events, Oct 6 to 12, 2024. Track from the NHC best track; risk scores are modeled.',
      ev: [
        { n: 'Hurricane Milton', t: 'Milton', k: 'storm', tr: [[22.5, -94.8], [21.8, -92.2], [22.5, -88.8], [25.0, -84.8], [29.0, -79.5], [29.5, -69.3], [29.8, -64.5]] /* Oct 6-11 NHC best track at 12 UTC; Oct 12 point extends the path past dissipation (00 UTC Oct 12) */, r: [210, 220, 230, 250, 240, 220, 200],
          p: [.75, 1, .95, .9, .6, .4, .3], hz: { storm: .98, flood: .88, power: .92, severe: .55 },
          m: [[27.2, -82.5, 'Landfall, Siesta Key']],
          roads: ['Sunshine Skyway Bridge (I-275) closed', 'Howard Frankland and Gandy bridges closed', 'I-75 and I-4 eastbound jammed with evacuees'],
          dest: 'inland and north, away from the coast and the storm’s right side' }
      ],
      /* Official evacuation orders. Only these may trigger Evacuate. t is local time; c and r roughly cover the zones. */
      orders: [
        { s: 'Hillsborough County', area: 'Zones A and B and all mobile homes', t: new Date(2024, 9, 7, 14, 30), c: [27.9, -82.5], r: 25, l: W('https://hcfl.gov/newsroom/2024/10/07/hillsborough-county-issues-mandatory-evacuation-for-zones-a-and-b-and-all-mobile-and-manufactured-homes-ahead-of-hurricane-milton', 'Hillsborough County'), hz: 'storm' }
      ],
      /* Sample posts for What people are saying in this replay: invented examples, always shown as samples. */
      people: [
        { t: 1.3, text: 'Gas lines on Dale Mabry wrapping around the block', source: 'Reddit', kind: 'roads', la: 27.95, lo: -82.506, yes: 27, no: 3, sample: true },
        { t: 2.4, text: 'I-75 north barely moving past Wesley Chapel', source: 'X', kind: 'roads', la: 28.24, lo: -82.35, yes: 52, no: 4, sample: true },
        { t: 3.3, text: 'Water over Bayshore Blvd', source: 'Reddit', kind: 'flood', la: 27.92, lo: -82.48, yes: 12, no: 2, sample: true }
      ],
      facts: [
        { d: 'Oct 5', s: 'National Hurricane Center', t: 'Milton forms in the southwest Gulf of Mexico', b: 'Forecasts point it toward Florida’s west coast.', l: W('https://www.nhc.noaa.gov/data/tcr/AL142024_Milton.pdf', 'NHC report'), k: 'storm' },
        { d: 'Oct 7', s: 'National Hurricane Center', t: 'Milton peaks as a Category 5: 155 kt (about 180 mph), 895 mb', b: 'Peak on the afternoon of Oct 7, after one of the fastest intensifications on record in the Gulf.', l: NHC, k: 'storm' },
        { d: 'Oct 7, 2:30 PM', s: 'Hillsborough County', t: 'Evacuation order: Zones A, B and all mobile homes', b: 'Pinellas and Pasco counties order Zones A to C to evacuate.', l: W('https://hcfl.gov/newsroom/2024/10/07/hillsborough-county-issues-mandatory-evacuation-for-zones-a-and-b-and-all-mobile-and-manufactured-homes-ahead-of-hurricane-milton', 'Hillsborough County'), k: 'storm' },
        { d: 'Oct 8, 10 PM CDT', s: 'National Hurricane Center', t: 'Advisory 16: hurricane and storm surge warnings for Tampa Bay', b: 'Storm surge of 10 to 15 ft possible in Tampa Bay.', l: NHC, k: 'storm' },
        { d: 'Oct 8', s: 'Florida counties', t: 'Mandatory evacuations across Tampa Bay coastal zones', b: 'Millions are told to leave low-lying areas.', l: WIKI('Hurricane_Milton'), k: 'storm' },
        { d: 'Oct 9', s: 'Florida Highway Patrol', t: 'Tampa Bay bridges close as winds rise', b: 'Sunshine Skyway and other bridges shut before landfall.', l: WIKI('Hurricane_Milton'), k: 'roads' },
        { d: 'Oct 9', s: 'NWS', t: 'Tornado outbreak across South and Central Florida', b: '45 tornadoes on land ahead of the storm, a record for Florida.', l: NHC, k: 'severe' },
        { d: 'Oct 9, ~8:30 PM', s: 'National Hurricane Center', t: 'Landfall near Siesta Key as a Category 3', b: 'Sustained winds near 100 kt (about 115 mph).', l: NHC, k: 'storm' },
        { d: 'Oct 10', s: 'NWS Tampa Bay', t: 'Extreme rain in St. Petersburg', b: '20.40 inches at one gauge near St. Petersburg, a once-in-a-thousand-years total for the area.', l: NHC, k: 'flood' },
        { d: 'Oct 10', s: 'Florida utilities', t: 'More than 3 million customers without power', b: 'Outages stretch across the peninsula.', l: WIKI('Hurricane_Milton'), k: 'power' }
      ]
    },
    {
      id: 'ridge', n: 'Ridgecrest 2019', kind: 'replay', d0: new Date(2019, 6, 4, 12), m: 6, start: 'Ridgecrest, CA', zoom: 6,
      banner: 'Replay of real events, July 4 to 10, 2019. Earthquakes can’t be predicted; Argus shows aftershock risk, which USGS does forecast.',
      ev: [
        { n: 'Ridgecrest earthquake sequence', t: 'M7.1 Ridgecrest', k: 'quake', c: [35.77, -117.6], r: 70, p: [.95, 1, .75, .55, .45, .38, .32], hz: { quake: .97, power: .55, fire: .2 },
          m: [[35.705, -117.504, 'M6.4, Jul 4']],
          roads: ['SR-178 near Trona: cracked pavement, closed', 'Local roads in Ridgecrest: inspections'], dest: 'open ground, away from damaged buildings' }
      ],
      orders: [],
      people: [
        { t: 0.05, text: 'Shaking felt hard in Ridgecrest, stuff off the shelves', source: 'Reddit', kind: 'quake', la: 35.623, lo: -117.671, yes: 64, no: 1, sample: true },
        { t: 1.4, text: 'Gas smell near Trona Rd after the big one', source: 'X', kind: 'fire', la: 35.7, lo: -117.6, yes: 9, no: 3, sample: true }
      ],
      facts: [
        { d: 'Jul 4, 10:33 AM', s: 'USGS', t: 'M6.4 earthquake near Ridgecrest', b: 'Felt across Southern California and Las Vegas. USGS event ci38443183.', l: W('https://earthquake.usgs.gov/earthquakes/eventpage/ci38443183', 'USGS event page'), k: 'quake' },
        { d: 'Jul 4', s: 'USGS', t: 'Aftershock forecast issued', b: 'USGS warns of a small chance of an even larger quake in the coming days.', l: W('https://earthquake.usgs.gov/earthquakes/eventpage/ci38457511', 'USGS event page'), k: 'quake' },
        { d: 'Jul 5, 8:19 PM', s: 'USGS', t: 'M7.1 mainshock, the largest in Southern California in 20 years', b: 'The M6.4 turns out to have been a foreshock. USGS event ci38457511.', l: W('https://earthquake.usgs.gov/earthquakes/eventpage/ci38457511', 'USGS event page'), k: 'quake' },
        { d: 'Jul 5-6', s: 'Kern County Fire', t: 'Fires and gas leaks in Ridgecrest and Trona', b: 'Several structure fires after the M7.1.', l: WIKI('2019_Ridgecrest_earthquakes'), k: 'fire' },
        { d: 'Jul 6', s: 'Caltrans', t: 'SR-178 closed near Trona after the road cracked', b: 'Crews inspect roads and bridges across the region.', l: W('https://quickmap.dot.ca.gov', 'Caltrans QuickMap'), k: 'roads' },
        { d: 'Jul 6', s: 'US Navy', t: 'Naval Air Weapons Station China Lake heavily damaged', b: 'The base is declared not mission capable.', l: WIKI('2019_Ridgecrest_earthquakes'), k: 'quake' },
        { d: 'Jul 4-10', s: 'USGS', t: 'Thousands of aftershocks over the week', b: 'Odds of a strong aftershock fall day by day, as forecast.', l: WIKI('2019_Ridgecrest_earthquakes'), k: 'quake' }
      ]
    }
  ];
})();
